/**
 * Optional WebGL2 fragment include for unstructured ground. Pass a metric
 * coordinate divided by the physical repeat size, before wrapping. No UV
 * rotations, so all three samples share a single terrain tangent frame.
 */
export const fieldGLSL = /* glsl */ `
struct FieldUV {
  vec2 a; vec2 b; vec2 c;
  vec2 dx; vec2 dy;
  vec3 weight;
};

vec2 fieldOffset(vec2 cell) {
  uvec2 id = uvec2(ivec2(cell));
  uvec2 h = id * uvec2(1282255139u, 420247817u) + id.yx + uvec2(479u, 599u);
  h = (h ^ (h.yx >> 13u)) * uvec2(16777619u, 2654435761u);
  h = (h ^ (h.yx >> 16u)) * uvec2(2654435761u, 16777619u);
  return vec2(h >> 8u) * (1. / 16777216.);
}

FieldUV fieldUV(vec2 tile) {
  // Divide the ground into equilateral triangles. Adjacent triangles use the
  // same image offsets and weights at the two ends of their shared edge.
  vec2 lattice = vec2(tile.x - tile.y * .57735027, tile.y * 1.15470054);
  vec2 cell = floor(lattice);
  vec2 f = fract(lattice);
  float back = step(1., f.x + f.y);
  vec3 w = vec3(abs(1. - f.x - f.y), mix(f, 1. - f, back));
  w *= w;
  w /= dot(w, vec3(1.));
  return FieldUV(
    tile + fieldOffset(cell + vec2(back)),
    tile + fieldOffset(cell + vec2(1. - back, back)),
    tile + fieldOffset(cell + vec2(back, 1. - back)),
    dFdx(tile), dFdy(tile), w
  );
}

vec3 fieldSample(sampler2D tex, FieldUV p) {
  return textureGrad(tex, p.a, p.dx, p.dy).rgb * p.weight.x
       + textureGrad(tex, p.b, p.dx, p.dy).rgb * p.weight.y
       + textureGrad(tex, p.c, p.dx, p.dy).rgb * p.weight.z;
}

vec3 fieldColor(sampler2D tex, FieldUV p, vec3 meanRGB) {
  // Correct the contrast loss when three unrelated areas overlap.
  vec3 v = fieldSample(tex, p) - meanRGB;
  return clamp(meanRGB + v * inversesqrt(dot(p.weight, p.weight)), 0., 1.);
}

vec3 fieldNormal(sampler2D tex, FieldUV p) {
  // Preserve tangent slope variance where independent samples overlap.
  // Otherwise the center of every triangular cell looks flatter in raking light.
  vec3 n = 2. * fieldSample(tex, p) - 1.;
  return normalize(vec3(n.xy, n.z * length(p.weight)));
}

float fieldRoughness(sampler2D tex, FieldUV p) {
  vec3 r = vec3(textureGrad(tex, p.a, p.dx, p.dy).g,
                textureGrad(tex, p.b, p.dx, p.dy).g,
                textureGrad(tex, p.c, p.dx, p.dy).g);
  return sqrt(dot(r * r, p.weight));
}
`;
