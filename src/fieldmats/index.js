import * as THREE from 'three';
import { fieldCatalog } from './catalog.js';

export { fieldCatalog };
export { fieldGLSL } from './sampling.js';

/**
 * Metric, repeating material sets. The first request loads only the maps
 * it needs. A custom terrain shader can borrow one channel with .texture().
 */
export function createFieldSurfaces(loader = new THREE.TextureLoader(), { compact = false } = {}) {
  const base = compact ? '/fieldmats/compact/' : '/fieldmats/';
  const textures = new Map();
  const sets = new Map();

  function texture(id, suffix = 'c') {
    if (!Object.hasOwn(fieldCatalog, id)) throw new Error(`Unknown field material: ${id}`);
    if (suffix !== 'c' && suffix !== 'n' && suffix !== 'r') throw new Error(`Unknown channel: ${suffix}`);
    const key = `${id}-${suffix}`;
    if (!textures.has(key)) {
      const [width, height] = fieldCatalog[id].meters;
      const folder = id === 'meadow' && suffix !== 'r' ? base.replace('/fieldmats/', '/understory/') : base;
      const map = loader.load(folder + key + '.webp');
      map.name = key;
      if (suffix === 'r') map.format = THREE.RGFormat;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(1 / width, 1 / height);
      map.colorSpace = suffix === 'c' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      map.anisotropy = (suffix === 'c' ? 8 : 4) / (compact ? 2 : 1);
      map.updateMatrix();
      textures.set(key, map);
    }
    return textures.get(key);
  }

  function maps(id) {
    if (!sets.has(id)) {
      sets.set(id, Object.freeze({
        map: texture(id),
        normalMap: texture(id, 'n'),
        roughnessMap: texture(id, 'r'),
      }));
    }
    return sets.get(id);
  }

  function surface(id, params = {}) {
    const channels = maps(id);
    const spec = fieldCatalog[id];
    if (typeof params.normalScale === 'number') {
      params = { ...params, normalScale: new THREE.Vector2().setScalar(params.normalScale) };
    }
    const mat = new THREE.MeshStandardMaterial({
      name: id,
      metalness: spec.metalness,
      ...channels,
      ...params,
    });
    const tint = mat.color.toArray();
    const reflectance = compact ? spec.compactAlbedo : spec.albedo;
    const color = mat.map === channels.map ? reflectance : [1, 1, 1];
    mat.userData = {
      ...mat.userData,
      surface: id,
      albedo: color.map((value, i) => value * tint[i]),
    };
    return mat;
  }

  surface.texture = texture;
  surface.maps = maps;
  surface.dispose = () => {
    for (const map of textures.values()) map.dispose();
    sets.clear();
    textures.clear();
  };
  return surface;
}
