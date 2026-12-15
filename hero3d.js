/* Hero 3D stage: the scene tilts towards the cursor, and sways gently on its own
   when nobody is pointing at it (so touch screens get the effect too). */
(() => {
  const hero = document.getElementById('home');
  const scene = document.getElementById('scene');
  const coinFace = document.querySelector('.coin__sheen');
  if (!hero || !scene) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let rx = 0;
  let ry = 0;
  let targetX = 0;
  let targetY = 0;
  let lastMove = -Infinity;
  let visible = true;
  let frame = 0;

  hero.addEventListener('pointermove', (e) => {
    const box = hero.getBoundingClientRect();
    targetY = ((e.clientX - box.left) / box.width - 0.5) * 38;
    targetX = -((e.clientY - box.top) / box.height - 0.5) * 20;
    lastMove = performance.now();
  });
  hero.addEventListener('pointerleave', () => { lastMove = -Infinity; });

  function loop(now) {
    frame = 0;
    if (!visible) return;
    const idle = now - lastMove > 2200;
    const goalY = idle ? Math.sin(now / 2100) * 9 : targetY;
    const goalX = idle ? Math.cos(now / 2700) * 4 : targetX;
    ry += (goalY - ry) * 0.06;
    rx += (goalX - rx) * 0.06;
    scene.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    // the highlight slides across the portrait as the coin turns
    coinFace.style.setProperty('--sx', `${(32 + ry * 1.8).toFixed(1)}%`);
    coinFace.style.setProperty('--sy', `${(24 - rx * 2.2).toFixed(1)}%`);
    frame = requestAnimationFrame(loop);
  }

  // only animate while the hero is on screen
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !frame) frame = requestAnimationFrame(loop);
  }).observe(hero);
  frame = requestAnimationFrame(loop);
})();
