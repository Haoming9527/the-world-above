/** Run Node checks, then load the actual Three.js materials in a fresh WebGL2 browser. */
import { strict as assert } from 'node:assert';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { chromium } from 'playwright-core';
import { createFieldSurfaces, fieldCatalog } from '../../src/fieldmats/index.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const ids = Object.keys(fieldCatalog);
const files = new Map();
const compact = process.argv.includes('--compact');
const factory = createFieldSurfaces({
  load(url) {
    const path = join(root, 'public', url);
    assert(existsSync(path), path);
    assert(!files.has(url), `Shared texture reloaded: ${url}`);
    files.set(url, path);
    return new THREE.Texture();
  },
}, { compact });

assert.throws(() => factory('missing'), /Unknown field material/);
assert.throws(() => factory.texture('trail', 'xyz'), /Unknown channel/);
assert.equal(files.size, 0);

let disposed = 0;
for (const id of ids) {
  const before = files.size;
  const onlyColor = factory.texture(id);
  assert.equal(files.size, before + 1);
  assert.equal(factory.texture(id, 'c'), onlyColor);
  const maps = factory.maps(id);
  assert.equal(files.size, before + 3);
  const data = fieldCatalog[id];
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
    assert.equal(map, maps[key]);
    assert.equal(map, factory.texture(id, { map: 'c', normalMap: 'n', roughnessMap: 'r' }[key]));
    map.addEventListener('dispose', () => ++disposed);
    const tile = new THREE.Vector2(...data.meters).applyMatrix3(map.matrix);
    assert(tile.distanceTo(new THREE.Vector2(1, 1)) < 1e-6);
    assert.equal(map.colorSpace, key === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace);
    assert.equal(map.wrapS, THREE.RepeatWrapping);
    assert.equal(map.wrapT, THREE.RepeatWrapping);
    assert.deepEqual(map.repeat.toArray(), data.meters.map(d => 1 / d));
  }
}
factory.dispose();
factory.dispose();
assert.equal(disposed, 3 * ids.length);
assert.equal(files.size, 3 * ids.length);

if (!process.argv.includes('--node-only')) {
  const captures = process.env.FIELD_CHECK_DIR;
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
    for (const path of ['index.js', 'catalog.js', 'sampling.js']) {
      files.set('/' + path, join(root, 'src', 'fieldmats', path));
    }
    for (const path of ['three.core.js', 'three.module.js']) {
      files.set('/' + path, join(root, 'node_modules', 'three', 'build', path));
    }
    await page.route('**/*', async route => {
      const { origin, pathname } = new URL(route.request().url());
      if (origin !== 'http://field.test') return route.abort();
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
    await page.goto('http://field.test/');
    const report = await page.evaluate(async ({ capture, compact }) => {
      const THREE = await import('three');
      const { createFieldSurfaces, fieldCatalog, fieldGLSL } = await import('/index.js');
      const manager = new THREE.LoadingManager();
      const pending = new Promise((resolve, reject) => {
        manager.onLoad = resolve;
        manager.onError = reject;
      });
      const surface = createFieldSurfaces(new THREE.TextureLoader(manager), { compact });
      const ids = Object.keys(fieldCatalog);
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
      const light = new THREE.DirectionalLight(0xffffff, .84);
      scene.add(light);
      const square = new THREE.PlaneGeometry(viewWidth, viewHeight);
      const uv = square.attributes.uv;
      for (let i = 0; i < uv.count; ++i) uv.setXY(i, uv.getX(i) * viewWidth, uv.getY(i) * viewHeight);
      const coupon = new THREE.Mesh(square, mats.alloy);
      scene.add(coupon);
      // A stationary unlit strip verifies that the light change leaves surface detail registered.
      const strip = new THREE.Mesh(square, new THREE.MeshBasicMaterial({ map: mats.meadow.map }));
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
      function render(label, direction, material = mats.alloy) {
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
      // should track the viewer across the coating while the grass stays fixed in space.
      const delta = 240;
      camera.position.x = delta * viewHeight / height * (1 - strip.position.z);
      const slide = render('slide', slope);
      probe(slide, width/2 + shift - delta, height/2);
      probe(slide, width/2 - delta, height - 36);
      camera.position.x = 0;
      mats.alloy.roughness = .75;
      const gloss = render('gloss', slope);
      // Sample a 1.62 m eye height at a grazing angle. UV distance is a metre,
      // even on the large ground plane. The point at the center is 2.6 m ahead.
      const swatches = {};
      light.intensity = 3.6;
      light.color.setRGB(1, .93, .84);
      light.position.set(2, 1.2, -.55);
      scene.add(new THREE.HemisphereLight(0xd5e5ff, 0xa09b8a, .95));
      scene.remove(strip);
      square.dispose();
      const ground = coupon.geometry = new THREE.PlaneGeometry(52, 52);
      const uvGround = ground.attributes.uv;
      for (let i = 0; i < uvGround.count; ++i) {
        uvGround.setXY(i, (uvGround.getX(i) - .5) * 52, (uvGround.getY(i) - .5) * 52);
      }
      coupon.rotation.x = -Math.PI / 2;
      camera.position.set(0, 1.62, 2.6);
      camera.lookAt(0, 0, 0);
      camera.far = 50;
      camera.updateProjectionMatrix();
      for (const id of ids) {
        mats[id].roughness = 1;
        coupon.material = mats[id];
        renderer.render(scene, camera);
        const bytes = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        let total = 0, squareTotal = 0;
        for (let i = 0; i < bytes.length; i += 4) {
          const value = bytes[i] * .2126 + bytes[i+1] * .7152 + bytes[i+2] * .0722;
          total += value;
          squareTotal += value * value;
        }
        const mean = total / (width * height);
        const deviation = Math.sqrt(squareTotal / (width * height) - mean * mean);
        swatches[id] = { mean, deviation };
        if (capture) frames[id] = renderer.domElement.toDataURL('image/png').split(',')[1];
      }
      // Compare Three's automatic UV transform against explicit shader sampling.
      const tex = surface.texture('paving');
      const explicit = new THREE.ShaderMaterial({
        uniforms: { paint: { value: tex }, transform: { value: tex.matrix } },
        vertexShader: `
          uniform mat3 transform;
          varying vec2 pos;
          void main() {
            pos=(transform*vec3(uv,1.)).xy;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader: `
          uniform sampler2D paint;
          varying vec2 pos;
          void main() {
            gl_FragColor = texture2D(paint,pos);
            #include <colorspace_fragment>
          }`,
      });
      function sample(material) {
        coupon.material = material;
        renderer.render(scene, camera);
        const pixels = new Uint8Array(320 * 180 * 4);
        gl.readPixels(width/2 - 160, height/2 - 90, 320, 180, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels;
      }
      const control = sample(new THREE.MeshBasicMaterial({ map: tex }));
      const shader = sample(explicit);
      let metricError = 0;
      for (let i = 0; i < control.length; ++i) metricError = Math.max(metricError, Math.abs(control[i] - shader[i]));
      // Under an orthographic camera, points one exact physical repeat apart
      // should match with stock sampling. Quantify the residual with fieldGLSL.
      const matrix = new THREE.OrthographicCamera(-1.5, 1.5, .5, -.5, .01, 2);
      matrix.position.z = 1;
      const groundDetail = surface.maps('trail');
      const spec = fieldCatalog.trail;
      const mean = compact ? spec.compactAlbedo : spec.albedo;
      const terrain = new THREE.ShaderMaterial({
        uniforms: {
          colorMap: { value: groundDetail.map },
          nMap: { value: groundDetail.normalMap },
          rMap: { value: groundDetail.roughnessMap },
          meanRGB: { value: new THREE.Vector3(...mean) },
          mode: { value: 0 },
        },
        vertexShader: `
          varying vec2 p;
          void main() {
            p=position.xy;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader: `
          ${fieldGLSL}
          uniform sampler2D colorMap, nMap, rMap;
          uniform vec3 meanRGB;
          uniform int mode;
          varying vec2 p;
          void main() {
            FieldUV q = fieldUV(p);
            vec3 col=texture2D(colorMap,p).rgb;
            if (mode==1) col=fieldColor(colorMap,q,meanRGB);
            if (mode==2) col=fieldNormal(nMap,q)*.5+.5;
            if (mode==3) col=vec3(fieldRoughness(rMap,q));
            if (mode==4) col=normalize(2.*fieldSample(nMap,q)-1.)*.5+.5;
            if (mode==5) col=vec3(length(q.weight));
            gl_FragColor=vec4(col,1.);
            #include <colorspace_fragment>
          }`,
      });
      coupon.material = terrain;
      coupon.rotation.x = 0;
      renderer.setSize(768, 256);
      const slopeSamples = {};
      function repeatResidual(mode) {
        terrain.uniforms.mode.value = mode;
        renderer.render(scene, matrix);
        const bytes = new Uint8Array(768 * 256 * 4);
        gl.readPixels(0, 0, 768, 256, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        if (mode === 2 || mode >= 4) slopeSamples[mode] = bytes;
        if (capture) frames['samples' + mode] = renderer.domElement.toDataURL('image/png').split(',')[1];
        let sum = 0;
        for (let y = 0; y < 256; ++y) for (let i = 0; i < 512; ++i) {
          const offset = 4 * (768 * y + i);
          sum += Math.abs(bytes[offset + 1] - bytes[offset + 1025]);
        }
        return sum / (512 * 256);
      }
      const residuals = [0, 1, 2, 3].map(repeatResidual);
      repeatResidual(4);
      repeatResidual(5);
      // A mean of three independent normals flattens relief in the middle
      // of a cell. Compare the tangent RMS there and near lattice vertices.
      const decode = Array.from({ length: 256 }, (_, i) => {
        const s = i / 255;
        return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
      });
      function slopeRMS(mode) {
        const count = [0, 0], sum = [0, 0];
        const sample = slopeSamples[mode];
        for (let i = 0; i < sample.length; i += 4) {
          const weight = decode[slopeSamples[5][i]];
          if (weight > .65 && weight < .95) continue;
          const bin = weight < .95 ? 0 : 1;
          const x = 2 * decode[sample[i]] - 1;
          const y = 2 * decode[sample[i+1]] - 1;
          sum[bin] += x*x + y*y;
          count[bin]++;
        }
        return sum.map((v, i) => Math.sqrt(v / count[i]));
      }
      const slopes = { arithmetic: slopeRMS(4), adjusted: slopeRMS(2) };
      const glError = gl.getError();
      // Three also uploads a renderer-owned DFG lookup table for Standard materials.
      const uploaded = renderer.info.memory.textures;
      surface.dispose();
      const texturesReleased = uploaded - renderer.info.memory.textures;
      renderer.dispose();
      return { model, glError, uploaded, texturesReleased, metricError, residuals, slopes, left, repeat, right, slide, gloss, swatches, frames };
    }, { capture: !!captures, compact });
    assert.deepEqual(errors, []);
    assert.equal(loaded.size, files.size);
    assert.equal(report.glError, 0);
    assert.equal(report.texturesReleased, 3 * ids.length);
    const { arithmetic, adjusted } = report.slopes;
    assert(Math.abs(adjusted[0] - adjusted[1]) < Math.abs(arithmetic[0] - arithmetic[1]),
      'Corrected slope RMS should vary less across the triangular lattice');
    assert(report.residuals[0] < 1, 'Unmodified UVs should repeat at one tile');
    for (const residual of report.residuals.slice(1)) {
      assert(residual > report.residuals[0], 'Each stochastic channel should vary between tiles');
    }
    assert(report.metricError <= 1, 'Custom sampling and Three.js UVs must agree within one code value');
    for (const [id, sample] of Object.entries(report.swatches)) {
      assert(sample.mean > 0 && sample.mean < 255 && sample.deviation > 0, `Blank surface: ${id}`);
    }
    assert.deepEqual(report.left, report.repeat);
    assert.equal(report.left[2], report.right[2]);
    assert(report.left[0] > report.right[0], 'Old highlight should fade');
    assert(report.right[1] > report.left[1], 'New highlight should appear');
    assert(report.slide[1] > report.slide[3], 'Glint should travel relative to the old surface point');
    assert(Math.abs(report.slide[4] - report.right[2]) < 1, 'Grass should stay within one display level');
    assert(report.gloss[1] > report.right[1], 'Smoother lacquer should sharpen the glint');
    for (const [name, pixels] of Object.entries(report.frames)) {
      await writeFile(join(captures, name + '.png'), Buffer.from(pixels, 'base64'));
    }
    delete report.frames;
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
}
