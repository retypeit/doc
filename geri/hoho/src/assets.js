// Laddar grafik enligt assets/manifest.json. Saknas en fil ritas en Canvas-fallback.
import { makeNiceKids } from './kids.js';

export const W = 1280;
export const H = 720;

// h = höjd på skärmen, ref = motsvarande höjd i 1024-bilden, ax = fötternas mittpunkt (x) i 1024-bilden.
const ART = {
  santa_l1_walk:     { file: 'santa_l1',          h: 195, ref: 940, ax: 560 },
  santa_l1_fainted:  { file: 'santa_l1_fainted',  h: 235, ref: 940, ax: 510 },
  santa_l2_shirtrip: { file: 'santa_l2_shirtrip', h: 215, ref: 865, ax: 500 },
  santa_l2_idle:     { file: 'santa_l2',          h: 210, ref: 835, ax: 500 },
  santa_l2_swing:    { file: 'santa_l2_swing',    h: 210, ref: 840, ax: 420 },
  zombie_kid_walk:   { file: 'zombie_kid',        h: 152, ref: 875, ax: 560, face: 'left' },
  zombie_kid_hit:    { file: 'zombie_kid_hit',    h: 152, ref: 875, ax: 510, face: 'left' },
  boss_idle:         { file: 'boss',              h: 390, ref: 910, ax: 590, face: 'left' },
  boss_slam:         { file: 'boss_slam',         h: 390, ref: 910, ax: 640, face: 'left' },
  boss_stunned:      { file: 'boss_stunned',      h: 390, ref: 910, ax: 620, face: 'left' }
};

const DEFAULT_MANIFEST = {
  backgrounds: { level1: 'assets/sprites/bg_level1.png', level2: 'assets/sprites/bg_level2.png' },
  sprites: Object.fromEntries(Object.entries(ART).map(([key, a]) =>
    [key, { path: `assets/sprites/sprite_${a.file}.png`, defaultFacing: a.face || 'right' }]))
};

let manifest = DEFAULT_MANIFEST;
const images = {};   // originalbilder
const frames = {};   // beskurna och nedskalade sprites

function loadImage(key, path) {
  return new Promise(resolve => {
    const img = new Image();
    const timer = setTimeout(resolve, 20000);
    const done = () => { clearTimeout(timer); resolve(); };
    img.onload = () => { images[key] = img; done(); };
    img.onerror = done;
    img.src = path;
  });
}

// Beskär bort genomskinlig marginal och förankra vid fötternas mitt.
function prepare(key) {
  const img = images[key], art = ART[key];
  if (!img || !art) return;
  const N = 256;
  let x0 = N, y0 = N, x1 = 0, y1 = 0;
  try {
    const probe = document.createElement('canvas');
    probe.width = probe.height = N;
    const p = probe.getContext('2d', { willReadFrequently: true });
    p.drawImage(img, 0, 0, N, N);
    const d = p.getImageData(0, 0, N, N).data;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (d[(y * N + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
      }
    }
  } catch { /* t.ex. file:// */ }
  if (x1 <= x0) { x0 = 0; y0 = 0; x1 = N; y1 = N; }
  const u = 1024 / N, k = art.h / art.ref;          // k = skärmpixlar per 1024-pixel
  const sx = x0 * u, sy = y0 * u, sw = (x1 - x0) * u, sh = (y1 - y0) * u;
  const px = img.width / 1024, py = img.height / 1024;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(sw * k * 2); cv.height = Math.ceil(sh * k * 2);
  const c = cv.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, sx * px, sy * py, sw * px, sh * py, 0, 0, cv.width, cv.height);
  frames[key] = { cv, x: (sx - art.ax) * k, y: -sh * k, w: sw * k, h: sh * k };
}

// bg_level1 har målade plattformar, stege och studsmatta som liknar riktiga. De målas över
// med intilliggande bakgrund. Koordinater i bildens 1344x756: [x, y, bredd, höjd, källaX, speglad].
// Ordningen spelar roll: stegen hämtar pixlar från ytor som redan är rensade.
const RETOUCH = [
  [0, 150, 190, 132, 190, true],      // plattform och polkagris uppe till vänster
  [1030, 150, 314, 132, 232, false],  // uppe till höger
  [430, 324, 178, 66, 612, false],    // vänstra mittplattformen
  [734, 228, 314, 90, 240, false],    // de två övre mittplattformarna och stegens topp
  [854, 318, 196, 166, 556, false],   // stegen och nedre polkagrisplattformen
  [936, 484, 66, 114, 770, false],    // stegens fot
  [344, 532, 106, 106, 512, false]    // studsmattan
];

function retouch(img) {
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const c = cv.getContext('2d');
  c.drawImage(img, 0, 0);
  const k = img.width / 1344, F = 7;
  for (const [x, y, w, h, from, mirror] of RETOUCH) {
    const pw = w + F * 2, ph = h + F * 2;
    const patch = document.createElement('canvas');
    patch.width = pw; patch.height = ph;
    const p = patch.getContext('2d');
    if (mirror) { p.translate(pw, 0); p.scale(-1, 1); }
    p.drawImage(cv, (from - F) * k, (y - F) * k, pw * k, ph * k, 0, 0, pw, ph);
    p.setTransform(1, 0, 0, 1, 0, 0);
    // mjuka kanter
    p.globalCompositeOperation = 'destination-in';
    for (const [gx, gy, len] of [[pw, 0, pw], [0, ph, ph]]) {
      const g = p.createLinearGradient(0, 0, gx, gy), e = F * 2 / len;
      g.addColorStop(0, 'transparent'); g.addColorStop(e, '#000'); g.addColorStop(1 - e, '#000'); g.addColorStop(1, 'transparent');
      p.fillStyle = g; p.fillRect(0, 0, pw, ph);
    }
    c.drawImage(patch, (x - F) * k, (y - F) * k, pw * k, ph * k);
  }
  return cv;
}

export async function loadAssets(onProgress = () => {}) {
  try {
    const res = await fetch('assets/manifest.json');
    if (res.ok) manifest = await res.json();
  } catch { /* använd standardmanifestet */ }
  const list = [
    ...Object.entries(manifest.backgrounds || {}).map(([k, p]) => ['bg_' + k, p]),
    ...Object.entries(manifest.sprites || {}).map(([k, s]) => [k, s.path])
  ];
  let done = 0;
  onProgress(0);
  await Promise.all(list.map(async ([key, path]) => {
    await loadImage(key, path);
    prepare(key);
    if (key === 'bg_level1' && images[key]) images[key] = retouch(images[key]);
    onProgress(++done / list.length);
  }));
  for (const [name, canvas] of Object.entries(makeNiceKids(images))) {
    const key = 'nice_' + name, source = name.startsWith('happy') ? 'zombie_kid_hit' : 'zombie_kid_walk';
    ART[key] = ART[source];
    images[key] = canvas;
    prepare(key);
    delete images[key];
  }
}

/** Ritar huvudet ur en sprite (för HUD:en). Returnerar false om bilden saknas. */
export function drawHead(c, key, x, y, size) {
  const img = images[key];
  if (!img) return false;
  const [sx, sy, s] = key === 'santa_l2_idle' ? [420, 110, 340] : [380, 50, 430];
  const p = img.width / 1024;
  c.drawImage(img, sx * p, sy * p, s * p, s * p, x - size / 2, y - size / 2, size, size);
  return true;
}

// ---------- små ritverktyg ----------
export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
export function circle(c, x, y, r, fill, stroke, lw = 3) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
export function box(c, x, y, w, h, r, fill, stroke = '#2b1a14', lw = 3) {
  rr(c, x, y, w, h, r);
  c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function poly(c, pts, fill, stroke = '#2b1a14', lw = 3) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); }
}
function limb(c, x1, y1, x2, y2, w, color) {
  c.lineCap = 'round';
  c.strokeStyle = '#2b1a14'; c.lineWidth = w + 6;
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  c.strokeStyle = color; c.lineWidth = w;
  c.stroke();
}

export function drawBat(c, x, y, angle, len = 100) {
  c.save(); c.translate(x, y); c.rotate(angle);
  poly(c, [[-4, -5], [len * .45, -7], [len, -14], [len + 8, 0], [len, 14], [len * .45, 7], [-4, 5]], '#c98a45');
  circle(c, -6, 0, 8, '#8a5a2b', '#2b1a14');
  c.restore();
}

// ---------- fallbackfigurer (origo = fötterna) ----------
export function drawSantaHead(c, x, y, r, angry = false) {
  c.save(); c.translate(x, y);
  circle(c, 0, 0, r, '#f4c29a', '#2b1a14');
  // skägg
  c.beginPath();
  c.moveTo(-r, 0);
  c.quadraticCurveTo(-r * 1.3, r * 1.5, 0, r * 1.8);
  c.quadraticCurveTo(r * 1.3, r * 1.5, r, 0);
  c.quadraticCurveTo(0, r * .9, -r, 0);
  c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#2b1a14'; c.lineWidth = 3; c.stroke();
  circle(c, -r * .25, r * .45, r * .3, '#fff'); circle(c, r * .45, r * .45, r * .3, '#fff');
  circle(c, r * .15, r * .22, r * .22, '#e8857a', '#2b1a14', 2);
  circle(c, -r * .2, -r * .1, r * .09, '#222'); circle(c, r * .45, -r * .1, r * .09, '#222');
  if (angry) {
    c.strokeStyle = '#eee'; c.lineWidth = r * .18; c.beginPath();
    c.moveTo(-r * .5, -r * .45); c.lineTo(r * .02, -r * .22);
    c.moveTo(r * .25, -r * .22); c.lineTo(r * .72, -r * .45); c.stroke();
  }
  poly(c, [[-r, -r * .45], [-r * .5, -r * 1.55], [r * .4, -r * 1.5], [-r * 1.5, -r * .9], [r, -r * .5]], '#d6202f');
  box(c, -r * 1.08, -r * .75, r * 2.16, r * .38, r * .18, '#fff');
  circle(c, -r * 1.5, -r * .85, r * .28, '#fff', '#2b1a14');
  c.restore();
}

function santaL1(c) {
  // säck
  c.beginPath(); c.ellipse(-48, -100, 40, 48, -.3, 0, Math.PI * 2);
  c.fillStyle = '#9a6a3a'; c.fill(); c.strokeStyle = '#2b1a14'; c.lineWidth = 3; c.stroke();
  box(c, -70, -160, 22, 20, 3, '#3fae6a'); box(c, -48, -158, 18, 18, 3, '#e8b13a');
  box(c, -36, -28, 30, 28, 8, '#222'); box(c, 6, -28, 34, 28, 8, '#222');
  box(c, -34, -55, 28, 32, 6, '#b3162a'); box(c, 6, -55, 28, 32, 6, '#b3162a');
  box(c, -46, -128, 92, 82, 36, '#d6202f');
  box(c, -8, -128, 16, 80, 4, '#fff');
  box(c, -46, -80, 92, 16, 4, '#222'); box(c, -12, -83, 24, 22, 4, '#f1c542');
  limb(c, 24, -108, 54, -84, 20, '#d6202f'); circle(c, 58, -82, 12, '#2f7d4f', '#2b1a14');
  limb(c, -26, -110, -46, -122, 20, '#d6202f');
  drawSantaHead(c, 8, -146, 27);
}

function santaL2(c, o) {
  box(c, -44, -30, 36, 30, 8, '#1d1d1d'); box(c, 14, -30, 38, 30, 8, '#1d1d1d');
  limb(c, -12, -70, -28, -30, 28, '#b3162a'); limb(c, 12, -70, 32, -30, 28, '#b3162a');
  box(c, -40, -44, 30, 14, 6, '#fff'); box(c, 16, -44, 30, 14, 6, '#fff');
  // bar, muskulös överkropp
  poly(c, [[-56, -142], [-20, -156], [28, -156], [60, -140], [34, -74], [-32, -74]], '#e9ae84');
  c.strokeStyle = '#a8694a'; c.lineWidth = 3; c.beginPath();
  c.arc(-18, -128, 20, .1, 2.6); c.moveTo(38, -122); c.arc(20, -128, 20, .5, 3);
  c.moveTo(2, -112); c.lineTo(2, -82); c.stroke();
  // tatueringar
  c.strokeStyle = '#3d6b62'; c.lineWidth = 4; c.beginPath();
  c.moveTo(-36, -108); c.lineTo(-36, -124); c.arc(-31, -124, 5, Math.PI, 0);
  c.moveTo(24, -104); c.lineTo(40, -116); c.moveTo(28, -117); c.lineTo(36, -103); c.stroke();
  box(c, -36, -82, 74, 18, 4, '#222'); box(c, -10, -85, 22, 22, 4, '#f1c542');
  const hasBat = o.bat !== false;
  const swing = o.swing; // 0..1 eller undefined
  const hx = swing === undefined ? 26 : 20 + Math.sin(swing * Math.PI) * 46;
  const hy = swing === undefined ? -102 : -110 + swing * 20;
  if (hasBat) drawBat(c, hx, hy, swing === undefined ? -2.15 : -2.6 + swing * 3.4, 105);
  limb(c, -46, -136, -36, -94, 24, '#e9ae84'); limb(c, -36, -94, hx - 6, hy + 4, 20, '#e9ae84');
  limb(c, 48, -136, 56, -104, 24, '#e9ae84'); limb(c, 56, -104, hx + 8, hy - 2, 20, '#e9ae84');
  circle(c, hx, hy, 13, '#e9ae84', '#2b1a14');
  drawSantaHead(c, 6, -172, 27, true);
}

const KID_STYLES = [
  ['#d96a95', '#e879a6', '#4a3b5c'], ['#2f8f83', '#3aa18f', '#3c4a66'],
  ['#8a6a3a', '#b8323f', '#2f3f5f'], ['#7a58a8', '#e2b23c', '#3b3b3b']
];
export function drawKid(c, o, zombie) {
  const f = !zombie && frames[`nice_${o.happy ? 'happy' : 'stand'}_${(o.variant || 0) % 4}`];
  if (f) {
    c.save();
    c.scale(1, 1 + Math.sin((o.t || 0) * 5) * .015);
    c.drawImage(f.cv, f.x, f.y, f.w, f.h);
    c.restore();
    return;
  }
  const [coat, hat, legs] = KID_STYLES[(o.variant || 0) % KID_STYLES.length];
  const skin = zombie ? '#8fb56a' : '#f4c29a';
  const wob = o.t ? Math.sin(o.t * 6) * 4 : 0;
  box(c, -24, -16, 22, 16, 6, '#4a2c1c'); box(c, 4, -16, 22, 16, 6, '#4a2c1c');
  box(c, -20, -38, 17, 26, 4, legs); box(c, 4, -38, 17, 26, 4, legs);
  box(c, -28, -88, 56, 56, 18, coat);
  box(c, -24, -92, 48, 14, 6, zombie ? '#3e7d4a' : '#e8485a');
  if (zombie) {
    // armarna rakt fram (vänster = framåt)
    limb(c, -14, -76, -52, -74 + wob, 13, coat); circle(c, -58, -74 + wob, 9, skin, '#2b1a14');
    limb(c, 12, -68, -34, -58 - wob, 13, coat); circle(c, -40, -58 - wob, 9, skin, '#2b1a14');
  } else {
    limb(c, -22, -74, -40, -96 + wob * 2, 13, coat); circle(c, -42, -100 + wob * 2, 9, skin, '#2b1a14');
    limb(c, 22, -74, 34, -52, 13, coat); circle(c, 36, -48, 9, skin, '#2b1a14');
  }
  circle(c, 0, -116, 32, skin, '#2b1a14');
  if (zombie) {
    circle(c, -16, -118, 9, '#f6f3a0', '#2b1a14', 2); circle(c, 10, -118, 8, '#f6f3a0', '#2b1a14', 2);
    circle(c, -17, -118, 2.5, '#222'); circle(c, 9, -117, 2.5, '#222');
    box(c, -20, -104, 28, 13, 6, '#3a1620');
    poly(c, [[-14, -103], [-9, -96], [-5, -103]], '#eee', null); poly(c, [[0, -103], [4, -97], [8, -103]], '#eee', null);
  } else {
    circle(c, -14, -118, 4, '#222'); circle(c, 8, -118, 4, '#222');
    c.strokeStyle = '#8a2b2b'; c.lineWidth = 3; c.beginPath(); c.arc(-4, -108, 10, .2, 2.9); c.stroke();
    circle(c, -22, -106, 5, 'rgba(230,90,90,.5)'); circle(c, 18, -106, 5, 'rgba(230,90,90,.5)');
  }
  c.beginPath(); c.arc(0, -126, 32, Math.PI, 0); c.closePath();
  c.fillStyle = hat; c.fill(); c.strokeStyle = '#2b1a14'; c.lineWidth = 3; c.stroke();
  box(c, -34, -132, 68, 11, 5, '#eee');
  circle(c, 0, -160, 10, '#fff', '#2b1a14');
}

function boss(c, o) {
  const skin = '#86a85f';
  box(c, -90, -30, 70, 30, 14, skin); box(c, 20, -30, 70, 30, 14, skin);
  limb(c, -34, -120, -58, -36, 52, '#a62833'); limb(c, 34, -120, 56, -36, 52, '#2f6b45');
  poly(c, [[-100, -250], [-44, -282], [52, -282], [106, -244], [64, -106], [-62, -106]], '#a62833', '#2b1a14', 4);
  c.fillStyle = '#2f6b45'; c.fillRect(-78, -222, 156, 26); c.fillRect(-64, -164, 128, 22);
  c.fillStyle = '#fff'; c.font = '22px sans-serif'; c.textAlign = 'center';
  c.fillText('❄  ❄  ❄  ❄', 0, -201);
  circle(c, 30, -132, 16, skin, '#2b1a14');
  // kavel
  const a = o.arm ?? -1.0; // rotationsvinkel för kaveln
  const hx = -70, hy = -180;
  c.save(); c.translate(hx, hy); c.rotate(a);
  box(c, -175, -30, 135, 60, 22, '#b77a3e', '#2b1a14', 4);
  box(c, -40, -9, 70, 18, 8, '#8a5a2b'); box(c, -200, -9, 28, 18, 8, '#8a5a2b');
  for (let i = 0; i < 5; i++) {
    const x = -162 + i * 27;
    poly(c, [[x - 7, -28], [x, -48], [x + 7, -28]], '#c9ced6');
    poly(c, [[x - 7, 28], [x, 48], [x + 7, 28]], '#c9ced6');
  }
  c.restore();
  limb(c, -86, -244, hx, hy, 42, skin); limb(c, 88, -240, hx + 36, hy + 6, 40, skin);
  circle(c, hx, hy, 24, skin, '#2b1a14');
  circle(c, -8, -306, 52, skin, '#2b1a14', 4);
  circle(c, -34, -316, 13, '#d8ff6a', '#2b1a14'); circle(c, 8, -318, 11, '#d8ff6a', '#2b1a14');
  box(c, -52, -292, 68, 32, 12, '#31111a');
  for (let i = 0; i < 5; i++) poly(c, [[-46 + i * 13, -291], [-40 + i * 13, -279], [-34 + i * 13, -291]], '#e8e4c8', null);
  c.beginPath(); c.arc(-4, -334, 46, Math.PI, 0); c.closePath(); c.fillStyle = '#e9e4da'; c.fill(); c.stroke();
  box(c, -54, -342, 100, 16, 7, '#2f6b45');
  circle(c, -4, -386, 14, '#fff', '#2b1a14');
}

const zombieShape = (c, o) => drawKid(c, o, true);
const FALLBACK = {
  santa_l1_walk: santaL1,
  santa_l1_fainted: c => { c.translate(-90, -34); c.rotate(Math.PI / 2); santaL1(c); },
  santa_l2_shirtrip: santaL1,
  santa_l2_idle: santaL2,
  santa_l2_swing: (c, o) => santaL2(c, { ...o, swing: o.swing ?? .6 }),
  zombie_kid_walk: zombieShape,
  zombie_kid_hit: zombieShape,
  boss_idle: boss,
  boss_slam: (c, o) => boss(c, { ...o, arm: o.arm ?? -.95 }),
  boss_stunned: boss
};

const HAS_FILTER = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
const TINTS = { 'brightness': 'rgba(255,255,255,.8)', 'hue-rotate(260deg)': 'rgba(255,80,190,.4)', 'hue-rotate(60deg)': 'rgba(40,190,220,.3)', 'hue-rotate(300deg)': 'rgba(255,110,170,.3)', 'sepia': 'rgba(230,30,20,.4)' };
let tintCanvas;
function paint(c, key, o) {
  const f = frames[key];
  if (f) c.drawImage(f.cv, f.x, f.y, f.w, f.h);
  else FALLBACK[key](c, o);
}
function tinted(key, o, color) {
  tintCanvas ||= document.createElement('canvas');
  tintCanvas.width = 900; tintCanvas.height = 640;
  const t = tintCanvas.getContext('2d');
  t.translate(450, 560);
  paint(t, key, o);
  t.globalCompositeOperation = 'source-atop';
  t.fillStyle = color;
  t.fillRect(-450, -560, 900, 640);
  return tintCanvas;
}

/**
 * Ritar en sprite med fötterna i (x,y).
 * o: {facing:1|-1, sx, sy, rot, pivot, alpha, scale, filter, swing, arm, bat, variant, t}
 */
export function drawSprite(c, key, x, y, o = {}) {
  const info = manifest.sprites?.[key] || DEFAULT_MANIFEST.sprites[key];
  const def = info.defaultFacing === 'left' ? -1 : 1;
  const flip = (o.facing ?? def) * def;
  const scale = o.scale ?? 1;
  c.save();
  c.translate(x, y);
  if (o.rot) {
    const p = o.pivot || 0;       // rotera kring en punkt ovanför fötterna
    c.translate(0, -p); c.rotate(o.rot); c.translate(0, p);
  }
  c.scale(flip * (o.sx ?? 1) * scale, (o.sy ?? 1) * scale);
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  const tint = !HAS_FILTER && o.filter && Object.entries(TINTS).find(([k]) => o.filter.startsWith(k));
  if (tint) c.drawImage(tinted(key, o, tint[1]), -450, -560);
  else {
    if (o.filter && HAS_FILTER) c.filter = o.filter;
    paint(c, key, o);
  }
  c.restore();
}

export const hasImage = key => !!frames[key];

// ---------- bakgrunder ----------
function tiledImage(c, img, camX, parallax) {
  const w = img.width * H / img.height;
  const off = camX * parallax;
  for (let i = Math.floor(off / w); i * w - off < W; i++) {
    c.save();
    c.translate(i * w - off, 0);
    if (i % 2) { c.translate(w, 0); c.scale(-1, 1); } // spegla varannan för att dölja skarven
    c.drawImage(img, 0, 0, w + 1, H);
    c.restore();
  }
}
const wrap = (v, m) => ((v % m) + m) % m;

function pine(c, x, y, s, night) {
  for (let i = 0; i < 3; i++) {
    const yy = y - i * 34 * s, w = (62 - i * 14) * s;
    poly(c, [[x - w, yy], [x, yy - 62 * s], [x + w, yy]], night ? '#1d4238' : '#3f8c5a', null);
    poly(c, [[x - w * .35, yy - 40 * s], [x, yy - 62 * s], [x + w * .35, yy - 40 * s]], night ? '#8fb3b0' : '#fff', null);
  }
  circle(c, x, y - 134 * s, 7 * s, '#ffd34d');
}

function house(c, x, y, night, roofDark) {
  box(c, x, y - 130, 170, 130, 8, night ? '#6b4630' : '#c4813f');
  poly(c, [[x - 22, y - 122], [x + 85, y - 225], [x + 192, y - 122]], night ? '#a9c6c8' : roofDark);
  box(c, x + 126, y - 210, 24, 46, 3, '#8d4f3a');
  box(c, x + 68, y - 72, 38, 72, 18, '#b8323f');
  for (const wx of [18, 124]) {
    box(c, x + wx, y - 90, 30, 32, 5, '#ffe58a', '#fff', 4);
  }
  ['#e8485a', '#3fae6a', '#f1c542', '#4aa3df'].forEach((col, i) => circle(c, x + 30 + i * 37, y - 132, 7, col));
}

export function drawVillageBg(c, camX, t, night = 0) {
  if (images.bg_level1) {
    tiledImage(c, images.bg_level1, camX, .5);
  } else {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#9ed4f5'); g.addColorStop(1, '#fdf1e6');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) {
      const x = wrap(i * 370 - camX * .06 + t * 8, W + 300) - 150, y = 90 + (i % 3) * 45;
      circle(c, x, y, 30, '#fff'); circle(c, x + 34, y - 14, 38, '#fff'); circle(c, x + 74, y, 28, '#fff');
    }
    for (let i = -1; i < 7; i++) {
      const x = i * 320 - wrap(camX * .12, 320);
      poly(c, [[x - 70, 520], [x + 160, 225], [x + 390, 520]], '#aab9e0', null);
      poly(c, [[x + 105, 295], [x + 160, 225], [x + 214, 295], [x + 180, 280], [x + 155, 300], [x + 132, 282]], '#fff', null);
    }
    for (let i = -1; i < 14; i++) pine(c, i * 120 - wrap(camX * .25, 120), 515, .85);
    for (let i = -1; i < 5; i++) {
      const x = i * 420 - wrap(camX * .5, 420);
      house(c, x + 40, 570, false, '#f4f8ff');
      pine(c, x + 320, 575, 1.25);
    }
    c.fillStyle = '#eef6ff'; c.fillRect(0, 560, W, H - 560);
  }
  if (night > 0) {
    c.save();
    c.globalAlpha = night * .78;
    c.fillStyle = '#04261f'; c.fillRect(0, 0, W, H);
    c.globalAlpha = night;
    c.shadowColor = '#b9ff9a'; c.shadowBlur = 60;
    circle(c, 990, 120, 62, '#d8ffc4');
    c.shadowBlur = 0;
    circle(c, 968, 105, 13, '#b5e0a4'); circle(c, 1010, 140, 9, '#b5e0a4');
    c.restore();
  }
}

export function drawBasementBg(c, camX, t, furnace = false) {
  if (images.bg_level2) {
    tiledImage(c, images.bg_level2, camX, .6);
  } else {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#171a1c'); g.addColorStop(.6, '#2c3a33'); g.addColorStop(1, '#1d201e');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let row = 0; row < 13; row++) {
      for (let i = -1; i < 16; i++) {
        const x = i * 96 + (row % 2) * 48 - wrap(camX * .3, 96);
        box(c, x + 2, row * 40 + 2, 92, 36, 3, (i + row) % 3 ? '#34302b' : '#3d352e', null);
      }
    }
    for (let i = -1; i < 4; i++) {
      const x = i * 640 - wrap(camX * .45, 640);
      // valv
      c.strokeStyle = '#5b4436'; c.lineWidth = 46; c.beginPath(); c.arc(x + 320, 360, 290, Math.PI, 0); c.stroke();
      box(c, x, 340, 60, 240, 4, '#4a382e');
      // bur med nalle
      const sway = Math.sin(t + i * 2) * 6;
      c.strokeStyle = '#777f86'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 190, 0); c.lineTo(x + 190 + sway, 150); c.stroke();
      circle(c, x + 190 + sway, 215, 24, '#8a5a32'); circle(c, x + 172 + sway, 194, 10, '#8a5a32'); circle(c, x + 208 + sway, 194, 10, '#8a5a32');
      c.lineWidth = 4;
      for (let b = -50; b <= 50; b += 25) { c.beginPath(); c.moveTo(x + 190 + sway + b, 160); c.lineTo(x + 190 + sway + b, 260); c.stroke(); }
      box(c, x + 132 + sway, 150, 116, 14, 4, '#59626a'); box(c, x + 132 + sway, 258, 116, 14, 4, '#59626a');
      // röd lampa
      c.save(); c.shadowColor = '#ff3a2a'; c.shadowBlur = 25 + Math.sin(t * 4 + i) * 12;
      circle(c, x + 30, 300, 14, '#ff5a45'); c.restore();
      // grönt kar
      box(c, x + 390, 490, 170, 80, 16, '#3a4644');
      c.save(); c.shadowColor = '#7dff4a'; c.shadowBlur = 30;
      box(c, x + 402, 486, 146, 20, 10, '#79e545', null); c.restore();
      for (let b = 0; b < 3; b++) circle(c, x + 420 + b * 50, 486 - wrap(t * 30 + b * 23, 60), 7 - b, 'rgba(140,255,100,.45)');
    }
    // löpande band
    box(c, -10, 555, W + 20, 26, 6, '#23272a');
    for (let i = -1; i < 20; i++) circle(c, i * 72 - wrap(camX * .8 + t * 40, 72), 568, 9, '#6c757d', '#111');
    c.fillStyle = '#35332f'; c.fillRect(0, 581, W, H - 581);
    c.strokeStyle = '#22211e'; c.lineWidth = 3;
    for (let i = -2; i < 14; i++) {
      const x = i * 140 - wrap(camX, 140);
      c.beginPath(); c.moveTo(x + 70, 581); c.lineTo(x, H); c.stroke();
    }
  }
  if (furnace) drawFurnace(c, 640, 590, t);
}

export function drawFurnace(c, x, y, t) {
  box(c, x - 55, 0, 110, 230, 8, '#38261f', '#17100e');
  c.beginPath(); c.arc(x, y - 240, 200, Math.PI, 0); c.lineTo(x + 200, y); c.lineTo(x - 200, y); c.closePath();
  const brick = c.createRadialGradient(x, y - 120, 60, x, y - 180, 300);
  brick.addColorStop(0, '#6f5236'); brick.addColorStop(.55, '#4a2f26'); brick.addColorStop(1, '#241a18');
  c.fillStyle = brick; c.fill(); c.strokeStyle = '#17100e'; c.lineWidth = 6; c.stroke();
  box(c, x - 212, y - 245, 424, 26, 8, '#3a4044', '#17100e');
  c.strokeStyle = 'rgba(30,14,8,.45)'; c.lineWidth = 3;
  for (let row = 0; row < 8; row++) {
    const yy = y - 24 - row * 30;
    c.beginPath(); c.moveTo(x - 196, yy); c.lineTo(x + 196, yy);
    for (let i = -180 + (row % 2) * 30; i < 190; i += 60) { c.moveTo(x + i, yy); c.lineTo(x + i, yy + 30); }
    c.stroke();
  }
  c.save();
  c.beginPath(); c.arc(x, y - 130, 130, Math.PI, 0); c.lineTo(x + 130, y - 40); c.lineTo(x - 130, y - 40); c.closePath();
  c.fillStyle = '#0d1f0a'; c.fill(); c.clip();
  c.shadowColor = '#7dff4a'; c.shadowBlur = 40;
  for (let i = 0; i < 11; i++) {
    const fx = x - 125 + i * 25, h = 80 + Math.sin(t * 9 + i * 1.7) * 30;
    poly(c, [[fx - 24, y - 40], [fx + Math.sin(t * 5 + i) * 10, y - 40 - h], [fx + 24, y - 40]], i % 2 ? '#8dff4f' : '#d5ff6a', null);
  }
  c.restore();
  c.save();
  c.globalCompositeOperation = 'lighter';
  const glow = c.createRadialGradient(x, y - 100, 20, x, y - 100, 330);
  glow.addColorStop(0, `rgba(90,255,60,${.28 + Math.sin(t * 4) * .07})`); glow.addColorStop(1, 'rgba(90,255,60,0)');
  c.fillStyle = glow; c.fillRect(x - 330, y - 430, 660, 520);
  c.restore();
  for (let i = 0; i < 6; i++) {
    const p = (t * .25 + i / 6) % 1;
    circle(c, x + Math.sin(p * 7 + i * 2) * 40, y - 250 - p * 190, 14 + p * 30, `rgba(150,255,120,${.22 * (1 - p)})`);
  }
}
