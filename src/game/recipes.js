// Ingredients, multi-step recipes, and kitchen upgrades for Wonder Shop 2D Cooking Game
// All food sprites use the pre-rendered Kenney Food Kit 2D sprites in ./assets/sprites/food/

export const INGREDIENTS = {
  egg:        { id: 'egg',        name: 'Egg',        img: './assets/sprites/food/egg.png' },
  honey:      { id: 'honey',      name: 'Honey',      img: './assets/sprites/food/honey.png' },
  bread:      { id: 'bread',      name: 'Bread',      img: './assets/sprites/food/bread.png' },
  cheese:     { id: 'cheese',     name: 'Cheese',     img: './assets/sprites/food/cheese.png' },
  burger:     { id: 'burger',     name: 'Burger',     img: './assets/sprites/food/burger-cheese.png' },
  apple:      { id: 'apple',      name: 'Apple',      img: './assets/sprites/food/apple.png' },
  mushroom:   { id: 'mushroom',   name: 'Mushroom',   img: './assets/sprites/food/mushroom.png' },
  lemon:      { id: 'lemon',      name: 'Lemon',      img: './assets/sprites/food/lemon.png' },
  chocolate:  { id: 'chocolate',  name: 'Chocolate',  img: './assets/sprites/food/chocolate.png' },
  tea:        { id: 'tea',        name: 'Tea Cup',    img: './assets/sprites/food/cup-tea.png' },
  croissant:  { id: 'croissant',  name: 'Croissant',  img: './assets/sprites/food/croissant.png' },
  pizza:      { id: 'pizza',      name: 'Pizza Dough',img: './assets/sprites/food/pizza.png' },
};

// Each recipe defines required steps:
// station: 'cutting' (Chop) | 'pan' (Cook) | 'oven' (Bake) | 'plate' (Direct to plate)
export const RECIPES = [
  {
    id: 'honey_pancakes',
    name: 'Honey Pancakes',
    resultImg: './assets/sprites/food/pancakes.png',
    reward: 45,
    timeLimit: 42,
    unlockCost: 0,
    steps: [
      { ingredient: 'egg',   station: 'pan',   label: 'Cook Egg in Pan' },
      { ingredient: 'honey', station: 'plate', label: 'Add Honey to Plate' },
    ],
  },
  {
    id: 'cheese_toast',
    name: 'Golden Cheese Toast',
    resultImg: './assets/sprites/food/croissant.png',
    reward: 55,
    timeLimit: 45,
    unlockCost: 0,
    steps: [
      { ingredient: 'cheese', station: 'cutting', label: 'Chop Cheese on Board' },
      { ingredient: 'bread',  station: 'oven',    label: 'Bake Bread in Oven' },
    ],
  },
  {
    id: 'wonder_burger',
    name: 'Wonder Burger',
    resultImg: './assets/sprites/food/burger-cheese.png',
    reward: 70,
    timeLimit: 50,
    unlockCost: 0,
    steps: [
      { ingredient: 'cheese', station: 'cutting', label: 'Chop Cheese on Board' },
      { ingredient: 'burger', station: 'pan',     label: 'Sear Burger in Pan' },
      { ingredient: 'bread',  station: 'plate',   label: 'Add Bun to Plate' },
    ],
  },
  {
    id: 'veggie_pizza',
    name: 'Hot Mushroom Pizza',
    resultImg: './assets/sprites/food/pizza.png',
    reward: 95,
    timeLimit: 52,
    unlockCost: 90,
    steps: [
      { ingredient: 'mushroom', station: 'cutting', label: 'Chop Mushroom' },
      { ingredient: 'cheese',   station: 'cutting', label: 'Chop Cheese' },
      { ingredient: 'pizza',    station: 'oven',    label: 'Bake Pizza in Oven' },
    ],
  },
  {
    id: 'apple_pie',
    name: 'Royal Apple Pie',
    resultImg: './assets/sprites/food/pie.png',
    reward: 110,
    timeLimit: 52,
    unlockCost: 130,
    steps: [
      { ingredient: 'apple', station: 'cutting', label: 'Chop Apple' },
      { ingredient: 'honey', station: 'oven',    label: 'Bake Pie Glaze in Oven' },
    ],
  },
  {
    id: 'tea_croissant',
    name: 'Lemon Tea & Croissant',
    resultImg: './assets/sprites/food/cup-tea.png',
    reward: 120,
    timeLimit: 54,
    unlockCost: 170,
    steps: [
      { ingredient: 'lemon',     station: 'cutting', label: 'Slice Lemon' },
      { ingredient: 'tea',       station: 'pan',     label: 'Brew Tea on Stove' },
      { ingredient: 'croissant', station: 'oven',    label: 'Warm Croissant in Oven' },
    ],
  },
  {
    id: 'birthday_cake',
    name: 'Celebration Cake',
    resultImg: './assets/sprites/food/cake-birthday.png',
    reward: 150,
    timeLimit: 56,
    unlockCost: 220,
    steps: [
      { ingredient: 'chocolate', station: 'cutting', label: 'Chop Chocolate' },
      { ingredient: 'egg',       station: 'pan',     label: 'Whip Egg in Pan' },
      { ingredient: 'honey',     station: 'oven',    label: 'Bake Cake in Oven' },
    ],
  },
];

export const UPGRADES = [
  {
    id: 'knife',
    name: 'Pro Chef Knife',
    desc: 'Chop ingredients 35% faster per level',
    icon: '🔪',
    baseCost: 50,
    maxLevel: 3,
  },
  {
    id: 'pan',
    name: 'Turbo Flame Pan',
    desc: 'Cook on the pan 35% faster per level',
    icon: '🍳',
    baseCost: 60,
    maxLevel: 3,
  },
  {
    id: 'oven',
    name: 'Golden Oven',
    desc: 'Bake in the oven 35% faster per level',
    icon: '🔥',
    baseCost: 70,
    maxLevel: 3,
  },
  {
    id: 'tips',
    name: 'Deluxe Tip Jar',
    desc: '+25% bonus coins on every served meal',
    icon: '🪙',
    baseCost: 80,
    maxLevel: 3,
  },
];

export const STATION_META = {
  cutting: { id: 'cutting', title: 'Cutting Board', action: 'Chop',  baseDuration: 1.6 },
  pan:     { id: 'pan',     title: 'Frying Pan',    action: 'Cook',  baseDuration: 2.2 },
  oven:    { id: 'oven',    title: 'Warm Oven',     action: 'Bake',  baseDuration: 2.5 },
  plate:   { id: 'plate',   title: 'Serving Plate', action: 'Serve', baseDuration: 0.4 },
};
