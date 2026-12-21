/* Точка входа: собираем секции, запускаем цикл и прелоадер. */
(function () {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  SR.header();
  SR.menu();
  SR.works();
  SR.services();
  SR.journey();
  SR.tube();
  SR.reel();
  SR.clock();
  SR.reveal();
  SR.roll();
  SR.optical();
  if (SR.polish) SR.polish();
  if (SR.grid) SR.grid();
  if (SR.imageGL) SR.imageGL();
  SR.loop.start();

  /* Hero ждёт окончания прелоадера */
  const hero = document.getElementById('hero');
  SR.smooth.locked = true;
  SR.preloader(() => {
    SR.smooth.locked = false;
    if (SR.gl) SR.gl.introTarget = 1;
    hero.classList.add('is-in');
    hero.querySelectorAll('[data-split], [data-reveal]').forEach(el => el.classList.add('is-in'));
  });
})();
