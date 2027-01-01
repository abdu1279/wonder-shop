// وصفات تفاعلية بخطوات سحب ومسح وتقطيع ودهن حقيقية
// تبدأ دائماً بوصفة «عسل مع خبز» بالخطوات الكاملة

export const INGREDIENTS = {
  bread:     { id: 'bread',     name: 'خبز',     img: './assets/sprites/food/bread.png' },
  honey:     { id: 'honey',     name: 'عسل',     img: './assets/sprites/food/honey.png' },
  cheese:    { id: 'cheese',    name: 'جبن',     img: './assets/sprites/food/cheese.png' },
  egg:       { id: 'egg',       name: 'بيض',     img: './assets/sprites/food/egg.png' },
  apple:     { id: 'apple',     name: 'تفاح',    img: './assets/sprites/food/apple.png' },
  burger:    { id: 'burger',    name: 'برجر',    img: './assets/sprites/food/burger-cheese.png' },
  croissant: { id: 'croissant', name: 'كرواسون', img: './assets/sprites/food/croissant.png' },
  mushroom:  { id: 'mushroom',  name: 'فطر',     img: './assets/sprites/food/mushroom.png' },
};

// أنواع الخطوات التفاعلية:
// - drag_to_station: اسحب مكوّناً من الرف/الكاونتر إلى محطة محددة
// - swipe_station:   اسحب/مرّر المؤشر أو الإصبع ذهاباً وإياباً (4 مرات) للتقطيع أو القلي أو الدهن
// - drag_station_to_plate: اسحب المكوّن المجهّز من المحطة إلى طبق التقديم
// - serve:           اضغط زر «تقديم» بعد اكتمال التحضير

export const RECIPES = [
  {
    id: 'honey_bread',
    name: 'عسل مع خبز',
    resultImg: './assets/sprites/food/pancakes.png',
    reqIcons: ['bread', 'honey'],
    reward: 60,
    timeLimit: 65,
    steps: [
      {
        type: 'drag_to_station',
        ingredient: 'bread',
        target: 'cutting',
        hint: 'اسحب الخبز إلى لوح التقطيع',
      },
      {
        type: 'swipe_station',
        station: 'cutting',
        mode: 'slice',
        swipesNeeded: 4,
        hint: 'مرّر على الخبز لتقطيعه!',
      },
      {
        type: 'drag_station_to_plate',
        from: 'cutting',
        target: 'plate',
        hint: 'اسحب الخبز المقطّع إلى الطبق',
      },
      {
        type: 'drag_to_station',
        ingredient: 'honey',
        target: 'plate',
        hint: 'اسحب العسل فوق الخبز',
      },
      {
        type: 'swipe_station',
        station: 'plate',
        mode: 'spread',
        swipesNeeded: 4,
        hint: 'امسح على الخبز لفرد العسل!',
      },
      {
        type: 'serve',
        hint: 'اضغط «تقديم» للزبون!',
      },
    ],
  },
  {
    id: 'cheese_croissant',
    name: 'كرواسون بالجبن',
    resultImg: './assets/sprites/food/croissant.png',
    reqIcons: ['cheese', 'croissant'],
    reward: 75,
    timeLimit: 65,
    steps: [
      {
        type: 'drag_to_station',
        ingredient: 'cheese',
        target: 'cutting',
        hint: 'اسحب الجبن إلى لوح التقطيع',
      },
      {
        type: 'swipe_station',
        station: 'cutting',
        mode: 'slice',
        swipesNeeded: 4,
        hint: 'مرّر لتقطيع الجبن!',
      },
      {
        type: 'drag_station_to_plate',
        from: 'cutting',
        target: 'plate',
        hint: 'اسحب الجبن المقطّع إلى الطبق',
      },
      {
        type: 'drag_to_station',
        ingredient: 'croissant',
        target: 'oven',
        hint: 'اسحب الكرواسون إلى الفرن',
      },
      {
        type: 'swipe_station',
        station: 'oven',
        mode: 'bake',
        swipesNeeded: 4,
        hint: 'مرّر على الفرن لتحميصه!',
      },
      {
        type: 'drag_station_to_plate',
        from: 'oven',
        target: 'plate',
        hint: 'اسحب الكرواسون الساخن إلى الطبق',
      },
      {
        type: 'serve',
        hint: 'اضغط «تقديم»!',
      },
    ],
  },
  {
    id: 'wonder_burger',
    name: 'برجر العجايب',
    resultImg: './assets/sprites/food/burger-cheese.png',
    reqIcons: ['burger', 'cheese'],
    reward: 90,
    timeLimit: 68,
    steps: [
      {
        type: 'drag_to_station',
        ingredient: 'burger',
        target: 'pan',
        hint: 'اسحب البرجر إلى المقلاة',
      },
      {
        type: 'swipe_station',
        station: 'pan',
        mode: 'cook',
        swipesNeeded: 4,
        hint: 'قلّب البرجر بالمسح على المقلاة!',
      },
      {
        type: 'drag_station_to_plate',
        from: 'pan',
        target: 'plate',
        hint: 'اسحب البرجر المشوي إلى الطبق',
      },
      {
        type: 'drag_to_station',
        ingredient: 'cheese',
        target: 'plate',
        hint: 'اسحب الجبن فوق البرجر',
      },
      {
        type: 'swipe_station',
        station: 'plate',
        mode: 'spread',
        swipesNeeded: 3,
        hint: 'امسح لتذويب الجبن!',
      },
      {
        type: 'serve',
        hint: 'اضغط «تقديم»!',
      },
    ],
  },
  {
    id: 'apple_honey_pie',
    name: 'فطيرة التفاح بالعسل',
    resultImg: './assets/sprites/food/pie.png',
    reqIcons: ['apple', 'honey'],
    reward: 105,
    timeLimit: 70,
    steps: [
      {
        type: 'drag_to_station',
        ingredient: 'apple',
        target: 'cutting',
        hint: 'اسحب التفاح إلى لوح التقطيع',
      },
      {
        type: 'swipe_station',
        station: 'cutting',
        mode: 'slice',
        swipesNeeded: 4,
        hint: 'قطّع التفاح بالمسح!',
      },
      {
        type: 'drag_station_to_plate',
        from: 'cutting',
        target: 'plate',
        hint: 'اسحب التفاح المقطّع إلى الطبق',
      },
      {
        type: 'drag_to_station',
        ingredient: 'honey',
        target: 'plate',
        hint: 'اسحب العسل فوق التفاح',
      },
      {
        type: 'swipe_station',
        station: 'plate',
        mode: 'spread',
        swipesNeeded: 4,
        hint: 'افرد العسل على الفطيرة!',
      },
      {
        type: 'serve',
        hint: 'اضغط «تقديم»!',
      },
    ],
  },
  {
    id: 'mushroom_egg',
    name: 'بيض مقلي بالفطر',
    resultImg: './assets/sprites/food/egg.png',
    reqIcons: ['mushroom', 'egg'],
    reward: 85,
    timeLimit: 66,
    steps: [
      {
        type: 'drag_to_station',
        ingredient: 'mushroom',
        target: 'cutting',
        hint: 'اسحب الفطر إلى لوح التقطيع',
      },
      {
        type: 'swipe_station',
        station: 'cutting',
        mode: 'slice',
        swipesNeeded: 4,
        hint: 'قطّع الفطر بالمسح!',
      },
      {
        type: 'drag_station_to_plate',
        from: 'cutting',
        target: 'plate',
        hint: 'اسحب الفطر المقطّع إلى الطبق',
      },
      {
        type: 'drag_to_station',
        ingredient: 'egg',
        target: 'pan',
        hint: 'اسحب البيض إلى المقلاة',
      },
      {
        type: 'swipe_station',
        station: 'pan',
        mode: 'cook',
        swipesNeeded: 4,
        hint: 'قلّب البيض على النار!',
      },
      {
        type: 'drag_station_to_plate',
        from: 'pan',
        target: 'plate',
        hint: 'اسحب البيض المقلي إلى الطبق',
      },
      {
        type: 'serve',
        hint: 'اضغط «تقديم»!',
      },
    ],
  },
];

