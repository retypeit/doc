// Spelloop, indata, skärmeffekter och state machine.
import { W, H, loadAssets, drawVillageBg, drawSprite, box } from './assets.js';
import { audio } from './audio.js';
import { Fx, comicText, rand } from './entities.js';
import { TrapScene, WakeupScene, VictoryScene } from './cutscenes.js';
import { Level1, Level2, BossFight } from './levels.js';
import { initTouch, isTouch } from './touch.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// ---------- indata ----------
const KEYS = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['KeyW', 'ArrowUp', 'Space'],
  attack: ['KeyJ', 'KeyZ', 'Mouse0'], special: ['KeyK', 'KeyX'], confirm: ['Space', 'Enter', 'NumpadEnter', 'Mouse0'],
  skip: ['Escape'], pause: ['KeyP'], mute: ['KeyM'], restart: ['KeyR', 'Enter', 'Space', 'Mouse0'], title: ['KeyT', 'Escape']
};
const held = new Set();
const pressed = new Set();
const input = {
  down: a => KEYS[a].some(k => held.has(k)),
  hit: a => KEYS[a].some(k => pressed.has(k))
};
function press(code) { audio.unlock(); if (!held.has(code)) pressed.add(code); held.add(code); }
addEventListener('keydown', e => {
  if (Object.values(KEYS).some(list => list.includes(e.code))) e.preventDefault();
  if (!e.repeat) press(e.code);
});
addEventListener('keyup', e => held.delete(e.code));
const release = code => held.delete(code);
// pekning på spelytan = klick (mus, finger eller penna)
canvas.addEventListener('pointerdown', e => { if (e.button === 0) { e.preventDefault(); canvas.focus(); press('Mouse0'); } });
addEventListener('pointerup', () => release('Mouse0'));
addEventListener('pointercancel', () => release('Mouse0'));
canvas.addEventListener('contextmenu', e => e.preventDefault());
// iOS låser bara upp ljud i vissa händelser
for (const type of ['touchend', 'pointerup', 'click']) addEventListener(type, () => audio.unlock());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) held.clear(); });
const updateTouch = initTouch(press, release);
addEventListener('blur', () => held.clear());

// ---------- spelet ----------
const game = {
  state: 'TITLE', scene: null, fx: new Fx(), score: 0, lives: 2, t: 0, paused: false, seenBossIntro: false,
  stats: { gifts: 0, cookies: 0, maxCombo: 0 },
  checkpoint: null, retryState: 'LEVEL_1',

  change(state) {
    this.state = state;
    this.fx.clear();
    this.paused = false;
    this.t = 0;
    // spara poäng vid banstart så att omstart inte dubbelräknar
    if (['LEVEL_1', 'LEVEL_2', 'BOSS_FIGHT'].includes(state)) this.checkpoint = { score: this.score, stats: { ...this.stats } };
    const make = {
      TITLE: () => { audio.play('village'); return null; },
      LEVEL_1: () => new Level1(this),
      CUTSCENE_TRAP: () => new TrapScene(this),
      CUTSCENE_WAKEUP: () => new WakeupScene(this),
      LEVEL_2: () => new Level2(this),
      BOSS_FIGHT: () => new BossFight(this),
      VICTORY: () => new VictoryScene(this),
      GAME_OVER: () => { audio.play(null); audio.sfx('lose'); return null; }
    };
    this.scene = make[state]();
  },

  newGame() {
    this.score = 0; this.lives = 2; this.seenBossIntro = false;
    this.stats = { gifts: 0, cookies: 0, maxCombo: 0 };
    this.change('LEVEL_1');
  },

  gameOver(from) { this.retryState = from; this.change('GAME_OVER'); },

  retry() {
    this.score = this.checkpoint.score; this.stats = { ...this.checkpoint.stats }; this.lives = 2;
    this.change(this.retryState);
  },

  update(dt) {
    if (input.hit('mute')) audio.toggleMute();
    const playing = ['LEVEL_1', 'LEVEL_2', 'BOSS_FIGHT'].includes(this.state);
    if (playing && input.hit('pause')) this.paused = !this.paused;
    if (this.paused) return;
    // hit-stop: frys spelet några millisekunder vid träff
    if (this.fx.stop > 0) { this.fx.stop -= dt; return true; }
    this.t += dt;
    if (this.state === 'TITLE') {
      if (input.hit('confirm')) { audio.sfx('select'); this.newGame(); }
    } else if (this.state === 'GAME_OVER') {
      if (this.t > .8) {
        if (input.hit('restart')) this.retry();
        else if (input.hit('title')) this.change('TITLE');
      }
    } else this.scene.update(dt, input);
    this.fx.update(dt);
  },

  draw(c) {
    c.save();
    const m = this.paused ? 0 : this.fx.shakeMag;
    if (m > 0) { c.translate(rand(-m, m), rand(-m, m)); c.translate(W / 2, H / 2); c.scale(1 + m / 400, 1 + m / 400); c.translate(-W / 2, -H / 2); }
    if (this.state === 'TITLE') drawTitle(c, this.t);
    else if (this.state === 'GAME_OVER') drawGameOver(c, this);
    else {
      this.scene.draw(c);
      if (!this.scene.drawHud) this.fx.draw(c);
    }
    c.restore();
    this.scene?.drawHud?.(c);
    if (this.fx.flash > 0) { c.fillStyle = `rgba(255,255,255,${this.fx.flash * .8})`; c.fillRect(0, 0, W, H); }
    if (!isTouch && this.state.startsWith('CUTSCENE')) comicText(c, 'ESC: hoppa över', 100, H - 26, 18, '#cfd8dc');
    if (this.paused) {
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, 0, W, H);
      comicText(c, 'PAUS', 640, 330, 80, '#ffd34d');
      comicText(c, isTouch ? 'Tryck II för att fortsätta' : 'P: fortsätt   M: ljud av/på', 640, 410, 28, '#fff');
    }
  }
};

function drawTitle(c, t) {
  drawVillageBg(c, t * 60, t, .55 + Math.sin(t * .6) * .45);
  for (let i = 0; i < 100; i++) {
    c.fillStyle = 'rgba(255,255,255,.8)';
    c.beginPath(); c.arc((i * 167 + Math.sin(t + i) * 30) % W, (i * 89 + t * (35 + i % 40)) % H, 1 + i % 3, 0, 7); c.fill();
  }
  drawSprite(c, 'santa_l1_walk', 180, 650, { facing: 1, scale: 1.5, sy: 1 + Math.sin(t * 3) * .02 });
  drawSprite(c, 'santa_l2_idle', 1085, 650, { facing: -1, scale: 1.45, sy: 1 + Math.sin(t * 3 + 2) * .02 });
  c.save(); c.translate(640, 165 + Math.sin(t * 2) * 6); c.rotate(-.04);
  c.shadowColor = '#000'; c.shadowBlur = 30;
  comicText(c, 'HO HO', 0, -55, 110, '#fff', 'center', '#8d1426');
  comicText(c, 'HELL', 0, 65, 150, '#8dff4f', 'center', '#10240c');
  c.restore();
  box(c, 345, 345, 590, 220, 18, 'rgba(14,20,34,.82)', '#f4d9a0', 4);
  (isTouch
    ? [['◀  ▶', 'Rörelse'], ['HOPP', 'Hoppa'], ['PAKET / SLÅ', 'Ge paket / Slå'], ['RAGE', 'HO-HO-HOMERUN (full RAGE)'], ['II', 'Paus']]
    : [['A / D  ·  ← →', 'Rörelse'], ['W  ·  ↑  ·  SPACE', 'Hoppa'], ['J  ·  Z  ·  Klick', 'Ge paket / Slå'], ['K  ·  X', 'HO-HO-HOMERUN (full RAGE)'], ['P  /  M', 'Paus / Ljud']])
    .forEach(([k, v], i) => {
      comicText(c, k, 375, 376 + i * 39, 23, '#ffd34d', 'left');
      comicText(c, v, 600, 376 + i * 39, 22, '#fff', 'left');
    });
  comicText(c, isTouch ? 'Tryck på skärmen för att starta' : 'Tryck ENTER / SPACE för att starta', 640, 620, 34 + Math.sin(t * 5) * 2, '#fff');
}

function drawGameOver(c, g) {
  c.fillStyle = '#10070b'; c.fillRect(0, 0, W, H);
  drawSprite(c, 'santa_l1_fainted', 600, 650, { facing: 1 });
  drawSprite(c, 'zombie_kid_walk', 850, 650, { facing: -1, rot: Math.sin(g.t * 4) * .1 });
  comicText(c, 'GAME OVER', 640, 190, 110, '#ff4a5a');
  comicText(c, 'Julen är inställd... för den här gången.', 640, 290, 30, '#fff');
  comicText(c, isTouch ? 'Tryck på skärmen: försök igen' : 'R / ENTER: försök igen', 640, 370, 32, '#8dff4f');
  comicText(c, isTouch ? 'TITEL-knappen: titelskärmen' : 'T / ESC: titelskärmen', 640, 420, 28, '#ffd34d');
}

// ---------- loop ----------
let last = performance.now();
function step(dt) {
  const frozen = game.update(dt);
  if (!frozen) pressed.clear(); // tryck under hit-stop sparas till nästa bildruta
  game.draw(ctx);
  updateTouch(game.state, (game.scene?.rage ?? 0) >= 100, !!game.scene?.intro);
}
function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000));
  last = now;
  step(dt);
  requestAnimationFrame(frame);
}

function drawLoading(p) {
  ctx.fillStyle = '#0d1424'; ctx.fillRect(0, 0, W, H);
  comicText(ctx, 'HO HO HELL', W / 2, 270, 80, '#fff', 'center', '#8d1426');
  box(ctx, 390, 390, 500, 34, 17, '#2a2d31', '#f4d9a0', 4);
  if (p > 0) box(ctx, 396, 396, Math.max(22, 488 * p), 22, 11, '#d6202f', null);
  comicText(ctx, `Laddar julen... ${Math.round(p * 100)} %`, W / 2, 470, 28, '#fff');
}

loadAssets(drawLoading).then(() => {
  game.change('TITLE');
  requestAnimationFrame(frame);
  window.hohohell = { game, step, press, release }; // för felsökning
});
