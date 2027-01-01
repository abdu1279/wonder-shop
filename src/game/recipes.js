// وصفات ومكوّنات لعبة الطبخ الكرتونية «دكان العجايب»
// تبدأ دائماً بوصفة «عسل مع خبز» مع وصفات إضافية ممتعة

export const INGREDIENTS = {
  bread:     { id: 'bread',     name: 'خبز',       img: './assets/sprites/food/bread.png',           shelf: 'top-1' },
  honey:     { id: 'honey',     name: 'عسل',       img: './assets/sprites/food/honey.png',           shelf: 'counter-honey' },
  cheese:    { id: 'cheese',    name: 'جبن',       img: './assets/sprites/food/cheese.png',          shelf: 'top-2' },
  egg:       { id: 'egg',       name: 'بيض',       img: './assets/sprites/food/egg.png',             shelf: 'top-3' },
  apple:     { id: 'apple',     name: 'تفاح',      img: './assets/sprites/food/apple.png',           shelf: 'top-4' },
  burger:    { id: 'burger',    name: 'برجر',      img: './assets/sprites/food/burger-cheese.png',   shelf: 'mid-1' },
  croissant: { id: 'croissant', name: 'كرواسون',   img: './assets/sprites/food/croissant.png',       shelf: 'mid-2' },
  mushroom:  { id: 'mushroom',  name: 'فطر',       img: './assets/sprites/food/mushroom.png',        shelf: 'mid-3' },
};

// خطوات منظّمة لكل وصفة:
// type: 'chop' (لوح التقطيع) | 'cook' (المقلاة) | 'bake' (الفرن) | 'add' (إضافة مباشرة للطبق)
export const RECIPES = [
  {
    id: 'honey_bread',
    name: 'عسل مع خبز',
    resultImg: './assets/sprites/food/pancakes.png',
    reward: 50,
    timeLimit: 45,
    steps: [
      { ingredient: 'bread', station: 'cutting', action: 'chop', label: 'اختر الخبز وقطّعه' },
      { ingredient: 'honey', station: 'pan',     action: 'cook', label: 'أضف العسل واطبخه مع الخبز' },
    ],
  },
  {
    id: 'cheese_croissant',
    name: 'كرواسون بالجبن',
    resultImg: './assets/sprites/food/croissant.png',
    reward: 65,
    timeLimit: 48,
    steps: [
      { ingredient: 'cheese',    station: 'cutting', action: 'chop', label: 'قطّع الجبن الطازج' },
      { ingredient: 'croissant', station: 'oven',    action: 'cook', label: 'اخبز الكرواسون بالجبن' },
    ],
  },
  {
    id: 'egg_honey_feast',
    name: 'فطور البيض والعسل',
    resultImg: './assets/sprites/food/egg.png',
    reward: 75,
    timeLimit: 50,
    steps: [
      { ingredient: 'egg',   station: 'pan',   action: 'cook', label: 'اطبخ البيض في المقلاة' },
      { ingredient: 'honey', station: 'plate', action: 'add',  label: 'أضف العسل الذهبي للطبق' },
    ],
  },
  {
    id: 'wonder_burger',
    name: 'برجر العجايب',
    resultImg: './assets/sprites/food/burger-cheese.png',
    reward: 90,
    timeLimit: 52,
    steps: [
      { ingredient: 'cheese', station: 'cutting', action: 'chop', label: 'قطّع الجبن على اللوح' },
      { ingredient: 'burger', station: 'pan',     action: 'cook', label: 'اطبخ البرجر على النار' },
      { ingredient: 'bread',  station: 'plate',   action: 'add',  label: 'أضف الخبز الطازج للطبق' },
    ],
  },
  {
    id: 'apple_pie',
    name: 'فطيرة التفاح بالعسل',
    resultImg: './assets/sprites/food/pie.png',
    reward: 105,
    timeLimit: 54,
    steps: [
      { ingredient: 'apple', station: 'cutting', action: 'chop', label: 'قطّع التفاح الطازج' },
      { ingredient: 'honey', station: 'oven',    action: 'cook', label: 'اخبز الفطيرة بالعسل في الفرن' },
    ],
  },
];
