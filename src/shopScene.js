// Playable 3D First-Person Shop Scene using Three.js and Kenney Food Kit GLB models
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const FOOD_PRODUCTS = [
  { file: 'cup-tea.glb', name: 'Mint Tea', scale: 0.72 },
  { file: 'cup-coffee.glb', name: 'Arabic Coffee', scale: 0.72 },
  { file: 'croissant.glb', name: 'Warm Croissant', scale: 0.85 },
  { file: 'donut-sprinkles.glb', name: 'Sprinkle Donut', scale: 0.82 },
  { file: 'cupcake.glb', name: 'Wonder Cupcake', scale: 0.82 },
  { file: 'honey.glb', name: 'Golden Honey', scale: 0.76 },
  { file: 'apple.glb', name: 'Ruby Apple', scale: 0.78 },
  { file: 'cheese.glb', name: 'Artisan Cheese', scale: 0.82 },
  { file: 'burger-cheese.glb', name: 'Cheese Burger', scale: 0.82 },
  { file: 'pizza.glb', name: 'Hot Pizza', scale: 0.78 },
  { file: 'cake-birthday.glb', name: 'Celebration Cake', scale: 0.72 },
  { file: 'pancakes.glb', name: 'Honey Pancakes', scale: 0.82 },
  { file: 'pie.glb', name: 'Apple Pie', scale: 0.82 },
  { file: 'grapes.glb', name: 'Oasis Grapes', scale: 0.82 },
  { file: 'ice-cream.glb', name: 'Ice Cream Cone', scale: 0.78 },
  { file: 'lollypop.glb', name: 'Rainbow Lollipop', scale: 0.78 },
];

export class ShopScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.EYE_HEIGHT = 1.62;
    this.ROOM_HALF_W = 4.6;
    this.ROOM_HALF_D = 4.4;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Scene & warm atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bd7fa);
    this.scene.fog = new THREE.Fog(0xf7e6c4, 11, 24);

    // First-person camera
    this.camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.05, 50);
    this.playerPos = new THREE.Vector3(0, this.EYE_HEIGHT, 2.35);
    this.yaw = 0;   // Facing -Z (directly toward the wooden shop counter!)
    this.pitch = -0.08;
    this.camera.position.copy(this.playerPos);
    this.camera.rotation.order = 'YXZ';

    // Collision AABBs (minX, maxX, minZ, maxZ)
    this.colliders = [];

    // Interactive state
    this.loader = new GLTFLoader();
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 4.2;
    this.foodItems = []; // { id, name, root, state: 'shelf'|'held'|'counter', homePos }
    this.counterTargetMeshes = [];
    this.heldItem = null;
    this.placedOnCounter = [];
    this.counterSlots = [
      new THREE.Vector3(-0.95, 1.03, -0.65),
      new THREE.Vector3(-0.48, 1.03, -0.62),
      new THREE.Vector3(0.0, 1.03, -0.66),
      new THREE.Vector3(0.48, 1.03, -0.62),
      new THREE.Vector3(0.95, 1.03, -0.65),
      new THREE.Vector3(-0.72, 1.03, -0.35),
      new THREE.Vector3(0.0, 1.03, -0.35),
      new THREE.Vector3(0.72, 1.03, -0.35),
    ];

    // Held 3D item anchor attached to camera (appears right above/in front of right hand)
    this.heldAnchor = new THREE.Group();
    this.heldAnchor.position.set(0.36, -0.26, -0.68);
    this.camera.add(this.heldAnchor);
    this.scene.add(this.camera);

    // Subtle selection highlight ring
    const ringGeo = new THREE.RingGeometry(0.14, 0.18, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd65a, side: THREE.DoubleSide });
    this.highlightRing = new THREE.Mesh(ringGeo, ringMat);
    this.highlightRing.visible = false;
    this.scene.add(this.highlightRing);

    this.lanterns = [];

    this.buildLights();
    this.buildShopArchitecture();
    this.buildCounter();
    this.buildShelves();
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight(0xfff5df, 0x6b4b38, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d2, 1.55);
    sun.position.set(3.5, 6.5, 4.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 20;
    sun.shadow.camera.left = -6;
    sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 6;
    sun.shadow.camera.bottom = -6;
    this.scene.add(sun);

    const warmLantern1 = new THREE.PointLight(0xffbe5c, 2.2, 8.5, 1.6);
    warmLantern1.position.set(-1.9, 2.75, -0.5);
    this.scene.add(warmLantern1);

    const warmLantern2 = new THREE.PointLight(0xffbe5c, 2.2, 8.5, 1.6);
    warmLantern2.position.set(1.9, 2.75, -0.5);
    this.scene.add(warmLantern2);
  }

  buildShopArchitecture() {
    // Warm wooden plank floor
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 512;
    floorCanvas.height = 512;
    const fctx = floorCanvas.getContext('2d');
    fctx.fillStyle = '#b97b45';
    fctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      fctx.fillStyle = i % 2 === 0 ? '#a96d3a' : '#c0824b';
      fctx.fillRect(0, i * 64, 512, 62);
      fctx.fillStyle = '#6b3d1e';
      fctx.fillRect(0, i * 64 + 62, 512, 2);
    }
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(4, 4);
    floorTex.colorSpace = THREE.SRGBColorSpace;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 10.5),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Cream plaster walls + wood wainscoting
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4dfb4, roughness: 0.9 });
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x6b3b1e, roughness: 0.72 });
    const woodMidMat = new THREE.MeshStandardMaterial({ color: 0x9c5e2f, roughness: 0.7 });

    const addWall = (w, h, d, x, y, z, mat = wallMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      this.scene.add(m);
      return m;
    };

    // Left, Right, Back (behind player), Ceiling
    addWall(0.25, 3.8, 10.0, -5.0, 1.9, 0);
    addWall(0.25, 3.8, 10.0, 5.0, 1.9, 0);
    addWall(10.0, 3.8, 0.25, 0, 1.9, 4.9);
    // Front wall with open doorway in center
    addWall(3.5, 3.8, 0.25, -3.25, 1.9, -4.8);
    addWall(3.5, 3.8, 0.25, 3.25, 1.9, -4.8);
    addWall(3.2, 1.0, 0.25, 0, 3.3, -4.8);

    // Wooden door frame
    addWall(0.22, 2.85, 0.34, -1.5, 1.42, -4.8, woodDarkMat);
    addWall(0.22, 2.85, 0.34, 1.5, 1.42, -4.8, woodDarkMat);
    addWall(3.25, 0.24, 0.36, 0, 2.82, -4.8, woodDarkMat);

    // Wainscoting along walls
    addWall(0.3, 1.05, 9.8, -4.96, 0.52, 0, woodMidMat);
    addWall(0.3, 1.05, 9.8, 4.96, 0.52, 0, woodMidMat);
    addWall(9.8, 1.05, 0.3, 0, 0.52, 4.86, woodMidMat);

    // Ceiling & wooden beams
    addWall(10.4, 0.2, 10.4, 0, 3.8, 0, new THREE.MeshStandardMaterial({ color: 0x5c3318, roughness: 0.85 }));
    for (let z = -3.4; z <= 3.6; z += 2.3) {
      addWall(10.0, 0.24, 0.26, 0, 3.58, z, woodDarkMat);
    }

    // Sunlit outside street visible through the shop doorway
    const street = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 10),
      new THREE.MeshStandardMaterial({ color: 0xddb986, roughness: 0.95 })
    );
    street.rotation.x = -Math.PI / 2;
    street.position.set(0, -0.02, -9.8);
    this.scene.add(street);

    // Across-the-street warm buildings
    const bColors = [0xe4986a, 0xf2bb78, 0xd8825a];
    [-4.2, 0, 4.2].forEach((bx, idx) => {
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 5.2, 2.2),
        new THREE.MeshStandardMaterial({ color: bColors[idx], roughness: 0.88 })
      );
      bldg.position.set(bx, 2.5, -13.0);
      this.scene.add(bldg);
    });

    // Hanging warm brass lanterns
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0xd49a2a, metalness: 0.45, roughness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xffe896,
      emissive: 0xffb838,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    for (const [lx, lz] of [[-1.9, -0.5], [1.9, -0.5]]) {
      const grp = new THREE.Group();
      grp.position.set(lx, 3.55, lz);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 8), lanternMat);
      chain.position.y = -0.32;
      grp.add(chain);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 6), lanternMat);
      cap.position.y = -0.68;
      grp.add(cap);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.32, 6), glassMat);
      glass.position.y = -0.9;
      grp.add(glass);
      const base = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.12, 6), lanternMat);
      base.rotation.x = Math.PI;
      base.position.y = -1.1;
      grp.add(base);
      this.scene.add(grp);
      this.lanterns.push(grp);
    }
  }

  buildCounter() {
    const woodBody = new THREE.MeshStandardMaterial({ color: 0x874c24, roughness: 0.72 });
    const woodTop = new THREE.MeshStandardMaterial({ color: 0xc58244, roughness: 0.55 });
    const trayMat = new THREE.MeshStandardMaterial({ color: 0xf0cf8e, roughness: 0.5 });

    // Main counter body centered at z = -0.55
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.96, 1.0), woodBody);
    body.position.set(0, 0.48, -0.55);
    body.castShadow = true;
    body.receiveShadow = true;
    this.scene.add(body);

    // Polished wooden counter top (interactable surface to place items!)
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.09, 1.16), woodTop);
    top.position.set(0, 0.985, -0.55);
    top.castShadow = true;
    top.receiveShadow = true;
    top.userData = { isCounter: true };
    this.scene.add(top);
    this.counterTargetMeshes.push(top);

    // Serving tray mat on top of counter
    const tray = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.025, 0.72), trayMat);
    tray.position.set(0, 1.035, -0.52);
    tray.receiveShadow = true;
    tray.userData = { isCounter: true };
    this.scene.add(tray);
    this.counterTargetMeshes.push(tray);

    // Register counter collider
    this.colliders.push({ minX: -1.85, maxX: 1.85, minZ: -1.3, maxZ: 0.22 });
  }

  buildShelves() {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x6f3e1e, roughness: 0.75 });
    const plankMat = new THREE.MeshStandardMaterial({ color: 0xb6743c, roughness: 0.65 });

    const createShelfUnit = (x, z, rotY) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      grp.rotation.y = rotY;

      // Backboard
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.2, 0.1), frameMat);
      back.position.set(0, 1.1, -0.24);
      back.castShadow = true;
      back.receiveShadow = true;
      grp.add(back);

      // Left & right side posts
      for (const sx of [-1.42, 1.42]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.56), frameMat);
        post.position.set(sx, 1.1, 0);
        post.castShadow = true;
        grp.add(post);
      }

      // 3 horizontal shelf planks (y = 0.72, 1.28, 1.84)
      for (const py of [0.1, 0.72, 1.28, 1.84, 2.18]) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.08, 0.56), plankMat);
        plank.position.set(0, py, 0);
        plank.castShadow = true;
        plank.receiveShadow = true;
        grp.add(plank);
      }
      this.scene.add(grp);
    };

    // Left wall shelf & Right wall shelf
    createShelfUnit(-4.45, 0.25, Math.PI / 2);
    createShelfUnit(4.45, 0.25, -Math.PI / 2);

    // Colliders for left & right shelves
    this.colliders.push({ minX: -5.0, maxX: -3.95, minZ: -1.35, maxZ: 1.85 });
    this.colliders.push({ minX: 3.95, maxX: 5.0, minZ: -1.35, maxZ: 1.85 });
  }

  async loadFoodProducts() {
    // 8 products on Left Shelf (x = -4.38), 8 products on Right Shelf (x = 4.38)
    const shelfPositions = [];
    const zOffsets = [-1.05, -0.35, 0.35, 1.05];
    const yLevels = [1.33, 0.77];

    // Left shelf (8 slots)
    for (const y of yLevels) {
      for (const dz of zOffsets) {
        shelfPositions.push({ pos: new THREE.Vector3(-4.35, y, 0.25 + dz), rotY: Math.PI / 2 });
      }
    }
    // Right shelf (8 slots)
    for (const y of yLevels) {
      for (const dz of zOffsets) {
        shelfPositions.push({ pos: new THREE.Vector3(4.35, y, 0.25 + dz), rotY: -Math.PI / 2 });
      }
    }

    await Promise.all(
      FOOD_PRODUCTS.map(async (prod, idx) => {
        try {
          const gltf = await this.loader.loadAsync(`./food/${prod.file}`);
          const root = gltf.scene;

          // Normalize model size so every food item sits neatly on the shelf
          const box = new THREE.Box3().setFromObject(root);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const targetSize = 0.36 * (prod.scale || 1);
          const s = targetSize / maxDim;
          root.scale.setScalar(s);

          // Wrap in a pivot group whose origin is at the bottom-center of the model
          const wrapper = new THREE.Group();
          root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
          wrapper.add(root);

          const slot = shelfPositions[idx];
          wrapper.position.copy(slot.pos);
          wrapper.rotation.y = slot.rotY;

          const itemRecord = {
            id: `food_${idx}`,
            name: prod.name,
            file: prod.file,
            root: wrapper,
            state: 'shelf',
            homePos: slot.pos.clone(),
            homeRotY: slot.rotY,
          };

          wrapper.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              obj.userData.foodItem = itemRecord;
            }
          });

          this.scene.add(wrapper);
          this.foodItems.push(itemRecord);
        } catch (err) {
          console.error('Failed to load food GLB:', prod.file, err);
        }
      })
    );
  }

  /**
   * Move player with WASD input + wall/furniture collision
   * @returns {number} normalized movement speed (0..1)
   */
  movePlayer(dt, forwardInput, rightInput) {
    const speed = 3.15;
    const len = Math.hypot(forwardInput, rightInput);
    if (len < 0.01) return 0;

    const nf = forwardInput / len;
    const nr = rightInput / len;

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const dx = (forward.x * nf + right.x * nr) * speed * dt;
    const dz = (forward.z * nf + right.z * nr) * speed * dt;

    const radius = 0.34;
    const tryPos = (nx, nz) => {
      if (nx < -this.ROOM_HALF_W + radius || nx > this.ROOM_HALF_W - radius) return false;
      if (nz < -this.ROOM_HALF_D + radius || nz > this.ROOM_HALF_D - radius) return false;
      for (const c of this.colliders) {
        if (nx + radius > c.minX && nx - radius < c.maxX && nz + radius > c.minZ && nz - radius < c.maxZ) {
          return false;
        }
      }
      return true;
    };

    const prevX = this.playerPos.x;
    const prevZ = this.playerPos.z;
    if (tryPos(this.playerPos.x + dx, this.playerPos.z)) this.playerPos.x += dx;
    if (tryPos(this.playerPos.x, this.playerPos.z + dz)) this.playerPos.z += dz;

    const moved = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ);
    return Math.min(1, moved / (speed * dt + 1e-6));
  }

  rotateCamera(deltaX, deltaY) {
    const sensitivity = 0.0024;
    this.yaw -= deltaX * sensitivity;
    this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch - deltaY * sensitivity));
  }

  applyCameraPose(camBobY, camBobX) {
    const rightX = Math.cos(this.yaw) * camBobX;
    const rightZ = -Math.sin(this.yaw) * camBobX;
    this.camera.position.set(
      this.playerPos.x + rightX,
      this.EYE_HEIGHT + camBobY,
      this.playerPos.z + rightZ
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /**
   * Raycast from screen center to find interactable food item or shop counter
   */
  getLookTarget() {
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);

    if (!this.heldItem) {
      // Looking to pick up a food item from shelf or counter
      const pickables = this.foodItems
        .filter((f) => f.state !== 'held')
        .map((f) => f.root);
      const hits = this.raycaster.intersectObjects(pickables, true);
      if (hits.length > 0) {
        const food = hits[0].object.userData.foodItem;
        if (food) {
          this.highlightRing.position.set(food.root.position.x, food.root.position.y + 0.015, food.root.position.z);
          this.highlightRing.visible = true;
          return { type: 'pickup', item: food };
        }
      }
      this.highlightRing.visible = false;
      return null;
    } else {
      // Holding an item -> look at counter to place it
      const hits = this.raycaster.intersectObjects(this.counterTargetMeshes, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        this.highlightRing.position.set(pt.x, 1.055, pt.z);
        this.highlightRing.visible = true;
        return { type: 'place_counter', point: pt };
      }
      this.highlightRing.visible = false;
      return null;
    }
  }

  /**
   * Execute E-key interaction
   * @returns {{ action: string, itemName: string } | null}
   */
  interact() {
    const target = this.getLookTarget();
    if (!target) return null;

    if (target.type === 'pickup' && !this.heldItem) {
      const item = target.item;
      // Remove from counter tracking if it was previously on the counter
      this.placedOnCounter = this.placedOnCounter.filter((i) => i !== item);
      item.state = 'held';
      this.heldItem = item;
      this.scene.remove(item.root);
      this.heldAnchor.add(item.root);
      item.root.position.set(0, -0.06, 0);
      item.root.rotation.set(0.12, -0.5, 0);
      return { action: 'pickup', itemName: item.name };
    }

    if (target.type === 'place_counter' && this.heldItem) {
      const item = this.heldItem;
      this.heldItem = null;
      this.heldAnchor.remove(item.root);
      this.scene.add(item.root);

      // Place cleanly on the counter top at the looked-at point (clamped to counter bounds)
      const px = Math.max(-1.35, Math.min(1.35, target.point.x));
      const pz = Math.max(-0.95, Math.min(-0.15, target.point.z));
      item.root.position.set(px, 1.05, pz);
      item.root.rotation.set(0, this.yaw, 0);
      item.state = 'counter';
      this.placedOnCounter.push(item);
      return { action: 'place', itemName: item.name };
    }

    return null;
  }

  resetShop() {
    if (this.heldItem) {
      this.heldAnchor.remove(this.heldItem.root);
      this.scene.add(this.heldItem.root);
      this.heldItem = null;
    }
    this.placedOnCounter = [];
    for (const item of this.foodItems) {
      item.root.position.copy(item.homePos);
      item.root.rotation.set(0, item.homeRotY, 0);
      item.state = 'shelf';
    }
    this.playerPos.set(0, this.EYE_HEIGHT, 2.35);
    this.yaw = 0;
    this.pitch = -0.08;
  }

  render(elapsedTime) {
    // Gentle lantern sway
    this.lanterns.forEach((l, i) => {
      l.rotation.z = Math.sin(elapsedTime * 1.3 + i * 1.8) * 0.03;
    });
    // Subtle idle rotation on held item
    if (this.heldItem) {
      this.heldItem.root.rotation.y = -0.45 + Math.sin(elapsedTime * 2.2) * 0.14;
    }
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
