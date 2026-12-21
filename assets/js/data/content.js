/* Контент сайта: проекты, услуги, этапы. Правьте тексты здесь. */
window.SR = window.SR || {};
// Версия картинок: меняйте вместе с ?v= в index.html, иначе браузер покажет старые из кэша
SR.IMGV = '1221b';

SR.data = {
  // Контакты: впишите адреса — подставятся во все ссылки с data-contact (финал, подвал, меню). Пусто — ссылка-заглушка
  contacts: {
    telegram: '',          // например https://t.me/username
    email: '',             // например name@mail.ru
    kwork: '',
    github: 'https://github.com/kadikoff'
  },

  works: [
    {
      title: 'Крепкий узел',
      kind: 'Интернет-магазин',
      tags: ['E-commerce', 'Анимация', 'Каталог'],
      year: '2026',
      img: 'assets/img/works/krepkiuzel.webp?v=' + SR.IMGV,
      long: 'assets/img/works/krepkiuzel-long.webp?v=' + SR.IMGV,
      cover: 'assets/img/works/krepkiuzel-cover.webp?v=' + SR.IMGV,
      url: 'https://kadikoff.github.io/krepkiuzel/',
      tone: '#3b3530'
    },
    {
      title: 'Комплимент',
      kind: 'Доставка цветов',
      tags: ['Лендинг', 'Каталог', 'Подбор букета'],
      year: '2026',
      img: 'assets/img/works/flower.webp?v=' + SR.IMGV,
      long: 'assets/img/works/flower-long.webp?v=' + SR.IMGV,
      cover: 'assets/img/works/flower-cover.webp?v=' + SR.IMGV,
      url: 'https://kadikoff.github.io/kompliment-flowers/',
      tone: '#7a1f35'
    },
    {
      title: 'ФОРМА',
      kind: 'Студия интерьеров',
      tags: ['Лендинг', 'Премиум', 'Квиз'],
      year: '2026',
      img: 'assets/img/works/forma.webp?v=' + SR.IMGV,
      long: 'assets/img/works/forma-long.webp?v=' + SR.IMGV,
      cover: 'assets/img/works/forma-cover.webp?v=' + SR.IMGV,
      url: '../02_designer/index.html',
      tone: '#2a2a2a'
    },
    {
      title: 'Орбита',
      kind: 'SaaS-аналитика',
      tags: ['Продукт', 'Дашборд', 'Тарифы'],
      year: '2026',
      img: 'assets/img/works/orbita.webp?v=' + SR.IMGV,
      long: 'assets/img/works/orbita-long.webp?v=' + SR.IMGV,
      cover: 'assets/img/works/orbita-cover.webp?v=' + SR.IMGV,
      url: '../06_orbita/index.html',
      tone: '#0b0f1a'
    }
  ],

  services: [
    {
      title: 'Сайты и лендинги',
      text: 'Дизайн, вёрстка, анимация, адаптив, форма заявок в Telegram. Без конструкторов.',
      stack: 'HTML · CSS · JS · WebGL',
      img: 'assets/img/services/05_website.webp'
    },
    {
      title: 'Telegram-боты',
      text: 'Запись, оплата, каталог, рассылки, админка. Бот работает 24/7 и не теряет клиентов.',
      stack: 'Python · aiogram 3 · PostgreSQL',
      img: 'assets/img/services/01_telegram_bot.webp'
    },
    {
      title: 'ИИ-ассистенты',
      text: 'Бот, который отвечает по вашим документам со ссылкой на источник и передаёт заявки в CRM.',
      stack: 'LLM · RAG · FastAPI',
      img: 'assets/img/services/03_ai_assistant.webp'
    },
    {
      title: 'Парсеры',
      text: 'Маркетплейсы, конкуренты, цены и остатки. Выгрузка в Excel, Google Таблицы или по API.',
      stack: 'Python · Playwright · httpx',
      img: 'assets/img/services/02_parser.webp'
    },
    {
      title: 'Доработка кода',
      text: 'Чиню и довожу проекты «после нейросети»: тесты, рефакторинг, деплой.',
      stack: 'Python · pytest · Docker',
      img: 'assets/img/services/04_fix_code.webp'
    }
  ],

  process: [
    { n: '01', title: 'Созвон', text: '15 минут: задача, сроки, бюджет. Без брифов на 40 вопросов.' },
    { n: '02', title: 'Смета', text: 'Фиксирую цену и этапы письменно. Предоплата за первый этап.' },
    { n: '03', title: 'Работа', text: 'Показываю результат каждые 2–3 дня, а не в последний день.' },
    { n: '04', title: 'Запуск', text: 'Деплой, домен, инструкция. Месяц бесплатной поддержки.' }
  ]
};

// Длинные скриншоты для шоурила: на ПК 2048 px шириной (чёткий текст на ретине), на телефоне лёгкие 1024 px
if (window.innerWidth < 900) SR.data.works.forEach(w => { w.long = w.long.replace('-long.webp?', '-long-m.webp?'); });

// Сайты шоурила: всё, кроме отмеченных reel: false (порядок как в проектах). Один список для sections.js и image-gl.js
SR.data.reel = SR.data.works.filter(w => w.reel !== false);
