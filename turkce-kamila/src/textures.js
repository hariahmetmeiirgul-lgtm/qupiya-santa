import * as THREE from 'three';
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
export { rnd };
export function canvasTex(w, h, draw, { srgb = true, repeat } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const speck = (g, w, h, n, col, max) => { for (let i = 0; i < n; i++) { g.fillStyle = col(rnd()); const s = rnd() * max; g.fillRect(rnd() * w, rnd() * h, s, s); } };

export const enamelTex = base => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * w, y = rnd() * h, r = 40 + rnd() * 130, q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, rnd() > .5 ? 'rgba(0,0,0,.13)' : 'rgba(255,190,220,.05)'); q.addColorStop(1, 'transparent');
    g.fillStyle = q; g.fillRect(0, 0, w, h);
  }
  speck(g, w, h, 1500, r => `rgba(0,0,0,${r * .22})`, 2.2);
  g.lineWidth = .7;
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(230,190,190,${rnd() * .13})`; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 70, y + (rnd() - .5) * 26); g.stroke(); }
}, { repeat: [1, 1] });

export const roughTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 50; i++) { const x = rnd() * w, y = rnd() * h, r = 15 + rnd() * 60, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rnd() > .5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.2)'); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  speck(g, w, h, 1800, r => `rgba(255,255,255,${r * .2})`, 1.6);
}, { srgb: false, repeat: [1, 1] });

export const woodTex = (a = '#54301c', b = '#2a150c') => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) {
    g.strokeStyle = b; g.globalAlpha = .08 + rnd() * .3; g.lineWidth = .6 + rnd() * 1.8; g.beginPath();
    const k = rnd() * 6; for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * .012 + k * .2 + y * .013) * 9 + Math.sin(x * .05 + k) * 1.3); g.stroke();
  }
  g.globalAlpha = 1;
}, { repeat: [1, 1] });

// İznik-style tile: eight-point star, turquoise cross, coral heart
export const iznikTex = (rx, ry) => canvasTex(512, 512, (g, S) => {
  g.fillStyle = '#cfdad9'; g.fillRect(0, 0, S, S);
  const star = (x, y, R, r, c, n = 8) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? r : R; g.lineTo(x + Math.sin(a) * q, y + Math.cos(a) * q); } g.closePath(); g.fill(); };
  const leaf = (x, y, a, L, W, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(W, -L * .5, 0, -L); g.quadraticCurveTo(-W, -L * .5, 0, 0); g.fill(); g.restore(); };
  const h = S / 2;
  for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]]) { star(x, y, 170, 128, '#127c86'); star(x, y, 146, 108, '#cfdad9'); star(x, y, 126, 92, '#1b3f86'); for (let i = 0; i < 8; i++) leaf(x, y, i * Math.PI / 4, 82, 24, '#cfdad9'); star(x, y, 26, 19, '#b8402f'); }
  star(h, h, 176, 132, '#1b3f86'); star(h, h, 154, 116, '#cfdad9');
  for (let i = 0; i < 8; i++) { leaf(h, h, i * Math.PI / 4, 122, 44, i % 2 ? '#127c86' : '#1b3f86'); leaf(h, h, i * Math.PI / 4 + Math.PI / 8, 96, 20, '#b8402f'); }
  star(h, h, 34, 25, '#cfdad9'); star(h, h, 20, 14, '#b8402f');
  g.strokeStyle = 'rgba(18,20,34,.75)'; g.lineWidth = 5;
  for (const k of [0, h, S]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); }
  speck(g, S, S, 900, r => `rgba(20,20,40,${r * .25})`, 2.4);
}, { repeat: [rx, ry] });

const stoneDraw = bump => (g, w, h) => {
  g.fillStyle = bump ? '#222' : '#40343a'; g.fillRect(0, 0, w, h);
  const rows = 12, rh = h / rows;
  for (let r = 0; r < rows; r++) { let x = r % 2 ? -34 : 0; while (x < w) { const bw = 52 + ((r * 37 + x * 13) % 36 + 36) % 36, l = 40 + ((r * 91 + x * 17) % 26 + 26) % 26; g.fillStyle = bump ? `hsl(0 0% ${l + 20}%)` : `hsl(${336 + l % 20} 9% ${l * .82}%)`; g.fillRect(x + 2, r * rh + 2, bw - 4, rh - 4); x += bw; } }
  speck(g, w, h, 5000, r => `rgba(${r > .5 ? '255,240,240' : '0,0,0'},${r * .2})`, 3);
};
export const stoneTex = (rx, ry) => canvasTex(512, 512, stoneDraw(false), { repeat: [rx, ry] });
export const stoneBump = (rx, ry) => canvasTex(512, 512, stoneDraw(true), { srgb: false, repeat: [rx, ry] });

export const F = '"Oswald"';
export const plateTex = (text, { w = 768, h = 160, size = 104, bg = '#20130f', fg = '#e9c884', num } = {}) => canvasTex(w, h, g => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); speck(g, w, h, 500, r => `rgba(255,220,170,${r * .1})`, 2);
  g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${size}px ${F}`; g.letterSpacing = '5px';
  if (num) { g.fillText(num, 78, h / 2 + 5); g.fillRect(138, 12, 5, h - 24); g.fillText(text, (w + 138) / 2, h / 2 + 5, w - 190); } else g.fillText(text, w / 2, h / 2 + 5, w - 70);
});

export const dialTex = (label, marks) => canvasTex(512, 512, g => {
  g.translate(256, 256); const q = g.createRadialGradient(0, 0, 40, 0, 0, 256); q.addColorStop(0, '#f6e6c4'); q.addColorStop(1, '#c9a874'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 256, 0, 7); g.fill();
  g.strokeStyle = g.fillStyle = '#2b1712'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i <= 40; i++) { const a = -2.2 + i * .11, L = i % 10 ? 18 : 34; g.lineWidth = i % 10 ? 3 : 7; g.beginPath(); g.moveTo(Math.sin(a) * 214, -Math.cos(a) * 214); g.lineTo(Math.sin(a) * (214 - L), -Math.cos(a) * (214 - L)); g.stroke(); }
  g.font = `800 58px ${F}`; marks.forEach((m, i) => { const a = -2.2 + i * 4.4 / (marks.length - 1); g.fillText(m, Math.sin(a) * 146, -Math.cos(a) * 146); });
  g.font = `800 54px ${F}`; g.fillText(label, 0, 128);
});

export const mosaicTex = hue => canvasTex(256, 256, (g, S) => {
  g.fillStyle = '#170a06'; g.fillRect(0, 0, S, S);
  const pal = { a: ['#ffb13d', '#e2472f', '#ffd98a', '#c22f3a'], b: ['#37b6c9', '#2462c4', '#bfeaf0', '#ffb13d'], c: ['#d25aa0', '#ffb13d', '#8f3b8f', '#ffd2e8'] }[hue];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = (Math.abs(x % 8 - 3.5) + Math.abs(y % 8 - 3.5)) | 0; g.fillStyle = pal[(d + (y >> 3)) % 4]; g.globalAlpha = .7 + rnd() * .3; g.save(); g.translate(x * 16 + 8, y * 16 + 8); g.rotate(d % 2 ? .78 : 0); const s = d % 2 ? 9 : 12; g.fillRect(-s / 2, -s / 2, s, s); g.restore(); }
  g.globalAlpha = 1;
}, { repeat: [3, 1] });

export const archTex = (n, lit) => canvasTex(2048, 256, (g, w, h) => {
  g.fillStyle = lit ? '#000' : '#6b5a60'; g.fillRect(0, 0, w, h);
  if (!lit) speck(g, w, h, 5000, r => `rgba(0,0,0,${r * .25})`, 4);
  const s = w / n;
  for (let i = 0; i < n; i++) { const x = i * s + s / 2, r = s * .27, on = lit ? ['#ffb55c', '#ff9b3d', '#ffc983'][i % 3] : '#1b1014';
    if (!lit) { g.fillStyle = '#93808a'; g.beginPath(); g.arc(x, h * .42, r * 1.3, Math.PI, 0); g.lineTo(x + r * 1.3, h * .9); g.lineTo(x - r * 1.3, h * .9); g.fill(); }
    g.fillStyle = on; g.beginPath(); g.arc(x, h * .42, r, Math.PI, 0); g.lineTo(x + r, h * .86); g.lineTo(x - r, h * .86); g.fill();
    if (lit) { g.fillStyle = '#000'; g.fillRect(x - 3, 0, 6, h); g.fillRect(x - r, h * .5, 2 * r, 5); } }
});

export const paneTex = () => { const t = canvasTex(128, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, w * .4, h); q.addColorStop(0, '#5578b4'); q.addColorStop(.5, '#263f73'); q.addColorStop(1, '#0d1730'); g.fillStyle = q; g.fillRect(0, 0, w, h); speck(g, w, h, 260, r => `rgba(200,220,255,${r * .12})`, 9); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.1, 1 / 2.55); t.offset.set(.5, 0); return t; };
