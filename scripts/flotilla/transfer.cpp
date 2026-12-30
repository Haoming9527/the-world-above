// Offline diffuse transfer for the vessel models, compiled by bake.mjs.
// Vertices use cosine-weighted directions with a repeatable phase and two
// diffuse interreflections. Laminated panels attenuate rays without acting
// as opaque barriers. The sky and water intensities are set at run time.
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;
constexpr float pi=3.141592653589793f;
struct V{
  float x,y,z;
  float operator[](int i)const{return i==0?x:(i==1?y:z);}
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(float t)const{return {x*t,y*t,z*t};}
  V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
};
V lo(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V hi(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V unit(V a){return a*(1.f/sqrtf(max(1.e-20f,dot(a,a))));}
struct Vertex {V p,n,albedo;};
struct Triangle {V p,ab,ac,n,mid,albedo;};
struct Bounds{
  V l{1.e6f,1.e6f,1.e6f},r{-1.e6f,-1.e6f,-1.e6f};
  void add(V p){l=lo(l,p);r=hi(r,p);}
};
struct Ray{V p,d,inv;};
struct Node{Bounds box;int first,last,left,right,axis;};
vector<Triangle> tris;
vector<Node> nodes;
int build(int first,int last){
  int id=nodes.size();
  nodes.push_back({});
  Bounds bounds,centroids;
  for(int i=first;i<last;i++){
    const auto&t=tris[i];bounds.add(t.p);bounds.add(t.p+t.ab);bounds.add(t.p+t.ac);centroids.add(t.mid);
  }
  V extent=centroids.r-centroids.l;
  int axis=extent.x>=extent.y&&extent.x>=extent.z?0:(extent.y>extent.z?1:2);
  int l=-1,r=-1;
  if(last-first>6){
    int mid=(first+last)/2;
    nth_element(tris.begin()+first,tris.begin()+mid,tris.begin()+last,
      [=](const Triangle&a,const Triangle&b){return a.mid[axis]<b.mid[axis];});
    l=build(first,mid);r=build(mid,last);
  }
  nodes[id]={bounds,first,last,l,r,axis};
  return id;
}
struct Hit{float t;int id;};
inline bool intersect(const Bounds& b,const Ray& r,float t){
  V a=(b.l-r.p)*r.inv,c=(b.r-r.p)*r.inv,x=lo(a,c),y=hi(a,c);
  return max(max(x.x,x.y),max(x.z,0.f))<=min(min(y.x,y.y),min(y.z,t));
}
void probe(int index,const Ray&r,Hit& hit){
  const Node& node=nodes[index];
  if(!intersect(node.box,r,hit.t))return;
  if(node.left<0){
    for(int i=node.first;i<node.last;i++){
      const auto&t=tris[i];
      V p=cross(r.d,t.ac);
      float det=dot(t.ab,p);
      if(fabsf(det)<1.e-11f)continue;
      float inv=1.f/det;
      V delta=r.p-t.p;
      float u=dot(delta,p)*inv;
      if(u<0||u>1)continue;
      V q=cross(delta,t.ab);
      float v=dot(r.d,q)*inv;
      if(v<0||u+v>1)continue;
      float d=dot(t.ac,q)*inv;
      if(d>.000204f&&d<hit.t)hit={d,i};
    }
  }else{
    bool rev=r.d[node.axis]<0;
    probe(rev?node.right:node.left,r,hit);
    probe(rev?node.left:node.right,r,hit);
  }
}
float random01(uint32_t&state){
  state=state*1664525U+1013904223U;
  uint32_t n=state;
  n^=n>>16;n*=0x7feb352dU;n^=n>>15;n*=0x846ca68bU;n^=n>>16;
  return float(n>>8)*(1.f/16777216.f);
}
V cosine(V normal,float area,float phi){
  V side=unit(cross(normal,fabsf(normal.y)>.856f?V{1,0,0}:V{0,1,0}));
  V up=cross(side,normal);
  return normal*sqrtf(1.f-area)+(side*cosf(phi)+up*sinf(phi))*sqrtf(area);
}
float sky(V d){return .154f+.846f*sqrtf(max(0.f,d.y));}
struct Transfer{float visibility;V bounce;};
Transfer trace(V p,V d,uint32_t &state){
  V weight{1,1,1};
  int diffuse=0;
  float transmission=1.f;
  for(int i=0;i<7;i++){
    const V inv=V{1.f/(d.x+1.e-17f),1.f/(d.y+1.e-17f),1.f/(d.z+1.e-17f)};
    Hit hit{32,-1};
    probe(0,{p,d,inv},hit);
    if(hit.id<0){
      float light=sky(d)*transmission;
      return diffuse==0?Transfer{light,{0,0,0}}:Transfer{0,weight*light};
    }
    auto&t=tris[hit.id];
    p=p+d*hit.t;
    if(t.albedo.x<0){
      p=p+d*.00068f;transmission*=-t.albedo.x;
      continue;
    }
    if(++diffuse>2)break;
    weight=weight*t.albedo;
    if(max(weight.x,max(weight.y,weight.z))<.005)break;
    V n=dot(t.n,d)>0?t.n*(-1.f):t.n;
    p=p+n*.000621f;
    float r=random01(state),t0=random01(state);
    d=cosine(n,r,t0*2*pi);
  }
  return {0,{0,0,0}};
}
uint8_t pack(float v){return uint8_t(roundf(clamp(v,0.f,1.f)*255));}
template<typename T>void read(T*data,size_t n){if(fread(data,sizeof(T),n,stdin)!=n)abort();}
int main(int argc,char**argv){
  const int samples=argc>1?atoi(argv[1]):128;
  uint32_t header[3];read(header,3);
  const int count=header[0];
  vector<Vertex> v(header[1]);read(v.data(),v.size());
  vector<array<uint32_t,3>> faces(header[2]);read(faces.data(),faces.size());
  for(auto f:faces){
    auto p=v[f[0]],q=v[f[1]],r=v[f[2]];
    V ab=q.p-p.p,ac=r.p-p.p,n=cross(ab,ac);
    if(dot(n,n)<1.e-16f||p.albedo.x==-2)continue;
    tris.push_back({p.p,ab,ac,unit(n),(p.p+q.p+r.p)*(1.f/3.f),p.albedo});
  }
  build(0,tris.size());
  vector<array<uint8_t,4>> data(count);
  #pragma omp parallel for schedule(dynamic,32)
  for(int i=0;i<count;i++){
    const auto&a=v[i];
    V n=unit(a.n);
    if(dot(n,n)<.91f)n={0,1,0};
    // Shared phase at welded edges and duplicate vertices.
    uint32_t state=uint32_t(roundf((a.p.x+16)*8192))*73856093U^
      uint32_t(roundf((a.p.y+4)*8192))*19349663U^uint32_t(roundf((a.p.z+5)*8192))*83492791U;
    float angle=2*pi*random01(state);
    float visible=0,potential=0;
    V bounced{};
    const int steps=a.albedo.x==-2?8:samples;
    for(int k=0;k<steps;k++){
      V d=cosine(n,(k+.5f)/steps,angle+2.3999632297286533f*k);
      potential+=sky(d);
      auto result=trace(a.p+n*.00114f,d,state);
      visible+=result.visibility;bounced=bounced+result.bounce;
    }
    float open=visible/max(.001f,potential);
    bounced=bounced*(1.f/steps);
    if(a.albedo.x==-2){open=.9f;bounced={0,0,0};}
    data[i]={pack(open),pack(bounced.x),pack(bounced.y),pack(bounced.z)};
  }
  fwrite(data.data(),sizeof(data[0]),data.size(),stdout);
}
