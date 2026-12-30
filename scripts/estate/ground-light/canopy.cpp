// Alpha-tested silhouettes for the fit and an independent reference at
// 18 different ground radii. In this test the input
// material slots hold three U and three V values. A negative U marks bark.
#include "bvh.h"
#include "intersect.h"
#include <fstream>
#include <cstdio>
#include <cstring>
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
  const bool fit=std::strcmp(argv[2],"--fit-grid")==0;
  for(int arg=fit?3:2;arg<argc;arg++){
    std::ifstream file(argv[arg],std::ios::binary);
    float r,trunk,n;file.read((char*)&r,4);file.read((char*)&trunk,4);file.read((char*)&n,4);
    std::vector<InputFace> mesh((int)n);
    file.read((char*)mesh.data(),mesh.size()*sizeof(InputFace));
    bake::Geometry geometry(mesh);
    // The sparse bearings are the original independent acceptance test.
    // For the fit use more spatial origins around the buttresses. Rotate
    // and stratify the hemisphere separately at each azimuth.
    const std::array<float,18> sparse{1.23f*trunk,1.6f*trunk,2*trunk,2.4f*trunk,3*trunk,4*trunk,5*trunk,.32f*r,.45f*r,.61f*r,.75f*r,.86f*r,r,1.22f*r,1.47f*r,1.78f*r,2.05f*r,2.5f*r};
    const int A=fit?256:12,Q=fit?256:2048;
    std::vector<float> x(sparse.begin(),sparse.end());
    if(fit) {
      x.clear();
      for(int i=0;i<43;i++) x.push_back((1175+100*i)*.001f*trunk);
      for(int i=0;i<35;i++) x.push_back((293+93*i)*.001f*r);
    }
    std::vector<float> y(x.size());
    #pragma omp parallel for schedule(dynamic)
    for(int i=0;i<int(x.size());i++){
      int hits=0;
      for(int a=0;a<A;a++){
        const float b=(a+(fit ? .328f : .718f))*2*PI/A;
        V p{cosf(b)*x[i],.01f,sinf(b)*x[i]};
        for(int q=0;q<Q;q++){
          const float az=q*2.39996323f+(fit?(a%251)*1.07774837f:0.f)+b;
          const float offset=fit?((a*151)%256+.5f)/256.f:.5f;
          const float s=(q+offset)/Q,radius=sqrtf(s);
          const V d{radius*cosf(az),sqrtf(1-s),radius*sinf(az)};
          hits+=blocks(p,d,geometry);
        }
      }
      y[i]=hits/float(A*Q);
    }
    for(int i=0;i<int(x.size());i++)printf("%s %.8f %.8f %.8f\n",argv[arg],x[i]/r,x[i]/trunk,y[i]);
    fflush(stdout);
  }
}
