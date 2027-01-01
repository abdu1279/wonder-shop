// دكان العجايب — لعبة الطبخ الكرتونية ثنائية الأبعاد (RTL)
// أسلوب ألعاب الطبخ السريعة (Cooking Fever / My Cooking) مع حركة طيران المكونات، اللهب، البخار، الكومبو، وردود فعل الزبائن

import { CHEF_CHARACTER, CHARACTERS } from './game/characters.js';
import { initCharacterAssets, drawCharacter } from './game/characterRenderer.js';
import { INGREDIENTS, RECIPES } from './game/recipes.js';

// ================= مراجع العناصر =================
const startScreen = document.getElementById('start-screen');
const btnStart = document.getElementById('btn-start');

const coinsVal = document.getElementById('coins-val');
const starsVal = document.getElementById('stars-val');
const comboChip = document.getElementById('combo-chip');
const comboVal = document.getElementById('combo-val');
const btnPause = document.getElementById('btn-pause');

const customerStage = document.getElementById('customer-stage');
const customerCanvas = document.getElementById('customer-canvas');
const customerCtx = customerCanvas.getContext('2d');
const customerNameEl = document.getElementById('customer-name');
const customerLineEl = document.getElementById('customer-line');
const orderDishImg = document.getElementById('order-dish-img');
const orderDishName = document.getElementById('order-dish-name');
const orderReqList = document.getElementById('order-req-list');
const timerFill = document.getElementById('timer-fill');
const timerText = document.getElementById('timer-text');

const chefSpot = document.getElementById('chef-spot');
const chefCanvas = document.getElementById('chef-canvas');
const chefCtx = chefCanvas.getContext('2d');
const chefSpeech = document.getElementById('chef-speech');

const shelfTop = document.getElementById('shelf-top');
const shelfMid = document.getElementById('shelf-mid');
const propHoney = document.getElementById('prop-honey');

const btnChop = document.getElementById('btn-chop');
const btnCook = document.getElementById('btn-cook');
const btnAdd = document.getElementById('btn-add');
const btnServe = document.getElementById('btn-serve');

const fxOverlay = document.getElementById('fx-overlay');
const toastBanner = document.getElementById('toast-banner');
const modalPause = document.getElementById('modal-pause');
const btnContinue = document.getElementById('btn-continue');
const btnRestart = document.getElementById('btn-restart');

// مؤثرات صوتية من Kenney UI Pack
const sfxTap = new Audio('./assets/ui/Sounds/tap-a.ogg');
const sfxClick = new Audio('./assets/ui/Sounds/click-a.ogg');
const sfxSwitch = new Audio('./assets/ui/Sounds/switch-a.ogg');
sfxTap.volume = 0.45;
sfxClick.volume = 0.55;
sfxSwitch.volume = 0.5;

function playSound(audio) {
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

// ================= حالة اللعبة =================
const state = {
  started: false,
  paused: false,
  coins: 0,
  stars: 0,
  combo: 1,
  orderIndex: 0,
  customerIndex: 0,

  recipe: RECIPES[0],
  customer: CHARACTERS[0],
  stepIndex: 0,      // الخطوة الحالية في الوصفة
  stepPhase: 'pick', // 'pick' (اختر المكوّن) | 'act' (قطّع/اطبخ) | 'working' (جارٍ التحضير) | 'ready_serve' (جاهز للتقديم)
  workProgress: 0,
  workDuration: 1.4,
  activeStation: null, // 'cutting' | 'pan' | 'oven' | 'plate'
  stationItems: { cutting: null, pan: null, oven: null, plate: null },

  timeLeft: 45,
  timeMax: 45,
  transitioning: false,
  customerReaction: null, // 'happy' | 'angry' | null
  chefExpression: 'happy',
};

// ================= بناء أرفف المكونات داخل المشهد =================
function buildShelves() {
  const topIds = ['bread', 'cheese', 'egg', 'apple'];
  const midIds = ['burger', 'croissant', 'mushroom'];

  const createBtn = (id) => {
    const ing = INGREDIENTS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shelf-item';
    btn.dataset.ingredient = id;
    btn.innerHTML = `<img src="${ing.img}" alt="${ing.name}" /><span class="item-tag">${ing.name}</span>`;
    btn.addEventListener('click', () => handleIngredientClick(id, btn));
    return btn;
  };

  shelfTop.innerHTML = '';
  topIds.forEach((id) => shelfTop.appendChild(createBtn(id)));

  shelfMid.innerHTML = '';
  midIds.forEach((id) => shelfMid.appendChild(createBtn(id)));
}

// ================= التأثيرات البصرية (طيران المكونات + نجوم الاحتفال) =================
function flySprite(fromEl, toEl, imgSrc, onArrive) {
  if (!fromEl || !toEl) {
    if (onArrive) onArrive();
    return;
  }
  const r1 = fromEl.getBoundingClientRect();
  const r2 = toEl.getBoundingClientRect();
  const img = document.createElement('img');
  img.src = imgSrc;
  img.className = 'flying-food';
  img.style.left = `${r1.left + r1.width / 2 - 34}px`;
  img.style.top = `${r1.top + r1.height / 2 - 34}px`;
  fxOverlay.appendChild(img);

  const dx = r2.left + r2.width / 2 - (r1.left + r1.width / 2);
  const dy = r2.top + r2.height / 2 - (r1.top + r1.height / 2);

  requestAnimationFrame(() => {
    img.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
  });

  setTimeout(() => {
    img.remove();
    if (onArrive) onArrive();
  }, 380);
}

function burstCelebration(originEl) {
  const rect = originEl ? originEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const icons = ['⭐', '🪙', '✨', '🎉', '⭐', '🪙', '✨'];
  icons.forEach((ic, idx) => {
    const el = document.createElement('span');
    el.className = 'confetti-star';
    el.textContent = ic;
    const ang = (idx / icons.length) * Math.PI * 2;
    const dist = 70 + Math.random() * 65;
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    el.style.setProperty('--dx', `${Math.round(Math.cos(ang) * dist)}px`);
    el.style.setProperty('--dy', `${Math.round(Math.sin(ang) * dist - 40)}px`);
    fxOverlay.appendChild(el);
    setTimeout(() => el.remove(), 950);
  });
}

function spawnClickRipple(x, y) {
  const el = document.createElement('span');
  el.className = 'click-ripple';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  fxOverlay.appendChild(el);
  setTimeout(() => el.remove(), 450);
}

document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .station-obj')) {
    spawnClickRipple(e.clientX, e.clientY);
  }
});

let toastTimer = 0;
function showToast(html, isError = false) {
  toastBanner.innerHTML = html;
  toastBanner.classList.toggle('error', isError);
  toastBanner.classList.add('show');
  toastTimer = 1.9;
}

function cheerChef(msg, expr = 'happy') {
  chefSpeech.textContent = msg;
  state.chefExpression = expr;
  chefSpot.classList.remove('cheer');
  void chefSpot.offsetWidth;
  chefSpot.classList.add('cheer');
}

// ================= إدارة الطلب والخطوات =================
function startOrder(recipeObj = null) {
  const recipe = recipeObj || RECIPES[state.orderIndex % RECIPES.length];
  const customer = CHARACTERS[state.customerIndex % CHARACTERS.length];
  state.orderIndex++;
  state.customerIndex++;

  state.recipe = recipe;
  state.customer = customer;
  state.stepIndex = 0;
  state.stepPhase = 'pick';
  state.workProgress = 0;
  state.activeStation = null;
  state.stationItems = { cutting: null, pan: null, oven: null, plate: null };
  state.timeMax = recipe.timeLimit;
  state.timeLeft = recipe.timeLimit;
  state.transitioning = false;
  state.customerReaction = null;

  customerNameEl.textContent = customer.nameAr;
  customerLineEl.textContent = `«${customer.lineAr}»`;
  orderDishImg.src = recipe.resultImg;
  orderDishImg.alt = recipe.name;
  orderDishName.textContent = recipe.name;

  const firstIng = INGREDIENTS[recipe.steps[0].ingredient].name;
  cheerChef(`انقر على ${firstIng} للبدء!`, 'happy');
  syncUI();
}

function getCurrentStep() {
  return state.recipe?.steps[state.stepIndex] || null;
}

function handleIngredientClick(ingId, sourceEl) {
  if (!state.started || state.paused || state.transitioning) return;

  const step = getCurrentStep();
  if (!step || state.stepPhase !== 'pick') {
    if (state.stepPhase === 'act') {
      const actionLabel = step.action === 'chop' ? 'قطّع' : 'اطبخ';
      showToast(`اضغط «${actionLabel}» لإكمال الخطوة!`, false);
    } else if (state.stepPhase === 'ready_serve') {
      showToast('الطبق جاهز! اضغط «قدّم الطبق»!', false);
    }
    return;
  }

  if (ingId !== step.ingredient) {
    playSound(sfxSwitch);
    const neededName = INGREDIENTS[step.ingredient].name;
    showToast(`الطلب يحتاج ${neededName} الآن!`, true);
    cheerChef(`نحتاج ${neededName} الآن!`, 'annoyed');
    return;
  }

  playSound(sfxTap);
  const targetStationEl = document.getElementById(`station-${step.station}`);
  const ing = INGREDIENTS[ingId];

  // منع النقر المكرر أثناء طيران المكوّن
  state.stepPhase = 'flying';
  syncUI();

  flySprite(sourceEl, targetStationEl, ing.img, () => {
    state.stationItems[step.station] = ing.img;
    state.activeStation = step.station;

    if (step.action === 'add') {
      // إضافة مباشرة للطبق -> التقدم للخطوة التالية أو الجاهزية للتقديم
      completeCurrentStep();
    } else {
      state.stepPhase = 'act';
      state.workProgress = 0;
      const actionWord = step.action === 'chop' ? '«قطّع»' : '«اطبخ»';
      cheerChef(`رائع! الآن اضغط ${actionWord}!`, 'happy');
      syncUI();
    }
  });
}

function triggerAction(actionType) {
  if (!state.started || state.paused || state.transitioning) return;
  const step = getCurrentStep();

  if (actionType === 'add') {
    // زر «أضف المكونات» يختار المكوّن المطلوب للخطوة الحالية تلقائياً من الرف/الكاونتر!
    if (step && state.stepPhase === 'pick') {
      const srcEl = document.querySelector(`[data-ingredient="${step.ingredient}"]`);
      handleIngredientClick(step.ingredient, srcEl);
    } else if (state.stepPhase === 'ready_serve') {
      showToast('المكونات مكتملة! اضغط «قدّم الطبق»!');
    } else {
      showToast('أكمل التحضير الحالي أولاً!');
    }
    return;
  }

  if (!step) return;

  if (state.stepPhase === 'pick') {
    // لو ضغط اللاعب زر قطّع أو اطبخ قبل اختيار المكوّن، نساعده بتذكير لطيف
    const neededName = INGREDIENTS[step.ingredient].name;
    showToast(`اختر ${neededName} أولاً أو اضغط «أضف المكونات»!`, false);
    playSound(sfxTap);
    return;
  }

  if (state.stepPhase === 'act') {
    const matchesAction =
      (actionType === 'chop' && step.action === 'chop') ||
      (actionType === 'cook' && (step.action === 'cook' || step.action === 'bake'));
    if (!matchesAction) {
      const rightBtn = step.action === 'chop' ? '«قطّع»' : '«اطبخ»';
      showToast(`استخدم زر ${rightBtn} لهذه الخطوة!`, true);
      playSound(sfxSwitch);
      return;
    }

    state.stepPhase = 'working';
    state.workProgress = 0;
    state.workDuration = step.action === 'chop' ? 1.15 : 1.45;
    playSound(sfxClick);
    cheerChef(step.action === 'chop' ? 'تقطيع سريع واحترافي!' : 'رائحة شهية على النار!', 'happy');
    syncUI();
    return;
  }

  if (state.stepPhase === 'working') {
    // نقرة إضافية أثناء التقطيع أو الطبخ تسرّع الإنجاز!
    state.workProgress = Math.min(1, state.workProgress + 0.22);
    playSound(sfxTap);
    syncUI();
  }
}

function completeCurrentStep() {
  const step = getCurrentStep();
  if (!step) return;
  const fromEl = document.getElementById(`station-${step.station}`);
  const ingImg = INGREDIENTS[step.ingredient].img;

  state.stepIndex += 1;
  state.workProgress = 0;

  const nextStep = getCurrentStep();
  if (nextStep) {
    // نقل المكوّن الجاهز للمحطة التالية أو الطبق
    if (step.station !== 'plate') {
      state.stationItems[step.station] = null;
      const nextStationEl = document.getElementById(`station-${nextStep.station}`);
      flySprite(fromEl, nextStationEl, ingImg, () => {
        state.stationItems[nextStep.station] = ingImg;
        state.stepPhase = 'pick';
        const nextIngName = INGREDIENTS[nextStep.ingredient].name;
        cheerChef(`ممتاز! الآن أضف ${nextIngName}!`, 'happy');
        syncUI();
      });
    } else {
      state.stepPhase = 'pick';
      syncUI();
    }
  } else {
    // كل الخطوات اكتملت -> نقل الطبق النهائي إلى طبق التقديم وتكبيره بلمعان!
    state.stationItems.cutting = null;
    state.stationItems.pan = null;
    state.stationItems.oven = null;
    const plateEl = document.getElementById('station-plate');
    flySprite(fromEl, plateEl, state.recipe.resultImg, () => {
      state.stationItems.plate = state.recipe.resultImg;
      state.stepPhase = 'ready_serve';
      playSound(sfxClick);
      cheerChef(`${state.recipe.name} جاهز! قدّم الطبق!`, 'happy');
      syncUI();
    });
  }
}

function serveDish() {
  if (!state.started || state.paused || state.transitioning) return;

  if (state.stepPhase !== 'ready_serve') {
    playSound(sfxSwitch);
    state.customerReaction = 'angry';
    customerStage.classList.remove('react-happy');
    customerStage.classList.add('react-angry');
    showToast('الطبق لم يجهز بعد! أكمل الخطوات أولاً.', true);
    setTimeout(() => {
      customerStage.classList.remove('react-angry');
      state.customerReaction = null;
    }, 650);
    return;
  }

  state.transitioning = true;
  const speedRatio = Math.max(0, state.timeLeft / state.timeMax);
  const earnedStars = speedRatio > 0.45 ? 3 : speedRatio > 0.2 ? 2 : 1;
  const earnedCoins = Math.round((state.recipe.reward + speedRatio * 20) * (1 + (state.combo - 1) * 0.2));

  state.coins += earnedCoins;
  state.stars += earnedStars;
  state.combo += 1;

  const plateVis = document.getElementById('plate-visual');
  plateVis.classList.add('serving');
  burstCelebration(plateVis);

  state.customerReaction = 'happy';
  customerStage.classList.remove('react-angry');
  customerStage.classList.add('react-happy');
  customerLineEl.textContent = `«يا سلام! أطيب ${state.recipe.name}! ${'⭐'.repeat(earnedStars)}»`;

  comboChip.classList.remove('pop');
  void comboChip.offsetWidth;
  comboChip.classList.add('pop');

  cheerChef(`أحسنت! +${earnedCoins} عملة!`, 'happy');
  showToast(`تم التقديم! <bdi dir="ltr">+${earnedCoins}</bdi> 🪙 · ${'⭐'.repeat(earnedStars)} · كومبو <bdi dir="ltr">×${state.combo}</bdi>`);
  playSound(sfxClick);
  syncUI();

  setTimeout(() => {
    plateVis.classList.remove('serving');
    customerStage.classList.remove('react-happy');
    startOrder();
  }, 1050);
}

// ================= مزامنة الواجهة =================
function syncUI() {
  coinsVal.textContent = String(state.coins);
  starsVal.textContent = String(state.stars);
  comboVal.textContent = `×${state.combo}`;

  const step = getCurrentStep();

  // 1. تحديث مكونات بطاقة الطلب
  orderReqList.innerHTML = '';
  state.recipe.steps.forEach((s, idx) => {
    const ing = INGREDIENTS[s.ingredient];
    const done = idx < state.stepIndex || state.stepPhase === 'ready_serve';
    const active = idx === state.stepIndex && state.stepPhase !== 'ready_serve';
    const pill = document.createElement('span');
    pill.className = `req-pill${done ? ' done' : ''}${active ? ' active' : ''}`;
    pill.innerHTML = `<img src="${ing.img}" alt="${ing.name}" /><span>${ing.name}${done ? ' ✓' : ''}</span>`;
    orderReqList.appendChild(pill);
  });

  // 2. تمييز المكوّن المطلوب حالياً على الرف أو الكاونتر
  const neededIng = state.stepPhase === 'pick' && step ? step.ingredient : null;
  document.querySelectorAll('[data-ingredient]').forEach((el) => {
    el.classList.toggle('needed', el.dataset.ingredient === neededIng);
  });

  // 3. تحديث المحطات المرئية على الكاونتر (بلا أي كلمة "فارغ"!)
  for (const key of ['cutting', 'pan', 'oven', 'plate']) {
    const el = document.getElementById(`station-${key}`);
    const slot = document.getElementById(`slot-${key}`);
    const itemSrc = state.stationItems[key];
    const isWorking = state.stepPhase === 'working' && state.activeStation === key;
    const isHighlight =
      (state.stepPhase === 'act' && step && step.station === key) ||
      (state.stepPhase === 'ready_serve' && key === 'plate');

    el.classList.toggle('working', isWorking);
    el.classList.toggle('highlight', Boolean(isHighlight));
    el.classList.toggle('ready', key === 'plate' && state.stepPhase === 'ready_serve');

    const prevKey = slot.dataset.src || '';
    const nextKey = itemSrc || '';
    if (prevKey !== nextKey) {
      slot.dataset.src = nextKey;
      slot.innerHTML = itemSrc ? `<img src="${itemSrc}" alt="" />` : '';
    }

    if (key !== 'plate') {
      const prog = document.getElementById(`prog-${key}`);
      prog.style.width = isWorking ? `${Math.round(state.workProgress * 100)}%` : '0%';
    }
  }

  // 4. تمييز زر الإجراء المناسب للخطوة الحالية
  btnChop.classList.toggle('pulse-next', state.stepPhase === 'act' && step?.action === 'chop');
  btnCook.classList.toggle('pulse-next', state.stepPhase === 'act' && (step?.action === 'cook' || step?.action === 'bake'));
  btnAdd.classList.toggle('pulse-next', state.stepPhase === 'pick');
  btnServe.classList.toggle('pulse-next', state.stepPhase === 'ready_serve');
}

// ================= ربط الأزرار والمحطات =================
btnStart.addEventListener('click', () => {
  state.started = true;
  startScreen.classList.remove('open');
  playSound(sfxClick);
});

propHoney.addEventListener('click', () => handleIngredientClick('honey', propHoney));

document.getElementById('station-cutting').addEventListener('click', () => triggerAction('chop'));
document.getElementById('station-pan').addEventListener('click', () => triggerAction('cook'));
document.getElementById('station-oven').addEventListener('click', () => triggerAction('cook'));
document.getElementById('station-plate').addEventListener('click', () => {
  if (state.stepPhase === 'ready_serve') serveDish();
  else triggerAction('add');
});

btnChop.addEventListener('click', () => triggerAction('chop'));
btnCook.addEventListener('click', () => triggerAction('cook'));
btnAdd.addEventListener('click', () => triggerAction('add'));
btnServe.addEventListener('click', () => serveDish());

btnPause.addEventListener('click', () => {
  state.paused = true;
  modalPause.classList.add('open');
  playSound(sfxTap);
});

btnContinue.addEventListener('click', () => {
  state.paused = false;
  modalPause.classList.remove('open');
  playSound(sfxTap);
});

btnRestart.addEventListener('click', () => {
  state.coins = 0;
  state.stars = 0;
  state.combo = 1;
  state.orderIndex = 0;
  state.customerIndex = 0;
  state.paused = false;
  modalPause.classList.remove('open');
  startOrder(RECIPES[0]);
  playSound(sfxClick);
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

  if (state.started && !state.paused && !state.transitioning) {
    // 1. تقدم التقطيع / الطبخ / الخَبز
    if (state.stepPhase === 'working') {
      state.workProgress = Math.min(1, state.workProgress + dt / state.workDuration);
      const progEl = document.getElementById(`prog-${state.activeStation}`);
      if (progEl) progEl.style.width = `${Math.round(state.workProgress * 100)}%`;
      if (state.workProgress >= 1) {
        state.stepPhase = 'moving';
        playSound(sfxSwitch);
        completeCurrentStep();
      }
    }

    // 2. مؤقت الطلب
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    const pct = (state.timeLeft / state.timeMax) * 100;
    timerText.textContent = String(Math.ceil(state.timeLeft));
    timerFill.style.width = `${pct.toFixed(1)}%`;
    timerFill.style.backgroundColor = pct > 50 ? '#37c768' : pct > 22 ? '#ff9f1c' : '#e8483c';

    if (state.timeLeft <= 0) {
      state.transitioning = true;
      state.combo = 1;
      state.customerReaction = 'angry';
      customerStage.classList.add('react-angry');
      customerLineEl.textContent = '«تأخرت كثيراً! سأعود لاحقاً!»';
      showToast('انتهى الوقت! أُعيد الكومبو إلى ×1', true);
      playSound(sfxSwitch);
      setTimeout(() => {
        customerStage.classList.remove('react-angry');
        startOrder();
      }, 1200);
    }
  }

  if (toastTimer > 0) {
    toastTimer = Math.max(0, toastTimer - dt);
    if (toastTimer === 0) toastBanner.classList.remove('show');
  }

  // 3. رسم الشيف والزبون مع التنفس والرمش
  const chefBlink = Math.sin(t * 0.9) > 0.97;
  const custBlink = Math.sin(t * 0.8 + 1.3) > 0.97;

  chefCtx.clearRect(0, 0, chefCanvas.width, chefCanvas.height);
  drawCharacter(chefCtx, CHEF_CHARACTER, {
    x: 190,
    bottomY: 400,
    scale: 0.96,
    expression: state.chefExpression,
    blink: chefBlink,
    time: state.stepPhase === 'working' ? t * 2.4 : t,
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

window.__COOKING_GAME__ = { state, startOrder, triggerAction, serveDish };

async function init() {
  buildShelves();
  await initCharacterAssets([CHEF_CHARACTER, ...CHARACTERS]);
  startOrder(RECIPES[0]);
  window.__COOKING_READY__ = true;
  requestAnimationFrame(tick);
}

init();
