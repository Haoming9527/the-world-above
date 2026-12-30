#pragma once
#include <cmath>
#include <cstdint>

#if defined(DEVICE_RT)
#  define HD __device__ __forceinline__
#elif defined(__CUDACC__)
#  define HD __host__ __device__ __forceinline__
#else
#  define HD inline
#endif

// Fixed-width public I/O, with no serialized pointers or ABI-specific padding.
using U32 = std::uint32_t;
struct V { float x, y, z; };
struct InputFace { V a, b, c, reflectance, emission; };
struct Sample { V position, normal; };
static_assert(sizeof(InputFace) == 60 && sizeof(Sample) == 24);
constexpr int MAX_SUNS = 4;
constexpr int MAX_DEPTH = 44;
constexpr float PI = 3.141592654f;
constexpr float INV_PI = 0.3183098862f;
constexpr float FAR = 1e26f;

struct alignas(16) Triangle { V a, b, c, normal; };
struct alignas(16) Material { V reflectance; float lampPdf; V emission; float area; };
struct alignas(16) Node { V lo; int child; V hi; int count; };
struct Lamp { int face; float cdf; };
struct alignas(16) LightNode { V center; float power; V halfWidth; int face; };
struct Scene {
    const Triangle* faces;
    const Material* materials;
    const Node* nodes;
    const Lamp* lamps;
    int nLamps;
    const LightNode* lightTree;
    const int* lightLeaves;
};
struct TraceOptions {
    int spp, bounces, nSuns;
    U32 seed;
    bool indirectLamps;
    float epsilon, cosRadius;
    float nadir, horizon, zenith;
    V suns[MAX_SUNS];
    int portalDepth;
    float xmin, ymin, xmax, ymax, z;
    float flax;
};
struct Hit {
    float t = FAR;
    int face = -1;
    float u = 0, v = 0;
};
constexpr int SKY = 0, LAMP = 2;
HD constexpr int sunIndex(int i) { return i == 0 ? 1 : 2 + i; }
template<int Suns>
struct Output {
    V values[2 + Suns];
    HD void add(const Output& in) {
        for(int i=0; i<2+Suns; ++i) {
            values[i].x += in.values[i].x;
            values[i].y += in.values[i].y;
            values[i].z += in.values[i].z;
        }
    }
    HD void scale(float s) {
        for(int i=0; i<2+Suns; ++i) {
            values[i].x *= s; values[i].y *= s; values[i].z *= s;
        }
    }
};
static_assert(sizeof(Output<1>) == 36 && sizeof(Output<MAX_SUNS>) == 72);

HD V operator+(V a, V b) { return {a.x+b.x, a.y+b.y, a.z+b.z}; }
HD V operator-(V a, V b) { return {a.x-b.x, a.y-b.y, a.z-b.z}; }
HD V operator-(V a) { return {-a.x, -a.y, -a.z}; }
HD V operator*(V a, V b) { return {a.x*b.x, a.y*b.y, a.z*b.z}; }
HD V operator*(V a, float b) { return {a.x*b, a.y*b, a.z*b}; }
HD V vmin(V a, V b) { return {fminf(a.x,b.x), fminf(a.y,b.y), fminf(a.z,b.z)}; }
HD V vmax(V a, V b) { return {fmaxf(a.x,b.x), fmaxf(a.y,b.y), fmaxf(a.z,b.z)}; }
HD V absolute(V a) { return {fabsf(a.x),fabsf(a.y),fabsf(a.z)}; }
HD float min3(V a) { return fminf(fminf(a.x,a.y),a.z); }
HD float max3(V a) { return fmaxf(fmaxf(a.x,a.y),a.z); }
HD float dot(V a, V b) { return a.x*b.x + a.y*b.y + a.z*b.z; }
HD V cross(V a,V b) { return {a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x}; }
HD V unitVector(V a) { return a * (1.f / sqrtf(dot(a,a))); }
HD float component(V a, int i) { return i==0 ? a.x : i==1 ? a.y : a.z; }
HD V fromBarycentric(const Triangle& f, float u, float v) {
    return f.a + ((f.b-f.a) * u + (f.c-f.a) * v);
}
HD float importance(V emit) { return dot(emit, {0.2126f,0.7152f,0.0722f}); }

// At local apartment scale a 50 µm bias protects coplanar seams. Scale it up
// only along the normal when single precision demands it, e.g. on a high floor.
HD V lifted(V p, V n, float epsilon) {
    return p + n * fmaxf(epsilon, 8.f * 0x1p-23f * dot(absolute(p),absolute(n)));
}
