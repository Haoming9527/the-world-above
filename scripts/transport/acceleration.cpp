// Optional OptiX host path. External SDK headers stay outside the source tree.
#include <cuda_runtime.h>
#include <optix.h>
#include <optix_function_table_definition.h>
#include <optix_stubs.h>
#include <optix_stack_size.h>
#include <string>
#include "acceleration.h"
#include "device_ptx.h"

namespace {
void cudaOK(cudaError_t status) {
    if (status!=cudaSuccess) throw std::runtime_error(cudaGetErrorString(status));
}
void optixOK(OptixResult result, const char* log="") {
    if (result!=OPTIX_SUCCESS) throw std::runtime_error(
        std::string("OptiX failure ")+std::to_string(int(result))+" "+log);
}

struct Storage {
    void* data=nullptr;
    void allocate(size_t n) { if (n) cudaOK(cudaMalloc(&data,n)); }
    void upload(const void* source, size_t size) {
        if (!data) allocate(size);
        cudaOK(cudaMemcpy(data,source,size,cudaMemcpyHostToDevice));
    }
    CUdeviceptr address() const { return reinterpret_cast<CUdeviceptr>(data); }
    ~Storage() { if (data) cudaFree(data); }
};

struct alignas(OPTIX_SBT_RECORD_ALIGNMENT) Record {
    unsigned char header[OPTIX_SBT_RECORD_HEADER_SIZE];
};
} // namespace

class Hardware::State {
public:
    OptixDeviceContext context = nullptr;
    OptixModule module = nullptr;
    OptixProgramGroup programs[3]{};
    OptixPipeline pipeline = nullptr;
    OptixTraversableHandle traversable = 0;
    OptixShaderBindingTable sbt{};
    Storage accel, bindings, params;

    ~State() {
        if (pipeline) optixPipelineDestroy(pipeline);
        for (auto program : programs) if (program) optixProgramGroupDestroy(program);
        if (module) optixModuleDestroy(module);
        if (context) optixDeviceContextDestroy(context);
    }

    void init(int suns) {
        cudaOK(cudaFree(nullptr)); // Initialize a CUDA context even when the mesh is empty.
        optixOK(optixInit());
        optixOK(optixDeviceContextCreate(nullptr,nullptr,&context));
        OptixPipelineCompileOptions opts{};
        opts.traversableGraphFlags=OPTIX_TRAVERSABLE_GRAPH_FLAG_ALLOW_SINGLE_GAS;
        opts.numPayloadValues=4;
        opts.numAttributeValues=2;
        opts.pipelineLaunchParamsVariableName="job";
        opts.usesPrimitiveTypeFlags=OPTIX_PRIMITIVE_TYPE_FLAGS_TRIANGLE;
        OptixModuleCompileOptions moduleOpts{};
        char log[4096]{};
        size_t size=sizeof(log);
        optixOK(optixModuleCreate(context,&moduleOpts,&opts,raySource,sizeof(raySource)-1,log,&size,&module),log);

        std::string entry=std::string("__raygen__sun")+std::to_string(suns);
        OptixProgramGroupDesc desc[3]{};
        desc[0].kind=OPTIX_PROGRAM_GROUP_KIND_RAYGEN;
        desc[0].raygen.module=module;
        desc[0].raygen.entryFunctionName=entry.c_str();
        desc[1].kind=OPTIX_PROGRAM_GROUP_KIND_MISS;
        desc[1].miss.module=module;
        desc[1].miss.entryFunctionName="__miss__empty";
        desc[2].kind=OPTIX_PROGRAM_GROUP_KIND_HITGROUP;
        desc[2].hitgroup.moduleCH=module;
        desc[2].hitgroup.entryFunctionNameCH="__closesthit__surface";
        OptixProgramGroupOptions groupOpts{};
        size=sizeof(log);
        optixOK(optixProgramGroupCreate(context,desc,3,&groupOpts,log,&size,programs),log);

        OptixPipelineLinkOptions link{};
        link.maxTraceDepth=1;
        size=sizeof(log);
        optixOK(optixPipelineCreate(context,&opts,&link,programs,3,log,&size,&pipeline),log);
        OptixStackSizes stack{};
        Record rec[3]{};
        for (int i=0; i<3; i++) {
            optixOK(optixSbtRecordPackHeader(programs[i],&rec[i]));
            optixOK(optixUtilAccumulateStackSizes(programs[i],&stack,pipeline));
        }
        U32 fromTraversal, fromState, continuation;
        optixOK(optixUtilComputeStackSizes(&stack,1,0,0,&fromTraversal,&fromState,&continuation));
        optixOK(optixPipelineSetStackSize(pipeline,fromTraversal,fromState,continuation,1));
        bindings.upload(rec,sizeof(rec));
        sbt.raygenRecord=bindings.address();
        sbt.missRecordBase=bindings.address()+sizeof(Record);
        sbt.missRecordStrideInBytes=sizeof(Record);
        sbt.missRecordCount=1;
        sbt.hitgroupRecordBase=bindings.address()+sizeof(Record)*2;
        sbt.hitgroupRecordStrideInBytes=sizeof(Record);
        sbt.hitgroupRecordCount=1;
    }

    void build(const bake::Geometry& geo) {
        if (geo.faces.empty()) return;
        std::vector<V> vertices;
        vertices.reserve(3*geo.faces.size());
        for (const Triangle& t : geo.faces) {
            vertices.push_back(t.a); vertices.push_back(t.b); vertices.push_back(t.c);
        }
        Storage coords;
        coords.upload(vertices.data(),vertices.size()*sizeof(V));
        CUdeviceptr ptr=coords.address();
        unsigned int flags=OPTIX_GEOMETRY_FLAG_DISABLE_ANYHIT;
        OptixBuildInput input{};
        input.type=OPTIX_BUILD_INPUT_TYPE_TRIANGLES;
        auto& a=input.triangleArray;
        a.vertexBuffers=&ptr;
        a.numVertices=unsigned(vertices.size());
        a.vertexFormat=OPTIX_VERTEX_FORMAT_FLOAT3;
        a.vertexStrideInBytes=sizeof(V);
        a.flags=&flags;
        a.numSbtRecords=1;
        OptixAccelBuildOptions opts{};
        opts.buildFlags=OPTIX_BUILD_FLAG_PREFER_FAST_TRACE;
        opts.operation=OPTIX_BUILD_OPERATION_BUILD;
        OptixAccelBufferSizes sizes{};
        optixOK(optixAccelComputeMemoryUsage(context,&opts,&input,1,&sizes));
        Storage tmp;
        tmp.allocate(sizes.tempSizeInBytes);
        accel.allocate(sizes.outputSizeInBytes);
        optixOK(optixAccelBuild(context,nullptr,&opts,&input,1,tmp.address(),sizes.tempSizeInBytes,
                                accel.address(),sizes.outputSizeInBytes,&traversable,nullptr,0));
        cudaOK(cudaDeviceSynchronize());
    }
};

Hardware::Hardware(const bake::Geometry& g, int nSuns):state(std::make_unique<State>()) {
    state->init(nSuns);
    state->build(g);
}
Hardware::~Hardware()=default;

void Hardware::launch(Launch task, int count) {
    task.handle=state->traversable;
    state->params.upload(&task,sizeof(task));
    optixOK(optixLaunch(state->pipeline,nullptr,state->params.address(),sizeof(task),&state->sbt,32*count,1,1));
}
