// White irradiance transfer from the street and concealed linear lights.
// Uses the apartment baker's watertight triangle intersector and SAH BVH.
#include "../transport/bvh.h"
#include "../transport/intersect.h"
#include <fstream>
#include <iostream>
#include <vector>
#include <algorithm>
#include <stdexcept>

struct Source { V p; float width, power; };
struct Tri { unsigned a,b,c; };
struct Tone { uint16_t r,g,b; };
struct Pair { uint8_t day,lamp; };

template<class T> std::vector<T> read(std::istream &in,int count){
    std::vector<T> v(count);
    if(!in.read(reinterpret_cast<char*>(v.data()),sizeof(T)*count))
        throw std::runtime_error("truncated bake request");
    return v;
}

V cosine(V n,float a,float b) {
    V t=unitVector(cross(n,fabsf(n.y)>.935f?V{1,0,0}:V{0,1,0}));
    V u=cross(n,t);
    float r=sqrtf(a),s=2*PI*b;
    return t*(r*cosf(s))+u*(r*sinf(s))+n*sqrtf(1-a);
}
float frac(float a){return a-floorf(a);}

int main(int argc,char** argv) {
    if(argc!=4){std::cerr<<"light <scene> <output> <samples>\n";return 1;}
    std::ifstream in(argv[1],std::ios::binary);
    auto sizes=read<int>(in,3);
    int n=sizes[0],nf=sizes[1],nl=sizes[2],spp=std::max(1,atoi(argv[3]));
    auto vertices=read<V>(in,n);
    auto normals=read<V>(in,n);
    auto tint=read<Tone>(in,n);
    auto tri=read<Tri>(in,nf);
    auto strips=read<Source>(in,nl);
    std::vector<Pair> transfer(n);
    std::vector<InputFace> data;
    data.reserve(nf);
    for(const Tri &f:tri) {
        auto rgb=tint[f.a];
        V dye={rgb.r/65535.f,rgb.g/65535.f,rgb.b/65535.f};
        data.push_back({vertices[f.a],vertices[f.b],vertices[f.c],dye,{}});
    }
    // A shared corner of two touching boards can lie on the wrong
    // side of the adjoining face numerically. Evaluate the centre of
    // its local surface patch, staying in the tangent plane and within
    // 1.5 mm of that corner on planar faces. Keep the occluding triangles unmodified.
    std::vector<V> patches(n);
    std::vector<int> degree(n);
    for(const Tri &f:tri){
        if(dot(normals[f.a],normals[f.b])<.9999f||dot(normals[f.a],normals[f.c])<.9999f)continue;
        const V sum=vertices[f.a]+vertices[f.b]+vertices[f.c];
        for(auto i:{f.a,f.b,f.c}){
            patches[i]=patches[i]+sum-vertices[i]*3.f;
            degree[i]+=2;
        }
    }
    const bake::Geometry scene(data);
    const SoftwareQuery q{scene.faces.data(),scene.nodes.data()};
    // Importance sample each strip by its subtended angular length.
    // In the transformed variable the squared distance term cancels.
    auto lamps=[&](V p,V n,int steps,float u,float v){
        float out=0;
        for(const auto &s:strips) {
            bool upright=s.width<0;
            float sign=std::copysign(1.f,s.p.x);
            float width=fabsf(s.width);
            V a=s.p-p;
            if(upright)a={a.y,sign*a.x,a.z};
            a.y-=.0022f;
            if(a.y<=0)continue;
            a.z+=.024f*(v-.5f);
            float d=std::max(.019f,sqrtf(a.y*a.y+a.z*a.z));
            float lo=atanf((a.x-.5f*width)/d),hi=atanf((a.x+.5f*width)/d);
            float sum=0;
            for(int i=0;i<steps;i++){
                V r{d*tanf(lo+(hi-lo)*((i+u)/steps)),a.y,a.z};
                if(upright)r={sign*r.y,r.x,r.z};
                float len=sqrtf(dot(r,r));
                V dir=r*(1.f/len);
                float c=dot(n,dir);
                if(c>0&&!q.blocked(p,dir,len-.00007f))sum+=(upright?sign*dir.x:dir.y)*c;
            }
            out+=sum*(hi-lo)*s.power/(d*steps);
        }
        return out;
    };
    // Diffuse view through laminated low-iron glass. Across the lane the
    // facing block obscures the hemisphere below the sky aperture.
    auto sky=[](V d) {
        if(d.z<=0)return 0.f;
        return .9f*(.465f+.347f*d.y);
    };
    auto code=[](float f)->uint8_t {
        if(!std::isfinite(f)||f<0)std::abort();
        return uint8_t(std::lround(255*sqrtf(std::min(1.f,f))));
    };
    #pragma omp parallel for schedule(dynamic,64)
    for(int i=0;i<n;i++){
        V N=normals[i];
        V area=patches[i]*(1.f/std::max(1,degree[i]));
        const V tangent=area-N*dot(area,N);
        float radius=std::min(.167f,.0015f/std::max(.00001f,sqrtf(dot(tangent,tangent))));
        V origin=lifted(vertices[i]+tangent*radius,N,.00012f);
        float a=0,b=0;
        for(int j=0;j<spp;j++) {
            V dir=cosine(N,(j+.5f)/spp,frac(.61803398875f*j));
            Hit h=q.closest(origin,dir);
            if(h.face<0){a+=sky(dir);continue;}
            const Triangle &t=scene.faces[h.face];
            V n=dot(dir,t.normal)>0?-t.normal:t.normal;
            V p=lifted(fromBarycentric(t,h.u,h.v),n,.00012f);
            float alb=std::min(.72f,importance(scene.materials[h.face].reflectance));
            if(alb<.027f)continue;
            b+=alb*lamps(p,n,1,frac((j+.5f)*.754877666f),frac(j*.3191724f));
            V r=cosine(n,frac((j+.3f)*.0433751f),frac(j*.569840291f));
            if(r.z>0&&!q.blocked(p,r,FAR))a+=alb*sky(r);
        }
        a/=spp;b/=spp;
        int k=std::max(6,(spp+3)/9);
        b+=.5f*lamps(origin,N,k,.25f,.21f)+.5f*lamps(origin,N,k,.75f,.79f);
        // Soft compression of the short throw strip component.
        transfer[i]={code(a),code(b/(1+b))};
    }
    std::ofstream out(argv[2],std::ios::binary);
    out.write(reinterpret_cast<char*>(transfer.data()),n*sizeof(Pair));
    if(!out)throw std::runtime_error("cannot write cabinet transfer");
}

