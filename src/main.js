// Wonder Shop — Bright 2D Cartoon Cooking Game
// Mouse & touch only. Fixed 2D kitchen view with Chef, 4 Cooking Stations, Customer Panel, Upgrades & Recipes.

import { CHEF_CHARACTER, CHARACTERS } from './game/characters.js';
import { initCharacterAssets, drawCharacter } from './game/characterRenderer.js';
import { INGREDIENTS, RECIPES, UPGRADES, STATION_META } from './game/recipes.js';

// ================= DOM REFERENCES =================
const orderDishImg = document.getElementById('order-dish-img');
const orderDishName = document.getElementById('order-dish-name');
const orderReqIcons = document.getElementById('order-req-icons');
const timerText = document.getElementById('timer-text');
const timerFill = document.getElementById('timer-fill');
const coinsVal = document.getElementById('coins-val');
const starsVal = document.getElementById('stars-val');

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
const modalUpgrades = document.getElementById('modal-upgrades');
const modalRecipes = document.getElementById('modal-recipes');
const upgradesList = document.getElementById('upgrades-list');
const recipesList = document.getElementById('recipes-list');
const rewardPopup = document.getElementById('reward-popup');

// Kenney UI Pack audio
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

// ================= GAME STATE =================
const STORAGE_KEY = 'wonder_shop_2d_save_v1';

const state = {
  coins: 60,
  stars: 0,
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
    cutting: { item: null, status: 'empty', progress: 0 }, // empty | loaded | working | ready
    pan:     { item: null, status: 'empty', progress: 0 },
    oven:    { item: null, status: 'empty', progress: 0 },
    plate:   { items: [] }, // [{ ingredient, preparedAt }]
  },
};

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (typeof saved.coins === 'number') state.coins = saved.coins;
    if (typeof saved.stars === 'number') state.stars = saved.stars;
    if (typeof saved.ordersServed === 'number') state.ordersServed = saved.ordersServed;
    if (Array.isArray(saved.unlockedRecipes) && saved.unlockedRecipes.length > 0) {
      state.unlockedRecipes = saved.unlockedRecipes;
    }
    if (saved.upgrades) {
      state.upgrades = { ...state.upgrades, ...saved.upgrades };
    }
  } catch {
    // Ignore corrupted storage
  }
}

function writeSave() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        coins: state.coins,
        stars: state.stars,
        ordersServed: state.ordersServed,
        unlockedRecipes: state.unlockedRecipes,
        upgrades: state.upgrades,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

// ================= POPUP & CHEF SPEECH =================
let popupTimer = 0;
function showPopup(text, isError = false) {
  rewardPopup.textContent = text;
  rewardPopup.classList.toggle('error', isError);
  rewardPopup.classList.add('show');
  popupTimer = 1.9;
}

function setChefNote(text, expr = 'happy') {
  chefBubble.textContent = text;
  state.chefExpression = expr;
  state.chefMoodTimer = 2.0;
}

// ================= ORDER MANAGEMENT =================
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
  customerNameHeader.textContent = customer.nameEn;
  customerRoleBadge.textContent = customer.roleEn;
  customerRoleBadge.style.background = customer.badgeColor;
  customerSpeech.textContent = `"${customer.lineEn}"`;

  setChefNote(`Let's make ${recipe.name}!`, 'happy');
  renderOrderUI();
  renderIngredientTray();
  renderStationsUI();
}

function clearAllStations(notify = true) {
  for (const key of ['cutting', 'pan', 'oven']) {
    state.stations[key] = { item: null, status: 'empty', progress: 0 };
  }
  state.stations.plate = { items: [] };
  state.selectedIngredient = null;
  if (notify) {
    state.mistakesThisOrder++;
    setChefNote('Counter cleared! Fresh start.', 'waiting');
    playSound(sfxSwitch);
  }
  renderOrderUI();
  renderIngredientTray();
  renderStationsUI();
}

// ================= RECIPE MATCHING LOGIC =================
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

// ================= STATION INTERACTIONS =================
function getStationDuration(stationId) {
  const base = STATION_META[stationId].baseDuration;
  const upgradeMap = { cutting: 'knife', pan: 'pan', oven: 'oven' };
  const lvl = state.upgrades[upgradeMap[stationId]] || 0;
  return Math.max(0.45, base * Math.pow(0.65, lvl));
}

function placeIngredientOnStation(ingId, stationId) {
  if (!INGREDIENTS[ingId] || state.orderTransitioning) return false;

  if (stationId === 'plate') {
    state.stations.plate.items.push({ ingredient: ingId, preparedAt: 'plate' });
    state.selectedIngredient = null;
    playSound(sfxTap);
    setChefNote(`Added ${INGREDIENTS[ingId].name} to plate!`, 'happy');
    renderOrderUI();
    renderIngredientTray();
    renderStationsUI();
    return true;
  }

  const st = state.stations[stationId];
  if (!st) return false;
  if (st.status !== 'empty') {
    showPopup(`${STATION_META[stationId].title} is busy!`, true);
    return false;
  }

  st.item = ingId;
  st.status = 'loaded';
  st.progress = 0;
  state.selectedIngredient = null;
  playSound(sfxTap);

  // Start processing automatically for snappy arcade feel (and action buttons also trigger/boost it!)
  startStationWork(stationId);
  renderIngredientTray();
  renderStationsUI();
  return true;
}

function startStationWork(stationId) {
  const st = state.stations[stationId];
  if (!st) return;

  // If station is empty and player has a selected ingredient, place it there and start!
  if (st.status === 'empty' && state.selectedIngredient) {
    placeIngredientOnStation(state.selectedIngredient, stationId);
    return;
  }

  // If station is ready, clicking its action button moves it to the serving plate!
  if (st.status === 'ready') {
    moveStationItemToPlate(stationId);
    return;
  }

  if (st.status === 'loaded') {
    st.status = 'working';
    st.progress = 0;
    playSound(sfxClick);
    const verbs = { cutting: 'Chopping...', pan: 'Sizzling on the pan!', oven: 'Baking in the oven!' };
    setChefNote(verbs[stationId] || 'Cooking!', 'happy');
    renderStationsUI();
  } else if (st.status === 'working') {
    // Clicking Chop/Cook/Bake again while working gives a nice speed tap boost!
    st.progress = Math.min(1, st.progress + 0.16);
    playSound(sfxTap);
    renderStationsUI();
  } else {
    showPopup(`Select an ingredient first for ${STATION_META[stationId].title}!`, true);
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
  setChefNote(`${ingName} plated!`, 'happy');
  renderOrderUI();
  renderStationsUI();
  return true;
}

function handleStationClick(stationId) {
  if (state.orderTransitioning) return;

  if (stationId === 'plate') {
    // If an ingredient is selected, put it directly on the plate
    if (state.selectedIngredient) {
      placeIngredientOnStation(state.selectedIngredient, 'plate');
      return;
    }
    // Otherwise move any ready item from cutting/pan/oven onto the plate
    for (const k of ['cutting', 'pan', 'oven']) {
      if (state.stations[k].status === 'ready') {
        moveStationItemToPlate(k);
        return;
      }
    }
    // Or if order is complete, serve it!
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
  if (state.orderTransitioning || !state.currentRecipe) return;

  // Auto-plate any ready station items if player clicked Serve directly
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

    state.coins += earnedCoins;
    state.stars += earnedStars;
    state.ordersServed += 1;
    writeSave();

    // Plate slide-out animation + Happy customer reaction
    plateEl.classList.add('serving-anim');
    state.customerReaction = 'happy';
    state.customerReactionTimer = 1.6;
    customerStage.classList.remove('react-angry');
    customerStage.classList.add('react-happy');
    customerSpeech.textContent = `"Delicious ${state.currentRecipe.name}! ${'⭐'.repeat(earnedStars)}"`;
    setChefNote(`Order up! +${earnedCoins} coins!`, 'happy');
    showPopup(`+${earnedCoins} 🪙  ${'⭐'.repeat(earnedStars)}  Served!`, false);
    playSound(sfxClick);
    updateStatsUI();

    setTimeout(() => {
      plateEl.classList.remove('serving-anim');
      customerStage.classList.remove('react-happy');
      startNextOrder(true);
    }, 950);
  } else {
    // Wrong or incomplete meal -> Angry customer reaction!
    state.mistakesThisOrder++;
    state.customerReaction = 'angry';
    state.customerReactionTimer = 1.4;
    customerStage.classList.remove('react-happy');
    customerStage.classList.add('react-angry');
    customerSpeech.textContent = `"Hey! That's not my ${state.currentRecipe.name}!"`;
    setChefNote('Check the recipe steps!', 'annoyed');
    showPopup('Incomplete or wrong dish! Check the steps.', true);
    playSound(sfxSwitch);
    setTimeout(() => customerStage.classList.remove('react-angry'), 450);
  }
}

// ================= RENDERING UI =================
function updateStatsUI() {
  coinsVal.textContent = String(state.coins);
  starsVal.textContent = String(state.stars);
}

function renderOrderUI() {
  const recipe = state.currentRecipe;
  if (!recipe) return;

  orderDishImg.src = recipe.resultImg;
  orderDishImg.alt = recipe.name;
  orderDishName.textContent = recipe.name;

  const doneFlags = getStepCompletionStatus();

  // Top bar required ingredient chips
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

  // Right panel detailed step checklist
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

  // Serve button glow when meal is ready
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

    // Click to select (with bounce!)
    btn.addEventListener('click', () => {
      state.selectedIngredient = state.selectedIngredient === ing.id ? null : ing.id;
      playSound(sfxTap);
      renderIngredientTray();
      renderStationsUI();
    });

    // HTML5 Drag & Drop to stations
    btn.addEventListener('dragstart', (e) => {
      state.selectedIngredient = ing.id;
      e.dataTransfer.setData('text/plain', ing.id);
      e.dataTransfer.effectAllowed = 'move';
    });

    ingredientTray.appendChild(btn);
  });
}

function renderStationsUI() {
  // Cooking stations: cutting, pan, oven
  for (const key of ['cutting', 'pan', 'oven']) {
    const st = state.stations[key];
    const el = document.getElementById(`station-${key}`);
    const statusEl = document.getElementById(`status-${key}`);
    const itemsEl = document.getElementById(`items-${key}`);
    const progEl = document.getElementById(`prog-${key}`);

    el.classList.toggle('working', st.status === 'working');
    el.classList.toggle('drop-hint', Boolean(state.selectedIngredient) && st.status === 'empty');

    statusEl.className = 'station-status';
    const renderKey = `${st.status}:${st.item || ''}`;
    if (st.status === 'empty') {
      statusEl.textContent = 'Empty';
      if (itemsEl.dataset.rendered !== renderKey) {
        itemsEl.innerHTML = `<span class="station-hint">Drop or click to ${STATION_META[key].action}</span>`;
        itemsEl.dataset.rendered = renderKey;
      }
    } else if (st.status === 'loaded') {
      statusEl.textContent = `Click ${STATION_META[key].action}`;
      if (itemsEl.dataset.rendered !== renderKey) {
        itemsEl.innerHTML = `<img class="station-item-img" src="${INGREDIENTS[st.item].img}" alt="${INGREDIENTS[st.item].name}" />`;
        itemsEl.dataset.rendered = renderKey;
      }
    } else if (st.status === 'working') {
      statusEl.textContent = `${Math.round(st.progress * 100)}%`;
      statusEl.classList.add('working');
      if (itemsEl.dataset.rendered !== `item:${st.item}`) {
        itemsEl.innerHTML = `<img class="station-item-img" src="${INGREDIENTS[st.item].img}" alt="${INGREDIENTS[st.item].name}" />`;
        itemsEl.dataset.rendered = `item:${st.item}`;
      }
    } else if (st.status === 'ready') {
      statusEl.textContent = 'Ready! Tap';
      statusEl.classList.add('ready');
      if (itemsEl.dataset.rendered !== `item:${st.item}`) {
        itemsEl.innerHTML = `<img class="station-item-img" src="${INGREDIENTS[st.item].img}" alt="${INGREDIENTS[st.item].name}" />`;
        itemsEl.dataset.rendered = `item:${st.item}`;
      }
    }

    progEl.style.width = `${Math.round(st.progress * 100)}%`;
  }

  // Serving Plate station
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
  plateStatus.textContent = complete ? 'Ready to Serve!' : `${doneCount}/${totalReq}`;
  plateProg.style.width = `${Math.round((doneCount / totalReq) * 100)}%`;

  if (complete && state.currentRecipe) {
    plateItems.innerHTML = `<img class="station-item-img" style="width:62px;height:62px;" src="${state.currentRecipe.resultImg}" alt="${state.currentRecipe.name}" />`;
  } else if (plate.items.length === 0) {
    plateItems.innerHTML = `<span class="station-hint">Assemble meal here</span>`;
  } else {
    plateItems.innerHTML = plate.items
      .map((p) => `<img class="station-item-img" src="${INGREDIENTS[p.ingredient].img}" alt="${INGREDIENTS[p.ingredient].name}" />`)
      .join('');
  }
}

// ================= UPGRADES & RECIPES MODALS =================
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
          <div class="shop-row-title">${upg.name} (Lv ${lvl}/${upg.maxLevel})</div>
          <div class="shop-row-desc">${upg.desc}</div>
        </div>
      </div>
      <button class="buy-btn" type="button" ${isMax || state.coins < cost ? 'disabled' : ''}>
        ${isMax ? 'MAX' : `🪙 ${cost}`}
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
      showPopup(`Upgraded ${upg.name} to Lv ${lvl + 1}!`);
    });
    upgradesList.appendChild(row);
  });
}

function renderRecipesModal() {
  recipesList.innerHTML = '';
  RECIPES.forEach((rec) => {
    const unlocked = state.unlockedRecipes.includes(rec.id);
    const stepSummary = rec.steps.map((s) => s.label).join(' → ');
    const row = document.createElement('div');
    row.className = 'shop-row';
    row.innerHTML = `
      <div class="shop-row-left">
        <div class="shop-row-icon"><img src="${rec.resultImg}" alt="${rec.name}" /></div>
        <div>
          <div class="shop-row-title">${rec.name} (🪙 ${rec.reward})</div>
          <div class="shop-row-desc">${stepSummary}</div>
        </div>
      </div>
      <button class="buy-btn" type="button" ${unlocked || state.coins < rec.unlockCost ? 'disabled' : ''}>
        ${unlocked ? 'Unlocked ✓' : `Unlock 🪙 ${rec.unlockCost}`}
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
      showPopup(`Unlocked ${rec.name}!`);
    });
    recipesList.appendChild(row);
  });
}

// ================= EVENT WIRING =================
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
    document.getElementById(btn.dataset.close).classList.remove('open');
    playSound(sfxTap);
  });
});

document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.classList.remove('open');
  });
});

// ================= MAIN 2D ANIMATION & COOKING LOOP =================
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

  const modalOpen = modalUpgrades.classList.contains('open') || modalRecipes.classList.contains('open');

  // 1. Update cooking stations progress bars
  let stationsChanged = false;
  for (const key of ['cutting', 'pan', 'oven']) {
    const st = state.stations[key];
    if (st.status === 'working') {
      const dur = getStationDuration(key);
      st.progress = Math.min(1, st.progress + dt / dur);
      if (st.progress >= 1) {
        st.status = 'ready';
        playSound(sfxSwitch);
        setChefNote(`${INGREDIENTS[st.item]?.name || 'Item'} is ready! Tap to plate!`, 'happy');
      }
      stationsChanged = true;
    }
  }
  if (stationsChanged) renderStationsUI();

  // 2. Update order countdown timer
  if (!modalOpen && !state.orderTransitioning && state.currentRecipe) {
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    const pct = (state.timeLeft / state.timeMax) * 100;
    timerText.textContent = `${Math.ceil(state.timeLeft)}s`;
    timerFill.style.width = `${pct.toFixed(1)}%`;
    timerFill.style.backgroundColor = pct > 50 ? '#3cc168' : pct > 22 ? '#f5a623' : '#e84c4c';

    if (state.timeLeft <= 0) {
      state.orderTransitioning = true;
      state.customerReaction = 'angry';
      state.customerReactionTimer = 1.5;
      customerStage.classList.add('react-angry');
      customerSpeech.textContent = `"Too slow! I'm starving!"`;
      showPopup('Time ran out! Customer left angry.', true);
      playSound(sfxSwitch);
      setTimeout(() => {
        customerStage.classList.remove('react-angry');
        startNextOrder(true);
      }, 1200);
    }
  }

  // 3. Decay popup & reaction timers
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

  // 4. Draw animated 2D Chef (idle breathing + blinking) & 2D Customer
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
}

// ================= INIT =================
window.__COOKING_GAME__ = {
  state,
  placeIngredientOnStation,
  startStationWork,
  moveStationItemToPlate,
  serveOrder,
  startNextOrder,
};

async function init() {
  loadSave();
  updateStatsUI();
  await initCharacterAssets([CHEF_CHARACTER, ...CHARACTERS]);
  startNextOrder(true);
  window.__COOKING_READY__ = true;
  requestAnimationFrame(tick);
}

init();
