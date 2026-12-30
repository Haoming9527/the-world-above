#include "transport.h"
#include "bvh.h"
#include "intersect.h"
#include "path.h"
#include "options.h"
#ifdef HARDWARE_RT
#include "acceleration.h"
#endif

#include <chrono>
#include <iostream>
#include <iomanip>
#ifdef __CUDACC__
#  include <cuda_runtime.h>
#endif

namespace {
using Clock=std::chrono::steady_clock;
using Seconds=std::chrono::duration<double>;
using bake::Geometry;

template<int Suns>
void onCPU(const Geometry& geo, const std::vector<Sample>& points,
           const Options& options, std::vector<Output<Suns>>& output) {
    Scene scene = geo.scene();
    TraceOptions cfg = options.trace;
    SoftwareQuery query{scene.faces,scene.nodes};
#ifdef _OPENMP
#pragma omp parallel for schedule(dynamic,8)
#endif
    for (int i=0; i<int(points.size()); i++) {
        // Reduce in small blocks to bound numerical error on long tests.
        Output<Suns> total{};
        U32 key = hash32(U32(i)^cfg.seed);
        for (int first=0; first<cfg.spp; first+=64) {
            Output<Suns> block{};
            for (int j=first; j<std::min(cfg.spp,first+64); j++) {
                Sequence seq{U32(j),U32(cfg.spp),key};
                integrate(scene,query,cfg,points[i],seq,block);
            }
            total.add(block);
        }
        total.scale(1.f/cfg.spp);
        output[i]=total;
    }
}

#ifdef __CUDACC__
void check(cudaError_t code) {
    if (code!=cudaSuccess) throw std::runtime_error(std::string("CUDA ")+cudaGetErrorString(code));
}
template<class T>
struct Device {
    T* data = nullptr;
    explicit Device(size_t n) { if (n) check(cudaMalloc(&data,n*sizeof(T))); }
    explicit Device(const std::vector<T>& v) : Device(v.size()) {
        if (!v.empty()) check(cudaMemcpy(data,v.data(),v.size()*sizeof(T),cudaMemcpyHostToDevice));
    }
    ~Device() { if (data) cudaFree(data); }
    Device(const Device&)=delete;
    Device& operator=(const Device&)=delete;
};
__device__ float reduce(float value) {
    for (int shift=16; shift; shift/=2) value += __shfl_down_sync(0xffffffff,value,shift);
    return value;
}

// A warp samples one receiver with 32 distinct paths at a time, then writes
// one result. No per-ray atomics and no persistent buffers per path.
template<int Suns>
__global__ void kernel(Scene scene, TraceOptions cfg, const Sample* points,
                       Output<Suns>* output, int first, int count) {
    int id = blockDim.x*blockIdx.x+threadIdx.x;
    int warp = id>>5, lane = id & 31;
    if (warp>=count) return;
    int i = first+warp;
    SoftwareQuery query{scene.faces,scene.nodes};
    U32 key = hash32(U32(i)^cfg.seed);
    Output<Suns> total{};
    for (int j=lane; j<cfg.spp; j+=32) {
        Sequence seq{U32(j),U32(cfg.spp),key};
        integrate(scene,query,cfg,points[i],seq,total);
    }
    for (int k=0; k<2+Suns; k++) {
        V v = total.values[k];
        V r{reduce(v.x),reduce(v.y),reduce(v.z)};
        if (!lane) output[i].values[k] = r*(1.f/cfg.spp);
    }
}
#ifdef HARDWARE_RT
template<int Suns>
__global__ void finish(const Output<Suns>* partial, Output<Suns>* out, int count, float scale) {
    int id = blockDim.x*blockIdx.x + threadIdx.x;
    int i = id >> 5;
    if (i>=count) return;
    for (int k=0; k<2+Suns; k++) {
        V v = partial[id].values[k];
        V sum{reduce(v.x),reduce(v.y),reduce(v.z)};
        if ((id&31)==0) out[i].values[k] = sum*scale;
    }
}
#endif

template<int Suns>
void onGPU(const Geometry& geo, const std::vector<Sample>& points,
           const Options& options, std::vector<Output<Suns>>& output) {
    if (points.empty()) return;
    Device<Triangle> faces(geo.faces);
    Device<Material> materials(geo.materials);
    Device<Lamp> lamps(geo.lamps);
    Device<LightNode> tree(geo.lights.nodes);
    Device<int> leaves(geo.lights.leaves);
#ifdef HARDWARE_RT
    Device<Node> nodes(0);
    Hardware hw(geo,Suns);
#else
    Device<Node> nodes(geo.nodes);
#endif
    Device<Sample> p(points);
    Device<Output<Suns>> out(points.size());
    Scene scene{faces.data,materials.data,nodes.data,lamps.data,int(geo.lamps.size()),
                tree.data,leaves.data};
    const int batch=std::min(32768,std::max(options.batchPaths/options.trace.spp,1));
#ifdef HARDWARE_RT
    Device<Output<Suns>> partial(32*std::min(batch,int(points.size())));
#endif
    constexpr int threads=128;
    for (int first=0; first<int(points.size()); first+=batch) {
        int count=std::min(batch,int(points.size())-first);
        int blocks=(count*32+threads-1)/threads;
#ifdef HARDWARE_RT
        hw.launch({scene,options.trace,0,p.data,partial.data,first},count);
        finish<<<blocks,threads>>>(partial.data,out.data+first,count,1.f/options.trace.spp);
#else
        kernel<<<blocks,threads>>>(scene,options.trace,p.data,out.data,first,count);
#endif
        check(cudaGetLastError());
    }
    check(cudaMemcpy(output.data(),out.data,output.size()*sizeof(Output<Suns>),cudaMemcpyDeviceToHost));
}
#endif

template<int Suns>
void run(const Geometry& geo, const std::vector<Sample>& points, const Options& o) {
    std::vector<Output<Suns>> output(points.size());
    const auto start=Clock::now();
#ifdef __CUDACC__
    if (!o.cpu) onGPU(geo,points,o,output);
    else
#endif
    onCPU(geo,points,o,output);
    auto elapsed=Seconds(Clock::now()-start).count();
    save(o.output,output);
    if (!o.quiet) std::cerr<<"Trace "<<elapsed<<" s including transfers, "
        <<double(points.size())*o.trace.spp/(1e6*elapsed)<<" M paths/s\n";
}
} // namespace

int main(int argc, char** argv) try {
    auto o=parse(argc,argv);
    auto start=Clock::now();
    const U32 word=1;
    if (*reinterpret_cast<const unsigned char*>(&word)!=1)
        throw std::runtime_error("this build requires little-endian float32");
    auto input=readBinary<InputFace>(o.triangles);
    auto points=readBinary<Sample>(o.samples);
    checkFaces(input);
    prepare(points);
    std::string device="CPU";
#ifdef __CUDACC__
    if (!o.cpu) {
        int n=0;
        cudaError_t status = cudaGetDeviceCount(&n);
        if (status==cudaSuccess && n>0) {
            cudaDeviceProp info{};
            check(cudaGetDeviceProperties(&info,0));
#ifdef HARDWARE_RT
            device=std::string("OptiX ")+info.name;
#else
            device=std::string("CUDA ")+info.name;
#endif
        } else {
            if (o.requireGPU) throw std::runtime_error("CUDA GPU unavailable");
            o.cpu=true;
        }
    }
#else
    if (o.requireGPU) throw std::runtime_error("CPU-only binary");
    o.cpu=true;
#endif
    const auto buildStart=Clock::now();
    bool software=true;
#ifdef HARDWARE_RT
    // Retain the historical face order for the default CDF sampler.
    // The spatial proposal builds its own hierarchy and OptiX handles hits.
    software=o.cpu || !o.lampTree;
#endif
    Geometry geometry(input,software);
    if(o.lampTree) geometry.lights.build(geometry.faces,geometry.materials,geometry.lamps);
    if (!o.quiet) {
        std::cerr<<std::fixed<<std::setprecision(4)<<device<<" | "<<geometry.faces.size()
            <<" triangles ("<<input.size()-geometry.faces.size()<<" degenerate skipped), "
            <<geometry.nodes.size()<<" nodes, depth "<<geometry.maxDepth<<", "
            <<geometry.lamps.size()<<" emissive triangles"
            <<(o.lampTree?" (spatial sampling)":"")<<"\n";
        std::cerr<<points.size()<<" receivers, "<<o.trace.spp<<" paths each, "
            <<o.trace.bounces<<" diffuse bounces, ";
        if (o.trace.flax==-2.f) std::cerr<<"2 solar positions, 3 curtain positions (solar only)\n";
        else std::cerr<<o.trace.nSuns<<" solar positions\n";
        std::cerr<<"BVH build "<<Seconds(Clock::now()-buildStart).count()<<" s\n";
    }
    switch (o.trace.nSuns) {
        case 1: run<1>(geometry,points,o); break;
        case 2: run<2>(geometry,points,o); break;
        case 3: run<3>(geometry,points,o); break;
        case 4: run<4>(geometry,points,o); break;
        default: throw std::runtime_error("invalid number of suns");
    }
    if (!o.quiet) std::cerr<<"End to end "<<Seconds(Clock::now()-start).count()<<" s\n";
    return 0;
} catch(const std::exception& e) {
    std::cerr<<"Transport failed. "<<e.what()<<'\n';
    return 1;
}
