import * as THREE from 'three';
import { surfaceCatalog } from './catalog.js';

export { surfaceCatalog };

/**
 * Return a factory of independently tintable finishes. UV distance is in metres.
 * One shared texture set is loaded lazily per finish for the lifetime of the factory.
 * Baking in Node works with { load: () => new THREE.Texture() }.
 */
export function createSurfaces(loader = new THREE.TextureLoader(), { compact = false } = {}) {
  const url = compact ? '/surfaces/compact/' : '/surfaces/';
  const cache = new Map();

  function texture(id, suffix) {
    const [width, height] = surfaceCatalog[id].meters;
    const map = loader.load(`${url}${id}-${suffix}.webp`);
    map.name = `${id}-${suffix}`;
    if (suffix === 'r') map.format = THREE.RGFormat;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1 / width, 1 / height);
    map.colorSpace = suffix === 'c' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    map.anisotropy = (suffix === 'c' ? 8 : 4) / (compact ? 2 : 1);
    map.updateMatrix();
    return map;
  }

  function surface(id, params = {}) {
    if (!Object.hasOwn(surfaceCatalog, id)) throw new Error(`Unknown architectural finish: ${id}`);
    const spec = surfaceCatalog[id];
    let maps = cache.get(id);
    if (!maps) {
      maps = { map: texture(id, 'c'), normalMap: texture(id, 'n'), roughnessMap: texture(id, 'r') };
      cache.set(id, maps);
    }
    if (typeof params.normalScale === 'number') {
      params = { ...params, normalScale: new THREE.Vector2().setScalar(params.normalScale) };
    }
    const material = new THREE.MeshStandardMaterial({
      name: id,
      metalness: spec.metalness,
      ...maps,
      ...params,
    });
    const tint = material.color.toArray();
    const reflectance = compact ? spec.compactAlbedo : spec.albedo;
    const base = material.map === maps.map ? reflectance : [1, 1, 1];
    material.userData = {
      ...material.userData,
      surface: id,
      albedo: base.map((v, i) => v * tint[i]),
    };
    return material;
  }

  // Dispose owned maps only after all borrowers have been removed from the scene.
  surface.dispose = () => {
    for (const maps of cache.values()) {
      for (const map of Object.values(maps)) map.dispose();
    }
    cache.clear();
  };
  return surface;
}
