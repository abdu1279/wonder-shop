// Shared Single-Context Three.js 3D Studio Renderer for Wonder Shop
// Renders 5 real-time 3D low-poly scenes using scissor viewports:
// 1) Cutting Board + 3D Chef Knife
// 2) Frying Pan + Stove Grate + 3D Flames & Steam
// 3) Warm Oven + Knobs + Handle + Glowing Rack
// 4) Serving Plate + Cutlery + Finished 3D Dish
// 5) Selected Food Item 3D Turntable Preview

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const INGREDIENT_GLB = {
  egg:       'egg-cooked.glb',
  honey:     'honey.glb',
  bread:     'loaf-round.glb',
  cheese:    'cheese-cut.glb',
  burger:    'burger-cheese-double.glb',
  apple:     'apple.glb',
  mushroom:  'mushroom.glb',
  lemon:     'lemon.glb',
  chocolate: 'chocolate.glb',
  tea:       'cup-tea.glb',
  croissant: 'croissant.glb',
  pizza:     'pizza.glb',
};

export const RECIPE_GLB = {
  honey_pancakes: 'pancakes.glb',
  cheese_toast:   'croissant.glb',
  wonder_burger:  'burger-cheese-double.glb',
  veggie_pizza:   'pizza.glb',
  apple_pie:      'pie.glb',
  tea_croissant:  'cup-tea.glb',
  birthday_cake:  'cake-birthday.glb',
};

function makeStudioScene(bgColor = null) {
  const scene = new THREE.Scene();
  if (bgColor !== null) scene.background = new THREE.Color(bgColor);

  const hemi = new THREE.HemisphereLight(0xfff8ea, 0x7b563c, 1.35);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff2d6, 1.85);
  key.position.set(2.8, 5.2, 3.6);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 14;
  key.shadow.camera.left = -2.6;
  key.shadow.camera.right = 2.6;
  key.shadow.camera.top = 2.6;
  key.shadow.camera.bottom = -2.6;
  key.shadow.bias = -0.002;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xffcf88, 0.85);
  rim.position.set(-3.2, 2.5, -2.5);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xd4ebff, 0.45);
  fill.position.set(-2.5, 1.8, 3.2);
  scene.add(fill);

  return scene;
}

export class Kitchen3DRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setScissorTest(true);

    this.loader = new GLTFLoader();
    this.modelCache = new Map();

    // Viewport DOM targets registered by main.js
    this.slots = {};
    this.views = {};
    this.mountedKeys = {
      cutting: null,
      pan: null,
      oven: null,
      plate: null,
      preview: null,
    };

    this.buildCuttingView();
    this.buildPanView();
    this.buildOvenView();
    this.buildPlateView();
    this.buildPreviewView();
  }

  registerSlots(slotMap) {
    this.slots = slotMap;
  }

  async preloadModels() {
    const files = [...new Set([...Object.values(INGREDIENT_GLB), ...Object.values(RECIPE_GLB)])];
    await Promise.all(
      files.map(async (file) => {
        try {
          const gltf = await this.loader.loadAsync(`./food/${file}`);
          const root = gltf.scene;
          // Normalize to unit height/width with bottom-center at (0,0,0)
          const box = new THREE.Box3().setFromObject(root);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const s = 1.0 / maxDim;

          const holder = new THREE.Group();
          root.scale.setScalar(s);
          root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
          root.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
              if (o.material) {
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                mats.forEach((m) => {
                  if (m.roughness !== undefined) m.roughness = Math.min(m.roughness, 0.62);
                  if (m.metalness !== undefined) m.metalness = Math.min(m.metalness, 0.15);
                });
              }
            }
          });
          holder.add(root);
          this.modelCache.set(file, holder);
        } catch (err) {
          console.error('Failed to preload GLB:', file, err);
        }
      })
    );
  }

  cloneModel(file, scale = 1.0) {
    const src = this.modelCache.get(file);
    if (!src) return null;
    const copy = src.clone(true);
    copy.scale.setScalar(scale);
    return copy;
  }

  // ==================== 1. CUTTING BOARD 3D VIEW ====================
  buildCuttingView() {
    const scene = makeStudioScene();
    const camera = new THREE.PerspectiveCamera(34, 1.8, 0.1, 30);
    camera.position.set(0.15, 2.25, 2.75);
    camera.lookAt(0, 0.12, 0);

    // Warm countertop surface receiving shadows
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe8be82, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Thick wooden butcher-block cutting board
    const boardGroup = new THREE.Group();
    const woodMain = new THREE.MeshStandardMaterial({ color: 0xc98443, roughness: 0.58 });
    const woodStripe = new THREE.MeshStandardMaterial({ color: 0xaf6b30, roughness: 0.62 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 1.38), woodMain);
    board.position.y = 0.08;
    board.castShadow = true;
    board.receiveShadow = true;
    boardGroup.add(board);

    // Butcher-block stripes on top
    for (let i = -3; i <= 3; i += 2) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 1.34), woodStripe);
      strip.position.set(i * 0.25, 0.162, 0);
      strip.receiveShadow = true;
      boardGroup.add(strip);
    }

    // Wooden handle tab on right side
    const handleTab = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.44), woodStripe);
    handleTab.position.set(1.18, 0.07, 0);
    handleTab.castShadow = true;
    boardGroup.add(handleTab);

    // Tiny ceramic herb/spice bowl in back-left corner so station feels alive
    const bowlMat = new THREE.MeshStandardMaterial({ color: 0xf7f3e8, roughness: 0.35 });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.16, 16), bowlMat);
    bowl.position.set(-1.32, 0.08, -0.42);
    bowl.castShadow = true;
    boardGroup.add(bowl);
    const herbs = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x4ca65a, roughness: 0.8 })
    );
    herbs.scale.set(1, 0.45, 1);
    herbs.position.set(-1.32, 0.15, -0.42);
    boardGroup.add(herbs);

    scene.add(boardGroup);

    // 3D Chef Knife (handle + bolster + metallic blade)
    const knife = new THREE.Group();
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.5 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xe6eef6, metalness: 0.72, roughness: 0.22 });
    const kHandle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.09), handleMat);
    kHandle.position.set(0.44, 0, 0);
    kHandle.castShadow = true;
    knife.add(kHandle);
    const kBlade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.19, 0.025), metalMat);
    kBlade.position.set(-0.14, -0.02, 0);
    kBlade.castShadow = true;
    knife.add(kBlade);
    knife.position.set(0.75, 0.22, 0.45);
    knife.rotation.set(Math.PI / 2, 0, -0.25);
    scene.add(knife);

    const itemSlot = new THREE.Group();
    itemSlot.position.set(-0.08, 0.17, 0);
    scene.add(itemSlot);

    this.views.cutting = { scene, camera, itemSlot, knife };
  }

  // ==================== 2. FRYING PAN 3D VIEW ====================
  buildPanView() {
    const scene = makeStudioScene();
    const camera = new THREE.PerspectiveCamera(34, 1.8, 0.1, 30);
    camera.position.set(0, 2.35, 2.8);
    camera.lookAt(0, 0.18, 0);

    // Brushed stovetop surface
    const stoveTop = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 6),
      new THREE.MeshStandardMaterial({ color: 0xd9c2ad, roughness: 0.65, metalness: 0.12 })
    );
    stoveTop.rotation.x = -Math.PI / 2;
    stoveTop.receiveShadow = true;
    scene.add(stoveTop);

    // Dark stove burner base + crossed iron grates
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a3245, roughness: 0.55, metalness: 0.45 });
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.86, 0.08, 24), ironMat);
    burner.position.y = 0.04;
    burner.receiveShadow = true;
    scene.add(burner);

    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.08), ironMat);
      bar.position.y = 0.09;
      bar.rotation.y = (i * Math.PI) / 4;
      scene.add(bar);
    }

    // 3D Gas Flames ring (visible when cooking!)
    const flamesGroup = new THREE.Group();
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xff9d2e,
      emissive: 0xff5a1f,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 7), flameMat);
      cone.position.set(Math.cos(ang) * 0.62, 0.18, Math.sin(ang) * 0.62);
      flamesGroup.add(cone);
    }
    flamesGroup.visible = false;
    scene.add(flamesGroup);

    // 3D Cast-iron Skillet / Frying Pan
    const panGroup = new THREE.Group();
    panGroup.position.y = 0.18;
    const panMat = new THREE.MeshStandardMaterial({ color: 0x2c3448, roughness: 0.38, metalness: 0.55 });
    const panBase = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.72, 0.22, 28), panMat);
    panBase.position.y = 0.11;
    panBase.castShadow = true;
    panBase.receiveShadow = true;
    panGroup.add(panBase);

    // Inner dark cooking surface
    const panInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 0.03, 24),
      new THREE.MeshStandardMaterial({ color: 0x1b2130, roughness: 0.28, metalness: 0.4 })
    );
    panInner.position.y = 0.21;
    panInner.receiveShadow = true;
    panGroup.add(panInner);

    // Long wooden-grip pan handle
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.085, 0.95, 12),
      new THREE.MeshStandardMaterial({ color: 0x9c5729, roughness: 0.55 })
    );
    handle.rotation.z = Math.PI / 2 - 0.18;
    handle.position.set(1.18, 0.28, 0.12);
    handle.castShadow = true;
    panGroup.add(handle);

    scene.add(panGroup);

    // 3D Steam puffs rising when cooking
    const steamGroup = new THREE.Group();
    const steamMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      roughness: 0.95,
    });
    const steamPuffs = [];
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), steamMat);
      puff.userData = { phase: i * 1.55, ox: (i - 1.5) * 0.24 };
      steamGroup.add(puff);
      steamPuffs.push(puff);
    }
    steamGroup.visible = false;
    scene.add(steamGroup);

    const itemSlot = new THREE.Group();
    itemSlot.position.set(0, 0.41, 0);
    scene.add(itemSlot);

    this.views.pan = { scene, camera, itemSlot, flamesGroup, steamGroup, steamPuffs };
  }

  // ==================== 3. WARM OVEN 3D VIEW ====================
  buildOvenView() {
    const scene = makeStudioScene();
    const camera = new THREE.PerspectiveCamera(34, 1.8, 0.1, 30);
    camera.position.set(0.1, 1.45, 3.15);
    camera.lookAt(0, 0.65, 0);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe3b984, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // 3D Cartoon Oven Body (warm cream/terracotta enamel)
    const ovenGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe67e45, roughness: 0.42 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff3d8, roughness: 0.45 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe8eff5, metalness: 0.78, roughness: 0.2 });

    // Outer oven shell (back, top, bottom, left, right so interior cavity is genuinely 3D!)
    const addBox = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      ovenGroup.add(m);
      return m;
    };

    addBox(2.2, 0.18, 1.35, 0, 0.09, 0, bodyMat);     // bottom
    addBox(2.2, 0.34, 1.35, 0, 1.28, 0, creamMat);    // top control panel header
    addBox(0.24, 1.04, 1.35, -0.98, 0.68, 0, bodyMat);// left side
    addBox(0.24, 1.04, 1.35, 0.98, 0.68, 0, bodyMat); // right side
    const backWall = addBox(1.76, 1.04, 0.16, 0, 0.68, -0.58, new THREE.MeshStandardMaterial({
      color: 0x4b2f24,
      emissive: 0xff7b24,
      emissiveIntensity: 0.22,
      roughness: 0.7,
    }));

    // 3 Sculpted 3D Oven Knobs on top control panel
    for (const kx of [-0.62, 0, 0.62]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.12, 16), chromeMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(kx, 1.28, 0.71);
      ovenGroup.add(knob);
    }

    // Chrome Oven Door Handle across top of opening
    const doorHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.35, 12), chromeMat);
    doorHandle.rotation.z = Math.PI / 2;
    doorHandle.position.set(0, 1.04, 0.76);
    ovenGroup.add(doorHandle);

    // Metal baking tray on interior wire rack
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.95), chromeMat);
    tray.position.set(0, 0.38, -0.02);
    tray.receiveShadow = true;
    ovenGroup.add(tray);

    // Warm interior oven point light (brightens strongly while baking!)
    const ovenLight = new THREE.PointLight(0xff9b38, 1.4, 4.5);
    ovenLight.position.set(0, 0.92, 0.15);
    ovenGroup.add(ovenLight);

    scene.add(ovenGroup);

    const itemSlot = new THREE.Group();
    itemSlot.position.set(0, 0.42, 0.05);
    scene.add(itemSlot);

    this.views.oven = { scene, camera, itemSlot, backWall, ovenLight };
  }

  // ==================== 4. SERVING PLATE 3D VIEW ====================
  buildPlateView() {
    const scene = makeStudioScene();
    const camera = new THREE.PerspectiveCamera(34, 1.8, 0.1, 30);
    camera.position.set(0, 2.35, 2.75);
    camera.lookAt(0, 0.14, 0);

    // Bright tablecloth / counter background
    const table = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 6),
      new THREE.MeshStandardMaterial({ color: 0xcce8f7, roughness: 0.85 })
    );
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    scene.add(table);

    // Woven cream placemat
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 0.03, 1.55),
      new THREE.MeshStandardMaterial({ color: 0xf7e7c6, roughness: 0.9 })
    );
    mat.position.y = 0.015;
    mat.receiveShadow = true;
    scene.add(mat);

    // Whole plate assembly group (slides smoothly on Serve!)
    const plateGroup = new THREE.Group();

    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.05 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5c23b, roughness: 0.28, metalness: 0.6 });

    const plateOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 0.12, 32), ceramicMat);
    plateOuter.position.y = 0.09;
    plateOuter.castShadow = true;
    plateOuter.receiveShadow = true;
    plateGroup.add(plateOuter);

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.025, 10, 32), goldMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.155;
    plateGroup.add(goldRing);

    const itemSlot = new THREE.Group();
    itemSlot.position.set(0, 0.16, 0);
    plateGroup.add(itemSlot);

    scene.add(plateGroup);

    // Silver 3D Fork & Knife beside the plate
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2eaf2, metalness: 0.78, roughness: 0.22 });
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.95), silverMat);
    fork.position.set(-1.12, 0.05, 0.05);
    fork.castShadow = true;
    scene.add(fork);

    const tableKnife = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 1.0), silverMat);
    tableKnife.position.set(1.12, 0.05, 0.05);
    tableKnife.castShadow = true;
    scene.add(tableKnife);

    this.views.plate = { scene, camera, plateGroup, itemSlot };
  }

  // ==================== 5. SELECTED FOOD 3D PREVIEW ====================
  buildPreviewView() {
    const scene = makeStudioScene();
    const camera = new THREE.PerspectiveCamera(32, 1.25, 0.1, 30);
    camera.position.set(0, 1.35, 2.55);
    camera.lookAt(0, 0.42, 0);

    // Wooden & gold turntable pedestal
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.86, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: 0xc27b3c, roughness: 0.5 })
    );
    pedBase.position.y = 0.08;
    pedBase.receiveShadow = true;
    pedBase.castShadow = true;
    scene.add(pedBase);

    const pedRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.035, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0xffd24c, metalness: 0.55, roughness: 0.28 })
    );
    pedRim.rotation.x = Math.PI / 2;
    pedRim.position.y = 0.16;
    scene.add(pedRim);

    const itemSlot = new THREE.Group();
    itemSlot.position.set(0, 0.17, 0);
    scene.add(itemSlot);

    this.views.preview = { scene, camera, itemSlot };
  }

  // ==================== SYNC GAME STATE TO 3D MODELS ====================
  syncStationItem(viewKey, glbFile, scale = 0.92) {
    if (this.mountedKeys[viewKey] === glbFile) return;
    this.mountedKeys[viewKey] = glbFile;

    const slot = this.views[viewKey]?.itemSlot;
    if (!slot) return;
    while (slot.children.length > 0) slot.remove(slot.children[0]);

    if (!glbFile) return;
    const model = this.cloneModel(glbFile, scale);
    if (model) slot.add(model);
  }

  syncPlate(items, isComplete, recipeId) {
    const key = isComplete ? `complete:${recipeId}` : `items:${items.map((i) => i.ingredient).join(',')}`;
    if (this.mountedKeys.plate === key) return;
    this.mountedKeys.plate = key;

    const slot = this.views.plate.itemSlot;
    while (slot.children.length > 0) slot.remove(slot.children[0]);

    if (isComplete && recipeId && RECIPE_GLB[recipeId]) {
      const dish = this.cloneModel(RECIPE_GLB[recipeId], 1.15);
      if (dish) slot.add(dish);
      return;
    }

    const count = items.length;
    items.forEach((p, idx) => {
      const file = INGREDIENT_GLB[p.ingredient];
      const model = this.cloneModel(file, count > 1 ? 0.68 : 0.88);
      if (!model) return;
      if (count > 1) {
        const ang = (idx / count) * Math.PI * 2;
        model.position.set(Math.cos(ang) * 0.34, 0, Math.sin(ang) * 0.28);
      }
      slot.add(model);
    });
  }

  // ==================== RENDER ALL 5 SCISSOR VIEWPORTS ====================
  render(state, isComplete, t) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio()) ||
        this.canvas.height !== Math.round(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
    }

    // Sync 3D models to current state
    this.syncStationItem('cutting', state.stations.cutting.item ? INGREDIENT_GLB[state.stations.cutting.item] : null, 0.92);
    this.syncStationItem('pan', state.stations.pan.item ? INGREDIENT_GLB[state.stations.pan.item] : null, 0.88);
    this.syncStationItem('oven', state.stations.oven.item ? INGREDIENT_GLB[state.stations.oven.item] : null, 0.85);
    this.syncPlate(state.stations.plate.items, isComplete, state.currentRecipe?.id);

    const previewGlb = state.selectedIngredient
      ? INGREDIENT_GLB[state.selectedIngredient]
      : (state.currentRecipe ? RECIPE_GLB[state.currentRecipe.id] : null);
    this.syncStationItem('preview', previewGlb, 1.05);

    // Animate 3D stations
    const cutView = this.views.cutting;
    const cutWorking = state.stations.cutting.status === 'working';
    if (cutWorking) {
      cutView.knife.position.set(0.18, 0.62 + Math.abs(Math.sin(t * 14)) * 0.26, 0.08);
      cutView.knife.rotation.set(0, 0.15, -0.25 + Math.sin(t * 14) * 0.22);
      cutView.itemSlot.scale.set(1 + Math.sin(t * 14) * 0.06, 1 - Math.sin(t * 14) * 0.08, 1);
    } else {
      cutView.knife.position.set(0.75, 0.22, 0.45);
      cutView.knife.rotation.set(Math.PI / 2, 0, -0.25);
      cutView.itemSlot.scale.setScalar(1);
    }

    const panView = this.views.pan;
    const panWorking = state.stations.pan.status === 'working';
    panView.flamesGroup.visible = panWorking;
    panView.steamGroup.visible = panWorking;
    if (panWorking) {
      panView.flamesGroup.scale.y = 0.85 + Math.sin(t * 22) * 0.28;
      panView.itemSlot.position.y = 0.41 + Math.abs(Math.sin(t * 11)) * 0.07;
      panView.itemSlot.rotation.y = Math.sin(t * 5) * 0.25;
      panView.steamPuffs.forEach((p) => {
        const cycle = ((t * 1.4 + p.userData.phase) % 1.4) / 1.4;
        p.position.set(p.userData.ox + Math.sin(t * 3 + p.userData.phase) * 0.08, 0.65 + cycle * 0.85, 0);
        p.scale.setScalar(0.6 + cycle * 1.1);
      });
    } else {
      panView.itemSlot.position.y = 0.41;
      panView.itemSlot.rotation.y = 0;
    }

    const ovenView = this.views.oven;
    const ovenWorking = state.stations.oven.status === 'working';
    ovenView.ovenLight.intensity = ovenWorking ? 3.2 + Math.sin(t * 10) * 0.5 : 1.1;
    ovenView.backWall.material.emissiveIntensity = ovenWorking ? 0.85 : 0.2;
    ovenView.itemSlot.scale.setScalar(ovenWorking ? 1 + Math.sin(t * 5) * 0.05 : 1);

    const plateView = this.views.plate;
    if (isComplete) {
      plateView.itemSlot.rotation.y = t * 1.1;
    } else {
      plateView.itemSlot.rotation.y = 0;
    }
    plateView.plateGroup.position.x = state.orderTransitioning ? Math.min(2.6, plateView.plateGroup.position.x + 0.14) : 0;

    // Preview turntable gentle rotation
    const prevView = this.views.preview;
    prevView.itemSlot.rotation.y = t * 1.25;
    prevView.itemSlot.position.y = 0.17 + Math.sin(t * 2.6) * 0.04;

    // Clear full canvas transparent, then render each visible slot via scissor
    this.renderer.setScissorTest(false);
    this.renderer.clear();
    this.renderer.setScissorTest(true);

    for (const [key, el] of Object.entries(this.slots)) {
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) continue;

      const view = this.views[key];
      if (!view) continue;

      const left = Math.floor(rect.left);
      const bottom = Math.floor(h - rect.bottom);
      const vw = Math.floor(rect.width);
      const vh = Math.floor(rect.height);

      view.camera.aspect = vw / vh;
      view.camera.updateProjectionMatrix();

      this.renderer.setViewport(left, bottom, vw, vh);
      this.renderer.setScissor(left, bottom, vw, vh);
      this.renderer.render(view.scene, view.camera);
    }
  }
}
