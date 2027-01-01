// Main entry point for the playable First-Person Kenney Shop Game
import { ShopScene } from './shopScene.js';
import { FpsHandsController } from './fpsHands.js';

const canvas = document.getElementById('game-canvas');
const handsRoot = document.getElementById('fps-hands-layer');
const crosshair = document.getElementById('crosshair');
const interactPrompt = document.getElementById('interact-prompt');
const heldBanner = document.getElementById('held-banner');
const counterCountEl = document.getElementById('counter-count');
const toastEl = document.getElementById('toast');
const pauseOverlay = document.getElementById('pause-overlay');
const btnResume = document.getElementById('btn-resume');
const btnReset = document.getElementById('btn-reset');

const shop = new ShopScene(canvas);
const hands = new FpsHandsController(handsRoot);

// Optional Kenney UI sound effects
const sfxPickup = new Audio('./assets/ui/Sounds/tap-a.ogg');
const sfxPlace = new Audio('./assets/ui/Sounds/click-a.ogg');
sfxPickup.volume = 0.45;
sfxPlace.volume = 0.5;

const keys = new Set();
let isPaused = false;
let isDragging = false;
let lastPointerX = 0;
let lastPointerY = 0;
let toastTimer = 0;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  toastTimer = 1.6;
}

function setPaused(paused) {
  isPaused = paused;
  pauseOverlay.classList.toggle('open', paused);
  if (paused) {
    keys.clear();
    isDragging = false;
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
  }
}

function updateHud() {
  counterCountEl.textContent = String(shop.placedOnCounter.length);
  if (shop.heldItem) {
    heldBanner.textContent = `Holding: ${shop.heldItem.name} — Look at counter & press [E]`;
    heldBanner.classList.add('visible');
  } else {
    heldBanner.classList.remove('visible');
  }
}

// Keyboard controls: WASD = movement, E = interact, Escape = pause
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'Escape') {
    e.preventDefault();
    setPaused(!isPaused);
    return;
  }
  if (isPaused) return;

  if (code === 'KeyE' && !e.repeat) {
    const res = shop.interact();
    if (res) {
      hands.triggerInteract();
      hands.setHolding(Boolean(shop.heldItem));
      updateHud();
      if (res.action === 'pickup') {
        sfxPickup.currentTime = 0;
        sfxPickup.play().catch(() => {});
        showToast(`Picked up ${res.itemName}`);
      } else if (res.action === 'place') {
        sfxPlace.currentTime = 0;
        sfxPlace.play().catch(() => {});
        showToast(`Placed ${res.itemName} on the counter!`);
      }
    }
    return;
  }

  keys.add(code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
  isDragging = false;
});

// Mouse camera look: Pointer Lock on click + drag fallback so it works everywhere
canvas.addEventListener('mousedown', (e) => {
  if (isPaused) return;
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch {
      // Fallback to drag-look if pointer lock is unavailable
    }
  }
  isDragging = true;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
});

window.addEventListener('mouseup', () => {
  isDragging = false;
});

window.addEventListener('mousemove', (e) => {
  if (isPaused) return;
  if (document.pointerLockElement === canvas) {
    shop.rotateCamera(e.movementX, e.movementY);
  } else if (isDragging) {
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    shop.rotateCamera(dx * 1.4, dy * 1.4);
  }
});

btnResume.addEventListener('click', () => setPaused(false));
btnReset.addEventListener('click', () => {
  shop.resetShop();
  hands.setHolding(false);
  updateHud();
  setPaused(false);
  showToast('Shop items reset!');
});

window.addEventListener('resize', () => shop.resize());

// Expose clean debug hooks for automated browser verification
window.__SHOP_GAME__ = { shop, hands, setPaused };

// Load all Kenney Food Kit GLBs immediately and start the game loop
shop.loadFoodProducts().then(() => {
  window.__SHOP_READY__ = true;
});

let lastTime = performance.now();

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  let moveSpeedRatio = 0;
  if (!isPaused) {
    const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const right = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    moveSpeedRatio = shop.movePlayer(dt, forward, right);
  }

  // Smooth eased walk cycle + camera bob + alternating arm sway + subtle wrist rotation
  const { camBobY, camBobX } = hands.update(dt, moveSpeedRatio);
  shop.applyCameraPose(camBobY, camBobX);

  // Update crosshair & interaction prompt
  if (!isPaused) {
    const target = shop.getLookTarget();
    if (target && target.type === 'pickup') {
      crosshair.classList.add('active');
      interactPrompt.textContent = `[E] Pick up ${target.item.name}`;
      interactPrompt.classList.add('visible');
    } else if (target && target.type === 'place_counter') {
      crosshair.classList.add('active');
      interactPrompt.textContent = `[E] Place ${shop.heldItem.name} on Counter`;
      interactPrompt.classList.add('visible');
    } else {
      crosshair.classList.remove('active');
      interactPrompt.classList.remove('visible');
    }
  } else {
    interactPrompt.classList.remove('visible');
  }

  if (toastTimer > 0) {
    toastTimer = Math.max(0, toastTimer - dt);
    if (toastTimer === 0) toastEl.classList.remove('visible');
  }

  shop.render(now / 1000);
}

requestAnimationFrame(loop);
