#pragma once
#include "transport.h"
#include "light_tree.h"
#include <algorithm>
#include <stdexcept>
#include <vector>

namespace bake {
struct Bounds {
    V lo{FAR, FAR, FAR}, hi{-FAR,-FAR,-FAR};
    void add(V p) { lo = vmin(lo, p); hi = vmax(hi, p); }
    void add(const Bounds& b) { lo = vmin(lo,b.lo); hi = vmax(hi,b.hi); }
    float halfArea() const {
        V d = hi - lo;
        return d.x*d.y + d.y*d.z + d.z*d.x;
    }
};
struct Primitive {
    Triangle tri;
    Material mat;
    Bounds bounds;
    V center;
};
struct Bin {
    Bounds bounds;
    int count = 0;
    void merge(const Bin& right) {
        bounds.add(right.bounds);
        count += right.count;
    }
    float cost() const { return count == 0 ? 0.f : bounds.halfArea()*count; }
};
struct Geometry {
    std::vector<Triangle> faces;
    std::vector<Material> materials;
    std::vector<Lamp> lamps;
    LightTree lights;
    std::vector<Node> nodes;
    int maxDepth = 0;

    // Binned surface-area cost over all centroid axes. Each interior node
    // links to a contiguous child pair, and each leaf to contiguous triangles.
    void split(std::vector<Primitive>& p, int first, int last, int id, int depth) {
        maxDepth = std::max(maxDepth,depth);
        Bounds all, centers;
        for (int i=first; i<last; i++) {
            all.add(p[i].bounds);
            centers.add(p[i].center);
        }
        auto pad = vmax(vmax(absolute(all.hi),absolute(all.lo)), {1,1,1}) * (6.f * 0x1p-23f);
        nodes[id] = {all.lo-pad, first, all.hi+pad, last-first};
        if (last-first <= 2 || depth == MAX_DEPTH) return;

        constexpr int K = 16;
        float best = (last-first-1)*all.halfArea();
        int bestAxis = -1, boundary = -1;
        float gain = 0;
        for (int a=0; a<3; ++a) {
            float low = component(centers.lo,a);
            float extent = component(centers.hi,a)-low;
            if (extent <= 1e-10f) continue;
            float f = K/extent;
            Bin buckets[K]{};
            for (int i=first; i<last; ++i) {
                int k = std::min(int((component(p[i].center,a)-low)*f), K-1);
                buckets[k].count++;
                buckets[k].bounds.add(p[i].bounds);
            }
            float left[K]{};
            Bin l, r;
            for (int k=0; k<K; ++k) { l.merge(buckets[k]); left[k] = l.cost(); }
            for (int k=K-1; k>0; --k) {
                r.merge(buckets[k]);
                float cost = left[k-1] + r.cost();
                if (r.count > 0 && r.count < last-first && cost < best) {
                    best = cost; bestAxis = a; boundary = k; gain = f;
                }
            }
        }
        int mid = first;
        if (bestAxis >= 0) {
            float low = component(centers.lo,bestAxis);
            auto before = [=](const Primitive& e) {
                return int((component(e.center,bestAxis)-low)*gain) < boundary;
            };
            mid = int(std::partition(p.begin()+first,p.begin()+last,before)-p.begin());
        }
        if (mid == first || mid == last) {
            if (last-first <= 8) return;
            // Bound work per leaf even for many overlapping triangles.
            mid = first + (last-first)/2;
        }
        int child = int(nodes.size());
        nodes[id].child = child;
        nodes[id].count = 0;
        nodes.resize(child+2);
        split(p,first,mid,child,depth+1);
        split(p,mid,last,child+1,depth+1);
    }

    explicit Geometry(const std::vector<InputFace>& input, bool softwareBVH=true) {
        std::vector<Primitive> p;
        p.reserve(input.size());
        double total = 0;
        for (const auto &in : input) {
            V n = cross(in.b-in.a,in.c-in.a);
            float twice = sqrtf(dot(n,n));
            if (!(twice > 1e-15f)) continue; // Strip degenerate seam triangles
            float area = 0.5f * twice;
            total += double(area) * importance(in.emission);
            Triangle tri{in.a,in.b,in.c, n*(1.f/twice)};
            Material mat{in.reflectance, 0, in.emission, area};
            Bounds bbox;
            bbox.add(in.a); bbox.add(in.b); bbox.add(in.c);
            p.push_back({tri,mat,bbox,(bbox.lo+bbox.hi)*0.5f});
        }
        if (softwareBVH && !p.empty()) {
            nodes.reserve(p.size());
            nodes.resize(1);
            split(p,0,int(p.size()),0,0);
        }
        faces.reserve(p.size()); materials.reserve(p.size());
        double cdf = 0;
        for (auto& e : p) {
            if (float power = importance(e.mat.emission); power > 0) {
                cdf += double(e.mat.area)*power;
                lamps.push_back({int(faces.size()),float(cdf/total)});
                e.mat.lampPdf = float(power/total); // density with respect to area
            }
            faces.push_back(e.tri);
            materials.push_back(e.mat);
        }
        if (!lamps.empty()) lamps.back().cdf = 1;
    }

    Scene scene() const {
        return {faces.empty()?nullptr:faces.data(),materials.data(),
                nodes.empty()?nullptr:nodes.data(),lamps.data(),int(lamps.size()),
                lights.nodes.empty()?nullptr:lights.nodes.data(),lights.leaves.data()};
    }
};
} // namespace bake
