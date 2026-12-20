/* Контент сайта: проекты, услуги, этапы. Правьте тексты здесь. */
window.SR = window.SR || {};
// Версия картинок: меняйте вместе с ?v= в index.html, иначе браузер покажет старые из кэша
SR.IMGV = '1221a';

SR.data = {
  works: [
    {
      title: 'Крепкий узел',
      kind: 'Интернет-магазин',
      tags: ['E-commerce', 'Анимация', 'Каталог'],
      year: '2026',
      img: 'assets/img/works/krepkiuzel.jpg?v=' + SR.IMGV,
      long: 'assets/img/works/krepkiuzel-long.jpg?v=' + SR.IMGV,
      cover: 'assets/img/works/krepkiuzel-cover.jpg?v=' + SR.IMGV,
      url: 'https://kadikoff.github.io/krepkiuzel/',
      tone: '#3b3530'
    },
    {
      title: 'Комплимент',
      kind: 'Доставка цветов',
      tags: ['Лендинг', 'Каталог', 'Подбор букета'],
      year: '2026',
      img: 'assets/img/works/flower.jpg?v=' + SR.IMGV,
      long: 'assets/img/works/flower-long.jpg?v=' + SR.IMGV,
      cover: 'assets/img/works/flower-cover.jpg?v=' + SR.IMGV,
      url: 'https://kadikoff.github.io/kompliment-flowers/',
      tone: '#7a1f35'
    },
    {
      title: 'ФОРМА',
      kind: 'Студия интерьеров',
      tags: ['Лендинг', 'Премиум', 'Квиз'],
      year: '2026',
      img: 'assets/img/works/forma.jpg?v=' + SR.IMGV,
      long: 'assets/img/works/forma-long.jpg?v=' + SR.IMGV,
      cover: 'assets/img/works/forma-cover.jpg?v=' + SR.IMGV,
      url: '../02_designer/index.html',
      tone: '#2a2a2a'
    },
    {
      title: 'Полюс',
      kind: 'Digital-студия',
      tags: ['Корпоративный', 'Типографика'],
      year: '2026',
      img: 'assets/img/works/polus.jpg?v=' + SR.IMGV,
      long: 'assets/img/works/polus-long.jpg?v=' + SR.IMGV,
      cover: 'assets/img/works/polus-cover.jpg?v=' + SR.IMGV,
      url: '../07_polus/index.html',
      tone: '#ff5a1f'
    },
    {
      title: 'Орбита',
      kind: 'SaaS-аналитика',
      tags: ['Продукт', 'Дашборд', 'Тарифы'],
      year: '2026',
      img: 'assets/img/works/orbita.jpg?v=' + SR.IMGV,
      long: 'assets/img/works/orbita-long.jpg?v=' + SR.IMGV,
      cover: 'assets/img/works/orbita-cover.jpg?v=' + SR.IMGV,
      url: '../06_orbita/index.html',
      tone: '#0b0f1a'
    },
    {
      title: 'Вишня',
      kind: 'Бьюти-студия',
      tags: ['Локальный бизнес', 'Запись онлайн'],
      year: '2026',
      img: 'assets/img/works/vishnya.jpg?v=' + SR.IMGV,
      long: 'assets/img/works/vishnya-long.jpg?v=' + SR.IMGV,
      cover: 'assets/img/works/vishnya-cover.jpg?v=' + SR.IMGV,
      url: '../01_beauty/index.html',
      tone: '#b8322a'
    }
  ],

  services: [
    {
      title: 'Сайты и лендинги',
      text: 'Дизайн, вёрстка, анимация, адаптив, форма заявок в Telegram. Без конструкторов.',
      stack: 'HTML · CSS · JS · WebGL',
      img: 'assets/img/services/05_website.jpg'
    },
    {
      title: 'Telegram-боты',
      text: 'Запись, оплата, каталог, рассылки, админка. Бот работает 24/7 и не теряет клиентов.',
      stack: 'Python · aiogram 3 · PostgreSQL',
      img: 'assets/img/services/01_telegram_bot.jpg'
    },
    {
      title: 'ИИ-ассистенты',
      text: 'Бот, который отвечает по вашим документам со ссылкой на источник и передаёт заявки в CRM.',
      stack: 'LLM · RAG · FastAPI',
      img: 'assets/img/services/03_ai_assistant.jpg'
    },
    {
      title: 'Парсеры',
      text: 'Маркетплейсы, конкуренты, цены и остатки. Выгрузка в Excel, Google Таблицы или по API.',
      stack: 'Python · Playwright · httpx',
      img: 'assets/img/services/02_parser.jpg'
    },
    {
      title: 'Доработка кода',
      text: 'Чиню и довожу проекты «после нейросети»: тесты, рефакторинг, деплой.',
      stack: 'Python · pytest · Docker',
      img: 'assets/img/services/04_fix_code.jpg'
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
if (window.innerWidth < 900) SR.data.works.forEach(w => { w.long = w.long.replace('-long.jpg?', '-long-m.jpg?'); });
