import { CHARACTERS, CHEF_CHARACTER, CUSTOMER_DIALOGUES, EXTRA_ARABIC_NAMES } from './game/characters.js';
import { drawCharacter, initCharacterAssets } from './game/characterRenderer.js';
import { INGREDIENTS, RECIPES } from './game/recipes.js';
import {
  playErrorSound,
  playPickupSound,
  playSizzleSound,
  playSliceSound,
  playSpreadSound,
  playSuccessChime,
} from './game/sfx.js';

const MAX_CUSTOMERS = 3;
const SLOT_COLORS = ['#ff7a2f', '#1fa6a6', '#8c52ff'];

// ================= عناصر DOM =================
const startScreen = document.getElementById('start-screen');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnContinue = document.getElementById('btn-continue');
const btnRestart = document.getElementById('btn-restart');
const modalPause = document.getElementById('modal-pause');

const coinsVal = document.getElementById('coins-val');
const starsVal = document.getElementById('stars-val');
const comboVal = document.getElementById('combo-val');
const comboChip = document.getElementById('combo-chip');
const levelVal = document.getElementById('level-val');

const tutorialPill = document.getElementById('tutorial-pill');
const tutorialText = document.getElementById('tutorial-text');
const btnSkipTutorial = document.getElementById('btn-skip-tutorial');

const orderCardsBar = document.getElementById('order-cards-bar');
const customerQueueEl = document.getElementById('customer-queue');
const tableIngredientsEl = document.getElementById('table-ingredients');

const chefSpot = document.getElementById('chef-spot');
const chefCanvas = document.getElementById('chef-canvas');
const chefCtx = chefCanvas.getContext('2d');

const btnServe = document.getElementById('btn-serve');
const btnClearTable = document.getElementById('btn-clear-table');
const miniHint = document.getElementById('mini-hint');
const dragGhost = document.getElementById('drag-ghost');
const fxOverlay = document.getElementById('fx-overlay');
const toastBanner = document.getElementById('toast-banner');

const knifeAnim = document.getElementById('knife-anim');
const honeyGlaze = document.getElementById('honey-glaze');

const STATION_KEYS = ['cutting', 'pan', 'oven', 'plate'];

// ================= حالة اللعبة =================
const state = {
  started: false,
  paused: false,
  coins: 0,
  stars: 0,
  combo: 1,
  level: 1,
  servedCount: 0,
  maxSlotsUnlocked: 1,
  nextCustomerUid: 1,
  lastCharacterId: null,
  tutorialActive: true,

  // طابور الزبائن النشطين (بحد أقصى 3 زبائن)
  customers: [],
  selectedCustomerUid: null,

  // حالة التحضير الحالية على طاولة الطبخ
  preparedRecipeId: null,
  stepIndex: 0,
  swipeCount: 0,
  mistakes: 0,
  stations: {
    cutting: null,
    pan: null,
    oven: null,
    plate: null,
  },
};

// مراجع DOM + Canvas لكل زبون نشط
const customerDomMap = new Map();

// ================= بناء مكونات طاولة الطبخ مباشرة على الكاونتر =================
function buildTableIngredients() {
  tableIngredientsEl.innerHTML = '';
  const order = ['bread', 'honey', 'cheese', 'egg', 'apple', 'croissant', 'burger', 'mushroom'];
  for (const id of order) {
    const ing = INGREDIENTS[id];
    const item = document.createElement('div');
    item.className = 'table-item draggable-source';
    item.dataset.ingredient = id;
    item.innerHTML = `
      <img src="${ing.img}" alt="${ing.name}" draggable="false" />
      <span class="item-tag">${ing.name}</span>
    `;
    tableIngredientsEl.appendChild(item);
  }
}

// ================= مساعدات صوتية وبصرية =================
let toastTimer = 0;
function showToast(msg, isError = false) {
  toastBanner.innerHTML = msg;
  toastBanner.className = isError ? 'show error' : 'show';
  toastTimer = 2.0;
}

let hintTimer = 0;
function showMiniHint(msg) {
  miniHint.textContent = msg;
  miniHint.classList.add('show');
  hintTimer = 2.4;
}

function spawnParticles(x, y, symbols, count = 6) {
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'confetti-star';
    el.textContent = symbols[i % symbols.length];
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const dist = 42 + Math.random() * 58;
    el.style.setProperty('--dx', `${Math.round(Math.cos(ang) * dist)}px`);
    el.style.setProperty('--dy', `${Math.round(Math.sin(ang) * dist - 28)}px`);
    fxOverlay.appendChild(el);
    setTimeout(() => el.remove(), 880);
  }
}

function cheerChef() {
  chefSpot.classList.remove('cheer');
  void chefSpot.offsetWidth;
  chefSpot.classList.add('cheer');
}

function randItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ================= إدارة الزبائن العشوائيين والطابور (حتى 3 زبائن) =================
function getTargetSlotCount() {
  if (state.servedCount >= 4) return Math.min(MAX_CUSTOMERS, Math.max(state.maxSlotsUnlocked, 3));
  if (state.servedCount >= 2) return Math.min(MAX_CUSTOMERS, Math.max(state.maxSlotsUnlocked, 2));
  return Math.min(MAX_CUSTOMERS, state.maxSlotsUnlocked);
}

function getSelectedCustomer() {
  return state.customers.find((c) => c.uid === state.selectedCustomerUid) || null;
}

function getActiveRecipe() {
  if (state.preparedRecipeId) {
    return RECIPES.find((r) => r.id === state.preparedRecipeId) || null;
  }
  return getSelectedCustomer()?.recipe || null;
}

function getCurrentStep() {
  const rec = getActiveRecipe();
  return rec?.steps[state.stepIndex] || null;
}

function isCounterEmpty() {
  return STATION_KEYS.every((k) => state.stations[k] === null);
}

function clearCounterStations() {
  state.preparedRecipeId = null;
  state.stepIndex = 0;
  state.swipeCount = 0;
  state.mistakes = 0;
  state.stations = { cutting: null, pan: null, oven: null, plate: null };
  honeyGlaze.style.transform = 'scale(0)';
  honeyGlaze.style.opacity = '0';
}

function pickRandomCharacter() {
  const activeIds = new Set(state.customers.map((c) => c.character.id));
  let pool = CHARACTERS.filter((ch) => !activeIds.has(ch.id) && ch.id !== state.lastCharacterId);
  if (pool.length === 0) {
    pool = CHARACTERS.filter((ch) => !activeIds.has(ch.id));
  }
  const chosen = randItem(pool);
  state.lastCharacterId = chosen.id;
  return chosen;
}

function pickRandomRecipe(forceFirstTutorial = false) {
  if (forceFirstTutorial) return RECIPES[0];
  const activeRecipeIds = new Set(state.customers.map((c) => c.recipe.id));
  const pool = RECIPES.filter((r) => !activeRecipeIds.has(r.id));
  return randItem(pool.length > 0 ? pool : RECIPES);
}

function pickRandomName(character) {
  const activeNames = new Set(state.customers.map((c) => c.name));
  // نُبقي اسم الشخصية غالباً للتنوع الطبيعي، وننوّع من الأسماء الإضافية أحياناً
  if (!activeNames.has(character.nameAr) && Math.random() < 0.65) {
    return character.nameAr;
  }
  const pool = EXTRA_ARABIC_NAMES.filter((n) => !activeNames.has(n));
  return pool.length > 0 ? randItem(pool) : character.nameAr;
}

function pickRandomDialogue(character) {
  const pool = [character.lineAr, ...CUSTOMER_DIALOGUES];
  return randItem(pool);
}

function findFreeSlot() {
  const used = new Set(state.customers.map((c) => c.slot));
  for (let s = 0; s < MAX_CUSTOMERS; s++) {
    if (!used.has(s)) return s;
  }
  return -1;
}

function selectCustomer(uid) {
  const cust = state.customers.find((c) => c.uid === uid && c.phase !== 'leaving' && !c.served);
  if (!cust) return;
  state.selectedCustomerUid = cust.uid;
  playPickupSound();
  syncUI();
}

function ensureSelectedCustomer() {
  const cur = getSelectedCustomer();
  if (cur && cur.phase !== 'leaving' && !cur.served) return;
  const next = state.customers.find((c) => c.phase !== 'leaving' && !c.served) || null;
  state.selectedCustomerUid = next ? next.uid : null;
}

function createCustomerDom(cust) {
  const slotColor = SLOT_COLORS[cust.slot % SLOT_COLORS.length];

  // 1. بطاقة الطلب الملونة في الأعلى
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'order-card';
  card.dataset.uid = String(cust.uid);
  card.dataset.slot = String(cust.slot);
  card.style.setProperty('--slot-color', slotColor);
  card.innerHTML = `
    <span class="card-badge">${cust.slot + 1}</span>
    <div class="card-head">
      <img class="card-dish-img" src="${cust.recipe.resultImg}" alt="${cust.recipe.name}" />
      <div class="card-meta">
        <div class="card-dish-name">${cust.recipe.name}</div>
        <div class="card-cust-name">${cust.name}</div>
      </div>
    </div>
    <div class="card-reqs"></div>
    <div class="card-dialogue">«${cust.dialogue}»</div>
    <div class="card-timer">
      <div class="card-timer-track"><div class="card-timer-fill"></div></div>
      <span class="card-timer-txt"><bdi dir="ltr">${Math.ceil(cust.timeLeft)}</bdi> ث</span>
    </div>
  `;
  card.addEventListener('click', () => selectCustomer(cust.uid));
  orderCardsBar.appendChild(card);

  // 2. شخصية الزبون الواقفة في الطابور أمام الكاونتر
  const actor = document.createElement('div');
  actor.className = 'customer-actor walking-out';
  actor.dataset.uid = String(cust.uid);
  actor.dataset.slot = String(cust.slot);
  actor.style.setProperty('--slot-color', slotColor);
  actor.innerHTML = `
    <div class="actor-header">
      <span class="actor-badge">${cust.slot + 1}</span>
      <span class="actor-name-pill">${cust.name}</span>
    </div>
    <div class="actor-reaction-tag"></div>
    <canvas width="320" height="340"></canvas>
  `;
  actor.addEventListener('click', () => selectCustomer(cust.uid));
  customerQueueEl.appendChild(actor);

  const canvas = actor.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const timerFill = card.querySelector('.card-timer-fill');
  const timerTxt = card.querySelector('.card-timer-txt bdi');
  const reqsEl = card.querySelector('.card-reqs');
  const reactionTag = actor.querySelector('.actor-reaction-tag');

  customerDomMap.set(cust.uid, {
    card,
    actor,
    canvas,
    ctx,
    timerFill,
    timerTxt,
    reqsEl,
    reactionTag,
  });

  // ترتيب العناصر حسب رقم الخانة (0، 1، 2)
  sortQueueDom();
}

function sortQueueDom() {
  const sorted = [...state.customers].sort((a, b) => a.slot - b.slot);
  for (const c of sorted) {
    const dom = customerDomMap.get(c.uid);
    if (!dom) continue;
    orderCardsBar.appendChild(dom.card);
    customerQueueEl.appendChild(dom.actor);
  }
}

function removeCustomerDom(uid) {
  const dom = customerDomMap.get(uid);
  if (!dom) return;
  dom.card.remove();
  dom.actor.remove();
  customerDomMap.delete(uid);
}

function spawnCustomerInSlot(forceFirstTutorial = false, forcedRecipe = null) {
  if (state.customers.length >= MAX_CUSTOMERS) return null;
  const slot = findFreeSlot();
  if (slot === -1) return null;

  const character = pickRandomCharacter();
  const recipe = forcedRecipe || pickRandomRecipe(forceFirstTutorial);
  const name = pickRandomName(character);
  const dialogue = pickRandomDialogue(character);
  const timeMax = Math.max(48, recipe.timeLimit + randInt(-6, 12));

  const cust = {
    uid: state.nextCustomerUid++,
    slot,
    character,
    name,
    dialogue,
    recipe,
    timeMax,
    timeLeft: timeMax,
    phase: 'entering',
    reaction: null,
    served: false,
    blinkOffset: Math.random() * 6,
  };

  state.customers.push(cust);
  createCustomerDom(cust);

  if (state.selectedCustomerUid === null) {
    state.selectedCustomerUid = cust.uid;
  }

  syncUI();

  // حركة دخول الزبون مشياً إلى مكانه في الطابور
  const dom = customerDomMap.get(cust.uid);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!dom) return;
      dom.actor.classList.remove('walking-out');
      dom.actor.classList.add('walking-in');
      setTimeout(() => {
        if (!state.customers.includes(cust)) return;
        dom.actor.classList.remove('walking-in');
        cust.phase = 'waiting';
        syncUI();
      }, 720);
    });
  });

  return cust;
}

function refillQueue(staggerMs = 260) {
  const target = getTargetSlotCount();
  const needed = Math.max(0, target - state.customers.length);
  for (let i = 0; i < needed; i++) {
    const delay = i * staggerMs;
    if (delay === 0) {
      spawnCustomerInSlot(state.servedCount === 0 && state.customers.length === 0);
    } else {
      setTimeout(() => {
        if (!state.started) return;
        if (state.customers.length < getTargetSlotCount()) {
          spawnCustomerInSlot(false);
        }
      }, delay);
    }
  }
}

function customerWalkAway(cust) {
  if (!state.customers.includes(cust)) return;
  cust.phase = 'leaving';
  const dom = customerDomMap.get(cust.uid);
  if (dom) {
    dom.actor.classList.remove('react-happy', 'react-angry');
    dom.actor.classList.add('walking-in', 'walking-out');
    dom.card.classList.add('leaving');
  }

  setTimeout(() => {
    state.customers = state.customers.filter((c) => c.uid !== cust.uid);
    removeCustomerDom(cust.uid);
    ensureSelectedCustomer();
    syncUI();

    // دخول زبون جديد عشوائي تلقائياً بعد مغادرة الزبون
    setTimeout(() => {
      if (state.started) {
        refillQueue(220);
      }
    }, 280);
  }, 750);
}

// ================= نظام السحب والإفلات (Pointer Events للكمبيوتر والجوال) =================
let dragData = null;

function startDrag(e, payload) {
  const sel = getSelectedCustomer();
  if (!state.started || state.paused || !sel || sel.phase !== 'waiting') return;
  dragData = {
    ...payload,
    startX: e.clientX,
    startY: e.clientY,
    moved: false,
  };
  dragGhost.innerHTML = payload.sliced
    ? `<div class="sliced-stack"><img src="${payload.img}" alt="" /><img src="${payload.img}" alt="" /><img src="${payload.img}" alt="" /></div>`
    : `<img src="${payload.img}" alt="" />`;
  dragGhost.style.left = `${e.clientX}px`;
  dragGhost.style.top = `${e.clientY}px`;
  playPickupSound();
}

function getStationAtPoint(x, y) {
  const els = document.elementsFromPoint(x, y);
  for (const el of els) {
    const st = el.closest?.('.station-obj');
    if (st) return st.dataset.station;
  }
  return null;
}

function handleDrop(targetStation, x, y) {
  const sel = getSelectedCustomer();
  if (!sel || sel.phase !== 'waiting') return;

  // قفل الوصفة النشطة عند بدء أول خطوة تحضير على الطاولة
  if (!state.preparedRecipeId) {
    state.preparedRecipeId = sel.recipe.id;
  }

  const step = getCurrentStep();
  if (!step || !targetStation) return;

  // 1. سحب مكوّن من الطاولة إلى محطة
  if (dragData.kind === 'ingredient') {
    if (step.type === 'drag_to_station' && step.ingredient === dragData.id && step.target === targetStation) {
      const ing = INGREDIENTS[dragData.id];
      if (targetStation === 'plate' && state.stations.plate) {
        state.stations.plate.topping = ing.id;
        state.stations.plate.toppingImg = ing.img;
        if (ing.id === 'honey') {
          honeyGlaze.style.transform = 'scale(0.32)';
          honeyGlaze.style.opacity = '0.78';
        }
      } else {
        state.stations[targetStation] = {
          id: ing.id,
          img: ing.img,
          sliced: false,
          cooked: false,
          finished: false,
        };
      }
      state.stepIndex++;
      state.swipeCount = 0;
      spawnParticles(x, y, ['✨', '⭐'], 5);
      playPickupSound();
      syncUI();
      return;
    }

    // إذا كان الكاونتر فارغاً وأخطأ اللاعب في أول خطوة، نعيد تحرير preparedRecipeId
    if (isCounterEmpty()) {
      state.preparedRecipeId = null;
    }
    registerMistake(targetStation, 'مكان خاطئ! اسحب المكوّن إلى المحطة المضيئة.');
    return;
  }

  // 2. سحب مكوّن جاهز من محطة إلى طبق التقديم
  if (dragData.kind === 'station') {
    if (step.type === 'drag_station_to_plate' && step.from === dragData.fromStation && targetStation === 'plate') {
      const item = state.stations[dragData.fromStation];
      state.stations[dragData.fromStation] = null;
      if (state.stations.plate) {
        state.stations.plate.secondItem = item;
      } else {
        state.stations.plate = { ...item };
      }
      state.stepIndex++;
      state.swipeCount = 0;
      const nextStep = getCurrentStep();
      if (nextStep && nextStep.type === 'serve') {
        state.stations.plate.finished = true;
      }
      spawnParticles(x, y, ['✨', '🍽️'], 5);
      playPickupSound();
      syncUI();
      return;
    }
    registerMistake(targetStation, 'ضع المكوّن المجهّز في طبق التقديم!');
  }
}

function registerMistake(stationKey, msg) {
  state.mistakes++;
  state.combo = 1;
  playErrorSound();
  showToast(msg, true);
  const el = document.getElementById(`station-${stationKey}`);
  if (el) {
    el.classList.remove('wrong-shake');
    void el.offsetWidth;
    el.classList.add('wrong-shake');
  }
  syncUI();
}

// ================= لعبة التقطيع / التقليب / فرد العسل بالمسح =================
let swipeState = {
  active: false,
  station: null,
  lastX: 0,
  lastY: 0,
  accumDist: 0,
  lastStrokeAt: 0,
};

function processSwipeOnStation(stationKey, clientX, clientY) {
  const step = getCurrentStep();
  if (!step || step.type !== 'swipe_station' || step.station !== stationKey) return;

  const dx = clientX - swipeState.lastX;
  const dy = clientY - swipeState.lastY;
  swipeState.lastX = clientX;
  swipeState.lastY = clientY;
  swipeState.accumDist += Math.hypot(dx, dy);

  const now = performance.now();
  if (swipeState.accumDist >= 42 && now - swipeState.lastStrokeAt >= 140) {
    swipeState.accumDist = 0;
    swipeState.lastStrokeAt = now;
    advanceSwipeStroke(step, clientX, clientY);
  }
}

function advanceSwipeStroke(step, x, y) {
  state.swipeCount = Math.min(step.swipesNeeded, state.swipeCount + 1);
  const progress = state.swipeCount / step.swipesNeeded;

  if (step.mode === 'slice') {
    playSliceSound();
    knifeAnim.classList.remove('chopping');
    void knifeAnim.offsetWidth;
    knifeAnim.classList.add('chopping');
    spawnParticles(x, y, ['✨', '🔪'], 3);
  } else if (step.mode === 'spread') {
    playSpreadSound();
    honeyGlaze.style.transform = `scale(${(0.35 + progress * 0.72).toFixed(2)})`;
    honeyGlaze.style.opacity = `${(0.78 + progress * 0.22).toFixed(2)}`;
    spawnParticles(x, y, ['🍯', '✨'], 4);
  } else {
    playSizzleSound();
    spawnParticles(x, y, ['🔥', '💨', '✨'], 4);
  }

  const progEl = document.getElementById(`prog-${step.station}`);
  if (progEl) progEl.style.width = `${Math.round(progress * 100)}%`;

  if (state.swipeCount >= step.swipesNeeded) {
    swipeState.active = false;
    state.stepIndex++;
    state.swipeCount = 0;

    if (step.mode === 'slice' && state.stations[step.station]) {
      state.stations[step.station].sliced = true;
    } else if ((step.mode === 'cook' || step.mode === 'bake') && state.stations[step.station]) {
      state.stations[step.station].cooked = true;
    } else if (step.mode === 'spread' && state.stations.plate) {
      state.stations.plate.finished = true;
      honeyGlaze.style.transform = 'scale(0)';
      honeyGlaze.style.opacity = '0';
    }

    playSuccessChime();
    cheerChef();
    syncUI();
  }
}

// ربط أحداث Pointer الموحدة للسحب والمسح
document.addEventListener('pointerdown', (e) => {
  const sel = getSelectedCustomer();
  if (!state.started || state.paused || !sel || sel.phase !== 'waiting') return;

  // 1. سحب مكوّن مباشرة من طاولة الطبخ
  const ingEl = e.target.closest('[data-ingredient]');
  if (ingEl) {
    const id = ingEl.dataset.ingredient;
    startDrag(e, { kind: 'ingredient', id, img: INGREDIENTS[id].img });
    return;
  }

  // 2. سحب مكوّن جاهز من محطة إلى طبق التقديم
  const stEl = e.target.closest('.station-obj');
  if (stEl) {
    const stKey = stEl.dataset.station;
    const step = getCurrentStep();
    if (step && step.type === 'drag_station_to_plate' && step.from === stKey && state.stations[stKey]) {
      startDrag(e, {
        kind: 'station',
        fromStation: stKey,
        img: state.stations[stKey].img,
        sliced: state.stations[stKey].sliced,
      });
      return;
    }

    // 3. بدء المسح على المحطة النشطة
    if (step && step.type === 'swipe_station' && step.station === stKey) {
      swipeState = { active: true, station: stKey, lastX: e.clientX, lastY: e.clientY, accumDist: 0, lastStrokeAt: 0 };
      return;
    }
  }
});

document.addEventListener('pointermove', (e) => {
  if (!state.started || state.paused) return;

  if (dragData) {
    if (!dragData.moved && Math.hypot(e.clientX - dragData.startX, e.clientY - dragData.startY) > 6) {
      dragData.moved = true;
      dragGhost.classList.add('active');
    }
    if (dragData.moved) {
      dragGhost.style.left = `${e.clientX}px`;
      dragGhost.style.top = `${e.clientY}px`;
      const over = getStationAtPoint(e.clientX, e.clientY);
      document.querySelectorAll('.station-obj').forEach((el) => {
        el.classList.toggle('drop-hover', el.dataset.station === over);
      });
    }
    return;
  }

  const sel = getSelectedCustomer();
  const step = getCurrentStep();
  if (step && step.type === 'swipe_station' && sel && sel.phase === 'waiting') {
    const over = getStationAtPoint(e.clientX, e.clientY);
    if (over === step.station) {
      if (!swipeState.active || swipeState.station !== over) {
        swipeState = { active: true, station: over, lastX: e.clientX, lastY: e.clientY, accumDist: 0, lastStrokeAt: 0 };
      } else {
        processSwipeOnStation(over, e.clientX, e.clientY);
      }
    }
  }
});

document.addEventListener('pointerup', (e) => {
  if (dragData) {
    dragGhost.classList.remove('active');
    document.querySelectorAll('.station-obj').forEach((el) => el.classList.remove('drop-hover'));

    if (dragData.moved) {
      const target = getStationAtPoint(e.clientX, e.clientY);
      if (target) {
        handleDrop(target, e.clientX, e.clientY);
      }
    } else {
      showMiniHint('اسحب المكوّن من الطاولة إلى المحطة!');
    }
    dragData = null;
  }
  swipeState.active = false;
});

// ================= التقديم والمكافأة والتحقق من تطابق الطبق =================
function serveDish() {
  const sel = getSelectedCustomer();
  if (!state.started || state.paused || !sel || sel.phase !== 'waiting') return;
  const step = getCurrentStep();
  if (!step || step.type !== 'serve' || !state.stations.plate?.finished) return;

  const dom = customerDomMap.get(sel.uid);

  // التحقق من تطابق الطبق مع طلب الزبون المختار
  if (state.preparedRecipeId !== sel.recipe.id) {
    sel.timeLeft = Math.max(0, sel.timeLeft - 15);
    state.coins = Math.max(0, state.coins - 10);
    state.combo = 1;
    state.mistakes++;
    sel.reaction = 'angry';
    if (dom) {
      dom.actor.classList.remove('react-angry');
      void dom.actor.offsetWidth;
      dom.actor.classList.add('react-angry');
      dom.reactionTag.textContent = 'هذا ليس طلبي!';
      dom.reactionTag.className = 'actor-reaction-tag show angry';
      setTimeout(() => {
        if (sel.phase === 'waiting') {
          sel.reaction = null;
          dom.reactionTag.classList.remove('show');
        }
      }, 1300);
    }
    playErrorSound();
    showToast('طبق خاطئ لهذا الزبون! اختر الزبون الصحيح أو أفرغ الطبق.', true);
    syncUI();
    return;
  }

  // طبق صحيح!
  sel.phase = 'reacting';
  sel.served = true;
  const speedRatio = Math.max(0, sel.timeLeft / sel.timeMax);
  const earnedStars = speedRatio > 0.45 && state.mistakes === 0 ? 3 : speedRatio > 0.2 ? 2 : 1;
  const earnedCoins = Math.round((sel.recipe.reward + speedRatio * 20) * (1 + (state.combo - 1) * 0.25));

  state.coins += earnedCoins;
  state.stars += earnedStars;
  state.combo += 1;
  state.servedCount += 1;

  // إيقاف الشرح نهائياً بعد إتمام الوصفة الأولى
  state.tutorialActive = false;

  // فتح المزيد من الزبائن تدريجياً (حتى 3 زبائن كحد أقصى)
  let unlockedMsg = '';
  if (state.servedCount === 2 && state.maxSlotsUnlocked < 2) {
    state.maxSlotsUnlocked = 2;
    state.level = 2;
    unlockedMsg = ' · فُتح زبونان معاً!';
  } else if (state.servedCount === 4 && state.maxSlotsUnlocked < 3) {
    state.maxSlotsUnlocked = 3;
    state.level = 3;
    unlockedMsg = ' · فُتح 3 زبائن معاً!';
  } else {
    state.level = Math.max(state.level, 1 + Math.floor(state.servedCount / 2));
  }

  const plateVis = document.getElementById('plate-visual');
  plateVis.classList.add('serving');
  const rect = plateVis.getBoundingClientRect();
  spawnParticles(rect.left + rect.width / 2, rect.top + rect.height / 2, ['⭐', '🪙', '🎉', '✨'], 10);

  sel.reaction = 'happy';
  if (dom) {
    dom.actor.classList.add('react-happy');
    dom.card.classList.add('served');
    dom.reactionTag.textContent = `أطيب ${sel.recipe.name}! ${'⭐'.repeat(earnedStars)}`;
    dom.reactionTag.className = 'actor-reaction-tag show happy';
  }

  comboChip.classList.remove('pop');
  void comboChip.offsetWidth;
  comboChip.classList.add('pop');

  showToast(`أحسنت! <bdi dir="ltr">+${earnedCoins}</bdi> 🪙 · ${'⭐'.repeat(earnedStars)}${unlockedMsg}`);
  playSuccessChime();
  cheerChef();

  clearCounterStations();
  syncUI();

  setTimeout(() => {
    plateVis.classList.remove('serving');
    customerWalkAway(sel);
  }, 850);
}

// ================= مزامنة الواجهة =================
function syncUI() {
  coinsVal.textContent = String(state.coins);
  starsVal.textContent = String(state.stars);
  comboVal.textContent = `×${state.combo}`;
  levelVal.textContent = String(state.level);

  ensureSelectedCustomer();
  const sel = getSelectedCustomer();
  const activeRecipe = getActiveRecipe();
  const step = getCurrentStep();
  const isWaiting = Boolean(sel && sel.phase === 'waiting');

  // شريط الشرح (يظهر فقط في الوصفة الأولى)
  if (state.tutorialActive && state.servedCount === 0 && isWaiting && step) {
    tutorialPill.classList.remove('hidden');
    tutorialText.textContent = step.hint;
  } else {
    tutorialPill.classList.add('hidden');
  }

  // زر تفريغ الطاولة يظهر فقط عند وجود مكونات قيد التحضير
  btnClearTable.classList.toggle('hidden', isCounterEmpty());

  // تحديث بطاقات الزبائن وحالة التحديد
  for (const cust of state.customers) {
    const dom = customerDomMap.get(cust.uid);
    if (!dom) continue;
    const isSelected = cust.uid === state.selectedCustomerUid;
    dom.card.classList.toggle('selected', isSelected);
    dom.actor.classList.toggle('selected', isSelected);

    // تحديث أيقونات المكونات في بطاقة الزبون
    const isPreparingThis = activeRecipe && activeRecipe.id === cust.recipe.id && state.preparedRecipeId === cust.recipe.id;
    let reqHtml = '';
    cust.recipe.reqIcons.forEach((ingId, idx) => {
      const ing = INGREDIENTS[ingId];
      const done = isPreparingThis && (idx === 0 ? state.stepIndex >= 2 : state.stepIndex >= cust.recipe.steps.length - 1);
      reqHtml += `<span class="req-pill${done ? ' done' : ''}"><img src="${ing.img}" alt="${ing.name}" /><span>${ing.name}${done ? ' ✓' : ''}</span></span>`;
    });
    if (dom.reqsEl.dataset.html !== reqHtml) {
      dom.reqsEl.dataset.html = reqHtml;
      dom.reqsEl.innerHTML = reqHtml;
    }
  }

  // تمييز المكوّن المطلوب سحبه حالياً على الطاولة
  const neededIng = isWaiting && step?.type === 'drag_to_station' ? step.ingredient : null;
  document.querySelectorAll('[data-ingredient]').forEach((el) => {
    el.classList.toggle('needed', el.dataset.ingredient === neededIng);
  });

  // تحديث المحطات الأربع
  for (const key of STATION_KEYS) {
    const stEl = document.getElementById(`station-${key}`);
    const slot = document.getElementById(`slot-${key}`);
    const item = state.stations[key];
    const isDropTarget =
      isWaiting &&
      ((step?.type === 'drag_to_station' && step.target === key) ||
        (step?.type === 'drag_station_to_plate' && key === 'plate'));
    const isSwipeActive = isWaiting && step?.type === 'swipe_station' && step.station === key;
    const canDragOut = isWaiting && step?.type === 'drag_station_to_plate' && step.from === key;

    stEl.classList.toggle('drop-target', Boolean(isDropTarget));
    stEl.classList.toggle('swipe-active', Boolean(isSwipeActive));
    stEl.classList.toggle('can-drag-out', Boolean(canDragOut));
    stEl.classList.toggle('working', Boolean(isSwipeActive && (key === 'pan' || key === 'oven')));
    stEl.classList.toggle('ready', Boolean(key === 'plate' && item?.finished));

    const guide = document.getElementById(`guide-${key}`);
    if (guide && isSwipeActive) {
      guide.textContent =
        step.mode === 'slice' ? '↔ مرّر للتقطيع' :
        step.mode === 'spread' ? '↔ امسح للفرد' :
        step.mode === 'bake' ? '↔ حمّص بالفرن' : '↔ قلّب على النار';
    }

    let html = '';
    if (item) {
      if (key === 'plate' && item.finished && activeRecipe) {
        html = `<img src="${activeRecipe.resultImg}" alt="${activeRecipe.name}" class="finished-dish-hero" />`;
      } else if (item.sliced) {
        html = `<div class="sliced-stack"><img src="${item.img}" alt="" /><img src="${item.img}" alt="" /><img src="${item.img}" alt="" /></div>`;
      } else {
        html = `<img src="${item.img}" alt="" />`;
      }
    }
    if (slot.dataset.html !== html) {
      slot.dataset.html = html;
      slot.innerHTML = html;
    }

    const progEl = document.getElementById(`prog-${key}`);
    if (progEl) {
      progEl.style.width = isSwipeActive ? `${Math.round((state.swipeCount / step.swipesNeeded) * 100)}%` : '0%';
    }
  }

  // زر تقديم يتفعّل فقط بعد إكمال جميع خطوات التحضير
  const canServe = isWaiting && step?.type === 'serve' && Boolean(state.stations.plate?.finished);
  btnServe.disabled = !canServe;
  btnServe.classList.toggle('pulse-next', Boolean(canServe));
}

// ================= ربط الأزرار =================
btnStart.addEventListener('click', () => {
  state.started = true;
  startScreen.classList.remove('open');
  playPickupSound();
  refillQueue(0);
});

btnSkipTutorial.addEventListener('click', () => {
  state.tutorialActive = false;
  tutorialPill.classList.add('hidden');
  playPickupSound();
});

btnServe.addEventListener('click', () => serveDish());

btnClearTable.addEventListener('click', () => {
  clearCounterStations();
  playPickupSound();
  showMiniHint('تم تفريغ الطاولة، يمكنك البدء بوصفة أخرى!');
  syncUI();
});

btnPause.addEventListener('click', () => {
  state.paused = true;
  modalPause.classList.add('open');
});

btnContinue.addEventListener('click', () => {
  state.paused = false;
  modalPause.classList.remove('open');
});

btnRestart.addEventListener('click', () => {
  for (const c of state.customers) removeCustomerDom(c.uid);
  state.customers = [];
  state.selectedCustomerUid = null;
  state.coins = 0;
  state.stars = 0;
  state.combo = 1;
  state.level = 1;
  state.servedCount = 0;
  state.maxSlotsUnlocked = 1;
  state.tutorialActive = true;
  state.paused = false;
  clearCounterStations();
  modalPause.classList.remove('open');
  refillQueue(0);
});

// ================= حلقة التحديث والرسوم المتحركة =================
let lastTime = performance.now();

function getCustomerExpr(cust) {
  if (cust.reaction) return cust.reaction;
  const ratio = cust.timeLeft / Math.max(1, cust.timeMax);
  if (ratio > 0.5) return 'happy';
  if (ratio > 0.22) return 'waiting';
  return 'annoyed';
}

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const t = now / 1000;

  // تحديث مؤقت صبر كل زبون منتظر بشكل مستقل
  if (state.started && !state.paused) {
    for (const cust of state.customers) {
      if (cust.phase !== 'waiting') continue;
      cust.timeLeft = Math.max(0, cust.timeLeft - dt);
      const pct = (cust.timeLeft / cust.timeMax) * 100;
      const dom = customerDomMap.get(cust.uid);
      if (dom) {
        dom.timerTxt.textContent = String(Math.ceil(cust.timeLeft));
        dom.timerFill.style.width = `${pct.toFixed(1)}%`;
        dom.timerFill.style.backgroundColor = pct > 50 ? '#37c768' : pct > 22 ? '#ff9f1c' : '#e8483c';
      }

      if (cust.timeLeft <= 0) {
        cust.phase = 'reacting';
        cust.reaction = 'angry';
        state.combo = 1;
        if (dom) {
          dom.actor.classList.add('react-angry');
          dom.reactionTag.textContent = 'تأخرت كثيراً!';
          dom.reactionTag.className = 'actor-reaction-tag show angry';
        }
        showToast(`غادر ${cust.name} بعد انتهاء الصبر!`, true);
        playErrorSound();
        setTimeout(() => customerWalkAway(cust), 900);
      }
    }
  }

  if (toastTimer > 0) {
    toastTimer = Math.max(0, toastTimer - dt);
    if (toastTimer === 0) toastBanner.classList.remove('show');
  }
  if (hintTimer > 0) {
    hintTimer = Math.max(0, hintTimer - dt);
    if (hintTimer === 0) miniHint.classList.remove('show');
  }

  // رسم الشيف كريم
  const chefBlink = Math.sin(t * 0.9) > 0.97;
  chefCtx.clearRect(0, 0, chefCanvas.width, chefCanvas.height);
  drawCharacter(chefCtx, CHEF_CHARACTER, {
    x: 190,
    bottomY: 400,
    scale: 0.96,
    expression: 'happy',
    blink: chefBlink,
    time: t,
    outlineWidth: 5.5,
  });

  // رسم جميع الزبائن النشطين في الطابور
  for (const cust of state.customers) {
    const dom = customerDomMap.get(cust.uid);
    if (!dom) continue;
    const blink = Math.sin(t * 0.8 + cust.blinkOffset) > 0.97;
    dom.ctx.clearRect(0, 0, dom.canvas.width, dom.canvas.height);
    drawCharacter(dom.ctx, cust.character, {
      x: 160,
      bottomY: 340,
      scale: 0.84,
      expression: getCustomerExpr(cust),
      blink,
      time: t + cust.blinkOffset,
      outlineWidth: 5.5,
    });
  }
}

// ================= التشغيل الأولي =================
buildTableIngredients();

initCharacterAssets([CHEF_CHARACTER, ...CHARACTERS]).then(() => {
  requestAnimationFrame(tick);
  window.__COOKING_READY__ = true;
  window.__COOKING_GAME__ = {
    state,
    selectCustomer,
    serveDish,
    clearCounterStations,
    spawnQueue(count) {
      const clamped = Math.min(MAX_CUSTOMERS, Math.max(1, count));
      state.maxSlotsUnlocked = clamped;
      state.level = Math.max(state.level, clamped);
      refillQueue(0);
      syncUI();
    },
  };
});
