// Bana 1, Bana 2, bossfighten och HUD.
import { W, H, drawVillageBg, drawBasementBg, drawSantaHead, drawHead, drawKid, box, circle, rr } from './assets.js';
import { audio } from './audio.js';
import { Santa, Zombie, NiceKid, Boss, Pickup, Crate, comicText, drawGift, drawCookie, shadow, rand, clamp } from './entities.js';
import { Dialog, drawBubble } from './cutscenes.js';
import { Quips } from './quips.js';
import { isTouch } from './touch.js';

const pad = n => String(Math.floor(n)).padStart(6, '0');
const clock = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function banner(c, title, sub) {
  c.fillStyle = '#8d1426';
  for (const [x, d] of [[420, -1], [860, 1]]) {
    c.beginPath(); c.moveTo(x, 26); c.lineTo(x + d * 46, 26); c.lineTo(x + d * 30, 46); c.lineTo(x + d * 46, 66); c.lineTo(x, 66); c.fill();
  }
  box(c, 420, 14, 440, 46, 8, '#c02538', '#f4d9a0', 4);
  comicText(c, title, 640, 38, 25, '#fff');
  comicText(c, sub, 640, 80, 22, '#fff');
}

function portrait(c, x, y, angry, round) {
  box(c, x, y, 92, 92, round ? 46 : 10, angry ? '#7a2530' : '#3f7d55', '#f4efe0', 5);
  c.save(); rr(c, x + 3, y + 3, 86, 86, round ? 43 : 8); c.clip();
  if (!drawHead(c, angry ? 'santa_l2_idle' : 'santa_l1_walk', x + 46, y + 46, 88)) drawSantaHead(c, x + 46, y + 48, 28, angry);
  c.restore();
}

function heart(c, x, y, full, candy) {
  c.beginPath();
  c.moveTo(x, y + 13);
  c.bezierCurveTo(x - 26, y - 4, x - 12, y - 22, x, y - 8);
  c.bezierCurveTo(x + 12, y - 22, x + 26, y - 4, x, y + 13);
  c.fillStyle = full ? '#e8364a' : 'rgba(0,0,0,.35)'; c.fill();
  c.strokeStyle = candy ? '#fff' : '#2b1a14'; c.lineWidth = 4; c.stroke();
  if (candy) { c.setLineDash([6, 6]); c.strokeStyle = '#d6202f'; c.stroke(); c.setLineDash([]); }
}

// =================== BANA 1 ===================
const GROUND1 = 600;
const WORLD1 = 6000;
const PITS = [[1500, 1660], [3050, 3230], [4350, 4520]];
const PLATFORMS = [
  [620, 450, 190], [900, 340, 170], [1480, 470, 200], [1900, 420, 220], [2230, 310, 180],
  [2650, 180, 220], [3040, 450, 210], [3500, 430, 200], [3780, 320, 200], [4330, 460, 210], [4850, 400, 220]
].map(([x, y, w]) => ({ x, y, w }));
const TRAMPOLINES = [2500, 3700, 4700];
const KIDS = [[520, 600], [1100, 600], [1960, 420], [2350, 600], [2710, 180], [3420, 600], [3830, 320], [4100, 600], [4900, 400], [5150, 600]];
const COOKIES = [
  [380, 540], [700, 400], [760, 400], [940, 290], [1010, 290], [1530, 400], [1610, 380], [2000, 360], [2290, 260],
  [2500, 300], [2500, 220], [2760, 130], [2830, 130], [3100, 390], [3180, 380], [3560, 380], [3850, 260], [4400, 390], [4470, 390], [4700, 280], [4960, 340]
];
const TRAP_X = 5600;

export class Level1 {
  constructor(game) {
    this.game = game;
    this.santa = new Santa(160, GROUND1, 'santa_l1');
    this.kids = KIDS.map(([x, y], i) => new NiceKid(x, y, i));
    this.cookies = COOKIES.map(([x, y]) => ({ x, y, got: false }));
    this.hearts = 3; this.gifts = 0; this.camX = 0; this.t = 0; this.msgT = 0; this.safeX = 160;
    this.snow = Array.from({ length: 140 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(1, 4), v: rand(30, 90) }));
    audio.play('village');
  }

  update(dt, input) {
    const s = this.santa, { fx } = this.game;
    this.t += dt; this.msgT -= dt;
    for (const f of this.snow) { f.y += f.v * dt; f.x += Math.sin(this.t + f.r * 7) * 20 * dt; if (f.y > H) { f.y = -5; f.x = rand(0, W); } }
    s.move(dt, input, 340);
    const prevY = s.y;
    s.physics(dt);
    s.x = clamp(s.x, 50, WORLD1 - 100);

    // mark, plattformar, studsmattor
    const overPit = PITS.some(([a, b]) => s.x > a + 15 && s.x < b - 15);
    let floor = null;
    if (s.vy >= 0) {
      for (const p of PLATFORMS) if (s.x > p.x - 20 && s.x < p.x + p.w + 20 && prevY <= p.y + 2 && s.y >= p.y) floor = p.y;
      if (floor === null && !overPit && prevY <= GROUND1 + 2 && s.y >= GROUND1) floor = GROUND1;
      for (const tx of TRAMPOLINES) {
        if (Math.abs(s.x - tx) < 55 && prevY <= GROUND1 - 48 && s.y >= GROUND1 - 50) {
          s.y = GROUND1 - 50; s.vy = -1300; s.onGround = false; s.squash = .3;
          audio.sfx('bounce'); fx.burst(tx, GROUND1 - 50, 'star', 10);
          floor = null;
        }
      }
    }
    if (floor !== null) {
      s.land(floor);
      if (floor === GROUND1 && !PITS.some(([a, b]) => s.x > a - 70 && s.x < b + 70)) this.safeX = s.x;
    } else s.onGround = false;
    if (s.onGround && Math.abs(s.vx) > 0 && Math.random() < dt * 8) fx.burst(s.x, s.y, 'snow', 2, .3);

    // ner i isvaken
    if (s.y > H + 120) {
      this.hearts--; audio.sfx('hurt'); fx.shake(10);
      if (this.hearts <= 0) return this.game.gameOver('LEVEL_1');
      s.x = this.safeX; s.y = GROUND1 - 200; s.vy = 0; s.inv = 1.5;
    }

    // julklappar
    if (input.hit('attack')) {
      const kid = this.kids.find(k => !k.got && Math.abs(k.x - s.x) < 120 && Math.abs(k.y - s.y) < 80);
      s.giveT = .4;
      if (kid) {
        kid.got = true; this.gifts++; this.game.stats.gifts++; this.game.score += 250;
        s.facing = Math.sign(kid.x - s.x) || 1;
        fx.text(kid.x, kid.y - 210, '+250 PTS', '#ffd34d', 34);
        fx.burst(kid.x, kid.y - 90, 'star', 24);
        audio.sfx('gift');
      }
    }
    for (const k of this.cookies) {
      if (!k.got && Math.abs(k.x - s.x) < 50 && Math.abs(k.y - (s.y - 80)) < 90) {
        k.got = true; this.game.stats.cookies++; this.game.score += 50;
        fx.text(k.x, k.y - 30, '+50', '#fff', 24); fx.burst(k.x, k.y, 'crumb', 8, .5);
        audio.sfx('cookie');
      }
    }

    // fällan
    if (s.x > TRAP_X - 90) {
      if (this.gifts >= 5) {
        fx.burst(TRAP_X, GROUND1 - 90, 'slime', 20);
        return this.game.change('CUTSCENE_TRAP');
      }
      s.x = TRAP_X - 90;
      this.msgT = 2;
    }
    this.camX = clamp(s.x - W * .4, 0, WORLD1 - W);
  }

  draw(c) {
    const cam = this.camX, s = this.santa;
    drawVillageBg(c, cam, this.t);
    this.drawGround(c, cam);
    for (const p of PLATFORMS) {
      const x = p.x - cam;
      if (x > W || x + p.w < 0) continue;
      const candy = p.w % 20 === 0 && (p.y / 10) % 2 === 0;
      box(c, x, p.y, p.w, 30, 8, candy ? '#fff' : '#c4813f');
      if (candy) {
        c.save(); rr(c, x, p.y, p.w, 30, 8); c.clip(); c.fillStyle = '#d6202f';
        for (let i = -30; i < p.w; i += 34) { c.beginPath(); c.moveTo(x + i, p.y + 30); c.lineTo(x + i + 16, p.y + 30); c.lineTo(x + i + 36, p.y); c.lineTo(x + i + 20, p.y); c.fill(); }
        c.restore();
      }
      box(c, x - 4, p.y - 7, p.w + 8, 14, 7, '#fff', '#b9d4ee', 2);
    }
    for (const tx of TRAMPOLINES) {
      const x = tx - cam;
      c.strokeStyle = '#8b97a6'; c.lineWidth = 6; c.beginPath();
      for (let i = 0; i < 5; i++) c.lineTo(x + (i % 2 ? 20 : -20), GROUND1 - i * 10);
      c.stroke();
      c.save(); c.translate(x, GROUND1 - 46); c.scale(1, .34);
      circle(c, 0, 0, 56, '#fff', '#2b1a14', 6);
      c.fillStyle = '#d6202f';
      for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 52, i * 1.047, i * 1.047 + .52); c.fill(); }
      c.restore();
    }
    for (const k of this.cookies) if (!k.got) drawCookie(c, k.x - cam, k.y + Math.sin(this.t * 3 + k.x) * 5, 18, false);
    for (const k of this.kids) k.draw(c, cam, s.x);
    // två lätt suspekta barn med en grönglödande pepparkaka
    for (const [dx, v] of [[40, 1], [140, 0]]) {
      const x = TRAP_X + dx - cam;
      if (x > W + 100) continue;
      shadow(c, x, GROUND1, 38);
      c.save(); c.translate(x, GROUND1); drawKid(c, { variant: v, t: this.t * .4 }, false); c.restore();
    }
    if (TRAP_X - cam < W + 100) {
      drawCookie(c, TRAP_X - 25 - cam, GROUND1 - 100 + Math.sin(this.t * 2) * 4, 22, true);
      if (this.msgT > 0) comicText(c, `Dela ut minst 5 julklappar först! (${this.gifts}/5)`, TRAP_X - cam, 330, 28, '#fff');
      else if (this.gifts >= 5) comicText(c, 'En pepparkaka, snälla tomten?', TRAP_X + 40 - cam, 380, 24, '#d8ffc4');
    }
    s.draw(c, cam);
    for (const f of this.snow) circle(c, f.x, f.y, f.r, 'rgba(255,255,255,.85)');
    this.game.fx.draw(c, cam);
  }

  drawGround(c, cam) {
    let x = 0;
    for (const [a, b] of [...PITS, [WORLD1, WORLD1]]) {
      const l = x - cam, w = a - x;
      if (l < W && l + w > 0) {
        box(c, l, GROUND1, w, H - GROUND1 + 20, 10, '#9b5f38');
        for (let i = 30; i < w; i += 64) { circle(c, l + i, GROUND1 + 50, 9, '#c98a55'); circle(c, l + i + 32, GROUND1 + 90, 7, '#b4764a'); }
        box(c, l - 6, GROUND1 - 8, w + 12, 28, 14, '#fff', '#b9d4ee', 3);
      }
      if (b > a && a - cam < W && b - cam > 0) {
        c.fillStyle = '#3f7fb8'; c.fillRect(a - cam + 6, GROUND1 + 60, b - a - 12, H);
        c.fillStyle = '#9fd0f0'; c.fillRect(a - cam + 6, GROUND1 + 60, b - a - 12, 6);
      }
      x = b;
    }
  }

  drawHud(c) {
    portrait(c, 24, 16, false, true);
    comicText(c, 'TOMTEN', 70, 122, 20, '#fff');
    for (let i = 0; i < 3; i++) heart(c, 148 + i * 46, 40, i < this.hearts, true);
    comicText(c, 'POÄNG: ' + pad(this.game.score), 128, 82, 26, '#fff', 'left');
    banner(c, 'BANA 1: PEPPARKAKSBYN', 'TID: ' + clock(this.t));
    drawCookie(c, 1000, 40, 18, false); comicText(c, 'x ' + this.game.stats.cookies, 1028, 38, 26, '#fff', 'left');
    drawGift(c, 1130, 42, 32); comicText(c, `x ${this.gifts} / 5`, 1155, 38, 26, this.gifts >= 5 ? '#8dff4f' : '#fff', 'left');
    // banans förlopp
    box(c, 940, 684, 290, 14, 7, 'rgba(255,255,255,.8)');
    const p = clamp(this.santa.x / TRAP_X, 0, 1);
    box(c, 940, 684, Math.max(14, 290 * p), 14, 7, '#d6202f', null);
    if (!drawHead(c, 'santa_l1_walk', 940 + 290 * p, 688, 38)) drawSantaHead(c, 940 + 290 * p, 690, 13);
    comicText(c, '🎄', 1246, 686, 30);
    if (this.t < 7 && !isTouch) comicText(c, 'A/D: gå   W/SPACE: hoppa   J/klick: ge paket', 640, 140, 24, '#fff');
  }
}

// =================== BANA 2 + BOSS ===================
const GROUND2 = 630;
const WAVES = [
  { at: 0, list: ['kid', 'kid', 'kid'] },
  { at: 900, list: ['kid', 'kid', 'sugar', 'kid', 'thrower'] },
  { at: 1900, list: ['sugar', 'thrower', 'kid', 'kid', 'sugar', 'kid', 'thrower'] },
  { at: 2900, list: ['kid', 'sugar', 'kid', 'thrower', 'kid', 'sugar', 'kid', 'sugar', 'thrower', 'kid'] }
];
const TOTAL_ENEMIES = WAVES.reduce((n, w) => n + w.list.length, 0);

class Brawler {
  constructor(game, x) {
    this.game = game; this.fx = game.fx;
    this.santa = new Santa(x, GROUND2, 'santa_l2');
    this.hp = 100; this.rage = 0; this.combo = 0; this.comboT = 0; this.t = 0; this.camX = 0;
    this.enemies = []; this.projectiles = []; this.minions = []; this.shockwaves = []; this.pickups = []; this.crates = [];
    this.spinHits = new Set(); this.respawnT = 0;
    this.quips = new Quips();
  }

  damageSanta(dmg, fromX) {
    const s = this.santa;
    if (s.inv > 0 || s.spin > 0 || this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.combo = 0; this.rage = Math.min(100, this.rage + 4);
    s.hurt(fromX, this.fx);
    if (this.hp <= 0) this.respawnT = 1;
  }

  // gemensam registrering av en lyckad träff
  connect(x, y, label, heavy) {
    this.combo++; this.comboT = 2.5;
    this.game.stats.maxCombo = Math.max(this.game.stats.maxCombo, this.combo);
    this.rage = Math.min(100, this.rage + (this.santa.spin > 0 ? 0 : 6));
    this.fx.hitstop(.04);
    this.fx.shake(heavy ? 14 : 7);
    this.fx.burst(x, y, 'spark', heavy ? 16 : 9);
    this.fx.text(x + rand(-20, 20), y - 40, label, heavy ? '#ff7a2a' : '#fff', heavy ? 46 : 36);
    audio.sfx('whack');
  }

  addScore(x, y, pts) {
    const total = pts + Math.min(this.combo, 30) * 10;
    this.game.score += total;
    this.fx.text(x, y, `+${total} PTS`, '#ffd34d', 28);
  }

  killZombie(z) {
    this.fx.burst(z.x, z.y - 80, 'slime', 14);
    audio.sfx('splat');
    this.addScore(z.x, z.y - 180, z.stats.score);
  }

  // Returnerar false om spelaren är död (scenen ska då inte fortsätta).
  updatePlayer(dt, input, minX, maxX) {
    const s = this.santa;
    this.t += dt;
    this.quips.update(dt);
    if (this.hp <= 0) {
      s.physics(dt); if (s.y > GROUND2) s.land(GROUND2);
      if ((this.respawnT -= dt) <= 0) {
        if (this.game.lives <= 0) { this.game.gameOver(this.game.state); return false; }
        this.game.lives--; this.hp = 100; s.inv = 2.5; s.hurtT = 0;
        this.projectiles = []; this.shockwaves = [];
        this.fx.text(s.x, s.y - 250, 'UPP IGEN!', '#8dff4f', 40);
      }
      return false;
    }
    s.move(dt, input, 330);
    const previous = s.attack;
    s.updateAttack(dt, input);
    if (s.attack && s.attack !== previous) this.quips.swing();
    if (input.hit('special') && this.rage >= 100 && s.spin <= 0) {
      s.spin = 1.1; s.attack = null; this.rage = 0; this.spinHits.clear();
      audio.sfx('rage'); this.fx.shake(18); this.fx.flash = .5;
      this.fx.text(s.x, s.y - 260, 'HO-HO-HOMERUN!', '#ffd34d', 52);
    }
    s.spin = Math.max(0, s.spin - dt);
    s.physics(dt);
    if (s.y >= GROUND2) s.land(GROUND2);
    s.x = clamp(s.x, minX, maxX);
    if ((this.comboT -= dt) <= 0) this.combo = 0;
    return true;
  }

  updateCombat(dt) {
    const s = this.santa;
    for (const z of this.enemies) z.update(dt, s, this);
    // knuffa isär dem så de inte står på varandra
    const alive = this.enemies.filter(z => !z.dead);
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i], b = alive[j], d = b.x - a.x;
        if (Math.abs(d) < 46) { const push = (46 - Math.abs(d)) * dt * 4 * (d >= 0 ? 1 : -1); a.x -= push; b.x += push; }
      }
    }

    const hb = s.hitbox();
    const inBox = (x, y) => hb && x > hb.x0 && x < hb.x1 && y > hb.y0 && y < hb.y1;
    if (hb) {
      const finisher = s.attack.step === 2;
      for (const z of this.enemies) {
        if (z.dead || s.attack.hits.has(z) || !inBox(z.x, z.y - 70)) continue;
        s.attack.hits.add(z);
        const dead = z.hit(finisher ? 2 : 1, s.facing, finisher);
        this.connect(z.x, z.y - 100, finisher && dead ? 'HOME RUN!' : 'WHACK!', finisher);
        if (dead) this.killZombie(z);
      }
      for (const cr of this.crates) {
        if (cr.gone || s.attack.hits.has(cr) || !inBox(cr.x, cr.y - 40)) continue;
        s.attack.hits.add(cr);
        cr.shake = .2; cr.hp--; audio.sfx('whack'); this.fx.hitstop(.04);
        this.fx.burst(cr.x, cr.y - 40, 'wood', 10);
        if (cr.hp <= 0) { cr.gone = true; this.pickups.push(new Pickup(cr.x, cr.y, cr.drop)); this.fx.shake(8); }
      }
      for (const m of this.minions) {
        if (m.dead || !inBox(m.x, m.y - 30)) continue;
        m.kill(s.facing); this.connect(m.x, m.y - 40, 'WHACK!'); this.addScore(m.x, m.y - 100, 100);
      }
      for (const p of this.projectiles) {
        if (p.friendly || !inBox(p.x, p.y)) continue;
        p.deflect(s.facing);
        this.connect(p.x, p.y, 'HOME RUN!', true); audio.sfx('homerun');
      }
    }

    // HO-HO-HOMERUN: allt på skärmen flyger
    if (s.spin > 0) {
      for (const z of this.enemies) {
        if (z.dead || Math.abs(z.x - s.x) > 420 * (1.2 - s.spin) + 160) continue;
        z.hit(9, Math.sign(z.x - s.x) || 1, true);
        this.connect(z.x, z.y - 100, 'HOME RUN!', true); this.killZombie(z);
      }
      for (const m of this.minions) if (!m.dead) { m.kill(Math.sign(m.x - s.x) || 1); this.addScore(m.x, m.y - 80, 100); }
      for (const p of this.projectiles) p.gone = true;
    }

    for (const p of this.projectiles) {
      p.update(dt, GROUND2);
      if (p.gone) { if (p.type === 'dough') this.fx.burst(p.x, GROUND2, 'snow', 6, .5); continue; }
      if (p.friendly) {
        const z = this.enemies.find(z => !z.dead && Math.abs(z.x - p.x) < 45);
        if (z) { p.gone = true; z.hit(3, Math.sign(p.vx), true); this.connect(z.x, z.y - 100, 'HOME RUN!', true); this.killZombie(z); }
      } else if (Math.abs(p.x - s.x) < 40 && p.y > s.y - 170 && p.y < s.y - 5 && s.inv <= 0 && s.spin <= 0) {
        p.gone = true; this.fx.burst(p.x, p.y, 'slime', 10); this.damageSanta(12, p.x - p.vx);
      }
    }

    for (const p of this.pickups) {
      if (Math.abs(p.x - s.x) < 55 && s.y > p.y - 100) {
        p.gone = true;
        const heal = p.type === 'ham' ? 40 : 25;
        this.hp = Math.min(100, this.hp + heal);
        this.fx.text(p.x, p.y - 120, p.type === 'ham' ? 'JULSKINKA! +40' : 'VARM CHOKLAD! +25', '#8dff4f', 30);
        audio.sfx('pickup');
      }
    }

    this.enemies = this.enemies.filter(z => !z.gone);
    this.minions = this.minions.filter(m => !m.gone);
    this.projectiles = this.projectiles.filter(p => !p.gone && Math.abs(p.x - this.camX - 640) < 900);
    this.pickups = this.pickups.filter(p => !p.gone);
  }

  drawActors(c) {
    const cam = this.camX;
    for (const cr of this.crates) if (!cr.gone) cr.draw(c, cam);
    for (const p of this.pickups) p.draw(c, cam);
    for (const z of this.enemies) z.draw(c, cam);
    for (const m of this.minions) m.draw(c, cam);
    this.santa.draw(c, cam);
    for (const p of this.projectiles) p.draw(c, cam);
    this.game.fx.draw(c, cam);
  }

  drawBrawlHud(c, title, stage, enemies) {
    // slagreplik ovanför tomten (ritas först så att mätarna ligger överst)
    if (this.quips.left > 0 && this.hp > 0) drawBubble(c, this.santa.x - this.camX, this.santa.y - 215, 'Tomten', this.quips.text);
    box(c, 16, 10, 330, 112, 12, 'rgba(20,22,26,.6)', null);
    portrait(c, 24, 16, true, false);
    comicText(c, 'TOMTEN', 70, 122, 20, '#fff');
    const hearts = Math.ceil(this.hp / 100 * 3);
    for (let i = 0; i < 3; i++) heart(c, 148 + i * 44, 36, i < hearts);
    box(c, 122, 56, 214, 24, 5, '#2a2d31', '#9aa3ad');
    for (let i = 0; i < 16; i++) if (i < Math.ceil(this.hp / 100 * 16)) box(c, 127 + i * 12.8, 61, 10, 14, 2, i < 5 ? '#e8364a' : i < 9 ? '#ff8a2a' : '#ffd34d', null);
    comicText(c, 'LIV: x' + this.game.lives, 126, 100, 22, '#fff', 'left');
    banner(c, title, 'POÄNG: ' + pad(this.game.score));
    comicText(c, 'TID: ' + clock(this.t), 640, 108, 20, '#fff');
    box(c, 944, 14, 110, 36, 6, '#41474f', '#aab2bc'); comicText(c, stage, 999, 33, 19, '#fff');
    box(c, 1062, 14, 204, 36, 6, '#41474f', '#aab2bc'); comicText(c, enemies, 1164, 33, 19, '#fff');
    // RAGE-mätare
    const full = this.rage >= 100;
    box(c, 986, 66, 260, 26, 13, '#2a2d31', '#f4efe0');
    if (this.rage > 0) {
      c.save(); rr(c, 990, 70, 252 * this.rage / 100, 18, 9); c.clip();
      c.fillStyle = '#fff'; c.fillRect(990, 70, 252, 18);
      c.fillStyle = '#d6202f';
      const off = (this.t * (full ? 60 : 15)) % 30;
      for (let x = 960 + off; x < 1250; x += 30) { c.beginPath(); c.moveTo(x, 88); c.lineTo(x + 15, 88); c.lineTo(x + 31, 70); c.lineTo(x + 16, 70); c.fill(); }
      c.restore();
    }
    comicText(c, full ? (isTouch ? 'HO-HO-HOMERUN REDO!' : 'TRYCK K: HO-HO-HOMERUN!') : 'RAGE', 1116, 112, full ? 20 + Math.sin(this.t * 10) * 2 : 22, full ? '#ffd34d' : '#ff5a45');
    if (this.combo > 1) {
      c.save(); c.translate(150, 170); c.rotate(-.12);
      const pop = 1 + Math.max(0, this.comboT - 2.3) * 1.5;
      c.scale(pop, pop);
      c.shadowColor = '#ff6a00'; c.shadowBlur = 25;
      comicText(c, `COMBO x${this.combo}!`, 0, 0, 42, '#ffb02e');
      c.restore();
    }
  }
}

export class Level2 extends Brawler {
  constructor(game) {
    super(game, 260);
    this.wave = 0; this.queue = []; this.spawnT = 0; this.active = false; this.kills = 0; this.exitT = 0; this.lock = 0;
    this.crates = [[640, 'cocoa'], [1500, 'ham'], [2450, 'cocoa'], [2700, 'ham'], [3600, 'ham']].map(([x, d]) => new Crate(x, GROUND2, d));
    audio.play('metal');
  }

  update(dt, input) {
    const s = this.santa;
    const w = WAVES[this.wave];
    const maxX = w ? (this.active ? w.at + W - 60 : w.at + W * .75) : 4300;
    if (!this.updatePlayer(dt, input, this.camX + 50, maxX)) return;

    if (w && !this.active && this.camX >= w.at - 2) {
      this.active = true; this.queue = [...w.list]; this.spawnT = .3;
    }
    if (this.active) {
      if ((this.spawnT -= dt) <= 0 && this.queue.length && this.enemies.filter(z => !z.dead).length < 6) {
        const type = this.queue.shift();
        const left = this.wave > 0 && Math.random() < .35;
        this.enemies.push(new Zombie(type, left ? this.camX - 60 : this.camX + W + 60, GROUND2));
        this.spawnT = rand(.5, 1.1);
      }
      if (!this.queue.length && !this.enemies.some(z => !z.dead)) {
        this.active = false; this.wave++;
        this.fx.text(s.x, s.y - 260, this.wave < WAVES.length ? 'BRA JOBBAT!' : 'TILL UGNSRUMMET!', '#8dff4f', 40);
        audio.sfx('pickup');
      }
    }
    const before = this.enemies.filter(z => !z.dead).length;
    this.updateCombat(dt);
    this.kills += before - this.enemies.filter(z => !z.dead).length;

    // kameran låses under en våg
    const next = WAVES[this.wave];
    const limit = next ? next.at : 3400;
    const target = clamp(s.x - W * .4, this.camX, limit);
    this.camX += Math.min(target - this.camX, 600 * dt);
    if (!next && s.x > 4200) this.game.change('BOSS_FIGHT');
  }

  draw(c) {
    drawBasementBg(c, this.camX, this.t);
    if (this.wave >= WAVES.length) {
      const x = 4260 - this.camX;
      box(c, x - 70, GROUND2 - 260, 150, 262, 70, '#14240f', '#8dff4f', 6);
      comicText(c, 'UGNSRUMMET', x, GROUND2 - 290, 24, '#8dff4f');
    }
    this.drawActors(c);
    if (!this.active && this.hp > 0 && Math.floor(this.t * 2.5) % 2) comicText(c, 'GÅ ➜', 1150, 330, 56, '#ffd34d');
  }

  drawHud(c) {
    this.drawBrawlHud(c, 'BANA 2: KÄLLAREN', 'STAGE 2-' + Math.min(this.wave + 1, WAVES.length), `FIENDER: ${this.kills} / ${TOTAL_ENEMIES}`);
    if (this.t < 8 && !isTouch) comicText(c, 'J/klick: slå (3-kombo)   K: special vid full RAGE   SPACE: hoppa', 640, 150, 23, '#fff');
  }
}

export class BossFight extends Brawler {
  constructor(game) {
    super(game, 250);
    this.arena = [150, 1130];
    this.boss = new Boss(980, GROUND2);
    this.intro = game.seenBossIntro ? null : new Dialog([
      { who: 'boss', name: 'Bagar-Besten', text: 'VEM VÅGAR STÖRA MITT JULBAK?! JAG ÄR JU BARA ETT SNÄLLT LITET BARN!' },
      { who: 'santa', name: 'Tomten', text: 'Du har tre nummer för små pyjamasbyxor och luktar rutten glögg. Dags att stänga bageriet.' }
    ]);
    this.winT = 0; this.supplyT = 16;
    this.crates = [new Crate(90, GROUND2, 'cocoa'), new Crate(1195, GROUND2, 'ham')];
    audio.play('boss');
    audio.sfx('roar');
  }

  update(dt, input) {
    const s = this.santa, b = this.boss;
    if (this.intro) {
      this.t += dt;
      this.intro.update(dt, input);
      if (this.intro.done || input.hit('skip')) { this.intro = null; this.game.seenBossIntro = true; }
      return;
    }
    if (b.hp <= 0) {
      this.winT += dt;
      if (Math.random() < dt * 14) { this.fx.burst(b.x + rand(-90, 90), b.y - rand(50, 330), 'slime', 14); this.fx.shake(10); audio.sfx('splat'); }
      if (this.winT > 2.2) this.game.change('VICTORY');
      return;
    }
    if (!this.updatePlayer(dt, input, 60, 1220)) return;
    b.update(dt, s, this);

    // bossens träffyta
    const near = (x, reach) => Math.abs(x - b.x) < reach;
    const hb = s.hitbox();
    if (hb && !s.attack.hits.has(b) && hb.x1 > b.x - 90 && hb.x0 < b.x + 90) {
      s.attack.hits.add(b);
      this.hitBoss(s.attack.step === 2 ? 4.5 : 2.6, s.attack.step === 2);
    }
    if (s.spin > 0 && !this.spinHits.has(b) && near(s.x, 380)) { this.spinHits.add(b); this.hitBoss(10, true); }
    for (const p of this.projectiles) {
      if (p.friendly && !p.gone && near(p.x, 80)) { p.gone = true; this.hitBoss(5, true); }
    }

    this.updateCombat(dt);
    for (const m of this.minions) {
      m.update(dt, s, this.arena);
      if (!m.dead && Math.abs(m.x - s.x) < 42 && s.y > GROUND2 - 45 && s.inv <= 0 && s.spin <= 0) {
        m.kill(Math.sign(m.x - s.x) || 1); this.damageSanta(8, m.x);
      }
    }
    for (const w of this.shockwaves) {
      w.x += w.dir * 520 * dt;
      if (Math.abs(w.x - s.x) < 34 && s.y > GROUND2 - 45) this.damageSanta(15, w.x - w.dir * 10);
    }
    this.shockwaves = this.shockwaves.filter(w => w.x > -60 && w.x < W + 60);

    // nya lådor då och då
    if ((this.supplyT -= dt) <= 0) {
      this.supplyT = 18;
      this.crates = this.crates.filter(cr => !cr.gone);
      if (!this.crates.length) this.crates.push(new Crate(Math.random() < .5 ? 90 : 1195, GROUND2, 'ham'));
    }
  }

  hitBoss(dmg, heavy) {
    const b = this.boss;
    const real = b.hit(dmg, this);
    if (!real) return;
    this.connect(b.x + (this.santa.x < b.x ? -60 : 60), b.y - 160, 'WHACK!', heavy);
    this.addScore(b.x, b.y - 380, Math.round(real) * 40);
    if (b.hp <= 0) {
      this.game.score += 5000; this.fx.text(b.x, b.y - 420, '+5000 PTS', '#ffd34d', 50);
      this.minions = []; this.projectiles = []; this.shockwaves = [];
      audio.play(null); audio.sfx('roar'); audio.sfx('explosion'); this.fx.flash = 1;
    }
  }

  draw(c) {
    drawBasementBg(c, 0, this.t, true);
    const b = this.boss;
    if (b.hp > 0) b.draw(c, 0);
    else if (this.winT < 1.8) { c.save(); c.globalAlpha = 1 - this.winT / 1.8; b.draw(c, 0); c.restore(); }
    for (const w of this.shockwaves) {
      shadow(c, w.x, GROUND2, 30);
      c.fillStyle = '#d5ff6a';
      for (let i = 0; i < 3; i++) {
        const x = w.x - w.dir * i * 18, h = 52 - i * 12;
        c.beginPath(); c.moveTo(x - 16, GROUND2); c.lineTo(x, GROUND2 - h); c.lineTo(x + 16, GROUND2); c.fill();
      }
    }
    this.drawActors(c);
  }

  drawHud(c) {
    this.drawBrawlHud(c, 'BANA 2: UGNSRUMMET', 'STAGE 2-B', 'BOSS');
    const b = this.boss;
    comicText(c, 'STORA BAGAR-BESTEN – FAS ' + b.phase, 660, 660, 22, '#f4d9a0');
    box(c, 340, 676, 640, 28, 8, '#2a2d31', '#aab2bc', 4);
    if (b.hp > 0) box(c, 346, 682, 628 * b.hp / 100, 16, 4, b.phase === 3 ? '#ff5a2a' : '#d6202f', null);
    c.fillStyle = '#f4efe0'; c.fillRect(346 + 628 * .25, 678, 3, 24); c.fillRect(346 + 628 * .6, 678, 3, 24);
    circle(c, 338, 690, 26, '#8d1426', '#aab2bc', 4);
    comicText(c, '☠', 338, 690, 30, '#f4efe0');
    // pratbubblorna ritas ovanpå HUD:en
    if (this.intro) this.intro.draw(c, { boss: [b.x - 40, 300], santa: [this.santa.x, 410] });
  }
}
