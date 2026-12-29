#pragma once
#include "transport.h"

// Along a given ray, every vertex uses exactly the same shear. Shared edges
// therefore agree even for grazing rays where an ordinary plane test leaks.
struct Ray {
    V p, inv, shear;
    int kz;
    HD static float reciprocal(float d) {
        return fabsf(d) < 1e-28f ? copysignf(1e28f,d) : 1.f/d;
    }
    HD V rotate(V v) const {
        return kz==2 ? v : (kz==1 ? V{v.z,v.x,v.y} : V{v.y,v.z,v.x});
    }
    HD Ray(V origin, V d) {
        p = origin;
        inv = {reciprocal(d.x),reciprocal(d.y),reciprocal(d.z)};
        V ad = absolute(d);
        kz = ad.z >= fmaxf(ad.x,ad.y) ? 2 : (ad.y>ad.x ? 1 : 0);
        V s = rotate(d);
        float q = component(inv,kz);
        shear = {-s.x*q, -s.y*q, q};
    }
    HD V project(V v) const {
        V a = rotate(v - p);
        return {a.x + a.z*shear.x, a.y + a.z*shear.y, a.z};
    }
    HD float distanceTo(const Node& box, float tMax) const {
        V a = (box.lo - p)*inv, b = (box.hi - p)*inv;
        float near = max3(vmin(a,b)), far = min3(vmax(a,b));
        return far >= fmaxf(near,0.f) && near < tMax ? near : FAR;
    }
    HD static float edge(V a, V b) {
#ifdef __CUDA_ARCH__
        return __fmul_rn(a.x,b.y) - __fmul_rn(a.y,b.x);
#else
        // Compile with -ffp-contract=off for antisymmetry on the CPU.
        return a.x*b.y - a.y*b.x;
#endif
    }
    HD bool hit(const Triangle& tri, int id, Hit& h) const {
        V a = project(tri.a), b = project(tri.b), c = project(tri.c);
        V e{edge(b,c), edge(c,a), edge(a,b)};
        if (min3(e)<0.f && max3(e)>0.f) return false;
        float det = e.x+e.y+e.z;
        if (det == 0.f) return false;
        float z = dot(e,{a.z,b.z,c.z}) * shear.z;
        if (det<0.f ? z>=0 || z<=det*h.t : z<=0 || z>=det*h.t) return false;
        float invDet = 1.f/det;
        h = {z*invDet, id, e.y*invDet, e.z*invDet};
        return true;
    }
};

struct SoftwareQuery {
    const Triangle* faces;
    const Node* nodes;

    template<bool Any> HD Hit trace(V origin,V dir,float limit, int except=-1) const {
        Hit h{limit,-1,0,0};
        if (!nodes) return h;
        Ray ray(origin,dir);
        int stack[MAX_DEPTH], sp = 0;
        int current = 0;
        for (;;) {
            const Node& b = nodes[current];
            if (b.count != 0) {
                for (int i=b.child; i<b.child+b.count; ++i) {
                    if (i!=except && ray.hit(faces[i],i,h) && Any) return h;
                }
            } else {
                int l = b.child, r = b.child+1;
                float dl = ray.distanceTo(nodes[l],h.t), dr = ray.distanceTo(nodes[r],h.t);
                if (dl < FAR || dr < FAR) {
                    if (dl < FAR && dr < FAR) stack[sp++] = dl < dr ? r : l;
                    current = dl < dr ? l : r;
                    continue;
                }
            }
            if (sp == 0) return h;
            current = stack[--sp];
        }
    }
    HD Hit closest(V p, V d) const { return trace<false>(p,d,FAR); }
    HD bool blocked(V p, V d, float limit, int target=-1) const {
        return trace<true>(p,d,limit,target).face >= 0;
    }
};
