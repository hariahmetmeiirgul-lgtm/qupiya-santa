import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import * as T from './textures.js';

const FL = 6.4, V3 = THREE.Vector3, PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const pause = () => new Promise(r => setTimeout(r, 0));
export async function createMachine(canvas, { small }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .5, 400);
  scene.background = new THREE.Color('#07040a');

  // reflections: a dark studio with warm and cool strip lights
  { const e = new THREE.Scene(); e.background = new THREE.Color('#0c070c');
    const strip = (c, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    strip('#ffb468', 9, 0, 9, 3, 7, 2); strip('#ff9a55', 5, -8, 3, 5, 1.2, 7); strip('#7f9dff', 5, 9, 2, 3, 1.4, 8); strip('#ffd9b0', 3, 2, 1, 10, 5, 1); strip('#6a3a5c', 1.4, 0, -8, 0, 14, 14);
    const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(e, .03).texture; scene.environmentIntensity = .55; p.dispose(); }

  const rough = T.roughTex(), std = o => new THREE.MeshStandardMaterial(o);
  const M = {
    enamel: std({ map: T.enamelTex('#6a3a58'), roughnessMap: rough, roughness: .8, metalness: .35, bumpMap: rough, bumpScale: .5 }),
    enamelD: std({ map: T.enamelTex('#3c1f33'), roughnessMap: rough, roughness: .9, metalness: .3 }),
    wood: std({ map: T.woodTex(), roughnessMap: rough, roughness: .75, metalness: 0 }),
    woodD: std({ map: T.woodTex('#341b10', '#160a05'), roughnessMap: rough, roughness: .85 }),
    brass: std({ color: '#c8923f', roughnessMap: rough, roughness: .55, metalness: 1 }),
    steel: std({ color: '#8f8a90', roughnessMap: rough, roughness: .55, metalness: 1 }),
    black: std({ color: '#120c0e', roughness: .45, metalness: .3 }),
    stoneIn: std({ map: T.stoneTex(1.4, 1.2), bumpMap: T.stoneBump(1.4, 1.2), bumpScale: 3, roughness: .95 }),
    stone: std({ map: T.stoneTex(6, 7), bumpMap: T.stoneBump(6, 7), bumpScale: 4, roughness: .95, side: 2 }),
    tile: std({ map: T.iznikTex(9, 5), roughness: .28, metalness: .05, bumpMap: rough, bumpScale: .3 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .06, transparent: true, opacity: .16, metalness: 0, clearcoat: 1 }),
    pane: new THREE.MeshBasicMaterial({ color: '#fff', map: T.paneTex() }),
  };
  const add = (p, m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
  const box = (p, w, h, d, m, x, y, z, r = .05) => add(p, new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m), x, y, z);
  const cyl = (p, r, h, m, x, y, z, r2 = r, seg = 40) => add(p, new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), m), x, y, z);
  const disc = (p, r, h, m, x, y, z, seg) => { const c = cyl(p, r, h, m, x, y, z, r, seg); c.rotation.x = PI / 2; return c; };
  const ring = (p, r, t, m, x, y, z) => add(p, new THREE.Mesh(new THREE.TorusGeometry(r, t, 14, 56), m), x, y, z);
  const face = (p, w, h, map, x, y, z, glow = 0) => { const m = add(p, new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map, color: new THREE.Color(glow, glow, glow) }) : std({ map, roughness: .55, metalness: .1 })), x, y, z); m.castShadow = false; return m; };
  const plate = (p, t, w, x, y, z, o = {}) => { const h = w * (o.h || 160) / (o.w || 768); box(p, w + .07, h + .07, .05, M.brass, x, y, z, .02); return face(p, w, h, T.plateTex(t, o), x, y, z + .03); };
  const rivets = (p, x0, x1, y, z, n) => { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(.035, 8, 6), M.brass, n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) im.setMatrixAt(i, m.makeTranslation(mix(x0, x1, i / (n - 1)), y, z)); p.add(im); };
  const bulbs = [];
  const bulb = (p, r, col, x, y, z, k = 4) => { const mat = new THREE.MeshBasicMaterial({ color: col }), b = add(p, new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat), x, y, z); b.castShadow = false; const c = new THREE.Color(col), o = { set: v => mat.color.copy(c).multiplyScalar(mix(.1, k, v)) }; o.set(0); bulbs.push(o); return o; };
  const gauge = (p, r, label, marks, x, y, z) => { disc(p, r * 1.16, .22, M.brass, x, y, z); disc(p, r * 1.05, .24, M.black, x, y, z);
    const f = add(p, new THREE.Mesh(new THREE.CircleGeometry(r, 48), std({ map: T.dialTex(label, marks), roughness: .6, emissive: '#ffb468', emissiveIntensity: .1 })), x, y, z + .125);
    ring(p, r * 1.07, r * .07, M.brass, x, y, z + .13); const n = new THREE.Group(); n.position.set(x, y, z + .15); const a = box(n, r * .045, r * .84, .015, M.black, 0, r * .3, 0, .004); a.castShadow = false; disc(n, r * .1, .04, M.brass, 0, 0, .01); p.add(n);
    return v => { n.rotation.z = 2.2 - v * 4.4; }; };
  const knob = (p, r, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); disc(g, r * 1.25, .03, M.brass, 0, 0, 0); disc(g, r, .16, M.black, 0, 0, .08, 14); box(g, r * .14, r * .8, .02, M.brass, 0, r * .4, .17, .005); p.add(g); return g; };
  const cable = (p, pts, r, m) => add(p, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a => new V3(...a))), 40, r, 8), m));
  const lamps = [];
  const mosaics = { a: T.mosaicTex('a'), b: T.mosaicTex('b'), c: T.mosaicTex('c') };
  const lamp = (p, hue, x, y, z, s = 1) => { const g = new THREE.Group(); g.position.set(x, 5.95, z); const L = 5.95 - y; cyl(g, .012, L, M.brass, 0, -L / 2, 0, .012, 6);
    const b = add(g, new THREE.Mesh(new THREE.SphereGeometry(.42 * s, 32, 24), new THREE.MeshBasicMaterial({ map: mosaics[hue], color: new THREE.Color(1.35, 1.25, 1.15) })), 0, -L, 0); b.castShadow = false; b.scale.y = .9;
    cyl(g, .22 * s, .14 * s, M.brass, 0, -L + .4 * s, 0, .07 * s); cyl(g, .05 * s, .16 * s, M.brass, 0, -L - .42 * s, 0, .16 * s); p.add(g); lamps.push(g); };
  const teaGlass = (p, x, y, z) => { const pts = [[.13, 0], [.15, .04], [.12, .16], [.105, .24], [.14, .36], [.155, .42]].map(a => new THREE.Vector2(...a)); cyl(p, .24, .02, M.steel, x, y + .01, z, .27); const tea = add(p, new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, .01), ...pts.slice(0, 5).map(v => new THREE.Vector2(v.x * .92, v.y + .01)), new THREE.Vector2(0, .37)], 28), std({ color: '#8f1f08', emissive: '#a02a08', emissiveIntensity: .5, roughness: .1 })), x, y + .02, z); tea.castShadow = false; const g = add(p, new THREE.Mesh(new THREE.LatheGeometry(pts, 28), M.glass), x, y + .02, z); g.castShadow = false; };

  // ---------- rooms ----------
  const floors = [...Array(5)].map((_, i) => { const g = new THREE.Group(); g.position.y = i * FL; scene.add(g);
    box(g, 9.4, .3, 6.2, M.woodD, 0, -.15, .1, .02);
    const back = add(g, new THREE.Mesh(new THREE.PlaneGeometry(9, 6), i % 2 ? M.stoneIn : M.tile), 0, 3, -2.6); back.castShadow = false;
    box(g, 9, 1.15, .14, M.enamelD, 0, .55, -2.52); box(g, 9, .1, .24, M.brass, 0, 1.16, -2.48, .03); rivets(g, -4.3, 4.3, .98, -2.44, 25);
    for (const s of [-1, 1]) { const w = add(g, new THREE.Mesh(new THREE.PlaneGeometry(5.8, 6), M.stoneIn), s * 4.5, 3, .3); w.rotation.y = -s * PI / 2;
      const sh = new THREE.Shape(); sh.moveTo(-.55, 0); sh.lineTo(-.55, 2); sh.absarc(0, 2, .55, PI, 0, true); sh.lineTo(.55, 0); const wn = add(g, new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), M.pane), s * 3.7, 2.1, -2.54); wn.castShadow = false;
      for (const q of [-.18, .18]) box(g, .05, 2.5, .06, M.black, s * 3.7 + q, 3.3, -2.5, .01); for (const q of [2.6, 3.2, 3.8, 4.3]) box(g, 1.1, .05, .06, M.black, s * 3.7, q, -2.5, .01);
      box(g, 1.4, .12, .3, M.brass, s * 3.7, 2.05, -2.45); cyl(g, .07, 5.9, M.brass, s * 4.25, 3, -1.9, .07, 16); }
    box(g, 9.4, .22, .5, M.enamelD, 0, 5.98, 2.6); rivets(g, -4.5, 4.5, 5.98, 2.86, 31);
    return g; });

  await pause();
  // 0 · console
  const S = {};
  { const g = floors[0];
    box(g, 6.6, 2, 1.7, M.enamel, 0, 1, -.6, .1); rivets(g, -3.1, 3.1, 1.86, .27, 21); rivets(g, -3.1, 3.1, .2, .27, 21);
    for (const x of [-2.1, 0, 2.1]) { box(g, 1.85, 1.35, .06, M.enamelD, x, 1, .27); box(g, .5, .06, .1, M.brass, x, 1.45, .34, .02); }
    box(g, 6.8, 2.1, .5, M.enamel, 0, 4.15, -1.35, .12); rivets(g, -3.2, 3.2, 3.24, -1.09, 21);
    S.g0 = [gauge(g, .56, 'DİNLEME', ['A1', 'A2', 'B1', 'B2', 'C1'], -1.65, 4.2, -1.06), gauge(g, .72, 'KONUŞMA', ['A1', 'A2', 'B1', 'B2', 'C1'], 0, 4.2, -1.06), gauge(g, .56, 'OKUMA', ['A1', 'A2', 'B1', 'B2', 'C1'], 1.65, 4.2, -1.06)];
    const d = new THREE.Group(); d.position.set(0, 2.55, -.48); d.rotation.x = -.62; g.add(d);
    box(d, 6.7, 1.75, .24, M.enamel, 0, 0, 0, .08); box(d, 6.3, 1.42, .06, M.wood, 0, 0, .12, .04);
    S.leds = ['СЫНАҚ', 'ZOOM', 'TELEGRAM', 'СЕРТИФИКАТ'].map((t, i) => { const x = -2.8 + i * .53; ring(d, .075, .022, M.brass, x, .42, .17); const b = bulb(d, .068, '#ff8a3c', x, .42, .17, 5); face(d, .46, .1, T.plateTex(t, { w: 460, h: 100, size: 70 }), x, .24, .156); box(d, .13, .2, .05, M.black, x, .02, .16, .02); const s = cyl(d, .022, .2, M.steel, x, .04, .24, .034); s.rotation.x = 1.1; return { b, s }; });
    plate(d, 'TÜRKÇE KAMİLA', 1.9, -2, -.42, .16);
    disc(d, .66, .1, M.brass, 0, 0, .17); disc(d, .57, .14, M.enamelD, 0, 0, .19);
    const rt = T.canvasTex(512, 512, c => { c.fillStyle = '#7d1220'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.fillStyle = '#ffe3b4'; c.font = `800 74px ${T.F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'BAŞLA'].forEach((ch, i) => { for (const o of [0, PI]) { c.save(); c.rotate((i - 2) * .3 + o); c.fillText(ch, 0, -206); c.restore(); } }); });
    add(d, new THREE.Mesh(new THREE.CircleGeometry(.55, 48), std({ map: rt, roughness: .5, emissive: '#fff', emissiveMap: rt, emissiveIntensity: .35 })), 0, 0, .265).castShadow = false;
    ring(d, .36, .035, M.brass, 0, 0, .28);
    S.btnMat = std({ color: '#d3182b', roughness: .22, emissive: '#ff2a1c', emissiveIntensity: 1 }); S.btn = add(d, new THREE.Mesh(new THREE.SphereGeometry(.5, 40, 20, 0, PI * 2, 0, .75), S.btnMat), 0, 0, -.04); S.btn.rotation.x = PI / 2; S.btn.name = 'start';
    S.kn = [0, 1, 2, 3].map(i => knob(d, .1, 1.15 + i * .5, .4, .16)); S.g0.push(gauge(d, .24, '', ['0', '1', '2'], 1.45, -.2, .1), gauge(d, .24, '', ['0', '1', '2'], 2.2, -.2, .1));
    lamp(g, 'a', -3.7, 4.1, .4, 1.05); lamp(g, 'b', 3.75, 3.95, .3, 1.1); lamp(g, 'c', 3.15, 5, -.6, .8); teaGlass(g, 3.05, 1.98, .1); }

  await pause();
  // 1 · radio: tuning in to your level
  { const g = floors[1]; box(g, 6, .22, 2.2, M.wood, 0, 1.35, -.6); for (const x of [-2.7, 2.7]) for (const z of [-1.4, .2]) cyl(g, .07, 1.3, M.brass, x, .65, z, .11);
    box(g, 4.6, 2.7, 1.3, M.wood, 0, 2.83, -.8, .32); box(g, 4.3, 2.4, .08, M.woodD, 0, 2.83, -.16, .24);
    const cloth = T.canvasTex(256, 256, (c, w) => { c.fillStyle = '#7a4a2a'; c.fillRect(0, 0, w, w); for (let i = 0; i < w; i += 6) for (let j = 0; j < w; j += 6) { c.fillStyle = (i + j) % 12 ? '#a8733f' : '#4e2b17'; c.fillRect(i, j, 4, 4); } }, { repeat: [5, 2] });
    add(g, new THREE.Mesh(new RoundedBoxGeometry(3.9, 1.1, .06, 3, .03), std({ map: cloth, roughness: 1 })), 0, 3.4, -.11); for (let i = 0; i < 9; i++) box(g, .05, 1.14, .07, M.brass, -1.8 + i * .45, 3.4, -.05, .02);
    const dt = T.canvasTex(1024, 256, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffcf82'); q.addColorStop(1, '#e2892f'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#2b1009'; c.textAlign = 'center'; c.font = `800 104px ${T.F}`; ['A1', 'A2', 'B1', 'B2', 'C1'].forEach((t, i) => c.fillText(t, 112 + i * 200, 122)); for (let i = 0; i <= 50; i++) c.fillRect(62 + i * 18, i % 5 ? 178 : 158, 4, i % 5 ? 28 : 48); });
    box(g, 2.9, .82, .06, M.brass, 0, 2.27, -.1); face(g, 2.75, .68, dt, 0, 2.27, -.06, .85); S.needle = box(g, .035, .7, .03, new THREE.MeshBasicMaterial({ color: '#c0101c' }), 0, 2.27, -.03, .01);
    S.rk = [knob(g, .24, -1.82, 2.25, -.08), knob(g, .24, 1.82, 2.25, -.08)]; cable(g, [[1.6, 4.1, -.9], [2.1, 5.2, -1], [2.5, 5.7, -1.1]], .018, M.steel);
    plate(g, 'СЫНАҚ САБАҚ', 1.9, 0, 1.35, .53, { num: '1' }); teaGlass(g, -2.6, 1.46, .1); lamp(g, 'b', -3.4, 4.5, .2); lamp(g, 'a', 3.3, 4.7, 0, .9);
    for (let i = 0; i < 5; i++) { const b = box(g, 1.1 - i * .06, .13, .75, [M.enamel, M.woodD, M.brass, M.enamelD, M.wood][i], 2.75, 1.53 + i * .135, -.8, .03); b.rotation.y = (i % 2 ? .12 : -.08) * i; } }

  await pause();
  // 2 · television: the Zoom class
  { const g = floors[2]; box(g, 5.2, 3.9, 1.5, M.enamel, 0, 3, -.9, .35); box(g, 4.9, 3.6, .1, M.enamelD, 0, 3, -.15, .28); for (const x of [-2, 2]) { const l = cyl(g, .06, 1.2, M.brass, x, .55, -.6, .12); l.rotation.z = x > 0 ? .14 : -.14; }
    box(g, 4.25, 2.75, .12, M.brass, 0, 3.28, -.1, .26); box(g, 4.08, 2.58, .12, M.black, 0, 3.28, -.07, .22);
    const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 800; const c = cv.getContext('2d'); c.fillStyle = '#140b12'; c.fillRect(0, 0, 1280, 800); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const names = [['yagmur', 'YAĞMUR HOCA'], ['emine', 'EMİNE HOCA'], ['hakan', 'HAKAN HOCA'], ['kamila-sq', 'KAMİLA']];
    names.forEach(([f, n], i) => { const im = new Image(); im.onload = () => { const x = 24 + i % 2 * 622, y = 24 + (i >> 1) * 382, w = 610, h = 370, s = Math.max(w / im.width, h / im.height); c.save(); c.beginPath(); c.roundRect(x, y, w, h, 22); c.clip(); c.drawImage(im, x + (w - im.width * s) / 2, y - im.height * s * .1, im.width * s, im.height * s); c.fillStyle = '#1b0e17dd'; c.fillRect(x, y + h - 62, 40 + n.length * 21, 62); c.fillStyle = '#fff'; c.font = `800 44px ${T.F}`; c.fillText(n, x + 20, y + h - 17); c.restore(); tx.needsUpdate = true; }; im.src = (window.TK_IMG || {})[f] || `img/${f}.webp`; });
    const sg = new THREE.PlaneGeometry(3.86, 2.4, 24, 16), a = sg.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) / 1.93, y = a.getY(i) / 1.2; a.setZ(i, .16 * (1 - x * x * .6 - y * y * .4)); }
    S.tv = add(g, new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: tx, color: '#000' })), 0, 3.28, -.02); S.tv.castShadow = false;
    S.tvled = bulb(g, .06, '#ff3b2a', -1.9, 1.55, -.06, 5); knob(g, .17, 1.35, 1.57, -.09); knob(g, .17, 1.9, 1.57, -.09); plate(g, 'ZOOM САБАҚ', 1.9, -.2, 1.57, -.08, { num: '2' });
    for (const s of [-1, 1]) { const an = cyl(g, .018, 1.3, M.steel, s * .45, 5.35, -.9, .018, 8); an.rotation.z = -s * .65; } cyl(g, .22, .12, M.brass, 0, 4.98, -.9); lamp(g, 'c', -3.6, 4.4, 0); lamp(g, 'a', 3.6, 4.6, .1, .9); }

  await pause();
  // 3 · tape recorder: daily voice practice
  { const g = floors[3]; box(g, 6, .22, 2.2, M.wood, 0, 1.2, -.6); for (const x of [-2.7, 2.7]) for (const z of [-1.4, .2]) cyl(g, .07, 1.2, M.brass, x, .6, z, .11);
    box(g, 4.7, 3.7, 1, M.enamel, 0, 3.17, -.95, .16); box(g, 4.4, 3.4, .06, M.steel, 0, 3.17, -.43, .1); rivets(g, -2.05, 2.05, 4.75, -.39, 9);
    S.reels = [-1.05, 1.05].map((x, k) => { const r = new THREE.Group(); r.position.set(x, 3.75, -.3); const sh = new THREE.Shape(); sh.absarc(0, 0, .92, 0, PI * 2); for (let i = 0; i < 3; i++) { const h = new THREE.Path(), q = i * PI * 2 / 3; h.absarc(Math.cos(q) * .53, Math.sin(q) * .53, .25, 0, PI * 2, true); sh.holes.push(h); } const eg = new THREE.ExtrudeGeometry(sh, { depth: .035, bevelEnabled: true, bevelSize: .012, bevelThickness: .01, bevelSegments: 2, curveSegments: 40 }); add(r, new THREE.Mesh(eg, M.brass), 0, 0, .07); add(r, new THREE.Mesh(eg, M.brass), 0, 0, -.09); disc(r, k ? .5 : .78, .12, std({ color: '#2a120c', roughness: .35 }), 0, 0, 0); disc(r, .15, .34, M.black, 0, 0, .04, 6); g.add(r); return r; });
    cable(g, [[-1.7, 3.4, -.3], [-1, 2.62, -.25], [0, 2.55, -.22], [1, 2.62, -.25], [1.45, 3.5, -.3]], .016, M.black); box(g, .75, .3, .22, M.black, 0, 2.6, -.32);
    S.g3 = [gauge(g, .3, 'SES', ['0', '5', '9'], -1.6, 2.02, -.42), gauge(g, .3, 'SES', ['0', '5', '9'], -.82, 2.02, -.42)]; S.rec = bulb(g, .09, '#ff2a1c', 1.75, 2.02, -.38, 6); ring(g, .1, .025, M.brass, 1.75, 2.02, -.38);
    S.wave = [...Array(17)].map((_, i) => { const b = box(g, .035, .4, .02, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb05a').multiplyScalar(1.9) }), .05 + i * .08, 2.02, -.375, .008); b.castShadow = false; return b; }); box(g, 1.5, .56, .04, M.black, .69, 2.02, -.41, .04);
    plate(g, 'TELEGRAM ПРАКТИКА', 2.3, 0, 1.2, .53, { num: '3', w: 960 });
    cyl(g, .3, .06, M.brass, 2.45, 1.35, .1); cyl(g, .025, .85, M.brass, 2.45, 1.75, .1); const mic = add(g, new THREE.Mesh(new THREE.CapsuleGeometry(.17, .3, 8, 24), M.steel), 2.45, 2.42, .12); mic.rotation.x = -.25; ring(g, .19, .02, M.brass, 2.45, 2.4, .12).rotation.x = PI / 2;
    S.clock = gauge(g, .42, '', ['9:00', '', '21:00'], -3.55, 4.6, -.9); lamp(g, 'a', 3.4, 4.5, .1, 1); }

  await pause();
  // 4 · certificate press
  { const g = floors[4]; box(g, 5.4, 1.55, 1.9, M.enamel, 0, .78, -.7, .12); rivets(g, -2.5, 2.5, 1.42, .27, 17); rivets(g, -2.5, 2.5, .16, .27, 17); box(g, 4.7, .3, 1.3, M.brass, 0, 1.6, -.7, .08); S.rolls = [-.55, -.9].map(z => { const c = cyl(g, .13, 4.3, M.black, 0, 1.82, z, .13, 20); c.rotation.z = PI / 2; return c; });
    for (const x of [-2.45, 2.45]) { cyl(g, .1, 3.7, M.brass, x, 3.4, -.95); cyl(g, .2, .22, M.brass, x, 1.8, -.95); } box(g, 5.5, .32, .5, M.enamel, 0, 5.1, -.95);
    const sm = new THREE.MeshBasicMaterial(); sm.map = T.plateTex('SERTİFİKA', { w: 900, h: 190, size: 140, bg: '#c81a28', fg: '#fff1dc' }); S.sign = sm; box(g, 2.75, .72, .3, M.brass, 0, 5.1, -.72); add(g, new THREE.Mesh(new THREE.PlaneGeometry(2.6, .56), sm), 0, 5.1, -.555).castShadow = false;
    const ct = await new Promise(r => new THREE.TextureLoader().load((window.TK_IMG || {}).sertifika || 'img/sertifika.webp', r, undefined, () => r(null))); if (ct) { ct.colorSpace = THREE.SRGBColorSpace; ct.anisotropy = 8; }
    S.clip = new THREE.Plane(new V3(0, 1, 0), 0); renderer.localClippingEnabled = true; S.cert = add(g, new THREE.Mesh(new THREE.PlaneGeometry(4, 2.79), std({ map: ct, roughness: .8, side: 2, clippingPlanes: [S.clip], emissive: '#fff', emissiveMap: ct, emissiveIntensity: .16 })), 0, 0, -.72);
    S.cb = [...Array(12)].map((_, i) => bulb(g, .075, '#ffb050', i < 6 ? -2.45 : 2.45, 2.25 + (i % 6) * .48, -.8, 4)); plate(g, 'СЕРТИФИКАТ', 1.9, 0, .8, .28, { num: '4' }); const w = new THREE.Group(); w.position.set(2.95, .95, -.3); w.rotation.y = PI / 2; ring(w, .42, .045, M.brass, 0, 0, 0); for (let i = 0; i < 3; i++) { const b = box(w, .05, .82, .05, M.brass, 0, 0, 0, .01); b.rotation.z = i * PI / 3; } g.add(w); S.wheel = w; lamp(g, 'b', -3.6, 4.5, .2); lamp(g, 'c', 3.6, 4.35, .2); }

  await pause();
  // ---------- the tower itself ----------
  const ext = new THREE.Group(); scene.add(ext); const TOP = 5 * FL, R = 5.75, cut = .92;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: 1, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=normalize(p).y;vec3 c=mix(vec3(.062,.018,.04),vec3(.018,.016,.05),smoothstep(-.06,.16,h));c=mix(c,vec3(.004,.004,.014),smoothstep(.1,.6,h));gl_FragColor=vec4(c,1.);}' })); ext.add(sky);
  { const shaft = add(ext, new THREE.Mesh(new THREE.CylinderGeometry(R, R, TOP + .4, 64, 1, true, cut, PI * 2 - cut * 2), M.stone), 0, TOP / 2, 0); shaft.castShadow = false;
    const jm = std({ map: T.stoneTex(.4, 7), bumpMap: T.stoneBump(.4, 7), bumpScale: 3, roughness: .95 }); for (const s of [-1, 1]) box(ext, .3, TOP + .3, 1.3, jm, s * 4.66, TOP / 2, 2.95, .02);
    const base = add(ext, new THREE.Mesh(new THREE.CylinderGeometry(R + .15, R + .7, 9, 64), M.stone), 0, -4.75, 0); base.castShadow = false;
    const slab = (r, h, y, m) => { const c = cyl(ext, r, h, m, 0, y, 0, r, 72); c.castShadow = false; return c; }; slab(R + .25, .3, -.35, M.stoneIn); slab(R + .35, .5, TOP + .1, M.stoneIn);
    const tier = (r, h, y, n) => { const m = std({ map: T.archTex(n), emissiveMap: T.archTex(n, true), emissive: '#fff', emissiveIntensity: 1.5, roughness: .95 }); const c = add(ext, new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 72, 1, true), m), 0, y, 0); c.castShadow = false; }; tier(R - .1, 3.6, TOP + 2.1, 16); slab(R + .55, .4, TOP + 4.1, M.stoneIn); for (const y of [.45, .85]) { const t = ring(ext, R + .45, .05, M.brass, 0, TOP + 4.1 + y, 0); t.rotation.x = PI / 2; } tier(R - 1.1, 3.4, TOP + 6, 14); slab(R - .6, .3, TOP + 7.85, M.stoneIn);
    const roof = add(ext, new THREE.Mesh(new THREE.ConeGeometry(R - .5, 9.5, 48, 8), std({ color: '#5c5868', roughness: .6, metalness: .5, flatShading: true })), 0, TOP + 12.7, 0); roof.castShadow = false; cyl(ext, .1, 2.4, M.brass, 0, TOP + 18.2, 0, .03); for (const [y, r] of [[17.6, .32], [18.3, .22]]) add(ext, new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), M.brass), 0, TOP + y, 0);
    cyl(ext, .07, 6, M.brass, R + .3, TOP + 7, 1.2); const ft = T.canvasTex(600, 400, (c, w, h) => { c.fillStyle = '#d0142a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.arc(210, 200, 100, 0, 7); c.fill(); c.fillStyle = '#d0142a'; c.beginPath(); c.arc(235, 200, 80, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const q = PI + i * PI / 5, r = i % 2 ? 19 : 50; c.lineTo(338 + Math.cos(q) * r, 200 + Math.sin(q) * r); } c.fill(); });
    S.flag = add(ext, new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.8, 24, 8), std({ map: ft, side: 2, roughness: .8, emissive: '#fff', emissiveMap: ft, emissiveIntensity: .3 })), R + 2.45, TOP + 8.5, 1.2);
    const n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = T.rnd() * PI - PI, y = 8 + Math.pow(T.rnd(), 1.4) * 170; p.set([Math.cos(a) * 200, y, Math.sin(a) * 200], i * 3); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(p, 3)); ext.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: '#cfd4ff', size: .7, transparent: true, opacity: .75 })));
    const cr = new THREE.Shape(); cr.absarc(0, 0, 5, 0, PI * 2); const hole = new THREE.Shape(); const pts = []; for (let i = 0; i <= 40; i++) { const a = .62 + i / 40 * (PI * 2 - 1.24); pts.push([Math.cos(a) * 5, Math.sin(a) * 5]); } for (let i = 40; i >= 0; i--) { const a = .82 + i / 40 * (PI * 2 - 1.64); pts.push([1.6 + Math.cos(a) * 3.95 * .9, Math.sin(a) * 3.95]); } pts.forEach((q, i) => i ? hole.lineTo(...q) : hole.moveTo(...q)); S.moon = new THREE.Mesh(new THREE.ShapeGeometry(hole), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9c4').multiplyScalar(1.5) })); S.moon.position.set(38, 62, -90); S.moon.rotation.z = -.4; ext.add(S.moon);
    // old-city skyline over the strait
    const sk = T.canvasTex(4096, 512, (c, w, h) => { const Y = 330; const dome = (x, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, Y - r * .5, r, PI, 0); c.fill(); c.fillRect(x - r * 1.25, Y - r * .5, r * 2.5, r * .5 + 2); c.fillRect(x - 1.5, Y - r * 1.75, 3, r * .4); for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 1.05, Y - r * .3, r * .48, PI, 0); c.fill(); } }, min = (x, H, col) => { c.fillStyle = col; c.fillRect(x - 4, Y - H, 8, H); c.fillRect(x - 7, Y - H * .72, 14, 5); c.beginPath(); c.moveTo(x - 5, Y - H); c.lineTo(x, Y - H - 34); c.lineTo(x + 5, Y - H); c.fill(); };
      for (const [col, k] of [['#1d0d1c', 1], ['#0f0710', .62]]) { c.fillStyle = col; let x = 0; while (x < w) { const b = 22 + T.rnd() * 46, H = (18 + T.rnd() * 60) * k + 14; c.fillRect(x, Y - H, b, H + 4); x += b; } if (k === 1) for (const [x, r] of [[620, 74], [1330, 54], [2760, 84], [3480, 60]]) { dome(x, r, col); for (const q of [-2.1, -1.65, 1.65, 2.1]) min(x + q * r, r * 2.5, col); } for (let i = 0; i < 520; i++) { c.fillStyle = ['#ffb35a', '#ffd79a', '#ff8d48'][i % 3]; c.globalAlpha = .25 + T.rnd() * .7; c.fillRect(T.rnd() * w, Y - 4 - T.rnd() * 48, 3, 4); } c.globalAlpha = 1; }
      const q = c.createLinearGradient(0, Y, 0, h); q.addColorStop(0, '#170a16'); q.addColorStop(1, '#050308'); c.fillStyle = q; c.fillRect(0, Y, w, h - Y); for (let i = 0; i < 900; i++) { c.fillStyle = ['#ffb35a', '#ff8d48', '#a88cff'][i % 3]; const y = Math.pow(T.rnd(), 2) * 170; c.globalAlpha = .34 * (1 - y / 180); c.fillRect(T.rnd() * w, Y + y, 8 + T.rnd() * 26, 1.6); } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(330, 41), new THREE.MeshBasicMaterial({ map: sk, transparent: true, color: new THREE.Color(1.5, 1.5, 1.5) })); m.position.set(0, -4, -80); ext.add(m); const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 80), new THREE.MeshBasicMaterial({ color: '#050308' })); sea.position.set(0, -64, -80.2); ext.add(sea); }

  await pause();
  // ---------- lights ----------
  const key = new THREE.SpotLight('#ffbd7d', 0, 16, .72, .75, 1.7); key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .03; key.shadow.radius = 5; key.shadow.camera.near = 1; key.shadow.camera.far = 16; scene.add(key, key.target);
  const fill = new THREE.PointLight('#7f9bff', 0, 14, 1.6), glow = new THREE.PointLight('#ff5a2a', 0, 6, 1.8); scene.add(fill, glow);
  const roomL = floors.map((_, i) => { const l = new THREE.PointLight('#ff9d52', 0, 9, 1.7); l.position.set(0, i * FL + 4.6, 1.5); scene.add(l); return l; });
  const moonL = new THREE.DirectionalLight('#8fa6ff', 0); moonL.position.set(30, 50, 40); scene.add(moonL); const amb = new THREE.AmbientLight('#6d4a66', .5); scene.add(amb);

  // ---------- pipeline ----------
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 2 : 4 }), comp = new EffectComposer(renderer, rt);
  comp.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .7, .86); comp.addPass(bloom); comp.addPass(new OutputPass());
  let W = 1, H = 1, dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75);
  const resize = () => { W = innerWidth; H = canvas.clientHeight || innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); comp.setPixelRatio(dpr); comp.setSize(W, H); };
  resize();

  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), cur = new V3(), look = new V3(), ptr = { x: 0, y: 0 };
  const hitStart = (x, y) => { v2.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(v2, camera); return ray.intersectObject(S.btn).length > 0; };

  // width of the object each stop has to keep in frame
  const KEY = [1, .8, .55, .2, .16], ROOM = [1, .9, .75, .22, .4], at = (a, s) => { const j = Math.min(3, Math.floor(Math.min(s, 4))); return mix(a[j], a[j + 1], Math.min(s, 4) - j); };
  const FIT = [5.4, 5.3, 5.5, 5.6, 5.9];
  const pose = (i, wide) => { const th = Math.tan(17.5 * PI / 180), asp = W / H, usable = wide ? .64 : .98;
    if (i === 5) { const need = wide ? 58 : 64, d = Math.max(need / (2 * th), 19 / (2 * th * asp * usable)); return { p: [0, 22, d], l: [0, 24, 0], ox: wide ? .2 : 0, oy: wide ? 0 : .1 }; }
    const y = i * FL, d = Math.max(i === 4 ? 10 : 8.4, FIT[i] / (2 * th * asp * usable)) + .3; if (i === 0) return { p: [0, y + 4.3, Math.max(wide ? 8.9 : 9.4, 5.2 / (2 * th * asp))], l: [0, y + (wide ? 2.75 : 3.05), -.6], ox: 0, oy: wide ? 0 : .13 };
    return { p: [0, y + 3.15, d], l: [0, y + (i === 4 ? 3.35 : 2.95), -.6], ox: wide ? .185 : 0, oy: wide ? 0 : .17 }; };

  let on = 0, tPrev = 0;
  function render(time, stop, power, { calm, lift = 0 } = {}) {
    const dt = Math.min(.05, time - tPrev); tPrev = time; const wide = W / H > 1.05, i = Math.min(4, Math.floor(stop)), f = stop - i, A = pose(i, wide), B = pose(Math.min(5, i + 1), wide), e = f;
    const near = Math.sin(clamp(f) * PI);
    for (let k = 0; k < 3; k++) { cur.setComponent(k, mix(A.p[k], B.p[k], e)); look.setComponent(k, mix(A.l[k], B.l[k], e)); }
    if (i === 4) { const g = Math.pow(e, 2.1); cur.z = mix(A.p[2], B.p[2], g); const q = ss(.05, .8, e); cur.y = mix(A.p[1], B.p[1], q * g ** .4); look.y = mix(A.l[1], B.l[1], q * g ** .4); } else cur.z += near * 1.1;
    const k = calm ? 0 : 1, far = clamp((cur.z - 12) / 60); cur.x += k * (ptr.x * mix(.38, 5, far) + Math.sin(time * .23) * .06); cur.y += k * (-ptr.y * mix(.2, 2, far) + Math.sin(time * .31) * .04);
    camera.position.copy(cur); camera.lookAt(look); camera.aspect = W / H; camera.setViewOffset(W, H, -W * mix(A.ox, B.ox, e), H * (mix(A.oy, B.oy, e) + lift), W, H); camera.updateProjectionMatrix();

    on += (power - on) * (1 - Math.exp(-dt * 3.2)); const out = ss(4.25, 5, stop), lit = mix(.42, 1, on);
    floors.forEach((g, j) => g.visible = stop > 4.02 || Math.abs(j - stop) < 1.25);
    const ly = cur.y - 3; key.position.set(1.7, mix(ly, 4 * FL, out) + 5.7, 4.4); key.target.position.set(-.2, mix(ly, 4 * FL, out) + 2.1, -.9); key.intensity = 135 * lit * at(KEY, stop) * (1 - out * .6);
    fill.position.set(-4, ly + 3.8, 3.2); fill.intensity = 15 * (1 - out); roomL.forEach((l, j) => l.intensity = mix(Math.max(0, 1 - Math.abs(j - stop)) * 14 * lit * ROOM[j], 42, out)); moonL.intensity = out * 1.5; ext.visible = true;
    glow.position.set(0, 3.5, 2.1); glow.intensity = Math.max(0, 1 - stop * 1.3) * mix(3 + Math.sin(time * 2.4) * 1.3 * k, 5, on);

    S.btnMat.emissiveIntensity = mix(.75 + Math.sin(time * 2.4) * .35 * k, 1.15, on); const jit = n => Math.sin(time * (2.1 + n) + n * 5) * .012 * on * k;
    S.g0.forEach((s, n) => s(clamp(mix(.02, [.62, .8, .55, .7, .5][n], on) + jit(n)))); S.leds.forEach(({ b, s }, n) => { const v = ss(n * .2, n * .2 + .25, on); b.set(v); s.rotation.x = mix(1.9, 1.1, v); });
    const a1 = ss(.45, 1.1, stop), tune = clamp(a1 + Math.sin(time * .9) * .06 * a1 * k); S.needle.position.x = mix(-1.16, -.02, tune) + Math.sin(a1 * 9) * .28 * (1 - a1); S.rk[1].rotation.z = -tune * 4; S.rk[0].rotation.z = -a1 * 2;
    const tv = ss(1.55, 1.95, stop) * (calm ? 1 : .97 + .03 * Math.sin(time * 31)); S.tv.material.color.setScalar(tv * .82); S.tvled.set(tv);
    const r3 = 1 - clamp(Math.abs(stop - 3)); S.reels.forEach((r, n) => r.rotation.z -= dt * k * (n ? 2.1 : 1.5) * r3); S.wave.forEach((b, n) => b.scale.y = .12 + r3 * Math.abs(Math.sin(time * 3.1 * k + n * .9) * Math.sin(time * 1.7 * k + n * .37 + .6)) * 1.05); S.g3.forEach((s, n) => s(.3 + r3 * .35 * Math.abs(Math.sin(time * 4 * k + n + .8)))); S.rec.set(r3 * (Math.sin(time * 4) > -.3 || calm ? 1 : .15)); S.clock(.5 + Math.sin(time * .1) * .4);
    const pr = ss(3.55, 4.02, stop); S.cert.position.y = mix(.55, 3.24, pr); S.clip.constant = -(4 * FL + 1.86); S.rolls.forEach((r, n) => r.rotation.x = pr * (n ? 9 : -9)); S.wheel.rotation.x = 0; S.wheel.children.forEach((c, n) => n && (c.rotation.z = (n - 1) * PI / 3 + pr * 6)); S.cb.forEach((b, n) => b.set(pr > .95 ? (.7 + .3 * Math.sin(time * 5 * k - (n % 6) * .9)) : pr * .4)); S.sign.color.setScalar(mix(.12, 1.25, ss(.7, 1, pr)));
    lamps.forEach((l, n) => { l.rotation.z = Math.sin(time * .8 + n * 1.7) * .018 * k; l.rotation.x = Math.sin(time * .63 + n) * .014 * k; });
    if (out > 0) { const p = S.flag.geometry.attributes.position; for (let n = 0; n < p.count; n++) { const x = p.getX(n) + 2.1; p.setZ(n, Math.sin(x * 1.9 - time * 4 * k) * .13 * x * .5); } p.needsUpdate = true; S.flag.geometry.computeVertexNormals(); }
    comp.render();
  }
  // compile shaders and upload textures in small steps so nothing stalls while scrolling
  const maps = new Set(); scene.traverse(o => { const q = o.material; if (q) for (const k of ['map', 'emissiveMap', 'bumpMap', 'roughnessMap']) q[k]?.image && maps.add(q[k]); });
  let n = 0; for (const t of maps) { renderer.initTexture(t); if (++n % 4 === 0) await pause(); }
  renderer.setRenderTarget(rt); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
  return { render, resize, hitStart, ptr, setDpr: v => { dpr = v; resize(); }, get dpr() { return dpr; }, bloom,
    btnScreen: () => { const v = S.btn.getWorldPosition(new V3()).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; } };
}
