#define DEVICE_RT 1
#include <optix.h>
#include "acceleration.h"
#include "path.h"

extern "C" {
__constant__ Launch job;
}

extern "C" __global__ void __miss__empty() {
    optixSetPayload_0(0xffffffffu);
}
extern "C" __global__ void __closesthit__surface() {
    float2 uv = optixGetTriangleBarycentrics();
    optixSetPayload_0(optixGetPrimitiveIndex());
    optixSetPayload_1(__float_as_uint(optixGetRayTmax()));
    optixSetPayload_2(__float_as_uint(uv.x));
    optixSetPayload_3(__float_as_uint(uv.y));
}

struct RtxQuery {
    static __device__ float3 vec(V a) { return make_float3(a.x,a.y,a.z); }
    __device__ Hit closest(V p, V d, float limit=FAR) const {
        if (!job.handle) return {};
        U32 i = 0xffffffffu, t=0, u=0, v=0;
        optixTrace(job.handle,vec(p),vec(d),0.f,limit,0.f,255,
                   OPTIX_RAY_FLAG_DISABLE_ANYHIT,0,1,0,i,t,u,v);
        return {__uint_as_float(t),int(i),__uint_as_float(u),__uint_as_float(v)};
    }
    __device__ bool blocked(V p, V d, float limit, int target=-1) const {
        if (!job.handle) return false;
        if (target>=0) {
            // Test the nearest occluder up to and including the emitter.
            int i = closest(p,d,limit).face;
            return i>=0 && i!=target;
        }
        U32 id=0;
        constexpr U32 flags = OPTIX_RAY_FLAG_DISABLE_ANYHIT |
            OPTIX_RAY_FLAG_DISABLE_CLOSESTHIT | OPTIX_RAY_FLAG_TERMINATE_ON_FIRST_HIT;
        optixTrace(job.handle,vec(p),vec(d),0.f,limit,0.f,255,flags,0,1,0,id);
        return id!=0xffffffffu;
    }
};

// OptiX invocations may be reordered across a trace. A separate CUDA kernel
// performs the deterministic reduction after all 32 paths have their slot.
template<int Suns>
__device__ void tracePaths() {
    int id = optixGetLaunchIndex().x;
    int i = job.first+(id>>5);
    U32 key = hash32(U32(i)^job.cfg.seed);
    Output<Suns> total{};
    for (int j=id&31; j<job.cfg.spp; j+=32) {
        Sequence seq{U32(j),U32(job.cfg.spp),key};
        integrate(job.scene,RtxQuery{},job.cfg,job.points[i],seq,total);
    }
    static_cast<Output<Suns>*>(job.partials)[id]=total;
}
extern "C" __global__ void __raygen__sun1() { tracePaths<1>(); }
extern "C" __global__ void __raygen__sun2() { tracePaths<2>(); }
extern "C" __global__ void __raygen__sun3() { tracePaths<3>(); }
extern "C" __global__ void __raygen__sun4() { tracePaths<4>(); }
