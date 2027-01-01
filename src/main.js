// دكان العجايب — لعبة الطبخ التفاعلية (سحب وإفلات + تقطيع بالمسح + فرد العسل + دخول ومغادرة الزبائن)

import { CHEF_CHARACTER, CHARACTERS } from './game/characters.js';
import { initCharacterAssets, drawCharacter } from './game/characterRenderer.js';
import { INGREDIENTS, RECIPES } from './game/recipes.js';
import {
  playSliceSound,
  playSpreadSound,
  playSizzleSound,
  playPickupSound,
  playErrorSound,
  playSuccessChime,
} from './game/sfx.js';

// ================= مراجع العناصر =================
const startScreen = document.getElementById('start-screen');
const btnStart = document.getElementById('btn-start');

const coinsVal = document.getElementById('coins-val');
const starsVal = document.getElementById('stars-val');
const comboChip = document.getElementById('combo-chip');
const comboVal = document.getElementById('combo-val');
const btnPause = document.getElementById('btn-pause');

const tutorialPill = document.getElementById('tutorial-pill');
const tutorialText = document.getElementById('tutorial-text');
const btnSkipTutorial = document.getElementById('btn-skip-tutorial');

const customerActor = document.getElementById('customer-actor');
const customerCanvas = document.getElementById('customer-canvas');
const customerCtx = customerCanvas.getContext('2d');
const customerNameEl = document.getElementById('customer-name');
const orderBubble = document.getElementById('order-bubble');
const orderDishImg = document.getElementById('order-dish-img');
const orderDishName = document.getElementById('order-dish-name');
const orderReqList = document.getElementById('order-req-list');
const customerReactionLine = document.getElementById('customer-reaction-line');
const timerFill = document.getElementById('timer-fill');
const timerText = document.getElementById('timer-text');

const chefSpot = document.getElementById('chef-spot');
const chefCanvas = document.getElementById('chef-canvas');
const chefCtx = chefCanvas.getContext('2d');

const shelfTop = document.getElementById('shelf-top');
const shelfMid = document.getElementById('shelf-mid');
const propHoney = document.getElementById('prop-honey');
const knifeAnim = document.getElementById('knife-anim');
const honeyGlaze = document.getElementById('honey-glaze');

const btnServe = document.getElementById('btn-serve');
const miniHint = document.getElementById('mini-hint');
const dragGhost = document.getElementById('drag-ghost');
const fxOverlay = document.getElementById('fx-overlay');
const toastBanner = document.getElementById('toast-banner');

const modalPause = document.getElementById('modal-pause');
const btnContinue = document.getElementById('btn-continue');
const btnRestart = document.getElementById('btn-restart');

// ================= حالة اللعبة =================
const state = {
  started: false,
  paused: false,
  tutorialActive: true, // يظهر فقط في الوصفة الأولى أو حتى الضغط على «تخطي الشرح»

  coins: 0,
  stars: 0,
  combo: 1,
  orderIndex: 0,
  customerIndex: 0,
  mistakes: 0,

  recipe: RECIPES[0],
  customer: CHARACTERS[0],
  customerPhase: 'entering', // entering | waiting | reacting | leaving
  customerReaction: null,    // 'happy' | 'angry' | null

  stepIndex: 0,
  swipeCount: 0,

  // المحتوى المرئي لكل محطة: { id, img, sliced?, cooked?, honeyed?, finished? }
  stations: {
    cutting: null,
    pan: null,
    oven: null,
    plate: null,
  },

  timeLeft: 65,
  timeMax: 65,
};

// ================= بناء أرفف المكونات القابلة للسحب =================
function buildShelves() {
  const topIds = ['bread', 'cheese', 'egg', 'apple'];
  const midIds = ['burger', 'croissant', 'mushroom'];

  const makeShelfEl = (id) => {
    const ing = INGREDIENTS[id];
    const el = document.createElement('div');
    el.className = 'shelf-item draggable-source';
    el.dataset.ingredient = id;
    el.innerHTML = `<img src="${ing.img}" alt="${ing.name}" draggable="false" /><span class="item-tag">${ing.name}</span>`;
    return el;
  };

  shelfTop.innerHTML = '';
  topIds.forEach((id) => shelfTop.appendChild(makeShelfEl(id)));
  shelfMid.innerHTML = '';
  midIds.forEach((id) => shelfMid.appendChild(makeShelfEl(id)));
}

// ================= الإشعارات والجزئيات =================
let toastTimer = 0;
function showToast(html, isError = false) {
  toastBanner.innerHTML = html;
  toastBanner.classList.toggle('error', isError);
  toastBanner.classList.add('show');
  toastTimer = 1.9;
}

let hintTimer = 0;
function showMiniHint(text) {
  miniHint.textContent = text;
  miniHint.classList.add('show');
  hintTimer = 2.2;
}

function spawnParticles(x, y, icons, count = 6) {
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'confetti-star';
    el.textContent = icons[i % icons.length];
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 42 + Math.random() * 55;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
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

// ================= نظام دخول ومغادرة الزبائن =================
function getCurrentStep() {
  return state.recipe?.steps[state.stepIndex] || null;
}

function spawnNextCustomer(forcedRecipe = null) {
  const recipe = forcedRecipe || RECIPES[state.orderIndex % RECIPES.length];
  const customer = CHARACTERS[state.customerIndex % CHARACTERS.length];
  state.orderIndex++;
  state.customerIndex++;

  state.recipe = recipe;
  state.customer = customer;
  state.stepIndex = 0;
  state.swipeCount = 0;
  state.mistakes = 0;
  state.timeMax = recipe.timeLimit;
  state.timeLeft = recipe.timeLimit;
  state.customerReaction = null;
  state.customerPhase = 'entering';
  state.stations = { cutting: null, pan: null, oven: null, plate: null };

  // إخفاء الفقاعة ووضع الزبون خارج المدخل قبل المشي للدخول
  orderBubble.classList.remove('visible');
  customerActor.classList.remove('react-happy', 'react-angry');
  customerActor.classList.add('walking-out');

  customerNameEl.textContent = customer.nameAr;
  orderDishImg.src = recipe.resultImg;
  orderDishImg.alt = recipe.name;
  orderDishName.textContent = recipe.name;
  customerReactionLine.textContent = `«${customer.lineAr}»`;

  // الشرح يظهر فقط في الوصفة الأولى (ما لم يضغط اللاعب «تخطي الشرح»)
  if (state.orderIndex > 1) {
    state.tutorialActive = false;
  }

  syncUI();

  // بدء حركة المشي الفعلي لدخول الزبون أمام الكاونتر
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      customerActor.classList.remove('walking-out');
      customerActor.classList.add('walking-in');
      setTimeout(() => {
        customerActor.classList.remove('walking-in');
        state.customerPhase = 'waiting';
        orderBubble.classList.add('visible');
        syncUI();
      }, 820);
    });
  });
}

function customerWalkAway() {
  state.customerPhase = 'leaving';
  orderBubble.classList.remove('visible');
  customerActor.classList.remove('react-happy', 'react-angry');
  customerActor.classList.add('walking-in', 'walking-out');
  setTimeout(() => {
    customerActor.classList.remove('walking-in');
    spawnNextCustomer();
  }, 850);
}

// ================= نظام السحب والإفلات (Pointer Events للكمبيوتر والجوال) =================
let dragData = null; // { kind: 'ingredient'|'station', id, fromStation?, img, startX, startY, moved }

function startDrag(e, payload) {
  if (!state.started || state.paused || state.customerPhase !== 'waiting') return;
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
  const step = getCurrentStep();
  if (!step || !targetStation) return;

  // 1. سحب مكوّن من الرف أو الكاونتر إلى محطة
  if (dragData.kind === 'ingredient') {
    if (step.type === 'drag_to_station' && step.ingredient === dragData.id && step.target === targetStation) {
      const ing = INGREDIENTS[dragData.id];
      if (targetStation === 'plate' && state.stations.plate) {
        // إضافة العسل أو الجبن فوق الطبق الموجود
        state.stations.plate = { ...state.stations.plate, topping: dragData.id };
      } else {
        state.stations[targetStation] = { id: dragData.id, img: ing.img, sliced: false, cooked: false };
      }
      state.stepIndex++;
      state.swipeCount = 0;
      spawnParticles(x, y, ['✨', '⭐'], 5);
      playPickupSound();
      cheerChef();
      syncUI();
      return;
    }

    // إفلات في مكان خاطئ أو مكوّن خاطئ -> خطأ واضح + هزّة + خصم كومبو
    registerMistake(targetStation, 'مكان أو مكوّن خاطئ!');
    return;
  }

  // 2. سحب المكوّن المجهّز من المحطة إلى طبق التقديم
  if (dragData.kind === 'station') {
    if (step.type === 'drag_station_to_plate' && step.from === dragData.fromStation && step.target === targetStation) {
      const movedItem = state.stations[dragData.fromStation];
      state.stations[dragData.fromStation] = null;
      state.stations.plate = { ...movedItem };
      state.stepIndex++;
      state.swipeCount = 0;
      spawnParticles(x, y, ['✨', '🍽️'], 5);
      playPickupSound();
      cheerChef();
      syncUI();
      return;
    }

    registerMistake(targetStation, 'اسحب الطعام إلى طبق التقديم!');
  }
}

function registerMistake(stationKey, msg) {
  state.mistakes++;
  state.combo = 1;
  playErrorSound();
  showToast(msg, true);
  const stEl = document.getElementById(`station-${stationKey}`);
  if (stEl) {
    stEl.classList.remove('wrong-shake');
    void stEl.offsetWidth;
    stEl.classList.add('wrong-shake');
    setTimeout(() => stEl.classList.remove('wrong-shake'), 420);
  }
  syncUI();
}

// ================= ألعاب المسح والتقطيع وفرد العسل (Swipe Mini-Games) =================
let swipeState = {
  active: false,
  station: null,
  lastX: 0,
  lastY: 0,
  accumDist: 0,
  lastStrokeAt: 0,
};

function processSwipeOnStation(stationKey, x, y) {
  const step = getCurrentStep();
  if (!step || step.type !== 'swipe_station' || step.station !== stationKey) return;

  const now = performance.now();
  if (now - swipeState.lastStrokeAt < 130) return;

  const dx = x - swipeState.lastX;
  const dy = y - swipeState.lastY;
  swipeState.accumDist += Math.hypot(dx, dy);
  swipeState.lastX = x;
  swipeState.lastY = y;

  if (swipeState.accumDist >= 38) {
    swipeState.accumDist = 0;
    swipeState.lastStrokeAt = now;
    advanceSwipeMiniGame(step, x, y);
  }
}

function advanceSwipeMiniGame(step, x, y) {
  state.swipeCount = Math.min(step.swipesNeeded, state.swipeCount + 1);
  const pct = state.swipeCount / step.swipesNeeded;

  if (step.mode === 'slice') {
    playSliceSound();
    knifeAnim.classList.add('chopping');
    setTimeout(() => knifeAnim.classList.remove('chopping'), 120);
    spawnParticles(x, y, ['✨', '🍞'], 4);
  } else if (step.mode === 'spread') {
    playSpreadSound();
    honeyGlaze.style.opacity = String(0.35 + pct * 0.65);
    honeyGlaze.style.transform = `scale(${(0.35 + pct * 0.72).toFixed(2)})`;
    spawnParticles(x, y, ['🍯', '✨'], 4);
  } else {
    playSizzleSound();
    spawnParticles(x, y, ['🔥', '💨', '✨'], 4);
  }

  const progEl = document.getElementById(`prog-${step.station}`);
  if (progEl) progEl.style.width = `${Math.round(pct * 100)}%`;

  if (state.swipeCount >= step.swipesNeeded) {
    // اكتملت اللعبة المصغّرة -> تحويل الشكل البصري للمكوّن!
    const stItem = state.stations[step.station];
    if (stItem) {
      if (step.mode === 'slice') stItem.sliced = true;
      if (step.mode === 'cook' || step.mode === 'bake') stItem.cooked = true;
      if (step.mode === 'spread') {
        stItem.honeyed = true;
        stItem.finished = true;
        honeyGlaze.style.opacity = '0';
        honeyGlaze.style.transform = 'scale(0)';
      }
    }
    state.stepIndex++;
    state.swipeCount = 0;

    // إذا وصلنا مباشرة لخطوة التقديم، نظهر الطبق النهائي الكبير المتوهج
    const next = getCurrentStep();
    if (next && next.type === 'serve' && state.stations.plate) {
      state.stations.plate.finished = true;
    }

    playSuccessChime();
    cheerChef();
    syncUI();
  }
}

// ربط أحداث Pointer الموحدة للسحب والمسح
document.addEventListener('pointerdown', (e) => {
  if (!state.started || state.paused || state.customerPhase !== 'waiting') return;

  // 1. سحب مكوّن من الرف أو برطمان العسل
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

    // 3. بدء المسح على المحطة النشطة (تقطيع / فرد عسل / قلي / تحميص)
    if (step && step.type === 'swipe_station' && step.station === stKey) {
      swipeState = { active: true, station: stKey, lastX: e.clientX, lastY: e.clientY, accumDist: 0, lastStrokeAt: 0 };
      return;
    }
  }
});

document.addEventListener('pointermove', (e) => {
  if (!state.started || state.paused) return;

  // تحديث شبح السحب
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

  // المسح على المحطة (يعمل بالضغط والسحب على الجوال، وبمجرد تحريك الفأرة فوق المحطة على الكمبيوتر!)
  const step = getCurrentStep();
  if (step && step.type === 'swipe_station' && state.customerPhase === 'waiting') {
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
      // النقر فقط لا يُكمل الخطوة — تلميح خفيف يختفي تلقائياً
      showMiniHint('اسحب المكوّن بيدك إلى المحطة!');
    }
    dragData = null;
  }
  swipeState.active = false;
});

// ================= التقديم والمكافأة =================
function serveDish() {
  if (!state.started || state.paused || state.customerPhase !== 'waiting') return;
  const step = getCurrentStep();
  if (!step || step.type !== 'serve') return;

  state.customerPhase = 'reacting';
  const speedRatio = Math.max(0, state.timeLeft / state.timeMax);
  const earnedStars = speedRatio > 0.45 && state.mistakes === 0 ? 3 : speedRatio > 0.2 ? 2 : 1;
  const earnedCoins = Math.round((state.recipe.reward + speedRatio * 20) * (1 + (state.combo - 1) * 0.25));

  state.coins += earnedCoins;
  state.stars += earnedStars;
  state.combo += 1;

  // إيقاف الشرح نهائياً بعد إتمام الوصفة الأولى
  state.tutorialActive = false;

  const plateVis = document.getElementById('plate-visual');
  plateVis.classList.add('serving');
  const rect = plateVis.getBoundingClientRect();
  spawnParticles(rect.left + rect.width / 2, rect.top + rect.height / 2, ['⭐', '🪙', '🎉', '✨'], 10);

  state.customerReaction = 'happy';
  customerActor.classList.add('react-happy');
  customerReactionLine.textContent = `«يا سلام! أطيب ${state.recipe.name}! ${'⭐'.repeat(earnedStars)}»`;

  comboChip.classList.remove('pop');
  void comboChip.offsetWidth;
  comboChip.classList.add('pop');

  showToast(`أحسنت! <bdi dir="ltr">+${earnedCoins}</bdi> 🪙 · ${'⭐'.repeat(earnedStars)} · كومبو <bdi dir="ltr">×${state.combo}</bdi>`);
  playSuccessChime();
  syncUI();

  setTimeout(() => {
    plateVis.classList.remove('serving');
    state.stations.plate = null;
    syncUI();
    customerWalkAway();
  }, 950);
}

// ================= مزامنة الواجهة =================
function syncUI() {
  coinsVal.textContent = String(state.coins);
  starsVal.textContent = String(state.stars);
  comboVal.textContent = `×${state.combo}`;

  const step = getCurrentStep();
  const isWaiting = state.customerPhase === 'waiting';

  // شريط الشرح (يظهر فقط في الوصفة الأولى)
  if (state.tutorialActive && isWaiting && step) {
    tutorialPill.classList.remove('hidden');
    tutorialText.textContent = step.hint;
  } else {
    tutorialPill.classList.add('hidden');
  }

  // أيقونات المكوّنات في فقاعة الزبون
  orderReqList.innerHTML = '';
  state.recipe.reqIcons.forEach((ingId, idx) => {
    const ing = INGREDIENTS[ingId];
    const done = idx === 0 ? state.stepIndex >= 2 : state.stepIndex >= state.recipe.steps.length - 1;
    const pill = document.createElement('span');
    pill.className = `req-pill${done ? ' done' : ''}`;
    pill.innerHTML = `<img src="${ing.img}" alt="${ing.name}" /><span>${ing.name}${done ? ' ✓' : ''}</span>`;
    orderReqList.appendChild(pill);
  });

  // تمييز المكوّن المطلوب سحبه حالياً
  const neededIng = isWaiting && step?.type === 'drag_to_station' ? step.ingredient : null;
  document.querySelectorAll('[data-ingredient]').forEach((el) => {
    el.classList.toggle('needed', el.dataset.ingredient === neededIng);
  });

  // تحديث المحطات الأربع
  for (const key of ['cutting', 'pan', 'oven', 'plate']) {
    const el = document.getElementById(`station-${key}`);
    const slot = document.getElementById(`slot-${key}`);
    const item = state.stations[key];

    const isDropTarget =
      isWaiting &&
      ((step?.type === 'drag_to_station' && step.target === key) ||
       (step?.type === 'drag_station_to_plate' && step.target === key));
    const isSwipeActive = isWaiting && step?.type === 'swipe_station' && step.station === key;
    const isCanDragOut = isWaiting && step?.type === 'drag_station_to_plate' && step.from === key;
    const isReadyServe = key === 'plate' && isWaiting && step?.type === 'serve';

    el.classList.toggle('drop-target', Boolean(isDropTarget));
    el.classList.toggle('swipe-active', Boolean(isSwipeActive));
    el.classList.toggle('can-drag-out', Boolean(isCanDragOut));
    el.classList.toggle('ready', Boolean(isReadyServe));

    // رسم الشكل البصري المناسب لحالة المكوّن (كامل / مقطّع / مطبوخ / طبق نهائي)
    let html = '';
    if (item) {
      if (item.finished) {
        html = `<img src="${state.recipe.resultImg}" alt="${state.recipe.name}" />`;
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
  const canServe = isWaiting && step?.type === 'serve';
  btnServe.disabled = !canServe;
  btnServe.classList.toggle('pulse-next', Boolean(canServe));
}

// ================= ربط الأزرار =================
btnStart.addEventListener('click', () => {
  state.started = true;
  startScreen.classList.remove('open');
  playPickupSound();
  spawnNextCustomer(RECIPES[0]);
});

btnSkipTutorial.addEventListener('click', () => {
  state.tutorialActive = false;
  tutorialPill.classList.add('hidden');
  playPickupSound();
});

btnServe.addEventListener('click', () => serveDish());

btnPause.addEventListener('click', () => {
  state.paused = true;
  modalPause.classList.add('open');
});

btnContinue.addEventListener('click', () => {
  state.paused = false;
  modalPause.classList.remove('open');
});

btnRestart.addEventListener('click', () => {
  state.coins = 0;
  state.stars = 0;
  state.combo = 1;
  state.orderIndex = 0;
  state.customerIndex = 0;
  state.tutorialActive = true;
  state.paused = false;
  modalPause.classList.remove('open');
  spawnNextCustomer(RECIPES[0]);
});

// ================= حلقة التحديث والرسوم المتحركة =================
let lastTime = performance.now();

function getCustomerExpr() {
  if (state.customerReaction) return state.customerReaction;
  const ratio = state.timeLeft / Math.max(1, state.timeMax);
  if (ratio > 0.5) return 'happy';
  if (ratio > 0.22) return 'waiting';
  return 'annoyed';
}

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const t = now / 1000;

  if (state.started && !state.paused && state.customerPhase === 'waiting') {
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    const pct = (state.timeLeft / state.timeMax) * 100;
    timerText.textContent = String(Math.ceil(state.timeLeft));
    timerFill.style.width = `${pct.toFixed(1)}%`;
    timerFill.style.backgroundColor = pct > 50 ? '#37c768' : pct > 22 ? '#ff9f1c' : '#e8483c';

    if (state.timeLeft <= 0) {
      state.customerPhase = 'reacting';
      state.combo = 1;
      state.customerReaction = 'angry';
      customerActor.classList.add('react-angry');
      customerReactionLine.textContent = '«تأخرت كثيراً! سأغادر الآن!»';
      showToast('انتهى الوقت! غادر الزبون.', true);
      playErrorSound();
      setTimeout(() => customerWalkAway(), 1000);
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

  const chefBlink = Math.sin(t * 0.9) > 0.97;
  const custBlink = Math.sin(t * 0.8 + 1.3) > 0.97;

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

  customerCtx.clearRect(0, 0, customerCanvas.width, customerCanvas.height);
  drawCharacter(customerCtx, state.customer, {
    x: 190,
    bottomY: 400,
    scale: 0.96,
    expression: getCustomerExpr(),
    blink: custBlink,
    time: t + 0.7,
    outlineWidth: 5.5,
  });
}

window.__COOKING_GAME__ = { state, serveDish, spawnNextCustomer };

async function init() {
  buildShelves();
  await initCharacterAssets([CHEF_CHARACTER, ...CHARACTERS]);
  window.__COOKING_READY__ = true;
  requestAnimationFrame(tick);
}

init();
