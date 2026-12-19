// Pratbubblor, mellansekvenser och slutscen. Dialogen följer GDD.md ordagrant.
import { W, H, drawSprite, drawVillageBg, drawBasementBg, drawFurnace, drawKid, box, circle, rr } from './assets.js';
import { audio } from './audio.js';
import { isTouch } from './touch.js';
import { comicText, drawCookie, drawGift, shadow, clamp, rand, FONT } from './entities.js';

function wrapLines(c, text, max) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    const next = last ? `${last} ${word}` : word;
    if (c.measureText(next).width > max && last) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

/** Serietidningsbubbla vars svans pekar ner mot (x,y). */
export function drawBubble(c, x, y, name, text, chars = Infinity) {
  c.save();
  c.font = `bold 26px ${FONT}`;
  const lines = wrapLines(c, text, 430);
  const w = Math.max(220, ...lines.map(l => c.measureText(l).width)) + 60;
  const h = lines.length * 34 + 44;
  const bx = clamp(x - w / 2, 20, W - w - 20);
  const by = clamp(y - h - 34, 135, H - h - 90);
  const tx = clamp(x, bx + 40, bx + w - 40);
  c.lineJoin = 'round';
  rr(c, bx, by, w, h, 30);
  c.fillStyle = '#fff'; c.strokeStyle = '#1a1210'; c.lineWidth = 5;
  c.fill(); c.stroke();
  c.beginPath(); c.moveTo(tx - 20, by + h - 3); c.lineTo(clamp(x, tx - 50, tx + 50), by + h + 32); c.lineTo(tx + 20, by + h - 3);
  c.fill(); c.stroke();
  c.fillRect(tx - 18, by + h - 8, 36, 8);
  // namnskylt
  c.font = `bold 18px ${FONT}`;
  const nw = c.measureText(name).width + 24;
  const color = name.startsWith('Tomten') ? '#c01f2f' : name.startsWith('Bagar') ? '#6a2a8a' : '#2f7d32';
  box(c, bx + 18, by - 16, nw, 30, 14, color, '#1a1210');
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(name, bx + 18 + nw / 2, by);
  c.font = `bold 26px ${FONT}`;
  c.fillStyle = '#1a1210';
  let left = chars;
  lines.forEach((l, i) => {
    if (left > 0) {
      const full = c.measureText(l).width;
      c.textAlign = 'left';
      c.fillText(l.slice(0, left), bx + w / 2 - full / 2, by + 39 + i * 34);
    }
    left -= l.length + 1;
  });
  c.restore();
}

/** Skrivmaskinsdialog: Space/Enter fyller i raden, sedan nästa. */
export class Dialog {
  constructor(lines) { this.lines = lines; this.i = 0; this.chars = 0; this.age = 0; }
  get done() { return this.i >= this.lines.length; }
  get line() { return this.lines[this.i]; }
  update(dt, input) {
    if (this.done) return;
    this.age += dt;
    const len = this.line.text.length;
    const before = Math.floor(this.chars);
    this.chars = Math.min(len, this.chars + dt * 45);
    if (Math.floor(this.chars) !== before && Math.floor(this.chars) % 3 === 0) audio.sfx('blip');
    if (input.hit('confirm') && this.age > .15) {
      if (this.chars < len) this.chars = len;
      else { this.i++; this.chars = 0; this.age = 0; }
    }
  }
  draw(c, positions) {
    if (this.done) return;
    const { who, name, text } = this.line;
    const [x, y] = positions[who];
    drawBubble(c, x, y, name, text, Math.floor(this.chars));
    if (this.chars >= text.length) comicText(c, isTouch ? 'TRYCK ▶' : 'SPACE / ENTER ▶', W - 140, H - 32, 20, '#fff');
  }
}

const TRAP_LINES = [
  { who: 'z1', name: 'Zombie-barn 1', text: 'Höhö... han gick på den gamla gift-pepparkakan igen. Vilken godtrogen tjockis.' },
  { who: 'z2', name: 'Zombie-barn 2', text: 'Sssch! Ta tag i stövlarna. Om vi släpar ner honom till källaren och gör honom till zombie...' },
  { who: 'z1', name: 'Zombie-barn 1', text: '...så får VI alla julklappar i hela världen! Och inga mer tråkiga mjuka paket!' },
  { who: 'z2', name: 'Zombie-barn 2', text: 'Kom då, lilla tomten... dags att bli en av oss. Brains... och pepparkakor!' }
];

// Innan fällan: barnen bjuder, tomten säger ja och äter.
const OFFER_LINES = [
  { who: 'k1', name: 'Snällt barn?', text: 'Tomten! Vi har bakat en pepparkaka, bara till dig!' },
  { who: 'k2', name: 'Snällt barn?', text: 'Den är alldeles extra... speciell. Vill du smaka?' },
  { who: 'santa', name: 'Tomten', text: 'Ho ho! JA TACK! En pepparkaka säger jag aldrig nej till!' },
  { who: 'santa', name: 'Tomten', text: 'Mmm, knaprig! Men... varför smakar den så... GRÖNT?' }
];
const BITES = [.9, 1.5, 2.1];
const KID_X = [720, 870];

export class TrapScene {
  constructor(game) {
    this.game = game; this.t = 0; this.out = 0;
    this.stage = 'offer'; this.eat = 0; this.clock = 0;
    this.offer = new Dialog(OFFER_LINES);
    this.dialog = new Dialog(TRAP_LINES);
  }
  update(dt, input) {
    this.clock += dt;
    if (input.hit('skip')) return this.game.change('CUTSCENE_WAKEUP');
    if (this.stage === 'offer') return this.updateOffer(dt, input);
    const before = this.t;
    this.t += dt;
    if (before < .9 && this.t >= .9) audio.play('drone');
    if (before < 1.3 && this.t >= 1.3) { this.game.fx.shake(14); audio.sfx('slam'); this.game.fx.burst(520, 600, 'snow', 40); }
    if (before < 1.6 && this.t >= 1.6) for (const x of KID_X) this.game.fx.burst(x, 520, 'slime', 26);
    if (this.t > 3.2 && !this.dialog.done) this.dialog.update(dt, input);
    if (this.dialog.done) this.out += dt;
    if (this.out > 2.4) this.game.change('CUTSCENE_WAKEUP');
  }
  updateOffer(dt, input) {
    const { fx } = this.game;
    // efter tomtens "ja tack": kakan tas emot och äts i tre tuggor
    if (this.offer.i === 3 && this.eat < 2.7) {
      const before = this.eat;
      this.eat += dt;
      BITES.forEach((at, i) => {
        if (before < at && this.eat >= at) {
          audio.sfx('cookie'); fx.shake(4); fx.burst(525, 468, 'crumb', 12, .5);
          fx.text(560 + i * 60, 420 - i * 65, 'KNAPRS!', '#ffd34d', 34 + i * 6);
        }
      });
      return;
    }
    this.offer.update(dt, input);
    if (this.offer.done) {
      this.stage = 'trap';
      audio.play(null); audio.sfx('scratch'); fx.shake(16); fx.flash = .6;
    }
  }
  drawOffer(c) {
    const e = this.eat, eating = this.offer.i === 3 && e < 2.7;
    drawVillageBg(c, 300, this.clock, 0);
    KID_X.forEach((x, v) => {
      shadow(c, x, 605, 42);
      c.save(); c.translate(x, 603); c.scale(1.15, 1.15); drawKid(c, { variant: v, t: this.clock + v }, false); c.restore();
    });
    const chew = e >= BITES[0] && eating;
    shadow(c, 500, 605, 60);
    drawSprite(c, 'santa_l1_walk', 500, 600, { facing: 1, sy: 1 + (chew ? Math.sin(e * 22) * .025 : 0), sx: 1 - (chew ? Math.sin(e * 22) * .02 : 0) });
    // kakan: i barnets hand -> till tomtens mun -> mindre för varje tugga
    const p = this.offer.i < 3 ? 0 : clamp(e / .7, 0, 1);
    const bites = BITES.filter(at => e >= at).length;
    if (bites < 3) {
      const x = 668 - p * 143, y = 535 - p * 67 - Math.sin(p * Math.PI) * 70 + (p ? 0 : Math.sin(this.clock * 3) * 4);
      drawCookie(c, x, y, [32, 25, 17][bites], false);
    }
    if (this.offer.i === 3 && !eating) for (let i = 0; i < 6; i++) {
      const q = (this.clock * .8 + i / 6) % 1;
      circle(c, 500 + Math.sin(q * 8 + i) * 45, 470 - q * 90, 9 * (1 - q) + 2, `rgba(125,255,74,${.75 * (1 - q)})`);
    }
    if (!eating) this.offer.draw(c, { santa: [515, 390], k1: [KID_X[0], 385], k2: [KID_X[1], 385] });
  }
  draw(c) {
    if (this.stage === 'offer') return this.drawOffer(c);
    const t = this.t, night = clamp(t / 1.8, 0, 1), drag = this.out * 260;
    drawVillageBg(c, 300, t, night);
    // tomten svajar, faller och ligger avsvimmad
    const fall = clamp((t - .6) / .7, 0, 1);
    shadow(c, 450 + drag, 605, 60 + fall * 60);
    if (fall < 1) {
      drawSprite(c, 'santa_l1_walk', 500 - fall * 50, 600, { facing: 1, pivot: 60, rot: fall * fall * 1.25 + (t < .6 ? Math.sin(t * 20) * .1 : 0) });
    } else {
      drawSprite(c, 'santa_l1_fainted', 450 + drag, 606, { facing: 1, sy: 1 + Math.sin(t * 2.5) * .015 });
    }
    drawCookie(c, 640, 592, 24, true, 1.3);
    for (let i = 0; i < 5; i++) {
      const p = (t * .5 + i / 5) % 1;
      circle(c, 640 + Math.sin(p * 9 + i) * 14, 580 - p * 90, 8 * (1 - p), `rgba(125,255,74,${.6 * (1 - p)})`);
    }
    // barnen står kvar och visar sitt rätta jag
    const walk = clamp((t - 1.8) / 1.4, 0, 1);
    const zx1 = KID_X[0] - walk * 15 + drag, zx2 = KID_X[1] - walk * 40 + drag;
    const face = this.out > 0 ? 1 : -1;
    const wob = walk < 1 || this.out > 0 ? .1 : .03;
    for (const [x, v, ph] of [[zx1, 0, 0], [zx2, 1, 2]]) {
      shadow(c, x, 605, 42);
      if (t < 1.6) {
        c.save(); c.translate(x, 603); c.scale(1.15, 1.15); drawKid(c, { variant: v, t: t + ph }, false); c.restore();
      } else {
        drawSprite(c, 'zombie_kid_walk', x, 603, { facing: face, variant: v, t: t + ph, scale: 1.15, rot: Math.sin(t * 5 + ph) * wob, filter: v ? 'hue-rotate(300deg)' : undefined });
      }
    }
    this.dialog.draw(c, { z1: [zx1, 410], z2: [zx2, 410] });
    if (this.out > 1) { c.fillStyle = `rgba(0,0,0,${clamp((this.out - 1) / 1.2, 0, 1)})`; c.fillRect(0, 0, W, H); }
  }
}

const WAKE_LINES = [
  { who: 'santa', name: 'Tomten', text: 'Urgh... mitt huvud. Vad var det i den där pepparkakan? Och... var sjutton är jag?' },
  { who: 'z1', name: 'Zombie-barn 1', text: 'Titta! Julgubben vaknade tidigt! Ta honom innan han hinner hem!' },
  { who: 'santa', name: 'Tomten', text: 'Utklädda zombies? På JULAFTON? Vet ni inte vad ni just gjorde?' },
  { who: 'santa', name: 'Tomten', text: 'Ni har precis hamnat överst på min STYGGA lista.' }
];
const TEAR_TIME = 2.4;

export class WakeupScene {
  constructor(game) {
    this.game = game; this.t = 0; this.tear = -1;
    this.dialog = new Dialog(WAKE_LINES);
    audio.play('drone');
  }
  update(dt, input) {
    this.t += dt;
    const { fx } = this.game;
    // efter tredje repliken: jackan slits av
    if (this.dialog.i === 3 && this.tear < TEAR_TIME) {
      if (this.tear < 0) { this.tear = 0; audio.play(null); }
      const before = this.tear;
      this.tear += dt;
      for (const at of [.3, .6, .9]) {
        if (before < at && this.tear >= at) { audio.sfx('tear'); fx.shake(10); fx.burst(520, 480, 'cloth', 18); }
      }
      if (before < 1.2 && this.tear >= 1.2) {
        fx.flash = 1; fx.shake(26); fx.burst(520, 500, 'cloth', 70, 1.6); fx.burst(520, 500, 'spark', 30);
        audio.sfx('tear'); audio.sfx('slam'); audio.play('metal');
      }
      if (before < 1.8 && this.tear >= 1.8) { audio.sfx('whack'); fx.shake(12); fx.text(620, 360, 'KLONK!', '#fff', 40); }
    } else if (this.t > 1.8 && !this.dialog.done) {
      this.dialog.update(dt, input);
    }
    if (this.dialog.done || input.hit('skip')) this.game.change('LEVEL_2');
  }
  draw(c) {
    const t = this.t;
    drawBasementBg(c, 0, t);
    const rise = clamp((t - .8) / .9, 0, 1);
    const tear = this.tear;
    const torn = tear >= 1.2;
    const shakeX = tear >= 0 && tear < 1.2 ? rand(-5, 5) : 0;
    shadow(c, 520, 635, 80);
    if (tear < .3) {
      drawSprite(c, 'santa_l1_walk', 520 + shakeX, 630, { facing: 1, scale: 1.15, pivot: 60, rot: -(1 - rise) * 1.3 });
    } else if (tear < 1.8) {
      const pop = torn ? Math.max(0, 1 - (tear - 1.2) * 4) : 0;
      drawSprite(c, 'santa_l2_shirtrip', 520 + shakeX, 630, { facing: 1, scale: 1.2, sx: 1 + pop * .25, sy: 1 + pop * .18 });
    } else {
      drawSprite(c, 'santa_l2_idle', 520, 630, { facing: 1, scale: 1.2, sy: 1 + Math.sin(t * 4) * .012 });
    }
    const enter = clamp((t - 2) / 1.5, 0, 1);
    const scared = torn ? 50 : 0;
    const zx = 1380 - (this.dialog.i >= 1 ? enter : 0) * 470 + scared;
    for (let i = 0; i < 3; i++) {
      shadow(c, zx + i * 110, 632, 42);
      drawSprite(c, 'zombie_kid_walk', zx + i * 110, 630 - (i % 2) * 8, { facing: -1, variant: i, t: t + i, rot: Math.sin(t * (torn ? 30 : 5) + i) * .06, filter: i === 1 ? 'hue-rotate(300deg)' : undefined });
    }
    this.dialog.draw(c, { santa: [540, torn ? 335 : 375], z1: [zx, 460] });
  }
}

export class VictoryScene {
  constructor(game) {
    this.game = game; this.t = 0; this.stage = 'boom';
    this.dialog = new Dialog([{ who: 'santa', name: 'Tomten', text: 'Om de rört mina renar... då blir det ingen nåd i år.' }]);
    audio.play(null);
  }
  update(dt, input) {
    const before = this.t;
    this.t += dt;
    const { fx } = this.game;
    if (this.stage === 'boom') {
      for (const at of [.2, .8, 1.3, 1.7, 2.2]) {
        if (before < at && this.t >= at) {
          audio.sfx('explosion'); fx.shake(26); fx.flash = .7;
          const x = rand(450, 830), y = rand(250, 480);
          fx.burst(x, y, 'slime', 40, 1.4); fx.burst(x, y, 'spark', 30, 1.4); fx.text(x, y, 'KABOOM!', '#ff9a3a', 56);
        }
      }
      if (this.t > 3.4 || input.hit('skip')) { this.stage = 'night'; this.t = 0; fx.clear(); fx.flash = 1; audio.play('victory'); }
    } else if (this.stage === 'night') {
      if (this.t > 2.6) this.dialog.update(dt, input);
      if (this.dialog.done || input.hit('skip')) { this.stage = 'score'; this.t = 0; }
    } else if (this.t > 1 && input.hit('confirm')) {
      this.game.change('TITLE');
    }
  }
  draw(c) {
    const t = this.t;
    if (this.stage === 'boom') {
      drawBasementBg(c, 0, t);
      drawFurnace(c, 640, 590, t * 3);
      shadow(c, 220, 635, 60);
      drawSprite(c, 'santa_l2_idle', 220, 630, { facing: 1 });
      return;
    }
    this.drawNight(c, this.stage === 'score' ? 10 : t);
    if (this.stage === 'night') this.dialog.draw(c, { santa: [450, 390] });
    else {
      box(c, 340, 120, 600, 420, 24, 'rgba(12,30,28,.92)', '#f1c542', 6);
      comicText(c, 'DU RÄDDADE JULEN!', 640, 185, 48, '#ffd34d');
      comicText(c, '(nästan...)', 640, 232, 26, '#8dff4f');
      const s = this.game.stats;
      [['Poäng', String(this.game.score).padStart(6, '0')], ['Utdelade paket', s.gifts], ['Uppätna pepparkakor', s.cookies], ['Längsta combo', 'x' + s.maxCombo]]
        .forEach(([k, v], i) => {
          comicText(c, k, 420, 300 + i * 46, 28, '#fff', 'left');
          comicText(c, String(v), 860, 300 + i * 46, 30, '#ffd34d', 'right');
        });
      comicText(c, isTouch ? 'Tryck för titelskärmen' : 'Tryck ENTER för titelskärmen', 640, 508, 24, '#fff');
    }
  }
  drawNight(c, t) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#060b1f'); g.addColorStop(1, '#17384a');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) circle(c, (i * 173) % W, (i * 97) % 420, 1 + (i % 3) * .6, `rgba(255,255,255,${.4 + .4 * Math.sin(t * 2 + i)})`);
    // grön rök från Nordpolen
    for (let i = 0; i < 26; i++) {
      const p = (t * .09 + i / 26) % 1;
      circle(c, 960 + Math.sin(p * 8 + i) * 30 + p * 110, 470 - p * 380, 18 + p * 55, `rgba(110,255,90,${.3 * (1 - p)})`);
    }
    c.fillStyle = '#c9dcef';
    c.beginPath(); c.moveTo(0, 520); c.quadraticCurveTo(300, 440, 640, 500); c.quadraticCurveTo(960, 450, 1280, 510); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    box(c, 940, 462, 44, 30, 3, '#2a1c28'); box(c, 952, 440, 8, 24, 2, '#2a1c28');
    comicText(c, 'NORDPOLEN', 962, 510, 18, '#fff');
    drawGift(c, 180, 610, 40, 1);
    const x = 160 + clamp(t / 2.4, 0, 1) * 290;
    shadow(c, x, 620, 60);
    drawSprite(c, 'santa_l2_idle', x, 618 - (t < 2.4 ? Math.abs(Math.sin(t * 9)) * 8 : 0), { facing: 1, scale: 1.1 });
    for (let i = 0; i < 70; i++) circle(c, (i * 211 + t * 20) % W, (i * 131 + t * (40 + i % 30)) % H, 2, 'rgba(255,255,255,.7)');
  }
}
