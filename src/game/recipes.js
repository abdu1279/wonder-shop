// المكونات والوصفات والترقيات باللغة العربية للعبة دكان العجايب

export const INGREDIENTS = {
  egg:        { id: 'egg',        name: 'بيض',       img: './assets/sprites/food/egg.png' },
  honey:      { id: 'honey',      name: 'عسل',       img: './assets/sprites/food/honey.png' },
  bread:      { id: 'bread',      name: 'خبز',       img: './assets/sprites/food/bread.png' },
  cheese:     { id: 'cheese',     name: 'جبن',       img: './assets/sprites/food/cheese.png' },
  burger:     { id: 'burger',     name: 'برجر',      img: './assets/sprites/food/burger-cheese.png' },
  apple:      { id: 'apple',      name: 'تفاح',      img: './assets/sprites/food/apple.png' },
  mushroom:   { id: 'mushroom',   name: 'فطر',       img: './assets/sprites/food/mushroom.png' },
  lemon:      { id: 'lemon',      name: 'ليمون',     img: './assets/sprites/food/lemon.png' },
  chocolate:  { id: 'chocolate',  name: 'شوكولاتة',  img: './assets/sprites/food/chocolate.png' },
  tea:        { id: 'tea',        name: 'شاي',       img: './assets/sprites/food/cup-tea.png' },
  croissant:  { id: 'croissant',  name: 'كرواسون',   img: './assets/sprites/food/croissant.png' },
  pizza:      { id: 'pizza',      name: 'عجين بيتزا', img: './assets/sprites/food/pizza.png' },
};

export const RECIPES = [
  {
    id: 'honey_pancakes',
    name: 'بانكيك بالعسل',
    resultImg: './assets/sprites/food/pancakes.png',
    reward: 45,
    timeLimit: 42,
    unlockCost: 0,
    steps: [
      { ingredient: 'egg',   station: 'pan',   label: 'اطبخ البيض في المقلاة' },
      { ingredient: 'honey', station: 'plate', label: 'أضف العسل إلى الطبق' },
    ],
  },
  {
    id: 'cheese_toast',
    name: 'توست بالجبن الذهبي',
    resultImg: './assets/sprites/food/croissant.png',
    reward: 55,
    timeLimit: 45,
    unlockCost: 0,
    steps: [
      { ingredient: 'cheese', station: 'cutting', label: 'قطّع الجبن على اللوح' },
      { ingredient: 'bread',  station: 'oven',    label: 'اخبز الخبز في الفرن' },
    ],
  },
  {
    id: 'wonder_burger',
    name: 'برجر العجايب',
    resultImg: './assets/sprites/food/burger-cheese.png',
    reward: 70,
    timeLimit: 50,
    unlockCost: 0,
    steps: [
      { ingredient: 'cheese', station: 'cutting', label: 'قطّع الجبن على اللوح' },
      { ingredient: 'burger', station: 'pan',     label: 'اطبخ البرجر في المقلاة' },
      { ingredient: 'bread',  station: 'plate',   label: 'أضف الخبز إلى الطبق' },
    ],
  },
  {
    id: 'veggie_pizza',
    name: 'بيتزا الفطر الساخنة',
    resultImg: './assets/sprites/food/pizza.png',
    reward: 95,
    timeLimit: 52,
    unlockCost: 90,
    steps: [
      { ingredient: 'mushroom', station: 'cutting', label: 'قطّع الفطر على اللوح' },
      { ingredient: 'cheese',   station: 'cutting', label: 'قطّع الجبن على اللوح' },
      { ingredient: 'pizza',    station: 'oven',    label: 'اخبز البيتزا في الفرن' },
    ],
  },
  {
    id: 'apple_pie',
    name: 'فطيرة التفاح الملكية',
    resultImg: './assets/sprites/food/pie.png',
    reward: 110,
    timeLimit: 52,
    unlockCost: 130,
    steps: [
      { ingredient: 'apple', station: 'cutting', label: 'قطّع التفاح على اللوح' },
      { ingredient: 'honey', station: 'oven',    label: 'اخبز العسل في الفرن' },
    ],
  },
  {
    id: 'tea_croissant',
    name: 'شاي بالليمون وكرواسون',
    resultImg: './assets/sprites/food/cup-tea.png',
    reward: 120,
    timeLimit: 54,
    unlockCost: 170,
    steps: [
      { ingredient: 'lemon',     station: 'cutting', label: 'قطّع الليمون على اللوح' },
      { ingredient: 'tea',       station: 'pan',     label: 'سخّن الشاي في المقلاة' },
      { ingredient: 'croissant', station: 'oven',    label: 'سخّن الكرواسون في الفرن' },
    ],
  },
  {
    id: 'birthday_cake',
    name: 'كعكة الاحتفال',
    resultImg: './assets/sprites/food/cake-birthday.png',
    reward: 150,
    timeLimit: 56,
    unlockCost: 220,
    steps: [
      { ingredient: 'chocolate', station: 'cutting', label: 'قطّع الشوكولاتة على اللوح' },
      { ingredient: 'egg',       station: 'pan',     label: 'اطبخ البيض في المقلاة' },
      { ingredient: 'honey',     station: 'oven',    label: 'اخبز الكعكة في الفرن' },
    ],
  },
];

export const UPGRADES = [
  {
    id: 'knife',
    name: 'سكين الشيف الاحترافية',
    desc: 'تقطيع أسرع بنسبة 35% في كل مستوى',
    icon: '🔪',
    baseCost: 50,
    maxLevel: 3,
  },
  {
    id: 'pan',
    name: 'مقلاة اللهب السريعة',
    desc: 'طبخ أسرع بنسبة 35% في كل مستوى',
    icon: '🍳',
    baseCost: 60,
    maxLevel: 3,
  },
  {
    id: 'oven',
    name: 'الفرن الذهبي',
    desc: 'خَبز أسرع بنسبة 35% في كل مستوى',
    icon: '🔥',
    baseCost: 70,
    maxLevel: 3,
  },
  {
    id: 'tips',
    name: 'برطمان البقشيش الفاخر',
    desc: 'عملات إضافية بنسبة 25% مع كل طلب',
    icon: '🪙',
    baseCost: 80,
    maxLevel: 3,
  },
];

export const STATION_META = {
  cutting: { id: 'cutting', title: 'لوح التقطيع', action: 'تقطيع', baseDuration: 1.6 },
  pan:     { id: 'pan',     title: 'المقلاة',      action: 'طبخ',   baseDuration: 2.2 },
  oven:    { id: 'oven',    title: 'الفرن الساخن', action: 'خَبز',  baseDuration: 2.5 },
  plate:   { id: 'plate',   title: 'طبق التقديم',  action: 'تقديم', baseDuration: 0.4 },
};
