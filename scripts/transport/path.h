#pragma once
#include "transport.h"

// Repeatable low-discrepancy pairs, separately scrambled for every point,
// bounce, and sampling operation. Kept independent of BVH traversal order.
HD U32 hash32(U32 x) {
    x ^= x >> 16; x *= 0x7feb352dU;
    x ^= x >> 15; x *= 0x846ca68bU;
    x ^= x >> 16;
    return x;
}
HD U32 reverseBits(U32 a) {
#ifdef __CUDA_ARCH__
    return __brev(a);
#else
    a = ((a & 0x55555555u)<<1) | ((a>>1)&0x55555555u);
    a = ((a & 0x33333333u)<<2) | ((a>>2)&0x33333333u);
    a = ((a & 0x0f0f0f0fu)<<4) | ((a>>4)&0x0f0f0f0fu);
    return __builtin_bswap32(a);
#endif
}
HD float unitFloat(U32 x) { return float(x >> 8) * 0x1p-24f; }
struct Pair { float u, v; };

// For power-of-two counts, round-tripping an odd multiplier in the residue
// class preserves a permutation. Jitter both coordinates within their strata.
struct Sequence {
    U32 sample, count, key;
    HD Pair pair(U32 dimension) const {
        U32 h = hash32(key + 0x9e3779b9u*dimension);
        U32 mask = count-1, j = sample;
        if ((mask & count) == 0) {
            j = (j * (h | 1u) + (h>>16)) & mask;
            j ^= j >> 4;
            j = (j * ((h>>8)|1u) + (h>>24)) & mask;
            j ^= j >> 2;
        } else {
            j = (sample + (h % count)) % count;
        }
        float u = (float(j) + unitFloat(hash32(j+h+0x5227eac7u))) / float(count);
        float v = unitFloat(reverseBits(j) ^ hash32(h));
        return {fminf(u,0x1.fffffep-1f),v};
    }
};

HD V about(V n, float z, float r, float turns) {
    // A branch-free orthogonal basis, including near the two poles.
    float sign = copysignf(1.f,n.z);
    float a = -1.f/(sign + n.z), b = n.x*n.y*a;
    V x{1.f + sign*n.x*n.x*a, sign*b, -sign*n.x};
    V y{b, sign+n.y*n.y*a, -n.y};
    float si, co;
#ifdef __CUDA_ARCH__
    __sincosf(turns*(2*PI),&si,&co);
#else
    si = sinf(turns*(2*PI)); co = cosf(turns*(2*PI));
#endif
    return n*z + x*(r*co) + y*(r*si);
}
HD V overCosine(V n, Pair u) {
    return about(n,sqrtf(1-u.u),sqrtf(u.u),u.v);
}
HD V overSun(V n, float cosRadius, Pair u) {
    float z = 1.f - u.u*(1.f-cosRadius);
    return about(n,z,sqrtf(fmaxf(0,1.f-z*z)),u.v);
}
HD float skyRadiance(const TraceOptions& cfg, V d) {
    return cfg.horizon + fabsf(d.y) * ((d.y>0 ? cfg.zenith : cfg.nadir)-cfg.horizon);
}

// A two-sided Lambertian area light is sampled by both the explicit light
// connection and the cosine path. With one sample of each strategy, balance
// MIS reduces both weights in this integrator to p_cos/(p_cos + p_light).
HD float lampWeight(float cosIn, float cosOut, float r2, float areaDensity) {
    float geometry = cosIn * cosOut;
    return geometry / (geometry + PI*areaDensity*r2);
}
// Spatial light proposals use projected solid angle as an approximation.
// They affect variance only. Both strategies evaluate the same density,
// and the final connection tests exact orientation, distance and visibility.
HD float localWeight(const LightNode& node, V p, V n) {
    V d = node.center-p;
    V reach = vmax(absolute(d)-node.halfWidth,{});
    float r2 = dot(reach,reach) + .025f*dot(node.halfWidth,node.halfWidth) + 1e-10f;
    float projection = dot(d,n)+dot(node.halfWidth,absolute(n));
    float angular = fminf(1.f,fmaxf(.002f,projection/sqrtf(r2)));
    return node.power*angular/r2;
}
HD float branchProbability(const LightNode* nodes, int left, V p, V n) {
    float a=localWeight(nodes[left],p,n), b=localWeight(nodes[left+1],p,n);
    return fminf(.999755859375f,fmaxf(.000244140625f,a/(a+b)));
}
HD float reverseLampPdf(const Scene& scene, const Material& mat, int face, V p, V n) {
    if (scene.lightTree==nullptr) return mat.lampPdf;
    int index=scene.lightLeaves[face];
    float prob=1;
    while(index>0){
        int parent=(index-1)/2, left=2*parent+1;
        float q=branchProbability(scene.lightTree,left,p,n);
        prob*=index==left ? q : (1.f-q);
        index=parent;
    }
    return prob/mat.area;
}
template<class Query>
HD V directLamp(const Scene& scene, const Query& query, V p, V n, Pair uv) {
    int selected;
    float pdf;
    if (scene.lightTree) {
        int index=0;
        float prob=1;
        while (scene.lightTree[index].face<0) {
            int left=2*index+1;
            float q=branchProbability(scene.lightTree,left,p,n);
            bool takeLeft=uv.u<q;
            index=takeLeft?left:left+1;
            float part=takeLeft?q:1.f-q;
            uv.u=(uv.u-(takeLeft?0.f:q))/part;
            prob*=part;
        }
        selected=scene.lightTree[index].face;
        pdf=prob/scene.materials[selected].area;
    } else {
        int left=0, right=scene.nLamps-1;
        while (left<right) {
            int mid = (left+right)/2;
            if (uv.u < scene.lamps[mid].cdf) right=mid; else left=mid+1;
        }
        Lamp pick = scene.lamps[left];
        float start = left ? scene.lamps[left-1].cdf : 0;
        uv.u=(uv.u-start)/(pick.cdf-start);
        selected=pick.face;
        pdf=scene.materials[selected].lampPdf;
    }
    float s=sqrtf(fminf(1.f,fmaxf(0.f,uv.u)));
    const Triangle& face = scene.faces[selected];
    V delta = fromBarycentric(face,s*(1-uv.v),s*uv.v) - p;
    float r2 = dot(delta,delta);
    if (r2<1e-18f || dot(n,delta)<=0.f) return {};
    float r = sqrtf(r2);
    V d = delta*(1.f/r);
    const Material& mat = scene.materials[selected];
    float weight = lampWeight(dot(n,d),fabsf(dot(d,face.normal)),r2,pdf);
    if (weight <= 0 || query.blocked(p,d,r,selected)) return {};
    return mat.emission * weight;
}

// An aperture is only an importance sampler, never a shortcut through the
// wall. Both estimators test the complete ray to infinity. A cosine ray only
// shares its sky contribution if the portal strategy can generate it too.
HD bool usePortal(const TraceOptions& cfg, V p, V n, int depth) {
    if (cfg.xmin>=cfg.xmax || depth>cfg.portalDepth || p.z<=cfg.z+cfg.epsilon) return false;
    V extreme{n.x>0 ? cfg.xmax : cfg.xmin, n.y>0 ? cfg.ymax : cfg.ymin, cfg.z};
    return dot(n,extreme-p) > 0.f;
}
HD float portalWeight(const TraceOptions& cfg, V n, V d, float r2) {
    float a = (cfg.xmax-cfg.xmin)*(cfg.ymax-cfg.ymin);
    float f = fmaxf(0.f,dot(n,d)) * fabsf(d.z) * a;
    return f/(f+PI*r2);
}
HD float cosineSkyWeight(const TraceOptions& cfg, V p, V n, V d) {
    if (d.z >= 0.f) return 1.f;
    float r = (cfg.z-p.z)/d.z;
    V q = p+d*r;
    if (q.x<cfg.xmin || q.x>cfg.xmax || q.y<cfg.ymin || q.y>cfg.ymax) return 1.f;
    return portalWeight(cfg,n,d,r*r);
}
template<class Query>
HD float portalSky(const Query& query, const TraceOptions& cfg, V p, V n, Pair uv) {
    V q{cfg.xmin+(cfg.xmax-cfg.xmin)*uv.u, cfg.ymin+(cfg.ymax-cfg.ymin)*uv.v, cfg.z};
    V delta=q-p;
    if (dot(delta,n)<=0.f) return 0.f;
    float r2=dot(delta,delta);
    V d=delta*(1.f/sqrtf(r2));
    return query.blocked(p,d,FAR) ? 0.f : skyRadiance(cfg,d)*portalWeight(cfg,n,d,r2);
}

#include "drape.h"

// Output is the white Lambertian response in scene-linear units. Never bake
// incident direct sunlight on the primary point, which casts live shadows.
template<int Suns,class Query>
HD void integrate(const Scene& scene, const Query& query, const TraceOptions& cfg,
                  Sample point, Sequence seq, Output<Suns>& result) {
    if constexpr (Suns==4) {
        if (cfg.flax==-2.f) {
            trackPanels(scene,query,cfg,point,seq,result);
            return;
        }
    }
    V n = point.normal;
    V p = lifted(point.position,n,cfg.epsilon);
    V beta{1,1,1};
    float through=1.f;
    for (int depth=0;; ++depth) {
        bool needLamp = scene.nLamps > 0 && (depth>0 || !cfg.indirectLamps);
        if (needLamp) {
            V e = directLamp(scene,query,p,n,seq.pair(depth*3+1));
            result.values[LAMP] = result.values[LAMP] + beta*e;
        }
        bool portal = usePortal(cfg,p,n,depth);
        if (portal) {
            float sky = portalSky(query,cfg,p,n,seq.pair(1024+depth));
            result.values[SKY] = result.values[SKY] + beta*sky;
        }
        V dir = overCosine(n,seq.pair(depth*3));
        Hit hit = query.closest(p,dir);
        if (cfg.flax>=0.f)
            panelResponse(query,cfg,p,dir,hit.face<0 ? FAR : hit.t,beta,
                          seq.pair(2048+depth),through,result);
        if (hit.face<0) {
            float w = portal ? cosineSkyWeight(cfg,p,n,dir) : 1.f;
            result.values[SKY] = result.values[SKY] + beta*(skyRadiance(cfg,dir)*w);
            return;
        }
        const Material& mat = scene.materials[hit.face];
        const Triangle& face = scene.faces[hit.face];
        float cosine = dot(face.normal,dir);
        if (needLamp && mat.lampPdf > 0.f) {
            float pdf = reverseLampPdf(scene,mat,hit.face,p,n);
            float w = lampWeight(dot(n,dir),fabsf(cosine),hit.t*hit.t,pdf);
            result.values[LAMP] = result.values[LAMP] + beta * mat.emission * w;
        }
        if (depth==cfg.bounces) return;
        // Cosine-weighted continuation exactly cancels the Lambertian factor.
        beta = beta * mat.reflectance;
        if (max3(beta)<=0.f) return;
        n = cosine>0 ? -face.normal : face.normal;
        p = lifted(fromBarycentric(face,hit.u,hit.v),n,cfg.epsilon);
        Pair disk = seq.pair(depth*3+2);
        for (int s=0; s<Suns; s++) {
            V toSun = overSun(cfg.suns[s],cfg.cosRadius,disk);
            float cosIn = dot(n,toSun);
            if (cosIn>0 && !query.blocked(p,toSun,FAR)) {
                // Normalize integrated direct irradiance at normal incidence to 1.
                float irradiance = cosIn * (2.f/(1.f+cfg.cosRadius));
                int j = sunIndex(s);
                V weight=beta;
                if (cfg.flax>=0.f) {
                    weight=weight*through;
                    V q;
                    if (crossSheer(p,toSun,FAR,cfg.flax,q)) weight=weight*lookThrough(q,toSun,false,cfg.flax).clear;
                }
                result.values[j] = result.values[j] + weight * (irradiance*INV_PI);
            }
        }
    }
}
