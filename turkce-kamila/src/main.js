import { createMachine } from './scene.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* till */
const win = $('.win'); win.innerHTML = '<span><b>' + '0123456789'.replace(/./g, '<i>$&</i>') + '</b></span>'; win.innerHTML = win.innerHTML.repeat(5) + '<span>₸</span>';
const setPrice = p => $$('b', win).forEach((b, i) => { b.style.setProperty('--n', p[i]); b.style.transitionDelay = i * 70 + 'ms'; });
$$('.key input').forEach(k => k.addEventListener('change', () => { setPrice(k.dataset.price); $$('.receipt').forEach(r => { const on = r.id === 'r-' + k.value; r.toggleAttribute('data-off', !on); r.classList.toggle('print', on); }); sound.thunk(); }));
/* split-flap board */
const AB = 'АӘБГДЕЖЗЙКҚЛМНОӨРСТҮЧШЯ';
const flaps = $$('.flap').map(el => { const w = el.dataset.w.padEnd(6); el.setAttribute('aria-label', el.dataset.w); el.setAttribute('role', 'text'); el.innerHTML = [...w].map(c => `<i aria-hidden="true">${c}</i>`).join(''); return { el, w }; });
const flip = ({ el, w }, d) => $$('i', el).forEach((t, i) => { let n = 5 + i * 3; const step = () => { t.textContent = n ? AB[Math.random() * AB.length | 0] : w[i]; t.classList.remove('f'); void t.offsetWidth; t.classList.add('f'); if (n--) setTimeout(step, 62); }; setTimeout(step, d); });
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); if (!calm) flaps.forEach((f, i) => flip(f, i * 160)); } }, { threshold: .35 }).observe($('.board'));
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); setPrice($('.key input:checked').dataset.price); } }, { threshold: .4 }).observe($('.drums'));

/* sound: off until asked for */
const sound = { ctx: null, on: false,
  toggle() { if (!this.ctx) { const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination);
      const n = c.sampleRate * 3, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3; } const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240; const g = c.createGain(); g.gain.value = .3; s.connect(f).connect(g).connect(this.out); s.start();
      for (const [h, v] of [[55, .05], [110.4, .022]]) { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = h; q.gain.value = v; o.connect(q).connect(this.out); o.start(); } }
    this.on = !this.on; this.ctx.resume(); this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.ctx.currentTime, .25); return this.on; },
  thunk(f = 150) { if (!this.on) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(g).connect(this.out); o.start(t); o.stop(t + .25); } };
const sb = $('.snd'); sb.onclick = () => sb.setAttribute('aria-pressed', sound.toggle());
document.addEventListener('visibilitychange', () => sound.ctx && (document.hidden ? sound.ctx.suspend() : sound.on && sound.ctx.resume()));

/* header colour over light sections */
const top = $('.top'), lights = $$('.light'), hdr = () => top.classList.toggle('onlight', lights.some(l => { const r = l.getBoundingClientRect(); return r.top < 36 && r.bottom > 36; }));
addEventListener('scroll', hdr, { passive: true }); hdr();

async function boot() {
  const cv = $('#gl'); const t = document.createElement('canvas').getContext('webgl2'); if (!t) return; t.getExtension('WEBGL_lose_context')?.loseContext();
  await Promise.race([Promise.all(['КҮŞӨ₸', 'A1'].map(s => document.fonts.load('800 60px "Oswald"', s))), new Promise(r => setTimeout(r, 3000))]).catch(() => {});
  root.classList.add('gl');
  let m; try { m = await createMachine(cv, { small: Math.min(innerWidth, innerHeight) < 700 }); } catch (e) { root.classList.remove('gl'); console.warn(e); return; }
  const sec = $('.machine'), fin = $('.finale'), stage = $('.stage'), stops = $$('.stop').sort((a, b) => a.dataset.stop - b.dataset.stop), ig = $('.ignite');
  let power = 0, last = 0, stopNow = 0, w = innerWidth, h = innerHeight, slow = 0, frames = 0, lastT = 0;
  const range = () => sec.offsetHeight - innerHeight, goto = i => scrollTo({ top: sec.offsetTop + range() * i / 5, behavior: calm ? 'auto' : 'smooth' });
  ig.onclick = () => { power = 1; sound.thunk(220); setTimeout(() => stopNow < .3 && goto(1), calm ? 0 : 1300); };
  addEventListener('resize', () => { if (innerWidth !== w || Math.abs(innerHeight - h) > 130) { w = innerWidth; h = innerHeight; m.resize(); } });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { m.tx = e.clientX / w * 2 - 1; m.ty = e.clientY / h * 2 - 1; } }, { passive: true });
  // keyboard focus inside a hidden stop brings the camera there
  stops.forEach((s, i) => s.addEventListener('focusin', () => Math.abs(stopNow - i) > .4 && goto(i)));
  const smooth = { v: null };
  const tick = ms => {
    requestAnimationFrame(tick); const time = ms / 1000, y = scrollY, r = sec.getBoundingClientRect(), fr = fin.getBoundingClientRect(), inM = r.bottom > 0, inF = fr.top < innerHeight;
    cv.classList.toggle('off', !(inM || inF)); if (!(inM || inF)) { lastT = 0; return; }
    if (inM) {
      const raw = Math.min(5, Math.max(0, (y - sec.offsetTop) / range() * 5)); smooth.v = smooth.v === null || calm ? raw : smooth.v + (raw - smooth.v) * (1 - Math.exp(-Math.min(.1, time - (tick.t || time)) * 9)); tick.t = time;
      const i = Math.min(4, Math.floor(smooth.v)), f = smooth.v - i; stopNow = calm ? Math.round(raw) : i + ss(.2, .84, f);
      if (raw > .12) power = 1; else if (raw < .01 && last > .12) power = 0; last = raw > .12 ? raw : raw < .01 ? 0 : last;
      const k = Math.round(stopNow); if (k !== tick.k) { if (tick.k !== undefined) sound.thunk(110 + k * 14); tick.k = k; }
      stops.forEach((s, n) => { const d = stopNow - n, o = 1 - ss(.1, .36, Math.abs(d)); s.style.opacity = o; s.style.visibility = o > .01 ? 'visible' : 'hidden'; s.style.setProperty('--dy', calm ? '0px' : -d * 90 + 'px'); });
      stage.style.setProperty('--side', ss(.4, .9, stopNow)); stage.style.setProperty('--p', stopNow / 5); ig.style.display = stopNow < .2 ? '' : 'none';
    }
    m.ptr.x += ((m.tx || 0) - m.ptr.x) * .06; m.ptr.y += ((m.ty || 0) - m.ptr.y) * .06;
    m.render(time, inM ? stopNow : 0, inM ? power : 1, { calm, lift: inM ? 0 : .12 });
    if (inM && stopNow < .2) { const [x, q] = m.btnScreen(); ig.style.transform = `translate(${x}px,${q}px)`; }
    // step quality down when the device cannot keep up
    if (lastT && frames++ > 20) { slow = slow * .95 + (ms - lastT) * .05; if (slow > 30 && frames > 90) { frames = 0; slow = 16; if (m.dpr > 1) m.setDpr(Math.max(.9, m.dpr - .35)); else m.bloom.enabled = false; } } lastT = ms;
  };
  requestAnimationFrame(tick);
}
boot();
