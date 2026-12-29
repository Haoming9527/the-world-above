// Independent opaque-silhouette reference at 18 ground radii, 12 azimuths
// and 2,048 cosine-weighted directions per azimuth. In this test the input
// material slots hold three U and three V values. A negative U marks bark.
#include "bvh.h"
#include "intersect.h"
#include <fstream>
#include <cstdio>
#include <algorithm>
#include <array>
#include <vector>

static constexpr int S = 2048;
static std::array<unsigned char,S*S> alpha;
float sample(float x,float y) {
  const float u=std::clamp(x*S-.5f,0.f,S-1.001f),v=std::clamp(y*S-.5f,0.f,S-1.001f);
  const int i=int(u),j=int(v),a=i+j*S;
  const float s=u-i,t=v-j;
  return (alpha[a]*(1-s)+alpha[a+1]*s)*(1-t)+(alpha[a+S]*(1-s)+alpha[a+S+1]*s)*t;
}
bool blocks(V p,V d,const bake::Geometry& g){
  const SoftwareQuery tree{g.faces.data(),g.nodes.data()};
  int except=-1;
  for(int pass=0;pass<90;pass++){
    const Hit h=tree.trace<false>(p,d,50.f,except);
    if(h.face<0)return false;
    const auto &m=g.materials[h.face];
    if(m.reflectance.x<0.f)return true;
    const V uvw{1.f-h.u-h.v,h.u,h.v};
    if(sample(dot(m.reflectance,uvw),dot(m.emission,uvw))>=255*.408)return true;
    p=p+d*(h.t+.00001f);except=h.face;
  }
  return true;
}
int main(int argc,char **argv){
  if(argc<3)return 1;
  std::ifstream(argv[1],std::ios::binary).read((char*)alpha.data(),alpha.size());
  for(int arg=2;arg<argc;arg++){
    std::ifstream file(argv[arg],std::ios::binary);
    float r,trunk,n;file.read((char*)&r,4);file.read((char*)&trunk,4);file.read((char*)&n,4);
    std::vector<InputFace> mesh((int)n);
    file.read((char*)mesh.data(),mesh.size()*sizeof(InputFace));
    bake::Geometry geometry(mesh);
    constexpr int A=12,Q=2048;
    const std::array<float,18> x{1.23f*trunk,1.6f*trunk,2*trunk,2.4f*trunk,3*trunk,4*trunk,5*trunk,.32f*r,.45f*r,.61f*r,.75f*r,.86f*r,r,1.22f*r,1.47f*r,1.78f*r,2.05f*r,2.5f*r};
    std::array<float,x.size()> y{};
    #pragma omp parallel for schedule(dynamic)
    for(int i=0;i<int(x.size());i++){
      int hits=0;
      for(int a=0;a<A;a++){
        const float b=(a+.718f)*2*PI/A;
        V p{cosf(b)*x[i],.01f,sinf(b)*x[i]};
        for(int q=0;q<Q;q++){
          const float az=q*2.39996323f+b;
          const float s=(q+.5f)/Q,radius=sqrtf(s);
          const V d{radius*cosf(az),sqrtf(1-s),radius*sinf(az)};
          hits+=blocks(p,d,geometry);
        }
      }
      y[i]=hits/float(A*Q);
    }
    for(int i=0;i<int(x.size());i++)printf("%s %.4f %.4f %.4f\n",argv[arg],x[i]/r,x[i]/trunk,y[i]);
    fflush(stdout);
  }
}
