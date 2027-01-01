import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

const ROOT = '/home/antigravity/wonder-shop';
const FOOD_DIR = path.join(ROOT, 'raw_assets/food');
const OUT_DIR = path.join(ROOT, 'public/assets/sprites/food_raw');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MODELS = [
  'cup-tea', 'cup-coffee', 'honey', 'croissant', 'donut-sprinkles',
  'cupcake', 'cake-birthday', 'apple', 'orange', 'grapes',
  'pineapple', 'cheese', 'bread', 'cookie-chocolate', 'chocolate',
  'lollypop', 'ice-cream', 'bowl-soup', 'pizza', 'burger-cheese',
  'pie', 'pancakes', 'bottle-oil', 'lemon', 'muffin',
  'fries', 'egg', 'mushroom'
];

const HTML = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>body{margin:0;background:transparent;overflow:hidden;}</style></head>
<body>
<canvas id="c" width="256" height="256"></canvas>
<script type="importmap">
{
  "imports": {
    "three": "/node_modules/three/build/three.module.js",
    "three/addons/": "/node_modules/three/examples/jsm/"
  }
}
</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(256, 256);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();

// Consistent warm cartoon studio lighting
const hemi = new THREE.HemisphereLight(0xfff6e5, 0x5c4366, 1.35);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xfff0d4, 1.9);
key.position.set(3.5, 5.5, 4.5);
scene.add(key);

const rim = new THREE.DirectionalLight(0xffd299, 0.85);
rim.position.set(-4, 2.5, -3);
scene.add(rim);

const fill = new THREE.DirectionalLight(0xcfe4ff, 0.55);
fill.position.set(-3, 1.5, 4);
scene.add(fill);

// Consistent camera angle (front-elevated 3/4 view)
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const loader = new GLTFLoader();

window.renderModel = async (name) => {
  while (scene.children.length > 4) {
    scene.remove(scene.children[scene.children.length - 1]);
  }
  const gltf = await loader.loadAsync('/food/' + name + '.glb');
  const root = gltf.scene;
  scene.add(root);

  // Boost saturation/warmth slightly for cartoon pop
  root.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.roughness !== undefined) m.roughness = Math.min(m.roughness, 0.72);
        if (m.metalness !== undefined) m.metalness = Math.min(m.metalness, 0.15);
      }
    }
  });

  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  root.position.sub(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 1.12 / maxDim;
  root.scale.setScalar(scale);

  // Fixed camera angle for EVERY model: slight elevation + slight 3/4 turn
  const dist = 3.6;
  const az = 0.42; // ~24 deg
  const el = 0.44; // ~25 deg
  camera.position.set(
    dist * Math.cos(el) * Math.sin(az),
    dist * Math.sin(el),
    dist * Math.cos(el) * Math.cos(az)
  );
  camera.lookAt(0, 0, 0);

  renderer.clear();
  renderer.render(scene, camera);
  return canvas.toDataURL('image/png');
};
window.ready = true;
</script>
</body>
</html>`;

const MIME = {
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.html': 'text/html',
};

const server = http.createServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(HTML);
    return;
  }
  let filePath;
  if (req.url.startsWith('/food/')) {
    filePath = path.join(FOOD_DIR, req.url.slice('/food/'.length));
  } else if (req.url.startsWith('/node_modules/')) {
    filePath = path.join(ROOT, req.url);
  } else {
    res.writeHead(404);
    res.end();
    return;
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end();
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(0, '127.0.0.1', () => {
  const port = server.address().port;
  console.log('Baker server on port', port);
  const pyScript = `
import base64, json, os
from playwright.sync_api import sync_playwright

models = ${JSON.stringify(MODELS)}
out_dir = ${JSON.stringify(OUT_DIR)}

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'])
    page = browser.new_page(viewport={'width': 256, 'height': 256})
    page.goto('http://127.0.0.1:${port}/')
    page.wait_for_function('window.ready === true', timeout=15000)
    for m in models:
        data_url = page.evaluate('(m) => window.renderModel(m)', m)
        b64 = data_url.split(',', 1)[1]
        with open(os.path.join(out_dir, m + '.png'), 'wb') as f:
            f.write(base64.b64decode(b64))
    browser.close()
print('Rendered', len(models), 'models')
`;
  const py = spawn('python3', ['-'], { stdio: ['pipe', 'inherit', 'inherit'] });
  py.stdin.write(pyScript);
  py.stdin.end();
  py.on('close', (code) => {
    server.close();
    process.exit(code || 0);
  });
});
