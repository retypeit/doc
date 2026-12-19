// De snälla barnen skapas ur zombiebarnens teckningar så att stilen blir densamma:
// grön hud färgas om, ansiktet målas om och kläderna får en egen färg per barn.
// Koordinaterna gäller 1024x1024-bilderna. skin: [x, y, rx, ry].
const POSES = {
  stand: {
    source: 'zombie_kid_walk',
    skin: [[512, 325, 135, 130], [645, 345, 48, 55], [272, 512, 80, 62], [418, 565, 82, 72]],
    eyes: [[434, 312, 40], [547, 310, 44]],
    nose: [480, 347], mouth: [488, 395, 54], fixes: [[556, 252, 30, 20], [580, 370, 27, 36]]
  },
  happy: {
    source: 'zombie_kid_hit',
    skin: [[432, 372, 140, 130], [330, 440, 48, 52], [180, 478, 82, 78], [722, 330, 72, 70]],
    eyes: [[408, 368, 46], [509, 331, 40]],
    nose: [476, 374], mouth: [484, 427, 52], fixes: [[379, 316, 30, 22], [390, 436, 34, 30]]
  }
};
const HUES = [0, 155, 200, 85];   // klädernas färgförskjutning per barn
const SKIN = '#f6c6a0', LINE = '#3a2018';

function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function toRgb(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = n => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return [f(0), f(8), f(4)];
}

function recolor(data, pose, hue) {
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue;
    let [h, s, l] = toHsl(data[i], data[i + 1], data[i + 2]);
    if (l < .14) continue;                       // konturer
    const x = (i / 4) % 1024, y = (i / 4 / 1024) | 0;
    const skin = pose.skin.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1);
    if (skin && h > 48 && h < 160) { h = 23; s = .72; l = Math.min(.93, l * .9 + .27); }
    else if (h > 55 && h < 230 && s > .1) { h = (h + hue) % 360; s = Math.min(1, s * 1.45); l = Math.min(.95, l * 1.12); }
    else continue;
    const [r, g, b] = toRgb(h, s, l);
    data[i] = r; data[i + 1] = g; data[i + 2] = b;
  }
}

const oval = (c, x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };

function paintFace(c, pose) {
  c.lineCap = 'round';
  const soft = (x, y, rx, ry, color) => {
    c.save(); c.translate(x, y); c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, .6, 0, 0, 1);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(246,198,160,0)');
    oval(c, 0, 0, 1, 1, g); c.restore();
  };
  for (const [x, y, rx, ry] of pose.fixes) soft(x, y, rx * 1.3, ry * 1.3, SKIN);
  const [mx, my, mw] = pose.mouth;
  soft(mx, my, mw * 1.45, mw * .95, SKIN);
  soft(mx + 24, my + 30, 22, 30, SKIN);
  const [nx, ny] = pose.nose;
  soft(nx, ny, 36, 26, SKIN);
  oval(c, nx, ny, 15, 11, '#eda285');
  for (const [x, y, r] of pose.eyes) {
    soft(x, y, r * 1.5, r * 1.5, SKIN);
    oval(c, x, y, r * .62, r * .72, '#fff');
    c.strokeStyle = LINE; c.lineWidth = 6; c.stroke();
    oval(c, x - r * .12, y + r * .08, r * .36, r * .44, '#5a3420');
    oval(c, x - r * .12, y + r * .1, r * .18, r * .24, '#160a06');
    oval(c, x - r * .24, y - r * .12, r * .13, r * .13, '#fff');
    c.lineWidth = 8; c.beginPath(); c.arc(x, y + r * .1, r * .98, Math.PI * 1.25, Math.PI * 1.75); c.stroke();
    soft(x - r * .45, y + r * 1.15, r * .75, r * .5, 'rgba(236,110,110,.75)');
  }
  // leende
  c.beginPath(); c.moveTo(mx - mw * .75, my - 10);
  c.quadraticCurveTo(mx, my + mw * .95, mx + mw * .75, my - 18);
  c.quadraticCurveTo(mx, my + 8, mx - mw * .75, my - 10);
  c.fillStyle = '#8e2f36'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 6; c.lineJoin = 'round'; c.stroke();
  oval(c, mx, my + mw * .22, mw * .24, mw * .11, '#ee8387');
}

/** Returnerar { stand_0..3, happy_0..3 } som canvasar för de källbilder som finns. */
export function makeNiceKids(images) {
  const out = {};
  for (const [name, pose] of Object.entries(POSES)) {
    const img = images[pose.source];
    if (!img) continue;
    try {
      HUES.forEach((hue, v) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 1024;
        const c = cv.getContext('2d', { willReadFrequently: true });
        c.drawImage(img, 0, 0, 1024, 1024);
        const px = c.getImageData(0, 0, 1024, 1024);
        recolor(px.data, pose, hue);
        c.putImageData(px, 0, 0);
        paintFace(c, pose);
        out[`${name}_${v}`] = cv;
      });
    } catch { /* kan inte läsa pixlar: reservritningen används */ }
  }
  return out;
}
