// Build a local transport atlas from the exact splice export. The power and
// direction of the tracking sun remain live. Each texel stores two ranges
// of cosine-weighted ambient access, and visibility to a cone of rainfall.
// Dimensions in metres, Y away from the deck. No graphics driver required.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <stdexcept>
#include <vector>
using namespace std;
struct V{
  float x,y,z;
  V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
  V operator-(V v)const{return {x-v.x,y-v.y,z-v.z};}
  V operator*(float f)const{return {x*f,y*f,z*f};}
  V operator*(V v)const{return {x*v.x,y*v.y,z*v.z};}
  float dot(V v)const{return x*v.x+y*v.y+z*v.z;}
  float axis(int i)const{return i==2?z:i?y:x;}
  float least()const{return min(x,min(y,z));}
  float most()const{return max(x,max(y,z));}
  V inv()const{return {1/x,1/y,1/z};}
};
istream& operator>>(istream& in,V& a){return in>>a.x>>a.y>>a.z;}
V lo(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V hi(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Box{
  V a={1e3f,1e3f,1e3f},b={-1e3f,-1e3f,-1e3f};
  void add(const Box& d){a=lo(a,d.a);b=hi(b,d.b);}
  float test(V o,V step,float limit)const{
    const V s=(a-o)*step,t=(b-o)*step;
    const float first=max(0.f,lo(s,t).most());
    return hi(s,t).least()>=first?min(limit,first):limit;
  }
};
struct Part{
  Box bounds;
  V c,u;
  float r=0,h=0;
  bool contains(V p)const{
    if((bounds.a-p).most()>0||(p-bounds.b).most()>0)return false;
    if(!r)return true;
    V v=p-c;
    float t=v.dot(u);
    return abs(t)<h&&v.dot(v)-t*t<r*r;
  }
  float trace(V o,V d,V step,float limit)const{
    float near=bounds.test(o,step,limit);
    if(near>=limit||!r)return near;
    // Intersect the infinite cylinder, then clip the interval by both caps.
    V v=o-c;
    float y=v.dot(u),t=d.dot(u),a=max(1e-9f,1-t*t);
    float b=v.dot(d)-y*t,e=v.dot(v)-y*y-r*r;
    float delta=b*b-a*e;
    if(delta<0)return limit;
    float s=sqrtf(delta),m=(-h-y)/t,n=(h-y)/t;
    float entry=max(near,max(min(m,n),(-b-s)/a));
    return entry<=min(max(m,n),(-b+s)/a)?min(limit,entry):limit;
  }
};
istream& operator>>(istream& in,Part& p){
  V a,b;int pipe;
  in>>pipe>>a>>b>>p.r;
  if(!pipe){
    p.c=a;p.bounds={a-b*.5f,a+b*.5f};
  }else{
    V radius={p.r,p.r,p.r};
    p.c=(a+b)*.5f;
    p.bounds={lo(a,b)-radius,hi(a,b)+radius};
    p.u=b-a;
    p.h=sqrtf(p.u.dot(p.u))*.5f;
    p.u=p.u*(.5f/p.h);
  }
  return in;
}
struct Node{
  Box box;
  int start,end,left=-1,right=-1;
};
struct Tree{
  vector<Part> solids;
  vector<Node> branch;
  int build(int a,int b){
    int i=branch.size();Node n={{},a,b};Box centers;
    for(int j=a;j<b;j++){
      n.box.add(solids[j].bounds);
      V p=solids[j].c;centers.add({p,p});
    }
    branch.push_back(n);
    if(b-a>3){
      V d=centers.b-centers.a;
      int dim=d.x>d.y?(d.z>d.x?2:0):(d.z>d.y?2:1);
      int mid=(a+b)/2;
      nth_element(solids.begin()+a,solids.begin()+mid,solids.begin()+b,[&](const Part& x,const Part& y){return x.c.axis(dim)<y.c.axis(dim);});
      int l=build(a,mid),r=build(mid,b);
      branch[i].left=l;branch[i].right=r;
    }
    return i;
  }
  float ray(V p,V d)const{
    float best=12.f;
    V step=d.inv();
    int stack[32]={0},sp=1;
    while(sp){
      const auto& n=branch[stack[--sp]];
      if(n.box.test(p,step,best)>=best)continue;
      if(n.left>=0){
        stack[sp++]=n.left;stack[sp++]=n.right;
      }else for(int i=n.start;i<n.end;i++)best=solids[i].trace(p,d,step,best);
    }
    return best;
  }
};
struct Patch{
  int i,j,k;
  float w,h;
  V a,u,v,n;
};
istream& operator>>(istream& in,Patch& p){
  return in>>p.i>>p.j>>p.k>>p.a>>p.w>>p.h>>p.u>>p.v>>p.n;
}
constexpr float pi=3.14159265358979323846f;
uint32_t mixBits(uint32_t x){
  x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;x^=x>>16;return x;
}
void expose(vector<uint8_t>& atlas,const Tree& tree,const Patch& crop,int size,int rays){
  const auto& a=crop;
  const int w=int(ceil(a.w*a.k)),h=int(ceil(a.h*a.k)),rain=rays/4;
  vector<V> sample(rays);
  for(int q=0;q<rays;q++){
    float t=(q+.5f)/rays,phi=(q+.21f)*2.39996323f;
    sample[q]={sqrtf(t)*cosf(phi),sqrtf(t)*sinf(phi),sqrtf(1-t)};
  }
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){
    V p=a.a+a.u*(min((i+.5f)/a.k,a.w)-.5f*a.w)+a.v*(min((j+.5f)/a.k,a.h)-.5f*a.h)+a.n*.001f;
    bool hidden=false;
    for(const auto& obj:tree.solids)if(obj.contains(p)){hidden=true;break;}
    V value={0,0,0};
    if(!hidden){
      uint32_t index=(a.j+j)*size+(a.i+i);
      float angle=2*pi*(mixBits(index)*(1.f/4294967296.f));
      V x=a.u*cosf(angle)+a.v*sinf(angle),y=a.v*cosf(angle)-a.u*sinf(angle);
      float accessible=0,tight=0,water=0;
      for(int q=0;q<rays;q++){
        const auto& s=sample[q];
        V d=x*s.x+y*s.y+a.n*s.z;
        float t=tree.ray(p,d);
        if(t<12.f){
          accessible+=(1-t/12.f)/(1+t*.22f);
          tight+=1/(1+t*8.f);
        }
        if(q<rain){
          const auto& m=sample[4*q];
          float a1=m.x*cosf(angle)+m.y*sinf(angle),a2=m.y*cosf(angle)-m.x*sinf(angle);
          V z={a1*.567f,1.f,a2*.567f};
          if(a.n.y<.1f)z=z+a.n*.58f;
          water+=tree.ray(p,z*(1.f/sqrtf(z.dot(z))))>=12.f;
        }
      }
      value={1-accessible/rays,1-tight/rays,water/rain};
    }
    int k=3*((a.j+j)*size+(a.i+i));
    for(int c=0;c<3;c++)atlas[k+c]=uint8_t(clamp(lroundf(255*value.axis(c)),0L,255L));
  }
  // Clamp the patch to its own edge before generating the mip hierarchy.
  for(int j=-8;j<h+8;j++)for(int i=-8;i<w+8;i++){
    if(i>=0&&j>=0&&i<w&&j<h)continue;
    int src=(a.j+clamp(j,0,h-1))*size+a.i+clamp(i,0,w-1);
    int dst=(a.j+j)*size+a.i+i;
    copy_n(atlas.data()+src*3,3,atlas.data()+dst*3);
  }
}
int main(int argc,char** argv){
  if(argc!=4)return 2;
  ifstream file(argv[1]);
  int size,ns,nc,raycount=stoi(argv[3]);
  if(!(file>>size)||size>2048||raycount<16||raycount%4)return 1;
  vector<uint8_t> data(size*size*3,255);
  while(file>>ns>>nc){
    Tree tree;
    tree.solids.resize(ns);
    for(auto& p:tree.solids)file>>p;
    tree.build(0,ns);
    while(nc--){
      Patch p;
      if(!(file>>p))return 3;
      fprintf(stderr,"Tracing %d,%d  %g x %g m\n",p.i,p.j,p.w,p.h);
      expose(data,tree,p,size,raycount);
    }
  }
  ofstream out(argv[2],ios::binary);
  out<<"P6\n"<<size<<" "<<size<<"\n255\n";
  out.write(reinterpret_cast<char*>(data.data()),data.size());
  return out?0:4;
}
