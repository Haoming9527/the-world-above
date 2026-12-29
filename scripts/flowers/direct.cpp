// Independent finite-disc visibility for the Swift House central aisle.
// InputFace, BVH and edge-consistent intersections are shared with the
// lighting baker. The test never samples the application's shadow map.
#include "bvh.h"
#include "intersect.h"
#include <cmath>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

int main(int argc, char **argv) try {
    if (argc != 2) throw std::runtime_error("Expected a folder with direct.bin and direct.csv");
    const std::string folder = argv[1];
    std::ifstream file(folder+"/direct.bin", std::ios::binary|std::ios::ate);
    const std::streamoff bytes = file.tellg();
    if (bytes <= 0 || bytes % sizeof(InputFace)) throw std::runtime_error("Invalid input faces");
    std::vector<InputFace> faces(bytes / sizeof(InputFace));
    file.seekg(0);
    if (!file.read(reinterpret_cast<char *>(faces.data()), bytes)) throw std::runtime_error("Incomplete input faces");
    const bake::Geometry scene(faces);
    SoftwareQuery query{scene.faces.data(), scene.nodes.data()};
    std::ifstream suns(folder+"/direct.csv");
    if (!suns) throw std::runtime_error("Missing source positions");
    constexpr int W=1024, H=192, samples=89;
    std::vector<float> direct(W*H);
    V lamp;
    std::string hour;
    while (suns >> hour >> lamp.x >> lamp.y >> lamp.z) {
        #pragma omp parallel for schedule(dynamic,2)
        for (int i=0; i<H; i++) {
            for (int j=0; j<W; j++) {
                // The floor follows the cylinder. Lift 0.31 mm to clear its
                // tessellation without causing measurable displacement.
                const double arc=(-38.5+.02*(j+.5-W*.5))/2560.;
                const double r=2560-.119-.00031;
                V P={float(r*sin(arc)),float(2560.-r*cos(arc)),float(-91.5+.02*(i+.5-H*.5))};
                V N=unitVector(lamp-P), U=unitVector(cross({1,0,0},N)), B=cross(N,U);
                int passed=0;
                for (int k=0; k<samples; k++) {
                    // Equal areas on the relay's 4.625 mrad apparent disc.
                    const float radius=.004625f*sqrtf((k+.5f)/samples);
                    const float phi=2.39996323f*k;
                    V ray=unitVector(N+U*(radius*cosf(phi))+B*(radius*sinf(phi)));
                    if (!query.blocked(P,ray,48.f)) passed++;
                }
                direct[i*W+j]=float(passed)/samples;
            }
        }
        std::ofstream out(folder+"/reference-"+hour+".f32",std::ios::binary);
        if (!out.write(reinterpret_cast<char *>(direct.data()), W*H*sizeof(float))) {
            throw std::runtime_error("Could not save ray visibility");
        }
        std::cout << "Computed reference at hour " << hour << std::endl;
    }
    if (!suns.eof()) throw std::runtime_error("Invalid solar data");
    return 0;
} catch (const std::exception &e) {
    std::cerr << e.what() << std::endl;
    return 1;
}
