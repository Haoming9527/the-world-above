// Independent line-of-sight reference for the lower oak and ash profiles.
// The camera footprint is an 8 × 8 rule over a 0.75 mm square. Each ray
// samples a distinct point on the apparent solar disc.
#include "../../transport/bvh.h"
#include "../../transport/intersect.h"
#include <fstream>
#include <vector>
#include <array>
#include <iostream>

template<class T> void load(std::ifstream &in,T* ptr,std::size_t n){
    if(!in.read(reinterpret_cast<char*>(ptr),std::streamsize(n*sizeof(T))))throw std::runtime_error("Short record");
}
int main(int argc,char** argv){
    if(argc!=3)return 1;
    std::ifstream in(argv[1],std::ios::binary);
    std::ofstream out(argv[2],std::ios::binary);
    constexpr int ss=8,ns=ss*ss;
    U32 size[3];
    load(in,size,3);
    int n=int(size[0]),hours=int(size[1]);
    if(n<3||n>2048||hours<1||hours>64||size[2]!=ns)return 2;
    float step;
    load(in,&step,1);
    std::vector<V> suns(hours*ns);
    load(in,suns.data(),suns.size());
    std::vector<Sample> positions(n*n);
    std::vector<float> visibility(n*n*hours);
    for(int leg=0;leg<8;++leg){
        U32 triangles;
        load(in,&triangles,1);
        if(triangles<1||triangles>1024)return 3;
        std::vector<InputFace> faces(triangles);
        load(in,faces.data(),triangles);
        load(in,positions.data(),positions.size());
        const bake::Geometry geom(faces);
        SoftwareQuery scene{geom.faces.data(),geom.nodes.data()};
        #pragma omp parallel for schedule(dynamic,512)
        for(int j=0;j<int(visibility.size());j++){
            int i=j%(n*n),a=j/(n*n);
            const Sample r=positions[i];
            int count=0;
            for(int s=0;s<ns;s++){
                float dx=step*((s%ss+.5f)/ss-.5f);
                float dz=step*((s/ss+.5f)/ss-.5f);
                // First-order footprint in the actual local tangent plane.
                V p=r.position+V{dx,-(dx*r.normal.x+dz*r.normal.z)/r.normal.y,dz};
                // Permute the disc against the square so row and azimuth
                // cannot share a regular sampling pattern.
                V sun=suns[a*ns+((s*29+17*i)%ns)];
                if(scene.blocked(p,sun,2.f))++count;
            }
            visibility[j]=float(count)/ns;
        }
        out.write(reinterpret_cast<const char*>(visibility.data()),std::streamsize(visibility.size()*4));
        if(!out)return 4;
    }
    std::cout<<8LL*n*n*hours*ns<<" isolated support rays"<<std::endl;
}
