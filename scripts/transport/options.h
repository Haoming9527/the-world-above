#pragma once
#include "transport.h"
#include <cerrno>
#include <cstdlib>
#include <climits>
#include <cstdio>
#include <fstream>
#include <stdexcept>
#include <string>
#include <vector>

struct Options {
    TraceOptions trace{128,3,0,11861,false,0.00005f,cosf(0.265f*PI/180),0.6f,0.8f,1.f,{},1,0,0,0,0,0,-1.f};
    bool cpu = false;
    bool requireGPU = false;
    bool quiet = false;
    bool lampTree = false;
    int batchPaths = 1048576;
    std::string triangles, samples, output;
};

inline void usage() {
    std::fprintf(stderr,
      "Usage  bake triangles.bin samples.bin output.bin [options]\n\n"
      "  --spp N         paths per point, 1 to 1048576 (default 128)\n"
      "  --bounces N     diffuse reflections after receiver, 0 to 64 (default 3)\n"
      "  --sun x y z     vector toward sun, repeat up to four times\n"
      "  --radius deg    angular radius of solar disc (default 0.265)\n"
      "  --sky n h z     sky radiance below, on horizon and above (0.6 0.8 1)\n"
      "  --portal xmin ymin xmax ymax z   sample an opening toward -Z in addition to the hemisphere\n"
      "  --portal-depth N apply to receiver and next N visible surfaces (default 1)\n"
      "  --folds         17D survey of two morning suns in three curtain positions\n"
      "  --flax g        17D solar transport through sheers with fold 0 to 1\n"
      "  --lamp-tree     spatial importance sampling of distributed light sources\n"
      "  --indirect-lamps omit first-hit lamp contributions\n"
      "  --epsilon m     ray origin bias in metres (default 0.00005)\n"
      "  --seed N        nonnegative integer seed (default 11861)\n"
      "  --batch N       target paths per GPU dispatch (default 1048576)\n"
      "  --cpu           force CPU path tracer\n"
      "  --gpu           require a working GPU\n"
      "  --quiet         suppress timings\n\n"
      "Input is packed little-endian float32. See README.md for layout and units.\n");
}

inline Options parse(int argc, char** argv) {
    if (argc==2 && std::string(argv[1])=="--help") { usage(); std::exit(0); }
    if (argc<4) { usage(); throw std::runtime_error("missing input or output path"); }
    Options o;
    o.triangles=argv[1]; o.samples=argv[2]; o.output=argv[3];
    auto& t = o.trace;
    for (int i=4; i<argc; i++) {
        std::string flag=argv[i];
        auto number = [&](double lo=-1e9,double hi=1e9) {
            if (++i>=argc || !*argv[i]) throw std::runtime_error("missing value for "+flag);
            char* end;
            errno=0;
            double x=std::strtod(argv[i],&end);
            if (errno || *end || !(x>=lo && x<=hi)) throw std::runtime_error("invalid value for "+flag);
            return x;
        };
        auto integer = [&](int lo,int hi) {
            double x=number(lo,hi);
            if (int(x)!=x) throw std::runtime_error("expected integer after "+flag);
            return int(x);
        };
        if (flag=="--spp") t.spp=integer(1,1<<20);
        else if (flag=="--bounces") t.bounces=integer(0,64);
        else if (flag=="--seed") t.seed=integer(0,INT_MAX);
        else if (flag=="--sky") {
            t.nadir=number(0);
            t.horizon=number(0);
            t.zenith=number(0);
        }
        else if (flag=="--sun") {
            if (t.nSuns==MAX_SUNS) throw std::runtime_error("at most four --sun arguments");
            V d{float(number()),float(number()),float(number())};
            if (dot(d,d)<1e-18f) throw std::runtime_error("sun direction must be nonzero");
            t.suns[t.nSuns++]=unitVector(d);
        }
        else if (flag=="--radius") t.cosRadius=cosf(float(number(0,90))*PI/180);
        else if (flag=="--epsilon") t.epsilon=number(1e-9,1);
        else if (flag=="--portal") {
            t.xmin=number(); t.ymin=number(); t.xmax=number(); t.ymax=number(); t.z=number();
            if (t.xmin>=t.xmax || t.ymin>=t.ymax) throw std::runtime_error("invalid portal extents");
        }
        else if (flag=="--portal-depth") t.portalDepth=integer(0,64);
        else if (flag=="--indirect-lamps") t.indirectLamps=true;
        else if (flag=="--batch") o.batchPaths=integer(1,1<<27);
        else if (flag=="--cpu") o.cpu=true;
        else if (flag=="--gpu") o.requireGPU=true;
        else if (flag=="--flax" || flag=="--folds") {
            if (t.flax!=-1.f) throw std::runtime_error("choose one flax mode");
            t.flax=flag=="--folds" ? -2.f : float(number(0,1));
        }
        else if (flag=="--lamp-tree") o.lampTree=true;
        else if (flag=="--quiet") o.quiet=true;
        else throw std::runtime_error("unknown option "+flag);
    }
    if (o.cpu && o.requireGPU) throw std::runtime_error("choose --cpu or --gpu");
    if (t.flax==-2.f) {
        if (t.nSuns!=2 || t.suns[0].y>=.29f || t.suns[1].y<.31f ||
            t.suns[0].z>=-.09f || t.suns[1].z>=-.09f)
            throw std::runtime_error("two morning collectors required for --folds");
        t.nSuns=4;  // Six RGB output slots, only the two explicit directions are used.
    }
    if (!t.nSuns) t.suns[t.nSuns++]=unitVector({1700.f,1884.f,-10240.f});
    return o;
}

template<class T>
std::vector<T> readBinary(const std::string& path) {
    std::ifstream stream(path,std::ios::binary|std::ios::ate);
    if (!stream) throw std::runtime_error("cannot open "+path);
    auto bytes=std::streamoff(stream.tellg());
    if (bytes<0 || bytes%sizeof(T)!=0 || bytes/sizeof(T)>INT_MAX/2)
        throw std::runtime_error("bad file size "+path);
    stream.seekg(0);
    std::vector<T> values(bytes/sizeof(T));
    if (bytes && !stream.read(reinterpret_cast<char*>(values.data()),bytes))
        throw std::runtime_error("read error "+path);
    return values;
}

inline bool valid(V a) {
    return std::isfinite(a.x)&&std::isfinite(a.y)&&std::isfinite(a.z)&&max3(absolute(a))<1e8f;
}

inline void checkFaces(const std::vector<InputFace>& faces) {
    for (size_t i=0; i<faces.size(); i++) {
        const InputFace& f=faces[i];
        if (!valid(f.a)||!valid(f.b)||!valid(f.c)||!valid(f.reflectance)||!valid(f.emission)
            || min3(f.reflectance)<0 || max3(f.reflectance)>1.f || min3(f.emission)<0)
            throw std::runtime_error("invalid face or material at index "+std::to_string(i));
    }
}
inline void prepare(std::vector<Sample>& samples) {
    for (size_t i=0; i<samples.size(); i++) {
        Sample& s=samples[i];
        if (!valid(s.position)||!valid(s.normal)||dot(s.normal,s.normal)<1e-18f)
            throw std::runtime_error("invalid sample at index "+std::to_string(i));
        s.normal=unitVector(s.normal);
    }
}

template<int Suns>
void save(const std::string& path, const std::vector<Output<Suns>>& out) {
    for (const auto& r : out) for (V v:r.values)
        if (!std::isfinite(v.x)||!std::isfinite(v.y)||!std::isfinite(v.z)||min3(v)<0)
            throw std::runtime_error("negative or nonfinite bake result");
    std::ofstream f(path,std::ios::binary);
    if (!f || !f.write(reinterpret_cast<const char*>(out.data()),out.size()*sizeof(Output<Suns>))
        || !f.flush()) throw std::runtime_error("write error "+path);
}
