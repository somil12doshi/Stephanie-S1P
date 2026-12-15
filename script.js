(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Mobile menu */
  const toggle = $('#navToggle');
  const links = $('#navLinks');
  const setMenu = (open) => {
    links.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open);
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  toggle.addEventListener('click', () => setMenu(!links.classList.contains('is-open')));
  links.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  /* Reveal on scroll */
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      $$('[data-count]', entry.target).forEach(countUp);
      reveal.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -14% 0px' }); // play once the element is clearly on screen
  $$('.reveal, .stop').forEach((el) => reveal.observe(el));

  function countUp(el) {
    if (reduceMotion) return;
    const target = Number(el.dataset.count);
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / 1400, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* Smile chart: one clickable tooth per role, placed along an arch */
  const stops = $$('.stop');
  const arch = $('#arch');
  const MARKER = 0.75; // a role counts as reached when its card is this far down the screen
  const teeth = stops.map((stop, i) => {
    const tooth = document.createElement('button');
    tooth.type = 'button';
    tooth.setAttribute('aria-label', `Go to ${$('h3', stop).textContent}`);
    tooth.title = $('h3', stop).textContent;
    tooth.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#i-tooth"/></svg>';
    const angle = Math.PI - (i / (stops.length - 1)) * Math.PI;
    tooth.style.left = `${50 + 40 * Math.cos(angle)}%`;
    tooth.style.top = `${82 - 66 * Math.sin(angle)}%`;
    tooth.addEventListener('click', () => {
      const box = stop.getBoundingClientRect();
      window.scrollTo({
        top: window.scrollY + box.top + box.height / 2 - window.innerHeight * (MARKER - 0.07),
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    });
    arch.appendChild(tooth);
    return tooth;
  });

  /* Scroll-driven effects.
     The page scrolls natively; the animations ease toward the scroll position
     every frame, so mouse-wheel steps turn into one continuous glide. */
  const nav = $('#nav');
  const bar = $('#progressBar');
  const brush = $('#progressBrush');
  const fill = $('#flossFill');
  const floss = fill.parentElement;
  const toTop = $('#toTop');
  const decos = $$('.deco');
  const navAnchors = $$('a[href^="#"]', links);
  const sections = navAnchors.map((a) => $(a.getAttribute('href')));
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const pageTop = (el) => el.getBoundingClientRect().top + window.scrollY;

  let m = {};
  const hooks = { measure: [], render: [] };
  window.tribute = {
    onMeasure: (fn) => hooks.measure.push(fn),
    onRender: (fn) => hooks.render.push(fn),
  };
  let smooth = window.scrollY;
  let frame = 0;
  let last = 0;
  let currentStop = -1;

  /* Read layout once per resize, not on every frame */
  function measure() {
    const vh = window.innerHeight;
    m = {
      vh,
      vw: document.documentElement.clientWidth,
      max: document.documentElement.scrollHeight - vh,
      trackTop: pageTop(floss),
      trackH: floss.offsetHeight,
      stops: stops.map((s) => ({ mid: pageTop(s) + s.offsetHeight / 2 })),
      // offsetTop ignores transforms, so parallax does not feed back into itself
      decos: decos.map((d) => pageTop(d.parentElement) + d.offsetTop + d.offsetHeight / 2),
      sections: sections.map(pageTop),
    };
    hooks.measure.forEach((fn) => fn(m));
    schedule();
  }

  function render(y) {
    const done = m.max > 0 ? clamp(y / m.max) : 0;
    nav.classList.toggle('is-scrolled', y > 10);
    bar.style.transform = `translate3d(${(done - 1) * 100}%, 0, 0)`;
    brush.style.transform = `translate3d(${done * (m.vw - 30) - 4}px, 0, 0)`;

    toTop.classList.toggle('is-visible', y > m.vh);

    // Instruments drift and turn as they pass through the screen
    decos.forEach((d, i) => {
      const distance = reduceMotion ? 0 : m.decos[i] - (y + m.vh / 2);
      if (Math.abs(distance) > m.vh * 1.5) return;
      const shift = distance * d.dataset.speed;
      d.style.transform = `translate3d(0, ${shift}px, 0) rotate(${Number(d.dataset.rot) + shift * 0.22}deg)`;
    });

    const marker = y + m.vh * MARKER;
    fill.style.transform = `scaleY(${clamp((marker - m.trackTop) / m.trackH)})`;

    let reached = -1;
    stops.forEach((stop, i) => {
      const on = m.stops[i].mid < marker;
      stop.classList.toggle('is-reached', on);
      if (on) reached = i;
    });
    stops.forEach((stop, i) => stop.classList.toggle('is-current', i === reached));

    teeth.forEach((tooth, i) => {
      tooth.classList.toggle('is-lit', i <= reached);
      tooth.classList.toggle('is-current', i === reached);
    });
    const shown = Math.max(reached, 0);
    if (shown !== currentStop) {
      currentStop = shown;
      $('#chartYear').textContent = stops[shown].dataset.year;
      $('#chartPlace').textContent = stops[shown].dataset.place;
      $('#chartStep').textContent = `Role ${shown + 1} of ${stops.length}`;
    }

    let active = 0;
    m.sections.forEach((top, i) => { if (top < y + m.vh * 0.4) active = i; });
    if (m.max - y < 4) active = sections.length - 1;
    navAnchors.forEach((a, i) => a.classList.toggle('is-active', i === active));
    hooks.render.forEach((fn) => fn(y, m));
  }

  function tick(now) {
    const dt = last ? Math.min(now - last, 64) : 16.7;
    last = now;
    const target = window.scrollY;
    const ease = reduceMotion ? 1 : 1 - Math.pow(1 - 0.1, dt / 16.7);
    smooth += (target - smooth) * ease;
    if (Math.abs(target - smooth) < 0.4) smooth = target;
    render(smooth);
    if (smooth !== target) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
      last = 0;
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body); // fonts loading, envelope opening
  measure();

  /* 3D tilt on the cards (mouse only) */
  if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
    $$('[data-tilt], .stop .card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transition = 'transform .1s';
        card.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transition = '';
        card.style.transform = '';
      });
    });
  }

  /* Open the envelope */
  const envelope = $('#envelope');
  const openBtn = $('#openNote');
  openBtn.addEventListener('click', () => {
    const r = openBtn.getBoundingClientRect();
    envelope.classList.add('is-open');
    openBtn.setAttribute('aria-expanded', 'true');
    const letter = $('#letter');
    letter.tabIndex = -1;
    letter.focus({ preventScroll: true });
    if (!reduceMotion) celebrate(r.left + r.width / 2, r.top + r.height / 2);
  });

  /* Close the letter: × button, "Close letter" button or the Esc key */
  function closeNote() {
    if (!envelope.classList.contains('is-open')) return;
    envelope.classList.remove('is-open');
    openBtn.setAttribute('aria-expanded', 'false');
    openBtn.focus({ preventScroll: true });
    envelope.scrollIntoView({ block: 'center' });
  }
  $$('[data-close-note]').forEach((button) => button.addEventListener('click', closeNote));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeNote(); });

  function celebrate(x, y) {
    const colors = ['#0f7c8c', '#3fb4ae', '#e5604d', '#f0a93b'];
    for (let i = 0; i < 44; i++) {
      const bit = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      bit.setAttribute('viewBox', '0 0 64 64');
      bit.setAttribute('class', 'confetti');
      bit.innerHTML = `<use href="#${i % 3 ? 'i-tooth' : 'i-spark'}"/>`;
      bit.style.fill = colors[i % colors.length];
      bit.style.left = `${x}px`;
      bit.style.top = `${y}px`;
      document.body.appendChild(bit);
      const angle = Math.random() * Math.PI * 2;
      const dist = 120 + Math.random() * 260;
      bit.animate([
        { transform: 'translate(0, 0) scale(.3)', opacity: 1 },
        { transform: `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist - 80}px) rotate(${Math.random() * 540}deg) scale(1.2)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${Math.cos(angle) * dist * 1.1}px, ${Math.sin(angle) * dist + 120}px) rotate(${Math.random() * 720}deg) scale(.8)`, opacity: 0 },
      ], { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)' })
        .finished.then(() => bit.remove());
    }
  }
})();
