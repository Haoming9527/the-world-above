// Offline cosine-weighted path tracer for one municipal pavilion type.
// Inputs are the actual tangent-space boxes and cylindrical stock. The
// result separates sky, diffusely reflected light and the opal luminaire.
// Build with an ordinary C++17 compiler, see pavilion.py.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <limits>
#include <numeric>
#include <utility>
#include <vector>
using std::min;
using std::max;
using std::vector;
constexpr float Pi=3.14159265358979323846f;
constexpr float inf=1.e8f;

struct Vec {
    float x=0,y=0,z=0;
    float& operator[](int k){return k==0?x:k==1?y:z;}
    float operator[](int k)const{return k==0?x:k==1?y:z;}
    Vec operator+(Vec p)const{return {x+p.x,y+p.y,z+p.z};}
    Vec operator-(Vec p)const{return {x-p.x,y-p.y,z-p.z};}
    Vec operator*(float s)const{return {x*s,y*s,z*s};}
};
inline Vec absV(Vec p){return {std::abs(p.x),std::abs(p.y),std::abs(p.z)};}
inline Vec scale(Vec a,Vec b){return {a.x*b.x,a.y*b.y,a.z*b.z};}
inline float dot(Vec a,Vec b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline Vec cross(Vec a,Vec b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline Vec unit(Vec a){return a*(1.f/std::sqrt(max(1.e-16f,dot(a,a))));}
inline float lum(Vec a){return dot(a,{.2126f,.7152f,.0722f});}
inline Vec minV(Vec a,Vec b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
inline Vec maxV(Vec a,Vec b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
inline float inverse(float x){return std::abs(x)<1.e-9f?std::copysign(1.e9f,x):1.f/x;}
inline Vec inverse(Vec v){return {inverse(v.x),inverse(v.y),inverse(v.z)};}
inline float greatest(Vec v){return max(v.x,max(v.y,v.z));}
inline float smallest(Vec v){return min(v.x,min(v.y,v.z));}

struct Seed {
    uint32_t x;
    uint32_t next(){
        uint32_t t=x+=0x9e3779b9;
        t=(t^(t>>16))*0x21f0aaad;
        t=(t^(t>>15))*0x735a2d97;
        return t^(t>>15);
    }
    float sample(){return (next()>>8)*(1.f/16777216.f);}
};

struct Body {
    Vec p,a,q,half;
    float w,reflect;
    bool tube,opal;
    int bin[3],axis[3],x,y;
    Vec direct(Vec v)const{return v+cross(q,cross(q,v)+v*w)*2.f;}
    Vec inverseRotation(Vec v)const{return v+cross(q,cross(q,v)-v*w)*2.f;}
};
struct Hit {int id=-1; float t=inf; Vec n;};
struct Piece {Vec lo,hi;int left=-1,right=-1,first,last;};
struct Survey {
    vector<Body> models;
    vector<Piece> nodes;
    vector<int> ids;
    int make(int lo,int hi){
        int id=int(nodes.size());
        nodes.emplace_back();
        Piece b;b.first=lo;b.last=hi;
        b.lo={inf,inf,inf}; b.hi={-inf,-inf,-inf};
        for(int j=lo;j<hi;j++){
            const auto& m=models[ids[j]];
            Vec size;
            for(int ax=0;ax<3;ax++){Vec v;v[ax]=m.half[ax];size=size+absV(m.direct(v));}
            b.lo=minV(b.lo,m.p-size);b.hi=maxV(b.hi,m.p+size);
        }
        if(hi-lo>4){
            Vec d=b.hi-b.lo;
            int axis=d.x>d.z?0:2;if(d.y>d[axis])axis=1;
            int mid=(lo+hi)/2;
            std::nth_element(ids.begin()+lo,ids.begin()+mid,ids.begin()+hi,
                [&](int a,int b){return models[a].p[axis]<models[b].p[axis];});
            b.left=make(lo,mid);b.right=make(mid,hi);
        }
        nodes[id]=b;
        return id;
    }
    void build(){
        ids.resize(models.size());
        std::iota(ids.begin(),ids.end(),0);make(0,int(ids.size()));
    }
    void trace(Vec p,Vec d,Vec inv,int bin,int omit,Hit& hit)const{
        const Piece& b=nodes[bin];
        Vec lo=scale(b.lo-p,inv),hi=scale(b.hi-p,inv);
        if(max(0.f,greatest(minV(lo,hi)))>min(hit.t,smallest(maxV(lo,hi))))return;
        if(b.left>=0){
            trace(p,d,inv,b.left,omit,hit);
            trace(p,d,inv,b.right,omit,hit);
            return;
        }
        for(int i=b.first;i<b.last;i++){
            int id=ids[i];if(id==omit)continue;
            const Body& m=models[id];
            Vec o=m.inverseRotation(p-m.p),r=m.inverseRotation(d),ri=inverse(r);
            Vec v=scale(m.half*(-1.f)-o,ri),w=scale(m.half-o,ri);
            Vec near=minV(v,w),far=maxV(v,w);
            float t=greatest(near),end=smallest(far);
            if(t>end||t>hit.t||end<=.00015f)continue;
            Vec normal;
            if(m.tube){
                float A=r.x*r.x+r.z*r.z,B=o.x*r.x+o.z*r.z;
                float C=o.x*o.x+o.z*o.z-m.half.x*m.half.x;
                float delta=B*B-A*C;
                if(A<1.e-12f||delta<0)continue;
                float t0=(-B-std::sqrt(delta))/A,t1=(-B+std::sqrt(delta))/A;
                t=max(near.y,t0);end=min(far.y,t1);
                if(t>end||t>hit.t||end<=.00015f)continue;
                if(t==near.y)normal.y=r.y>0?-1.f:1.f;
                else normal=unit({o.x+r.x*t,0,o.z+r.z*t});
            }else{
                int axis=t==near.x?0:t==near.y?1:2;
                normal[axis]=r[axis]>0?-1.f:1.f;
            }
            if(t<.00015f)continue;
            hit={id,t,m.direct(normal)};
        }
    }
    Hit trace(Vec p,Vec d,int omit,float limit=inf)const{
        Hit h;h.t=limit;trace(p,d,inverse(d),0,omit,h);return h;
    }
};

struct Hemisphere {
    Vec n,u,v;
    explicit Hemisphere(Vec n):n(n){
        u=unit(cross(std::abs(n.y)<.933f?Vec{0,1,0}:Vec{1,0,0},n));
        v=cross(n,u);
    }
    Vec sample(float a,float r2)const{
        float r=std::sqrt(r2);
        return n*std::sqrt(1.f-r2)+(u*std::cos(a)+v*std::sin(a))*r;
    }
};

float lamp(const Survey& survey,Vec p,Vec normal,int owner,Seed& seed){
    if(p.y>2.35f)return 0.f;
    // Disk sample on the exposed face of the diffuser.
    float r=.132f*std::sqrt(seed.sample()),a=seed.sample()*2.f*Pi;
    Vec v=Vec{r*std::cos(a),2.253f,r*std::sin(a)}-p;
    float rr=max(.008f,dot(v,v)),dist=std::sqrt(rr);
    Vec d=v*(1.f/dist);
    float nl=dot(normal,d);
    if(nl<=0.f||d.y<=0.f)return 0.f;
    Hit h=survey.trace(p,d,owner,dist-.002f);
    if(h.id>=0&&!survey.models[h.id].opal)return 0.f;
    return .598f*nl*std::sqrt(d.y)/(rr+.033f);
}

Vec integrate(const Survey& scene,int item,Vec p,Vec n,int sampleCount,Seed& seed){
    Hemisphere hemi(n);Vec total;
    p=p+n*.0012f;
    const float turn=seed.sample()*2*Pi;
    for(int k=0;k<sampleCount;k++){
        Vec d=hemi.sample(turn+float(k)*2.39996323f,(k+seed.sample())/sampleCount);
        Vec o=p;
        int omit=item;
        float gain=1;
        total.z+=lamp(scene,p,n,omit,seed);
        // Three diffuse interactions plus the direct visibility sample.
        for(int bounce=0;bounce<4;bounce++){
            const float ground=(d.y<-.000001f)?max(0.f,-o.y/d.y):inf;
            Hit hit=scene.trace(o,d,omit,ground);
            if(hit.id<0){
                if(ground<inf){
                    Vec point=o+d*ground;
                    total.z+=gain*.192f*lamp(scene,point,{0,1,0},-1,seed);
                    total.y+=gain*.182f;
                }else if(bounce==0)total.x+=1.f;
                else total.y+=gain;
                break;
            }
            const auto& body=scene.models[hit.id];
            gain*=body.reflect;
            if(gain<.0019f)break;
            o=o+d*hit.t+hit.n*.0012f;
            total.z+=gain*lamp(scene,o,hit.n,hit.id,seed);
            omit=hit.id;
            d=Hemisphere(hit.n).sample(2*Pi*seed.sample(),seed.sample());
        }
    }
    return total*(1.f/sampleCount);
}

void page(const Survey& scene,int i,vector<Vec>& map,int width,int samples){
    const auto& b=scene.models[i];if(b.tube)return;
    int X=b.bin[0],Y=b.bin[1],Z=b.bin[2];
    // Each +/- pair occupies its own half of the rectangle. Repeat one
    // texel at the boundary for bilinear reconstruction without bleeding.
    for(int side=0;side<2;side++)for(int plane=0;plane<3;plane++){
        int x0=b.x+side*(X+Z+4)+(plane==0?X+2:0);
        int y0=b.y+(plane==1?Y+2:0);
        int axis=b.axis[plane];
        int u=plane==0?2:0,v=plane==1?2:1;
        int w=b.bin[u],h=b.bin[v];
        Vec n;n[axis]=side?-1.f:1.f;
        Vec N=b.direct(n);
        for(int y=0;y<h;y++)for(int x=0;x<w;x++){
            int index=x0+1+x+(y0+1+y)*width;
            Seed seed{(uint32_t(index)+12437u)*6287u};
            Vec local=n;
            local[b.axis[u]]=2.f*(x+.5f)/w-1;
            local[b.axis[v]]=2.f*(y+.5f)/h-1;
            Vec point=b.p+b.direct(scale(local,b.half));
            map[index]=integrate(scene,i,point,N,samples,seed);
        }
        for(int y=-1;y<=h;y++)for(int x=-1;x<=w;x++){
            if(x>=0&&x<w&&y>=0&&y<h)continue;
            int dx=max(0,min(w-1,x)),dy=max(0,min(h-1,y));
            map[x0+1+x+(y0+1+y)*width]=map[x0+1+dx+(y0+1+dy)*width];
        }
    }
}

int main(int argc,char** argv){
    if(argc!=3||sizeof(Vec)!=12)return 2;
    std::ifstream files(argv[1]);
    int width,height,samples,count;
    files>>width>>height>>samples>>count;
    vector<Vec> map(width*height);
    for(int s=0;s<count;s++){
        Survey survey;
        int n;files>>n;
        survey.models.resize(n);
        for(auto& b:survey.models){
            files>>b.p.x>>b.p.y>>b.p.z>>b.q.x>>b.q.y>>b.q.z>>b.w;
            files>>b.half.x>>b.half.y>>b.half.z>>b.a.x>>b.a.y>>b.a.z>>b.tube>>b.opal;
            files>>b.x>>b.y>>b.bin[0]>>b.bin[1]>>b.bin[2]>>b.axis[0]>>b.axis[1]>>b.axis[2];
            if(!files)return 3;
            b.half=b.half*.5f;b.reflect=lum(b.a);
        }
        survey.build();
        #pragma omp parallel for schedule(dynamic,1)
        for(int i=0;i<n;i++)page(survey,i,map,width,samples);
    }
    std::ofstream out(argv[2],std::ios::binary);
    out.write(reinterpret_cast<const char*>(map.data()),map.size()*sizeof(Vec));
    return out?0:4;
}

