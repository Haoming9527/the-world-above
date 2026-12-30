import { Group, Mesh, CylinderGeometry, ClampToEdgeWrapping, RepeatWrapping, ShaderChunk } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pile } from '../surfaces/pile.js';

// Room coordinate convention: the pillows face +Z and the long sides follow Z.
// Furniture UVs are in metres, with V parallel to the board grain.
function joinery(surface) {
  const oak = surface('oak', { name: 'Bed • oiled oak', color: 0xc7b9a9 });
  const inset = surface('oak', { name: 'Bed • fumed oak', color: 0x8c7d73 });
  const ash = surface('ash', { name: 'Bed • ash slats', color: 0xe3d6c9 });
  const batches = new Map([[oak, []],[inset, []],[ash, []]]);
  let piece = 0;
  function board(mat, x, y, z, w, h, d, grain, radius=.004, quality=1) {
    const g = new RoundedBoxGeometry(w, h, d, quality, radius);
    const { position, uv } = g.attributes;
    const sizes = [w,h,d];
    const offsetU = (++piece*.313) % 1.47, offsetV = (piece*.683) % 1.55;
    const a = (grain+1)%3, b = (grain+2)%3;
    const sa = sizes[a], sb = sizes[b];
    for (let i=0; i<uv.count; i++) {
      const face = Math.floor(i*6/uv.count);
      const axis = face>>1;
      if (axis===grain) {
        const endWidth = axis===0 ? d : w;
        const endHeight = axis===1 ? d : h;
        uv.setXY(i,offsetU+uv.getX(i)*endWidth,offsetV+uv.getY(i)*endHeight);
        continue;
      }
      // Unfold the sides as a strip around the board, preserving the
      // longitudinal grain over each eased edge.
      const across = (axis===a ? b : a);
      const useX = across===(axis===0 ? 2 : 0);
      const q = useX ? uv.getX(i) : uv.getY(i);
      const flipped = useX ? face===0 || face===5 : face===2;
      const fraction = flipped ? 1-q : q;
      const side = axis===a
        ? face%2 ? sb+sa+sb*(1-fraction) : sb*fraction
        : face%2 ? 2*sb+sa+sa*fraction : sb+sa*(1-fraction);
      const along = position.getComponent(i,grain)+sizes[grain]*.5;
      uv.setXY(i,offsetU+side,offsetV+along);
    }
    batches.get(mat).push(g.translate(x,y,z));
  }
  function dowel(mat,x,y,z,r,depth) {
    const g = new CylinderGeometry(r,r*.93,depth,16).toNonIndexed();
    g.rotateX(Math.PI/2);
    const {uv, normal}=g.attributes;
    for (let i=0;i<uv.count;i++) {
      const cap=Math.abs(normal.getZ(i))>.95;
      uv.setXY(i,x+uv.getX(i)*(cap ? 2*r : 2*Math.PI*r),y+uv.getY(i)*(cap ? 2*r : depth));
    }
    batches.get(mat).push(g.translate(x,y,z));
  }

  // Apron supported by pegged legs. Recessed slats keep clear of the
  // side rail's bevel while meeting the sprung base at exactly 270 mm.
  for (const sx of [-1,1]) {
    board(inset,.748*sx,.181,0,.06,.094,2.036,2);
    for (const sz of [-1,1]) {
      board(oak,.748*sx,.067,.942*sz,.095,.134,.106,1,.007,2);
      board(oak,.368*sx,.181,.941*sz,.700,.094,.056,0);
    }
    board(oak,.836*sx,.249,0,.158,.042,2.212,2,.005,2);
    board(inset,.866*sx,.607,1.087,.066,.674,.008,1,.003,1);
    board(oak,.866*sx,.612,1.061,.067,.684,.044,1,.005,2);
    for (const y of [.447,.866]) dowel(inset,.866*sx,y,1.0385,.008,.001);
  }
  board(inset,0,.181,0,.036,.094,2.036,2);
  board(oak,0,.067,0,.07,.134,.07,1);
  for (const s of [-1,1])board(oak,0,.249,1.058*s,1.514,.042,.096,0,.004,2);
  for (let i=0; i<15; i++)board(ash,0,.249,(i-7)*.134,1.514,.042,.103,0,.001);
  // Floating headboard with plugs and a recessed shadow gap at the rail.
  board(oak,0,.517,1.064,1.665,.272,.036,0,.004,2);
  board(oak,0,.791,1.064,1.665,.265,.036,0,.004,2);
  board(inset,0,.656,1.086,1.665,.036,.008,0,.003);
  board(oak,0,.944,1.065,1.665,.04,.046,0,.006,2);
  board(inset,0,.196,-1.032,1.556,.064,.028,0,.004);
  for (const sx of [-1,1])dowel(inset,.836*sx,.249,-1.1065,.008,.001);

  const group = new Group();
  group.name = 'Mortised oak bedstead';
  for (const [mat, parts] of batches) {
    const geometry=mergeGeometries(parts);
    geometry.userData.pieces=parts.map(g=>g.attributes.position.count);
    const mesh = new Mesh(geometry,mat);
    mesh.name=mat.name;
    group.add(mesh);
    parts.forEach(g=>g.dispose());
  }
  return group;
}

// The repeat follows the cut pattern in metres. Green is conventional
// roughness. Red and blue carry the crossing yarn normals, and alpha the
// linear, mean-one variation in fibre colour and interstitial visibility.
function wool(mat, source, compact) {
  const { panel, repeat } = source.userData;
  const tile = mat.roughnessMap = source.roughnessMap;
  tile.wrapS = tile.wrapT = RepeatWrapping;
  tile.repeat.set(1/repeat[0],1/repeat[1]);
  tile.anisotropy = mat.map.anisotropy = compact ? 4 : 8;
  tile.updateMatrix();
  mat.customProgramCacheKey = ()=>'handwoven wool';
  mat.onBeforeCompile = shader=>{
    // A narrow cord can cover a sample while missing the pixel centre.
    // Interpolate its radial normal at a covered location. Extrapolation
    // across the edge can otherwise reverse it and flash in raking light.
    for (const stage of ['vertex','fragment']) {
      const chunk = 'normal_pars_'+stage;
      const key = stage+'Shader';
      shader[key] = shader[key].replace('#include <'+chunk+'>',
        ShaderChunk[chunk].replace('varying vec3 vNormal;', 'centroid varying vec3 vNormal;'));
    }
    shader.uniforms.clothSpan = {value:[panel[2],panel[0]]};
    shader.fragmentShader = 'uniform vec2 clothSpan;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',/* glsl */`
        vec4 strands = texture2D(roughnessMap,vRoughnessMapUv);
        float fromTie = min(vNormalMapUv.x,1.-vNormalMapUv.x)*clothSpan.x+clothSpan.y;
        float woven = smoothstep(-.004,.004,fromTie);
        // Keep the same mean dye reflectance across mip levels. A pale
        // yarn has less headroom in its red channel than the rust field.
        vec3 variation = min(diffuseColor.rgb*vec3(.84,1.,1.10),.88*(1.-diffuseColor.rgb));
        diffuseColor.rgb += variation*(strands.a/.47 - 1.)*woven;
        float roughnessFactor = mix(.91,strands.g,woven);
      `)
      .replace('#include <lights_physical_fragment>',/* glsl */`
        #include <lights_physical_fragment>
        #ifdef USE_SHEEN
          // The tightly twisted ends have a lower nap than the broad cloth.
          material.sheenColor *= mix(.30,1.,woven);
        #endif
      `)
      .replace('#include <normal_fragment_maps>',/* glsl */`
        vec3 crease = texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
        vec2 slope = crease.xy/max(.25,crease.z)+.52*woven*(strands.rb*2.-1.);
        normal = normalize(tbn*vec3(slope*normalScale,1.));
      `);
  };
  pile(mat,[.288,.19,.144],.65);
}

const finishes = {
  left:   ['linen', 0xf4f6f8],
  right:  ['linen', 0xffffff],
  accent: ['weave', 0xe7b899],
  duvet:  ['linen', 0xf9f9ff],
  throw:  ['weave', 0xffffff],
  sheet:  ['linen', 0xebeef5],
};

/** Load the CPU-simulated, finite-thickness cloth and assemble its support. */
export async function createBed({ surface,loadGLB,compact=false }) {
  const root = new Group();
  root.name = 'Linen and oak';
  const linen = await loadGLB(compact ? '/bed/sleep-compact.glb' : '/bed/sleep.glb');
  linen.traverse(mesh=>{
    if (!mesh.isMesh) return;
    const tag=mesh.material.name;
    const [finish,color]=finishes[tag];
    const mat=surface(finish,{name:`Bed • ${tag}`,color});
    const source=mesh.material;
    const { panel,albedo }=source.userData;
    if (panel) {
      const [x,y,w,d]=panel;
      function setSheet(texture) {
        texture.wrapS=texture.wrapT=ClampToEdgeWrapping;
        texture.repeat.set(1/w,1/d);
        texture.offset.set(-x/w,-y/d);
        texture.anisotropy=4;
        texture.updateMatrix();
        return texture;
      }
      if(source.normalMap) {
        mat.normalMap=setSheet(source.normalMap);
        mat.normalScale.set(w/Math.min(w,d),d/Math.min(w,d));
      }
      if(source.map) {
        mat.map=setSheet(source.map);
        mat.userData.albedo=albedo;
      }
    }
    if (source.userData.repeat) wool(mat,source,compact);
    mesh.material=mat;
    source.dispose();
    mesh.name=`Bed • ${tag}`;
  });
  root.add(joinery(surface), linen);
  root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
  return root;
}
