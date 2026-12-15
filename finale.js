/* Finale: pick a tool -> root canal plays (drill, file, rinse, fill) ->
   the camera pushes into the cavity -> scrolling opens it onto the photo. */
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const finale = $('#finale');
  if (!finale) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = $('#finaleStage');
  const box = $('#toothBox');
  const svg = $('#tooth');
  const portal = $('#portal');
  const figure = $('#portalFigure');
  const copy = $('#finaleCopy');
  const kit = $('#kit');
  const cue = $('#scrollCue');
  const status = $('#finaleStatus');
  const skipBtn = $('#finaleSkip');
  const tools = $$('.kit__tool');
  const part = (id) => svg.querySelector(`#${id}`);

  const drill = part('drill');
  const file = part('file');
  const syringe = part('syringe');
  const plugger = part('plugger');
  const shaft = part('shaft');
  const dust = part('dustLayer');
  const irrig = part('irrig');
  const irrigRect = part('irrigRect');
  const chamberClean = part('chamberClean');
  const gpChamber = part('gpChamber');
  const sides = [
    { path: part('canalLP'), clean: part('cleanL'), fill: part('gpL') },
    { path: part('canalRP'), clean: part('cleanR'), fill: part('gpR') },
  ].map((side) => {
    const len = side.path.getTotalLength();
    // the part of the path above the canal itself (straight down through the shaft)
    const head = len - side.clean.getTotalLength();
    return { ...side, len, head };
  });

  const clamp = (n) => Math.max(0, Math.min(1, n));
  const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const linear = (t) => t;

  let state = 'idle'; // idle -> playing -> done
  let skipped = false;
  let autoP = 0;      // push-in that happens by itself once the root canal is finished
  let lastY = window.scrollY;
  let g = { px: 0, py: 0, r0: 1, maxScale: 2, top: 0, range: 1 };

  /* ---------- geometry of the zoom ---------- */
  const navHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0;
  function measure() {
    const k = box.offsetWidth / 600;
    g.px = box.offsetLeft + 300 * k;
    g.py = box.offsetTop + 112 * k;
    g.r0 = 32 * k;
    box.style.transformOrigin = `${300 * k}px ${112 * k}px`;
    const far = Math.hypot(Math.max(g.px, stage.clientWidth - g.px), Math.max(g.py, stage.clientHeight - g.py));
    g.maxScale = Math.max(2, (far * 1.08) / g.r0);
    // the stage pins just under the navbar, which is where the zoom starts
    g.top = finale.getBoundingClientRect().top + window.scrollY - navHeight();
    g.range = Math.max(1, finale.offsetHeight - stage.offsetHeight);
    if (state === 'done') apply(currentP());
  }

  // zoom level: the automatic push-in first, then scrolling takes over
  function currentP() {
    const scrolled = clamp((lastY - g.top) / g.range);
    return autoP + (1 - autoP) * clamp(scrolled / 0.88);
  }

  function apply(P) {
    const scale = Math.exp(Math.log(g.maxScale) * P);
    box.style.transform = `scale(${scale})`;
    box.style.visibility = P >= 0.985 ? 'hidden' : ''; // the portal covers everything by then
    // the portal circle starts exactly on the cavity and grows with the zoom
    portal.style.clipPath = `circle(${g.r0 * scale}px at ${g.px}px ${g.py}px)`;
    portal.style.background = `radial-gradient(circle at ${g.px}px ${g.py}px, #ffc27a, #9a5420 18%, #3b2418 42%, #0a1c22 85%)`;
    const reveal = smooth(P, 0.34, 0.62);
    figure.style.opacity = reveal;
    const settle = smooth(P, 0.42, 0.96);
    figure.style.transform = `scale(${(1.32 - 0.32 * settle).toFixed(3)}) rotateY(${(-16 * (1 - settle)).toFixed(2)}deg)`;
    const chrome = 1 - smooth(P, 0.02, 0.11);
    copy.style.opacity = chrome;
    kit.style.opacity = chrome;
    cue.style.opacity = smooth(P, 0.1, 0.14) * (1 - smooth(P, 0.2, 0.3));
    portal.setAttribute('aria-hidden', reveal > 0.9 ? 'false' : 'true');
  }

  /* ---------- tiny animation helpers ---------- */
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, skipped ? 0 : ms));
  const tween = (ms, fn, ease = easeInOut) => new Promise((resolve) => {
    const start = performance.now();
    const frame = (now) => {
      const raw = skipped ? 1 : Math.min((now - start) / ms, 1);
      fn(ease(raw), raw);
      if (raw < 1) requestAnimationFrame(frame); else resolve();
    };
    requestAnimationFrame(frame);
  });
  const set = (node, x, y, rot = 0) => node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)})`);
  const show = (node, on) => node.setAttribute('opacity', on ? 1 : 0);
  const say = (text) => { status.textContent = text; };

  function puff(x, y, colors, { spread = 50, rise = 45, size = [2, 5], life = 800 } = {}) {
    if (skipped) return;
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    dot.setAttribute('r', size[0] + Math.random() * (size[1] - size[0]));
    dot.setAttribute('fill', colors[Math.floor(Math.random() * colors.length)]);
    dust.appendChild(dot);
    const dx = (Math.random() - 0.5) * spread * 2;
    const dy = -(10 + Math.random() * rise);
    dot.animate(
      [{ transform: 'translate(0px, 0px)', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 }],
      { duration: life * (0.6 + Math.random() * 0.6), easing: 'ease-out' },
    ).finished.then(() => dot.remove(), () => dot.remove());
  }

  // a tool that points down along a canal, turning with the canal's direction
  function along(node, path, d, len, wobble = 0) {
    const a = path.getPointAtLength(d);
    const back = d > len - 3;
    const b = path.getPointAtLength(back ? d - 3 : d + 3);
    const angle = (Math.atan2(back ? a.y - b.y : b.y - a.y, back ? a.x - b.x : b.x - a.x) * 180) / Math.PI - 90;
    set(node, a.x, a.y, angle + wobble);
  }

  const markTool = (i) => tools.forEach((b, n) => {
    b.classList.toggle('is-active', n === i);
    b.classList.toggle('is-done', n < i);
  });

  /* ---------- the four stages ---------- */
  async function drillStage() {
    markTool(0);
    say('Opening the tooth…');
    show(drill, true);
    await tween(900, (k) => set(drill, 540 - 240 * k, -40 + 120 * k));
    let last = 0;
    await tween(2200, (k, raw) => {
      const y = 80 + 125 * k;
      set(drill, 300 + Math.sin(raw * 220) * 1.4, y);
      shaft.setAttribute('height', Math.max(0, Math.min(93, y - 112)));
      const now = performance.now();
      if (now - last > 50) { last = now; puff(300, 100, ['#f6e7c8', '#d8b77c', '#8a5a38'], { spread: 55, rise: 48 }); }
    }, linear);
    await tween(700, (k) => set(drill, 300 + 260 * k, 205 - 250 * k));
    show(drill, false);
  }

  async function fileStage() {
    markTool(1);
    say('Cleaning the canals…');
    await tween(500, (k) => chamberClean.setAttribute('opacity', k));
    show(file, true);
    for (const side of sides) {
      along(file, side.path, 0, side.len);
      await tween(1700, (k, raw) => {
        const d = side.len * k;
        along(file, side.path, d, side.len, Math.sin(raw * 50) * 2.2);
        side.clean.style.strokeDashoffset = 1 - clamp((d - side.head) / (side.len - side.head));
      });
      await tween(450, (k) => along(file, side.path, side.len * (1 - k), side.len));
    }
    show(file, false);
  }

  async function rinseStage() {
    markTool(2);
    say('Rinsing and disinfecting…');
    show(syringe, true);
    await tween(800, (k) => set(syringe, 540 - 240 * k, 30 + 130 * k));
    irrig.setAttribute('opacity', 1);
    await tween(1500, (k) => {
      const level = 700 - 520 * k;
      irrigRect.setAttribute('y', level);
      if (Math.random() < 0.5) {
        const x = 300 + (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 45);
        puff(x, level + 14, ['#d6f3ff', '#9fe0ff'], { spread: 8, rise: 36, size: [1.5, 3.5], life: 700 });
      }
    }, easeOut);
    await wait(350);
    await tween(700, (k) => irrig.setAttribute('opacity', 1 - k));
    await tween(500, (k) => set(syringe, 300 + 240 * k, 160 - 130 * k));
    show(syringe, false);
  }

  async function fillStage() {
    markTool(3);
    say('Filling and sealing…');
    show(plugger, true);
    for (const side of sides) {
      along(plugger, side.path, 0, side.len);
      await tween(800, (k) => along(plugger, side.path, side.len * k, side.len));
      await tween(1300, (k) => {
        side.fill.style.strokeDashoffset = 1 - k;
        along(plugger, side.path, side.len - (side.len - side.head) * k, side.len);
      });
      await tween(350, (k) => along(plugger, side.path, side.head * (1 - k), side.len));
    }
    show(plugger, false);
    await tween(500, (k) => gpChamber.setAttribute('opacity', k));
  }

  async function finish() {
    tools.forEach((b) => { b.classList.remove('is-active'); b.classList.add('is-done'); });
    finale.classList.add('is-healed');
    say('Root canal complete. Let’s take a closer look…');
    skipBtn.hidden = true;
    apply(0);
    portal.classList.add('is-on');
    await wait(1700);
  }

  async function dive() {
    state = 'done';
    finale.classList.remove('is-playing');
    finale.classList.add('is-done');
    say('');
    measure(); // the section just got taller
    await tween(1900, (k) => { autoP = 0.14 * k; apply(currentP()); });
  }

  async function start() {
    if (state !== 'idle') return;
    state = 'playing';
    skipped = reduce;
    finale.classList.add('is-playing');
    tools.forEach((b) => { b.disabled = true; });
    skipBtn.hidden = false;
    // bring the tooth fully into view so the zoom lines up with the scroll position
    const gap = finale.getBoundingClientRect().top - navHeight();
    if (Math.abs(gap) > 24) window.scrollTo({ top: window.scrollY + gap, behavior: reduce ? 'auto' : 'smooth' });
    await drillStage();
    await fileStage();
    await rinseStage();
    await fillStage();
    await finish();
    await dive();
  }

  tools.forEach((b) => b.addEventListener('click', start));
  skipBtn.addEventListener('click', () => { skipped = true; });

  window.tribute.onMeasure(measure);
  window.tribute.onRender((y) => {
    lastY = y;
    const mid = y + window.innerHeight / 2;
    document.body.classList.toggle('in-finale', mid > g.top && mid < g.top + finale.offsetHeight);
    if (state === 'done') apply(currentP());
  });
  measure();
})();
