// Приватні веб-презентації ЗАРС: вкладки планування, лайтбокс, поява блоків, мобільна панель зв'язку.
document.documentElement.classList.add('js');

/* ---------- поява при прокрутці ---------- */
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); reveal.unobserve(e.target); }
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach((el) => reveal.observe(el));

/* ---------- вкладки планування ---------- */
const tablist = document.querySelector('[role="tablist"]');
if (tablist) {
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const select = (t) => {
    for (const x of tabs) {
      const on = x === t;
      x.setAttribute('aria-selected', on);
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
    }
  };
  tablist.addEventListener('click', (e) => { const t = e.target.closest('[role="tab"]'); if (t) select(t); });
  tablist.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const t = tabs[(i + d + tabs.length) % tabs.length];
    t.focus(); select(t);
  });
}

/* ---------- лайтбокс (native <dialog> + scroll-snap) ---------- */
const lb = document.querySelector('.lb');
const track = lb.querySelector('.lb__track');
const count = lb.querySelector('.lb__count');
let items = [];

const current = () => Math.round(track.scrollLeft / track.clientWidth);
const update = () => { if (items.length) count.textContent = `${current() + 1} / ${items.length}`; };
const go = (d) => {
  const n = (current() + d + items.length) % items.length;
  track.scrollTo({ left: n * track.clientWidth });
};

function open(group, index) {
  const src = document.querySelectorAll(`[data-lb-src="${group}"]`);
  items = [...(src.length ? src : document.querySelectorAll(`[data-lb="${group}"]`))];
  const plan = group === 'plans' || group === 'map';
  track.replaceChildren(...items.map((b, i) => {
    const s = document.createElement('div');
    s.className = 'lb__slide' + (plan ? ' lb__slide--plan' : '');
    const im = document.createElement('img');
    im.src = b.dataset.full; im.alt = b.dataset.alt ?? b.querySelector('img')?.alt ?? ''; im.decoding = 'async';
    if (Math.abs(i - index) > 1) im.loading = 'lazy';
    if (plan) s.addEventListener('click', () => s.classList.toggle('is-zoomed'));
    s.append(im);
    return s;
  }));
  lb.querySelectorAll('.lb__nav').forEach((b) => { b.hidden = items.length < 2; });
  lb.showModal();
  track.style.scrollBehavior = 'auto';
  track.scrollLeft = index * track.clientWidth;
  track.style.scrollBehavior = '';
  update();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lb]');
  if (b) open(b.dataset.lb, +b.dataset.i);
});
lb.querySelector('.lb__close').addEventListener('click', () => lb.close());
lb.querySelector('.lb__prev').addEventListener('click', () => go(-1));
lb.querySelector('.lb__next').addEventListener('click', () => go(1));
lb.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
});
if ('onscrollend' in window) track.addEventListener('scrollend', update);
else { let t; track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(update, 120); }); }
lb.addEventListener('close', () => { if (!lb.open) track.replaceChildren(); }); // подія close асинхронна: не стерти щойно відкриту галерею

// Safari без closedby: закриття кліком поза вмістом (по темному полю між фото)
if (!('closedBy' in HTMLDialogElement.prototype)) {
  lb.addEventListener('click', (e) => { if (e.target.classList?.contains('lb__slide') && !e.target.classList.contains('lb__slide--plan')) lb.close(); });
}

/* ---------- інтер'єр: горизонтальна галерея (scroll-snap + кнопки) ---------- */
for (const car of document.querySelectorAll('.car')) {
  const track = car.querySelector('.car__track');
  const slides = [...track.children];
  const btns = [...car.querySelectorAll('.car__btn')];
  const status = car.querySelector('[role="status"]');
  let target = null, settled = 0;
  const start = () => parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
  const pos = (i) => slides[i].offsetLeft - track.offsetLeft - start();
  const nearest = () => {
    const x = track.scrollLeft; let best = 0;
    slides.forEach((s, i) => { if (Math.abs(pos(i) - x) < Math.abs(pos(best) - x)) best = i; });
    return best;
  };
  const atEnd = () => track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
  const sync = () => {
    const i = atEnd() ? slides.length - 1 : nearest();
    btns.forEach((b) => { b.disabled = +b.dataset.dir < 0 ? track.scrollLeft <= 2 : atEnd(); });
    if (i !== settled) { status.textContent = `Кадр ${i + 1} з ${slides.length}`; settled = i; }
    target = null;
  };
  btns.forEach((b) => b.addEventListener('click', () => {
    if (atEnd() && +b.dataset.dir > 0) return;
    const from = target ?? nearest();
    target = Math.max(0, Math.min(slides.length - 1, from + +b.dataset.dir));
    track.scrollTo({ left: pos(target) });
  }));
  if ('onscrollend' in window) track.addEventListener('scrollend', sync);
  else { let t; track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(sync, 120); }); }
  btns.forEach((b) => { b.disabled = +b.dataset.dir < 0 || atEnd(); });
}

/* ---------- перемикач «Холи / Вікна / …» ---------- */
const sw = document.querySelector('.sw');
if (sw) {
  const items = [...sw.querySelectorAll('.sw__item')];
  const pics = [...sw.querySelectorAll('.sw__pic')];
  const wide = matchMedia('(min-width: 900px)');
  sw.addEventListener('click', (e) => {
    const btn = e.target.closest('.sw__item button');
    if (!btn) return;
    const item = btn.closest('.sw__item');
    const closing = item.classList.contains('is-on');
    if (closing && wide.matches) return; // на ПК завжди відкритий один пункт
    items.forEach((x, i) => {
      const on = x === item && !closing;
      x.classList.toggle('is-on', on);
      x.querySelector('button').setAttribute('aria-expanded', on);
      if (on) pics.forEach((p) => p.classList.toggle('is-on', p.dataset.swPic === String(i)));
    });
  });
}

/* ---------- мобільна панель зв'язку: після першого екрана, ховається біля контактів ---------- */
const dock = document.querySelector('.dock');
const hero = document.querySelector('.hero');
const contact = document.querySelector('.contact');
let pastHero = false, atContact = false;
const sync = () => dock.classList.toggle('is-on', pastHero && !atContact);
new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; sync(); }, { rootMargin: '-30% 0px 0px 0px' }).observe(hero);
new IntersectionObserver(([e]) => { atContact = e.isIntersecting; sync(); }).observe(contact);
