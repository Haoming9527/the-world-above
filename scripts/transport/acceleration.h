#pragma once
#include "transport.h"

// Minimal data shared by the optional hardware traversal path and its kernels.
struct Launch {
    Scene scene;
    TraceOptions cfg;
    std::uint64_t handle;
    const Sample* points;
    void* partials;
    int first;
};

#ifndef DEVICE_RT
#include "bvh.h"
#include <memory>
class Hardware {
    class State;
    std::unique_ptr<State> state;
public:
    Hardware(const bake::Geometry&, int nSuns);
    void launch(Launch params, int count);
    ~Hardware();
};
#endif
