// دكان العجايب — لعبة الطبخ ثنائية الأبعاد بالعربية (RTL)
// تحكم كامل بالفأرة واللمس: اختر أو اسحب المكونات، قطّع، اطبخ، اخبز، وقدّم الطلبات!

import { CHEF_CHARACTER, CHARACTERS } from './game/characters.js';
import { initCharacterAssets, drawCharacter } from './game/characterRenderer.js';
import { INGREDIENTS, RECIPES, UPGRADES, STATION_META } from './game/recipes.js';
import { Kitchen3DRenderer } from './game/kitchen3d.js';

// ================= مراجع العناصر =================
const startScreen = document.getElementById('start-screen');
const btnStart = document.getElementById('btn-start');
const kitchen3dCanvas = document.getElementById('kitchen-3d-canvas');
const preview3dTag = document.getElementById('preview-3d-tag');
const preview3dName = document.getElementById('preview-3d-name');

const kitchen3d = new Kitchen3DRenderer(kitchen3dCanvas);
kitchen3d.registerSlots({
  cutting: document.getElementById('slot-3d-cutting'),
  pan: document.getElementById('slot-3d-pan'),
  oven: document.getElementById('slot-3d-oven'),
  plate: document.getElementById('slot-3d-plate'),
  preview: document.getElementById('slot-3d-preview'),
});

const orderDishImg = document.getElementById('order-dish-img');
const orderDishName = document.getElementById('order-dish-name');
const orderReqIcons = document.getElementById('order-req-icons');
const timerText = document.getElementById('timer-text');
const timerFill = document.getElementById('timer-fill');
const coinsVal = document.getElementById('coins-val');
const starsVal = document.getElementById('stars-val');
const scoreVal = document.getElementById('score-val');

const chefCanvas = document.getElementById('chef-canvas');
const chefCtx = chefCanvas.getContext('2d');
const chefBubble = document.getElementById('chef-bubble');

const customerCanvas = document.getElementById('customer-canvas');
const customerCtx = customerCanvas.getContext('2d');
const customerStage = document.getElementById('customer-stage');
const customerNameHeader = document.getElementById('customer-name-header');
const customerRoleBadge = document.getElementById('customer-role-badge');
const customerSpeech = document.getElementById('customer-speech');
const stepsList = document.getElementById('steps-list');

const ingredientTray = document.getElementById('ingredient-tray');
const btnChop = document.getElementById('btn-chop');
const btnCook = document.getElementById('btn-cook');
const btnBake = document.getElementById('btn-bake');
const btnServe = document.getElementById('btn-serve');
const btnClear = document.getElementById('btn-clear');

const btnUpgrades = document.getElementById('btn-upgrades');
const btnRecipes = document.getElementById('btn-recipes');
const btnPause = document.getElementById('btn-pause');
const btnContinue = document.getElementById('btn-continue');
const btnRestart = document.getElementById('btn-restart');

const modalPause = document.getElementById('modal-pause');
const modalUpgrades = document.getElementById('modal-upgrades');
const modalRecipes = document.getElementById('modal-recipes');
const upgradesList = document.getElementById('upgrades-list');
const recipesList = document.getElementById('recipes-list');
const rewardPopup = document.getElementById('reward-popup');

// مؤثرات صوتية من حزمة Kenney UI Pack
const sfxTap = new Audio('./assets/ui/Sounds/tap-a.ogg');
const sfxClick = new Audio('./assets/ui/Sounds/click-a.ogg');
const sfxSwitch = new Audio('./assets/ui/Sounds/switch-a.ogg');
sfxTap.volume = 0.45;
sfxClick.volume = 0.5;
sfxSwitch.volume = 0.5;

function playSound(audio) {
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

// ================= حالة اللعبة =================
const STORAGE_KEY = 'wonder_shop_ar_save_v1';

const state = {
  started: false,
  paused: false,
  coins: 60,
  stars: 0,
  score: 0,
  ordersServed: 0,
  unlockedRecipes: RECIPES.filter((r) => r.unlockCost === 0).map((r) => r.id),
  upgrades: { knife: 0, pan: 0, oven: 0, tips: 0 },

  selectedIngredient: null,
  currentRecipe: null,
  currentCustomer: CHARACTERS[0],
  customerReaction: null, // 'happy' | 'angry' | null
  customerReactionTimer: 0,
  chefExpression: 'happy',
  chefMoodTimer: 0,

  timeLeft: 42,
  timeMax: 42,
  mistakesThisOrder: 0,
  orderTransitioning: false,

  stations: {
    cutting: { item: null, status: 'empty', progress: 0 },
    pan:     { item: null, status: 'empty', progress: 0 },
    oven:    { item: null, status: 'empty', progress: 0 },
    plate:   { items: [] },
  },
};

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (typeof saved.coins === 'number') state.coins = saved.coins;
    if (typeof saved.stars === 'number') state.stars = saved.stars;
    if (typeof saved.score === 'number') state.score = saved.score;
    if (typeof saved.ordersServed === 'number') state.ordersServed = saved.ordersServed;
    if (Array.isArray(saved.unlockedRecipes) && saved.unlockedRecipes.length > 0) {
      state.unlockedRecipes = saved.unlockedRecipes;
    }
    if (saved.upgrades) {
      state.upgrades = { ...state.upgrades, ...saved.upgrades };
    }
  } catch {
    // تجاهل أي بيانات تالفة
  }
}

function writeSave() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        coins: state.coins,
        stars: state.stars,
        score: state.score,
        ordersServed: state.ordersServed,
        unlockedRecipes: state.unlockedRecipes,
        upgrades: state.upgrades,
      })
    );
  } catch {
    // تجاهل امتلاء التخزين المحلي
  }
}

// ================= الإشعارات وفقاعة الشيف =================
let popupTimer = 0;
function showPopup(htmlText, isError = false) {
  rewardPopup.innerHTML = htmlText;
  rewardPopup.classList.toggle('error', isError);
  rewardPopup.classList.add('show');
  popupTimer = 2.0;
}

function setChefNote(text, expr = 'happy') {
  chefBubble.textContent = text;
  state.chefExpression = expr;
  state.chefMoodTimer = 2.0;
}

// ================= إدارة الطلبات =================
let customerIdx = 0;
let recipeIdx = 0;

function startNextOrder(deterministic = false) {
  const pool = RECIPES.filter((r) => state.unlockedRecipes.includes(r.id));
  const recipe = deterministic
    ? pool[recipeIdx % pool.length]
    : pool[Math.floor(Math.random() * pool.length)];
  recipeIdx++;

  const customer = CHARACTERS[customerIdx % CHARACTERS.length];
  customerIdx++;

  state.currentRecipe = recipe;
  state.currentCustomer = customer;
  state.timeMax = recipe.timeLimit;
  state.timeLeft = recipe.timeLimit;
  state.mistakesThisOrder = 0;
  state.customerReaction = null;
  state.customerReactionTimer = 0;
  state.orderTransitioning = false;

  clearAllStations(false);
  customerNameHeader.textContent = `الزبون: ${customer.nameAr}`;
  customerRoleBadge.textContent = customer.roleAr;
  customerRoleBadge.style.background = customer.badgeColor;
  customerSpeech.textContent = `«${customer.lineAr}»`;

  setChefNote(`لنحضّر ${recipe.name}!`, 'happy');
  renderOrderUI();
  renderIngredientTray();
  renderStationsUI();
}

function restartGame() {
  state.coins = 60;
  state.stars = 0;
  state.score = 0;
  state.ordersServed = 0;
  state.unlockedRecipes = RECIPES.filter((r) => r.unlockCost === 0).map((r) => r.id);
  state.upgrades = { knife: 0, pan: 0, oven: 0, tips: 0 };
  customerIdx = 0;
  recipeIdx = 0;
  writeSave();
  updateStatsUI();
  setPaused(false);
  startNextOrder(true);
  showPopup('تمت إعادة اللعب من البداية!');
}

function setPaused(paused) {
  state.paused = paused;
  modalPause.classList.toggle('open', paused);
}

function clearAllStations(notify = true) {
  for (const key of ['cutting', 'pan', 'oven']) {
    state.stations[key] = { item: null, status: 'empty', progress: 0 };
  }
  state.stations.plate = { items: [] };
  state.selectedIngredient = null;
  if (notify) {
    state.mistakesThisOrder++;
    setChefNote('تم تنظيف الكاونتر! لنبدأ من جديد.', 'waiting');
    playSound(sfxSwitch);
  }
  renderOrderUI();
  renderIngredientTray();
  renderStationsUI();
}

// ================= مطابقة الوصفة =================
function getStepCompletionStatus() {
  if (!state.currentRecipe) return [];
  const remainingPlate = [...state.stations.plate.items];
  return state.currentRecipe.steps.map((step) => {
    const idx = remainingPlate.findIndex(
      (p) => p.ingredient === step.ingredient && p.preparedAt === step.station
    );
    if (idx !== -1) {
      remainingPlate.splice(idx, 1);
      return true;
    }
    return false;
  });
}

function isOrderComplete() {
  if (!state.currentRecipe) return false;
  const statuses = getStepCompletionStatus();
  const exactCount = state.stations.plate.items.length === state.currentRecipe.steps.length;
  return statuses.length > 0 && statuses.every(Boolean) && exactCount;
}

// ================= التفاعل مع المحطات =================
function getStationDuration(stationId) {
  const base = STATION_META[stationId].baseDuration;
  const upgradeMap = { cutting: 'knife', pan: 'pan', oven: 'oven' };
  const lvl = state.upgrades[upgradeMap[stationId]] || 0;
  return Math.max(0.45, base * Math.pow(0.65, lvl));
}

function placeIngredientOnStation(ingId, stationId) {
  if (!INGREDIENTS[ingId] || state.orderTransitioning || !state.started || state.paused) return false;

  if (stationId === 'plate') {
    state.stations.plate.items.push({ ingredient: ingId, preparedAt: 'plate' });
    state.selectedIngredient = null;
    playSound(sfxTap);
    setChefNote(`تمت إضافة ${INGREDIENTS[ingId].name} إلى الطبق!`, 'happy');
    renderOrderUI();
    renderIngredientTray();
    renderStationsUI();
    return true;
  }

  const st = state.stations[stationId];
  if (!st) return false;
  if (st.status !== 'empty') {
    showPopup(`${STATION_META[stationId].title} مشغول حالياً!`, true);
    return false;
  }

  st.item = ingId;
  st.status = 'loaded';
  st.progress = 0;
  state.selectedIngredient = null;
  playSound(sfxTap);

  startStationWork(stationId);
  renderIngredientTray();
  renderStationsUI();
  return true;
}

function startStationWork(stationId) {
  if (!state.started || state.paused) return;
  const st = state.stations[stationId];
  if (!st) return;

  if (st.status === 'empty' && state.selectedIngredient) {
    placeIngredientOnStation(state.selectedIngredient, stationId);
    return;
  }

  if (st.status === 'ready') {
    moveStationItemToPlate(stationId);
    return;
  }

  if (st.status === 'loaded') {
    st.status = 'working';
    st.progress = 0;
    playSound(sfxClick);
    const verbs = {
      cutting: 'جارٍ التقطيع بسرعة!',
      pan: 'الطبخ على النار الآن!',
      oven: 'جارٍ الخَبز في الفرن!',
    };
    setChefNote(verbs[stationId] || 'جارٍ التحضير!', 'happy');
    renderStationsUI();
  } else if (st.status === 'working') {
    st.progress = Math.min(1, st.progress + 0.16);
    playSound(sfxTap);
    renderStationsUI();
  } else {
    showPopup(`اختر مكوّناً أولاً لـ${STATION_META[stationId].title}!`, true);
  }
}

function moveStationItemToPlate(stationId) {
  const st = state.stations[stationId];
  if (!st || st.status !== 'ready' || !st.item) return false;

  state.stations.plate.items.push({
    ingredient: st.item,
    preparedAt: stationId,
  });
  const ingName = INGREDIENTS[st.item]?.name || st.item;
  st.item = null;
  st.status = 'empty';
  st.progress = 0;
  playSound(sfxTap);
  setChefNote(`تم وضع ${ingName} في طبق التقديم!`, 'happy');
  renderOrderUI();
  renderStationsUI();
  return true;
}

function handleStationClick(stationId) {
  if (state.orderTransitioning || !state.started || state.paused) return;

  if (stationId === 'plate') {
    if (state.selectedIngredient) {
      placeIngredientOnStation(state.selectedIngredient, 'plate');
      return;
    }
    for (const k of ['cutting', 'pan', 'oven']) {
      if (state.stations[k].status === 'ready') {
        moveStationItemToPlate(k);
        return;
      }
    }
    if (isOrderComplete()) {
      serveOrder();
    }
    return;
  }

  const st = state.stations[stationId];
  if (st.status === 'ready') {
    moveStationItemToPlate(stationId);
  } else if (st.status === 'empty' && state.selectedIngredient) {
    placeIngredientOnStation(state.selectedIngredient, stationId);
  } else if (st.status === 'loaded' || st.status === 'working') {
    startStationWork(stationId);
  }
}

function serveOrder() {
  if (state.orderTransitioning || !state.currentRecipe || !state.started || state.paused) return;

  for (const k of ['cutting', 'pan', 'oven']) {
    if (state.stations[k].status === 'ready') {
      moveStationItemToPlate(k);
    }
  }

  const plateEl = document.getElementById('station-plate');

  if (isOrderComplete()) {
    state.orderTransitioning = true;
    const speedRatio = Math.max(0, state.timeLeft / state.timeMax);
    let earnedStars = 1;
    if (speedRatio >= 0.45 && state.mistakesThisOrder === 0) earnedStars = 3;
    else if (speedRatio >= 0.2) earnedStars = 2;

    const tipMultiplier = 1 + (state.upgrades.tips || 0) * 0.25;
    const speedBonus = Math.round(speedRatio * 20);
    const earnedCoins = Math.round((state.currentRecipe.reward + speedBonus) * tipMultiplier);
    const earnedScore = earnedCoins * 10 + earnedStars * 50;

    state.coins += earnedCoins;
    state.stars += earnedStars;
    state.score += earnedScore;
    state.ordersServed += 1;
    writeSave();

    plateEl.classList.add('serving-anim');
    state.customerReaction = 'happy';
    state.customerReactionTimer = 1.6;
    customerStage.classList.remove('react-angry');
    customerStage.classList.add('react-happy');
    customerSpeech.textContent = `«يا سلام! ${state.currentRecipe.name} ولا أروع! ${'⭐'.repeat(earnedStars)}»`;
    setChefNote(`تم التقديم! ربحت ${earnedCoins} عملة!`, 'happy');
    showPopup(`تم التقديم! <bdi dir="ltr">+${earnedCoins}</bdi> 🪙 · ${'⭐'.repeat(earnedStars)}`, false);
    playSound(sfxClick);
    updateStatsUI();

    setTimeout(() => {
      plateEl.classList.remove('serving-anim');
      customerStage.classList.remove('react-happy');
      startNextOrder(true);
    }, 950);
  } else {
    state.mistakesThisOrder++;
    state.customerReaction = 'angry';
    state.customerReactionTimer = 1.4;
    customerStage.classList.remove('react-happy');
    customerStage.classList.add('react-angry');
    customerSpeech.textContent = `«مهلاً! هذا ليس طلب ${state.currentRecipe.name}!»`;
    setChefNote('راجع خطوات الوصفة أولاً!', 'annoyed');
    showPopup('الطبق غير مكتمل أو خاطئ! راجع الخطوات.', true);
    playSound(sfxSwitch);
    setTimeout(() => customerStage.classList.remove('react-angry'), 450);
  }
}

// ================= تحديث الواجهة =================
function updateStatsUI() {
  coinsVal.textContent = String(state.coins);
  starsVal.textContent = String(state.stars);
  scoreVal.textContent = String(state.score);
}

function renderOrderUI() {
  const recipe = state.currentRecipe;
  if (!recipe) return;

  orderDishImg.src = recipe.resultImg;
  orderDishImg.alt = recipe.name;
  orderDishName.textContent = recipe.name;

  const doneFlags = getStepCompletionStatus();

  orderReqIcons.innerHTML = '';
  recipe.steps.forEach((step, idx) => {
    const ing = INGREDIENTS[step.ingredient];
    const done = doneFlags[idx];
    const chip = document.createElement('span');
    chip.className = `req-chip${done ? ' done' : ''}`;
    const stName = STATION_META[step.station].action;
    chip.innerHTML = `<img src="${ing.img}" alt="${ing.name}" /><span>${stName}${done ? ' ✓' : ''}</span>`;
    orderReqIcons.appendChild(chip);
  });

  stepsList.innerHTML = '';
  recipe.steps.forEach((step, idx) => {
    const ing = INGREDIENTS[step.ingredient];
    const done = doneFlags[idx];
    const row = document.createElement('div');
    row.className = `step-row${done ? ' done' : ''}`;
    row.innerHTML = `
      <img src="${ing.img}" alt="${ing.name}" />
      <span>${step.label}</span>
      <span class="step-check">${done ? '✅' : '⬜'}</span>
    `;
    stepsList.appendChild(row);
  });

  btnServe.classList.toggle('ready-pulse', isOrderComplete());
}

function renderIngredientTray() {
  const neededIds = new Set((state.currentRecipe?.steps || []).map((s) => s.ingredient));
  ingredientTray.innerHTML = '';

  Object.values(INGREDIENTS).forEach((ing) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ing-btn';
    btn.dataset.ingredient = ing.id;
    btn.draggable = true;
    if (state.selectedIngredient === ing.id) btn.classList.add('selected');
    if (neededIds.has(ing.id)) btn.classList.add('needed');

    btn.innerHTML = `<img src="${ing.img}" alt="${ing.name}" /><span>${ing.name}</span>`;

    btn.addEventListener('click', () => {
      if (!state.started || state.paused) return;
      state.selectedIngredient = state.selectedIngredient === ing.id ? null : ing.id;
      playSound(sfxTap);
      renderIngredientTray();
      renderStationsUI();
    });

    btn.addEventListener('dragstart', (e) => {
      if (!state.started || state.paused) return;
      state.selectedIngredient = ing.id;
      e.dataTransfer.setData('text/plain', ing.id);
      e.dataTransfer.effectAllowed = 'move';
    });

    ingredientTray.appendChild(btn);
  });
}

function renderStationsUI() {
  // تحديث عنوان معاينة المكوّن ثلاثي الأبعاد
  if (state.selectedIngredient && INGREDIENTS[state.selectedIngredient]) {
    preview3dTag.textContent = 'معاينة المكوّن';
    preview3dName.textContent = INGREDIENTS[state.selectedIngredient].name;
  } else if (state.currentRecipe) {
    preview3dTag.textContent = 'الطبق المطلوب';
    preview3dName.textContent = state.currentRecipe.name;
  }

  for (const key of ['cutting', 'pan', 'oven']) {
    const st = state.stations[key];
    const el = document.getElementById(`station-${key}`);
    const statusEl = document.getElementById(`status-${key}`);
    const itemsEl = document.getElementById(`items-${key}`);
    const progEl = document.getElementById(`prog-${key}`);

    el.classList.toggle('working', st.status === 'working');
    el.classList.toggle('drop-hint', Boolean(state.selectedIngredient) && st.status === 'empty');

    statusEl.className = 'station-status';
    if (st.status === 'empty') {
      statusEl.textContent = 'فارغ';
      const hintMap = { cutting: 'اسحب أو انقر للتقطيع', pan: 'اسحب أو انقر للطبخ', oven: 'اسحب أو انقر للخَبز' };
      itemsEl.innerHTML = `<span class="station-hint">${hintMap[key]}</span>`;
    } else if (st.status === 'loaded') {
      statusEl.textContent = `انقر ${STATION_META[key].action}`;
      itemsEl.innerHTML = `<span class="station-hint">${INGREDIENTS[st.item].name}</span>`;
    } else if (st.status === 'working') {
      statusEl.innerHTML = `<bdi dir="ltr">${Math.round(st.progress * 100)}%</bdi>`;
      statusEl.classList.add('working');
      itemsEl.innerHTML = `<span class="station-hint">${INGREDIENTS[st.item].name}</span>`;
    } else if (st.status === 'ready') {
      statusEl.textContent = 'جاهز! انقر';
      statusEl.classList.add('ready');
      itemsEl.innerHTML = `<span class="station-hint">${INGREDIENTS[st.item].name} — جاهز</span>`;
    }

    progEl.style.width = `${Math.round(st.progress * 100)}%`;
  }

  // محطة طبق التقديم
  const plate = state.stations.plate;
  const plateEl = document.getElementById('station-plate');
  const plateStatus = document.getElementById('status-plate');
  const plateItems = document.getElementById('items-plate');
  const plateProg = document.getElementById('prog-plate');

  const totalReq = state.currentRecipe ? state.currentRecipe.steps.length : 1;
  const doneCount = getStepCompletionStatus().filter(Boolean).length;
  const complete = isOrderComplete();

  plateEl.classList.toggle('drop-hint', Boolean(state.selectedIngredient));
  plateStatus.className = `station-status${complete ? ' ready' : ''}`;
  plateStatus.innerHTML = complete ? 'جاهز للتقديم!' : `<bdi dir="ltr">${doneCount}/${totalReq}</bdi>`;
  plateProg.style.width = `${Math.round((doneCount / totalReq) * 100)}%`;

  if (complete && state.currentRecipe) {
    plateItems.innerHTML = `<span class="station-hint">${state.currentRecipe.name} — جاهز!</span>`;
  } else if (plate.items.length === 0) {
    plateItems.innerHTML = `<span class="station-hint">جمّع الوجبة هنا</span>`;
  } else {
    const names = plate.items.map((p) => INGREDIENTS[p.ingredient].name).join(' + ');
    plateItems.innerHTML = `<span class="station-hint">${names}</span>`;
  }
}

// ================= نوافذ الترقيات والوصفات =================
function renderUpgradesModal() {
  upgradesList.innerHTML = '';
  UPGRADES.forEach((upg) => {
    const lvl = state.upgrades[upg.id] || 0;
    const isMax = lvl >= upg.maxLevel;
    const cost = Math.round(upg.baseCost * Math.pow(1.65, lvl));

    const row = document.createElement('div');
    row.className = 'shop-row';
    row.innerHTML = `
      <div class="shop-row-left">
        <div class="shop-row-icon">${upg.icon}</div>
        <div>
          <div class="shop-row-title">${upg.name} (مستوى <bdi dir="ltr">${lvl}/${upg.maxLevel}</bdi>)</div>
          <div class="shop-row-desc">${upg.desc}</div>
        </div>
      </div>
      <button class="buy-btn" type="button" ${isMax || state.coins < cost ? 'disabled' : ''}>
        ${isMax ? 'الحد الأقصى' : `🪙 <bdi dir="ltr">${cost}</bdi>`}
      </button>
    `;
    row.querySelector('.buy-btn').addEventListener('click', () => {
      if (isMax || state.coins < cost) return;
      state.coins -= cost;
      state.upgrades[upg.id] = lvl + 1;
      writeSave();
      playSound(sfxClick);
      updateStatsUI();
      renderUpgradesModal();
      showPopup(`تمت ترقية ${upg.name} إلى المستوى <bdi dir="ltr">${lvl + 1}</bdi>!`);
    });
    upgradesList.appendChild(row);
  });
}

function renderRecipesModal() {
  recipesList.innerHTML = '';
  RECIPES.forEach((rec) => {
    const unlocked = state.unlockedRecipes.includes(rec.id);
    const stepSummary = rec.steps.map((s) => s.label).join(' ← ');
    const row = document.createElement('div');
    row.className = 'shop-row';
    row.innerHTML = `
      <div class="shop-row-left">
        <div class="shop-row-icon"><img src="${rec.resultImg}" alt="${rec.name}" /></div>
        <div>
          <div class="shop-row-title">${rec.name} (🪙 <bdi dir="ltr">${rec.reward}</bdi>)</div>
          <div class="shop-row-desc">${stepSummary}</div>
        </div>
      </div>
      <button class="buy-btn" type="button" ${unlocked || state.coins < rec.unlockCost ? 'disabled' : ''}>
        ${unlocked ? 'مفتوحة ✓' : `فتح 🪙 <bdi dir="ltr">${rec.unlockCost}</bdi>`}
      </button>
    `;
    row.querySelector('.buy-btn').addEventListener('click', () => {
      if (unlocked || state.coins < rec.unlockCost) return;
      state.coins -= rec.unlockCost;
      state.unlockedRecipes.push(rec.id);
      writeSave();
      playSound(sfxClick);
      updateStatsUI();
      renderRecipesModal();
      showPopup(`تم فتح وصفة ${rec.name}!`);
    });
    recipesList.appendChild(row);
  });
}

// ================= ربط الأحداث =================
btnStart.addEventListener('click', () => {
  state.started = true;
  startScreen.classList.remove('open');
  playSound(sfxClick);
});

btnPause.addEventListener('click', () => {
  setPaused(true);
  playSound(sfxTap);
});

btnContinue.addEventListener('click', () => {
  setPaused(false);
  playSound(sfxTap);
});

btnRestart.addEventListener('click', () => {
  restartGame();
  playSound(sfxClick);
});

document.querySelectorAll('.station').forEach((stationEl) => {
  const stationId = stationEl.dataset.station;
  stationEl.addEventListener('click', () => handleStationClick(stationId));

  stationEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    stationEl.classList.add('drag-over');
  });
  stationEl.addEventListener('dragleave', () => {
    stationEl.classList.remove('drag-over');
  });
  stationEl.addEventListener('drop', (e) => {
    e.preventDefault();
    stationEl.classList.remove('drag-over');
    const ingId = e.dataTransfer.getData('text/plain') || state.selectedIngredient;
    if (ingId) placeIngredientOnStation(ingId, stationId);
  });
});

btnChop.addEventListener('click', () => startStationWork('cutting'));
btnCook.addEventListener('click', () => startStationWork('pan'));
btnBake.addEventListener('click', () => startStationWork('oven'));
btnServe.addEventListener('click', () => serveOrder());
btnClear.addEventListener('click', () => clearAllStations(true));

btnUpgrades.addEventListener('click', () => {
  renderUpgradesModal();
  modalUpgrades.classList.add('open');
  playSound(sfxTap);
});

btnRecipes.addEventListener('click', () => {
  renderRecipesModal();
  modalRecipes.classList.add('open');
  playSound(sfxTap);
});

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.close;
    document.getElementById(id).classList.remove('open');
    if (id === 'modal-pause') state.paused = false;
    playSound(sfxTap);
  });
});

document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      backdrop.classList.remove('open');
      if (backdrop.id === 'modal-pause') state.paused = false;
    }
  });
});

// ================= حلقة اللعبة والتحريك =================
let lastTime = performance.now();

function getCustomerExpression() {
  if (state.customerReaction) return state.customerReaction;
  const ratio = state.timeLeft / Math.max(1, state.timeMax);
  if (ratio > 0.55) return 'happy';
  if (ratio > 0.25) return 'waiting';
  return 'annoyed';
}

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const t = now / 1000;

  const modalOpen =
    !state.started ||
    state.paused ||
    modalUpgrades.classList.contains('open') ||
    modalRecipes.classList.contains('open');

  // 1. تحديث أشرطة التقدم للمحطات
  let stationsChanged = false;
  if (!modalOpen) {
    for (const key of ['cutting', 'pan', 'oven']) {
      const st = state.stations[key];
      if (st.status === 'working') {
        const dur = getStationDuration(key);
        st.progress = Math.min(1, st.progress + dt / dur);
        if (st.progress >= 1) {
          st.status = 'ready';
          playSound(sfxSwitch);
          setChefNote(`${INGREDIENTS[st.item]?.name || 'الطبق'} جاهز! انقر لنقله للطبق!`, 'happy');
        }
        stationsChanged = true;
      }
    }
  }
  if (stationsChanged) renderStationsUI();

  // 2. تحديث مؤقت الطلب
  if (!modalOpen && !state.orderTransitioning && state.currentRecipe) {
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    const pct = (state.timeLeft / state.timeMax) * 100;
    timerText.textContent = `${Math.ceil(state.timeLeft)}`;
    timerFill.style.width = `${pct.toFixed(1)}%`;
    timerFill.style.backgroundColor = pct > 50 ? '#3cc168' : pct > 22 ? '#f5a623' : '#e84c4c';

    if (state.timeLeft <= 0) {
      state.orderTransitioning = true;
      state.customerReaction = 'angry';
      state.customerReactionTimer = 1.5;
      customerStage.classList.add('react-angry');
      customerSpeech.textContent = '«تأخرت كثيراً! سأذهب لدكان آخر!»';
      showPopup('انتهى الوقت! غادر الزبون غاضباً.', true);
      playSound(sfxSwitch);
      setTimeout(() => {
        customerStage.classList.remove('react-angry');
        startNextOrder(true);
      }, 1200);
    }
  }

  // 3. تحديث مؤقتات الإشعارات والتعابير
  if (popupTimer > 0) {
    popupTimer = Math.max(0, popupTimer - dt);
    if (popupTimer === 0) rewardPopup.classList.remove('show');
  }
  if (state.customerReactionTimer > 0) {
    state.customerReactionTimer = Math.max(0, state.customerReactionTimer - dt);
    if (state.customerReactionTimer === 0) state.customerReaction = null;
  }
  if (state.chefMoodTimer > 0) {
    state.chefMoodTimer = Math.max(0, state.chefMoodTimer - dt);
    if (state.chefMoodTimer === 0) state.chefExpression = 'happy';
  }

  // 4. رسم الشيف والزبون مع التنفس والرمش
  const chefBlink = Math.sin(t * 0.9) > 0.97;
  const custBlink = Math.sin(t * 0.78 + 1.4) > 0.97;
  const anyWorking = ['cutting', 'pan', 'oven'].some((k) => state.stations[k].status === 'working');

  chefCtx.clearRect(0, 0, chefCanvas.width, chefCanvas.height);
  drawCharacter(chefCtx, CHEF_CHARACTER, {
    x: 190,
    bottomY: 400,
    scale: 0.96,
    expression: state.chefExpression,
    blink: chefBlink,
    time: anyWorking ? t * 2.4 : t,
    outlineWidth: 5.5,
  });

  customerCtx.clearRect(0, 0, customerCanvas.width, customerCanvas.height);
  drawCharacter(customerCtx, state.currentCustomer, {
    x: 190,
    bottomY: 400,
    scale: 0.95,
    expression: getCustomerExpression(),
    blink: custBlink,
    time: t + 0.8,
    outlineWidth: 5.5,
  });

  // 5. تصيير المحطات ثلاثية الأبعاد ومعاينة المكوّن المختار
  kitchen3d.render(state, isOrderComplete(), t);
}

// ================= التشغيل =================
window.__COOKING_GAME__ = {
  state,
  kitchen3d,
  placeIngredientOnStation,
  startStationWork,
  moveStationItemToPlate,
  serveOrder,
  startNextOrder,
  restartGame,
  setPaused,
};

async function init() {
  loadSave();
  updateStatsUI();
  await Promise.all([
    initCharacterAssets([CHEF_CHARACTER, ...CHARACTERS]),
    kitchen3d.preloadModels(),
  ]);
  startNextOrder(true);
  window.__COOKING_READY__ = true;
  requestAnimationFrame(tick);
}

init();
