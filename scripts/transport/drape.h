#pragma once
#include "transport.h"

// Room-relative metres. Collapse the folded panel onto its mean surface for
// path intersections. A fit of the projected radiance preserves the short
// paths between folds. See scripts/light/linen/meter.mjs.
HD float easing(float a, float b, float x) {
    float t=fminf(1.f,fmaxf(0.f,(x-a)/(b-a)));
    return t*t*(3.f-2.f*t);
}
HD float sheerWidth(float x,float fold) {
    return (3.933f-(x<0 ? 1.37f : 1.62f))*(1.f-.61f*fold);
}
HD float sheerEdge(float x,float y,float fold) {
    bool east=x>=0.f;
    float hem=1.f-easing(-.04f,.175f,y);
    float low=1.f-easing(.02f,.60f,y);
    float mid=1.f-easing(.74f,1.59f,y);
    float hi=1.f-easing(1.48f,2.96f,y);
    float freeEdge=.4f*mid+.6f*hi;
    float reach=east ? -.023f*hem+.039f*low+.023f*mid+.036f*hi :
                       -.070f*hem-.033f*low+.046f*mid+.038f*hi;
    return 3.933f-sheerWidth(x,fold)-reach-fold*(.041f*hem+.020f*freeEdge);
}
HD bool crossSheer(V p,V d,float limit,float fold,V& q) {
    float rate=d.z+.019f*d.y;
    if (fabsf(rate)<1.e-6f) return false;
    float t=-(p.z+3.459f+.019f*p.y)/rate;
    if (t<=0.f || t>=limit) return false;
    q=p+d*t;
    return q.y>=.004f && q.y<2.908f && fabsf(q.x)<3.83f &&
           fabsf(q.x)>sheerEdge(q.x,q.y,fold);
}
#include "flax.inc"

struct Panel {
    V scatter;
    float clear;
};
HD Panel yarn(U32 p) {
    float k=.4f/255.f;
    V c=V{float(p&255u),float((p>>8)&255u),float((p>>16)&255u)}*k;
    float t=float(p>>24)*k;
    return {c*c,t*t};
}
HD Panel blend(Panel a,Panel b,float t) {
    return {a.scatter+(b.scatter-a.scatter)*t,a.clear+(b.clear-a.clear)*t};
}
HD Panel layer(int start,float u,float v) {
    auto n=panelLight+start;
    return blend(blend(yarn(n[0]),yarn(n[1]),u),blend(yarn(n[17]),yarn(n[18]),u),v);
}
HD Panel lookThrough(V q,V d,bool high,float fold) {
    float x=8.f+(18.f/PI)*atan2f(d.x,fabsf(d.z));
    float y=8.f+(18.f/PI)*asinf(fmaxf(-1.f,fminf(1.f,d.y)));
    x=fminf(16.f,fmaxf(0.f,x));
    y=fminf(16.f,fmaxf(0.f,y));
    int i=int(fminf(15.f,x)),j=int(fminf(15.f,y));
    int row=(q.x>0.f ? 4 : 0)+(high ? 2 : 0)+(d.z>0.f ? 1 : 0);
    int off=(3*17*17)*row+j*17+i;
    float u=x-i,v=y-j;
    if (fold==0.f) return layer(off,u,v);
    if (fold==1.f) return layer(off+2*17*17,u,v);
    Panel h=layer(off+17*17,u,v);
    if (fold==.5f) return h;
    Panel a=layer(off,u,v),b=layer(off+2*17*17,u,v);
    Panel ab=blend(a,b,fold),mean=blend(a,b,.5f);
    float c=4.f*fold*(1.f-fold);
    return {vmax({},ab.scatter+(h.scatter-mean.scatter)*c),fmaxf(0.f,ab.clear+(h.clear-mean.clear)*c)};
}

template<int Suns,class Query>
HD void panelResponse(const Query& query,const TraceOptions& cfg,V p,V dir,
                      float limit,V beta,Pair disk,float& through,Output<Suns>& result) {
    V q;
    if (!crossSheer(p,dir,limit,cfg.flax,q)) return;
    Panel low=lookThrough(q,dir,false,cfg.flax);
    for(int s=0;s<Suns;++s){
        V light=overSun(cfg.suns[s],cfg.cosRadius,disk);
        // The two front daylight samples. Neither the axial noon ray nor
        // the opposite collector illuminates the face behind the wall.
        if (light.z>=-.08f || query.blocked(q,light,FAR)) continue;
        V radiance=light.y<.3f ? low.scatter : lookThrough(q,dir,true,cfg.flax).scatter;
        int j=sunIndex(s);
        result.values[j]=result.values[j]+beta*through*radiance;
    }
    through*=low.clear;
}

// Two morning suns at three fold settings fit in the six RGB slots of the
// four-sun output. Geometry, cosine draws and visibility rays are shared, but
// each fold remembers its own transmission throughout the path.
template<class Query>
HD void trackPanels(const Scene& scene,const Query& query,const TraceOptions& cfg,
                    Sample point,Sequence seq,Output<4>& result) {
    V n=point.normal;
    V p=lifted(point.position,n,cfg.epsilon);
    V beta{1,1,1};
    float through[3]={1.f,1.f,1.f};
    for(int depth=0;;++depth) {
        V dir=overCosine(n,seq.pair(depth*3));
        Hit hit=query.closest(p,dir);
        V q;
        if (crossSheer(p,dir,hit.face<0 ? FAR : hit.t,0.f,q)) {
            Pair disk=seq.pair(2048+depth);
            bool clear[2];
            for(int s=0;s<2;++s) {
                V toLight=overSun(cfg.suns[s],cfg.cosRadius,disk);
                clear[s]=!query.blocked(q,toLight,FAR);
            }
            for(int k=0;k<3;k++){
                float g=k*.5f;
                if (fabsf(q.x)<=sheerEdge(q.x,q.y,g)) continue;
                Panel low=lookThrough(q,dir,false,g);
                if (clear[0])
                    result.values[k*2]=result.values[k*2]+beta*through[k]*low.scatter;
                if (clear[1])
                    result.values[k*2+1]=result.values[k*2+1]+beta*through[k]*lookThrough(q,dir,true,g).scatter;
                through[k]*=low.clear;
            }
        }
        if (hit.face<0 || depth==cfg.bounces) return;
        const Triangle& face=scene.faces[hit.face];
        beta=beta*scene.materials[hit.face].reflectance;
        if (max3(beta)<=0.f) return;
        n=dot(face.normal,dir)>0.f ? -face.normal : face.normal;
        p=lifted(fromBarycentric(face,hit.u,hit.v),n,cfg.epsilon);
        Pair disk=seq.pair(depth*3+2);
        for(int s=0;s<2;s++){
            V toSun=overSun(cfg.suns[s],cfg.cosRadius,disk);
            float cosIn=dot(n,toSun);
            if (cosIn<=0.f || query.blocked(p,toSun,FAR)) continue;
            float irradiance=cosIn*(2.f/(1.f+cfg.cosRadius));
            bool mayCross=crossSheer(p,toSun,FAR,0.f,q);
            for(int k=0;k<3;k++){
                float g=k*.5f;
                V weight=beta*through[k];
                if (mayCross && fabsf(q.x)>sheerEdge(q.x,q.y,g))
                    weight=weight*lookThrough(q,toSun,false,g).clear;
                int j=k*2+s;
                result.values[j]=result.values[j]+weight*(irradiance*INV_PI);
            }
        }
    }
}
