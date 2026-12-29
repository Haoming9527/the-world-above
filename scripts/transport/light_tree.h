#pragma once
#include "transport.h"
#include <algorithm>
#include <vector>

namespace bake {
// A complete implicit binary tree lets reverse MIS walk from a hit triangle
// to the root without pointers or a second traversal from the receiver.
// Each node stores a conservative box and the integrated source power.
struct LightTree {
    std::vector<LightNode> nodes;
    std::vector<int> leaves;
    struct Entry { int face; V lo, hi; float power; };

    void construct(Entry* entries, int count, int index) {
        V lo=entries[0].lo, hi=entries[0].hi;
        V a=lo+hi, b=a;
        double power=0;
        for(int i=0;i<count;i++){
            const auto& e=entries[i];
            lo=vmin(lo,e.lo); hi=vmax(hi,e.hi);
            a=vmin(a,e.lo+e.hi); b=vmax(b,e.lo+e.hi);
            power+=e.power;
        }
        int face=count==1?entries[0].face:-1;
        nodes[index]={(lo+hi)*.5f,float(power),(hi-lo)*.5f,face};
        if (face>=0) { leaves[face]=index; return; }
        V span=b-a;
        int axis=span.x>span.y?0:1;
        if(span.z>component(span,axis)) axis=2;
        const int mid=count/2;
        auto compare=[=](const Entry& x,const Entry& y){
            float u=component(x.lo+x.hi,axis),v=component(y.lo+y.hi,axis);
            return u==v ? x.face<y.face : u<v;
        };
        std::nth_element(entries,entries+mid,entries+count,compare);
        construct(entries,mid,2*index+1);
        construct(entries+mid,count-mid,2*index+2);
    }

    void build(const std::vector<Triangle>& faces, const std::vector<Material>& mats,
               const std::vector<Lamp>& lamps) {
        if(lamps.empty()) return;
        std::vector<Entry> entries;
        entries.reserve(lamps.size());
        for(const auto& source:lamps){
            int i=source.face;
            const Triangle& t=faces[i];
            const Material& m=mats[i];
            entries.push_back({i,vmin(t.a,vmin(t.b,t.c)),vmax(t.a,vmax(t.b,t.c)),
                               m.area*importance(m.emission)});
        }
        std::size_t capacity=1;
        while(capacity<lamps.size())capacity*=2;
        nodes.resize(2*capacity-1);
        leaves.resize(faces.size(),-1);
        construct(entries.data(),int(entries.size()),0);
    }
};
} // namespace bake
