/** Run Node checks, then load the actual Three.js materials in a fresh WebGL2 browser. */
import { strict as assert } from 'node:assert';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { chromium } from 'playwright-core';
import { createSurfaces, surfaceCatalog } from '../../src/surfaces/index.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const ids = Object.keys(surfaceCatalog);
const files = new Map();
const compact = process.argv.includes('--compact');
const factory = createSurfaces({
  load(url) {
    const path = join(root, 'public', url);
    assert(existsSync(path), path);
    assert(!files.has(url), `Shared texture reloaded: ${url}`);
    files.set(url, path);
    return new THREE.Texture();
  },
}, { compact });

for (const id of ids) {
  const data = surfaceCatalog[id];
  const albedo = compact ? data.compactAlbedo : data.albedo;
  const tint = new THREE.Color(0x896245);
  const one = factory(id, { color: tint });
  const two = factory(id);
  assert.notEqual(one, two);
  assert.deepEqual(one.userData.albedo, tint.toArray().map((v, i) => v * albedo[i]));
  assert.deepEqual(two.userData.albedo, albedo);
  assert.equal(two.metalness, data.metalness);
  for (const key of ['map', 'normalMap', 'roughnessMap']) {
    assert.equal(one[key], two[key]);
    const map = one[key];
    assert.equal(map.colorSpace, key === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace);
    assert.equal(map.wrapS, THREE.RepeatWrapping);
    assert.equal(map.wrapT, THREE.RepeatWrapping);
    assert.deepEqual(map.repeat.toArray(), data.meters.map(d => 1 / d));
  }
}
factory.dispose();
assert.equal(files.size, 3 * ids.length);

if (!process.argv.includes('--node-only')) {
  const captures = process.env.SURFACE_CHECK_DIR;
  if (captures) await mkdir(captures, { recursive: true });
  const chrome = process.env.CHROME || '/usr/bin/google-chrome';
  const browser = await chromium.launch({
    executablePath: existsSync(chrome) ? chrome : undefined,
    headless: true,
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'],
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    const loaded = new Set();
    const page = await ctx.newPage();
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    for (const path of ['index.js', 'catalog.js']) {
      files.set('/' + path, join(root, 'src', 'surfaces', path));
    }
    for (const path of ['three.core.js', 'three.module.js']) {
      files.set('/' + path, join(root, 'node_modules', 'three', 'build', path));
    }
    await page.route('**/*', async route => {
      const { origin, pathname } = new URL(route.request().url());
      if (origin !== 'http://material.test') return route.abort();
      if (pathname === '/') return route.fulfill({
        contentType: 'text/html',
        body: '<script type="importmap">{"imports":{"three":"/three.module.js"}}</script>',
      });
      if (files.has(pathname)) {
        loaded.add(pathname);
        return route.fulfill({ path: files.get(pathname) });
      }
      return route.abort();
    });
    await page.goto('http://material.test/');
    const report = await page.evaluate(async ({ capture, compact }) => {
      const THREE = await import('three');
      const { createSurfaces, surfaceCatalog } = await import('/index.js');
      const manager = new THREE.LoadingManager();
      const pending = new Promise((resolve, reject) => {
        manager.onLoad = resolve;
        manager.onError = reject;
      });
      const surface = createSurfaces(new THREE.TextureLoader(manager), { compact });
      const ids = Object.keys(surfaceCatalog);
      const mats = Object.fromEntries(ids.map(id => [id, surface(id)]));
      await pending;
      const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
      const width = 1280, height = 720;
      renderer.setSize(width, height);
      const gl = renderer.getContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const model = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      const fov = 50;
      const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2));
      const viewWidth = viewHeight * width / height;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(fov, width / height, 0.05, 10);
      camera.position.z = 1;
      const light = new THREE.DirectionalLight(0xffffff, .098);
      scene.add(light);
      const square = new THREE.PlaneGeometry(viewWidth, viewHeight);
      const uv = square.attributes.uv;
      for (let i = 0; i < uv.count; ++i) uv.setXY(i, uv.getX(i) * viewWidth, uv.getY(i) * viewHeight);
      const coupon = new THREE.Mesh(square, mats.steel);
      scene.add(coupon);
      // A stationary unlit strip verifies that the light change leaves surface detail registered.
      const strip = new THREE.Mesh(square, new THREE.MeshBasicMaterial({ map: mats.floor.map }));
      strip.position.set(0, .417, .002);
      strip.scale.y = .1;
      scene.add(strip);
      const frames = {};
      const slope = .325;
      const shift = Math.round(slope / viewHeight * height);
      function probe(frame, x, y) {
        const side = 64;
        const pixels = new Uint8Array(side * side * 4);
        gl.readPixels(x - side/2, y - side/2, side, side, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        let sum = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          sum += pixels[i] * .2126 + pixels[i + 1] * .7152 + pixels[i + 2] * .0722;
        }
        frame.push(sum / (side * side));
      }
      function render(label, direction, material = mats.steel) {
        coupon.material = material;
        light.position.set(direction, 0, 1);
        renderer.render(scene, camera);
        const frame = [];
        probe(frame, width/2 - shift, height/2);
        probe(frame, width/2 + shift, height/2);
        probe(frame, width/2, height - 36);
        if (capture) frames[label] = renderer.domElement.toDataURL('image/png').split(',')[1];
        return frame;
      }
      const left = render('left', -slope);
      const repeat = render('repeat', -slope);
      const right = render('right', slope);
      // Translate the eye parallel to the sample. A distant light's specular peak
      // should track the viewer across the metal while the wood stays fixed in space.
      const delta = 240;
      camera.position.x = delta * viewHeight / height * (1 - strip.position.z);
      const slide = render('slide', slope);
      probe(slide, width/2 + shift - delta, height/2);
      probe(slide, width/2 - delta, height - 36);
      camera.position.x = 0;
      mats.steel.roughness = .75;
      const gloss = render('gloss', slope);
      const swatches = {};
      light.intensity = 2.8;
      for (const id of ids) {
        mats[id].roughness = 1;
        swatches[id] = render(id, 1.3, mats[id]);
      }
      const glError = gl.getError();
      const textures = renderer.info.memory.textures;
      renderer.dispose();
      return { model, glError, textures, left, repeat, right, slide, gloss, swatches, frames };
    }, { capture: !!captures, compact });
    assert.deepEqual(errors, []);
    assert.equal(loaded.size, files.size);
    assert.equal(report.glError, 0);
    assert.deepEqual(report.left, report.repeat);
    assert.equal(report.left[2], report.right[2]);
    assert(report.left[0] > report.right[0], 'Old highlight should fade');
    assert(report.right[1] > report.left[1], 'New highlight should appear');
    assert(report.slide[1] > report.slide[3], 'Glint should travel relative to the old surface point');
    assert(Math.abs(report.slide[4] - report.right[2]) < 1, 'Wood should stay within one display level');
    assert(report.gloss[1] > report.right[1], 'Less rough metal should sharpen the glint');
    for (const [name, pixels] of Object.entries(report.frames)) {
      await writeFile(join(captures, name + '.png'), Buffer.from(pixels, 'base64'));
    }
    delete report.frames;
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
}
