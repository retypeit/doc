// Spelare, fiender, boss, projektiler, partiklar och flygande texter.
import { W, drawSprite, drawKid, hasImage, circle, box } from './assets.js';
import { audio } from './audio.js';
import { isTouch } from './touch.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GRAVITY = 2400;

// ---------- effekter ----------
export class Fx {
  particles = [];
  texts = [];
  shakeMag = 0;
  stop = 0;
  flash = 0;

  clear() { this.particles = []; this.texts = []; this.shakeMag = 0; this.stop = 0; this.flash = 0; }
  shake(m) { this.shakeMag = Math.max(this.shakeMag, m); }
  hitstop(s) { this.stop = Math.max(this.stop, s); }

  burst(x, y, type, n, power = 1) {
    const colors = {
      spark: ['#fff6a0', '#ffb02e', '#fff'], slime: ['#8dff4f', '#4fbf2a', '#c6ff7a'],
      cloth: ['#d6202f', '#a3121f', '#fff'], star: ['#ffd34d', '#fff', '#ff7aa2'],
      crumb: ['#b9773a', '#8a5426'], dust: ['#b7ab97', '#8d8272', '#d8cdb8'], snow: ['#fff', '#dbeeff'], wood: ['#a8743f', '#6e4726']
    }[type];
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(80, 480) * power;
      this.particles.push({
        x, y, type, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
        life: rand(.35, type === 'cloth' ? 1.8 : .8), size: rand(3, type === 'cloth' ? 14 : 8),
        color: colors[(Math.random() * colors.length) | 0], rot: rand(0, 6), spin: rand(-12, 12)
      });
    }
    if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
  }

  text(x, y, str, color = '#ffd34d', size = 30) {
    this.texts.push({ x, y, str, color, size, life: 1.1, age: 0 });
  }

  update(dt) {
    this.shakeMag = Math.max(0, this.shakeMag - dt * 60);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += (p.type === 'cloth' ? 500 : 1100) * dt;
      if (p.type === 'cloth') p.vx *= 1 - dt * 2;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.age += dt; t.y -= 55 * dt; }
    this.texts = this.texts.filter(t => t.life > 0);
  }

  draw(c, camX = 0) {
    for (const p of this.particles) {
      c.save();
      c.translate(p.x - camX, p.y); c.rotate(p.rot);
      c.globalAlpha = clamp(p.life * 3, 0, 1);
      c.fillStyle = p.color;
      if (p.type === 'spark') c.fillRect(-p.size * 1.6, -2, p.size * 3.2, 4);
      else if (p.type === 'cloth' || p.type === 'wood') c.fillRect(-p.size, -p.size / 2, p.size * 2, p.size);
      else { c.beginPath(); c.arc(0, 0, p.size, 0, 7); c.fill(); }
      c.restore();
    }
    for (const t of this.texts) {
      c.save();
      c.translate(t.x - camX, t.y);
      const pop = t.age < .12 ? 1.6 - t.age * 5 : 1;
      c.scale(pop, pop);
      c.globalAlpha = clamp(t.life * 2.5, 0, 1);
      comicText(c, t.str, 0, 0, t.size, t.color);
      c.restore();
    }
  }
}

export const FONT = '"Comic Sans MS", "Comic Neue", "Chalkboard SE", cursive';
export function comicText(c, str, x, y, size, color = '#fff', align = 'center', outline = '#2b1a14') {
  c.font = `bold ${size}px ${FONT}`;
  c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = outline; c.lineWidth = Math.max(4, size / 6);
  c.strokeText(str, x, y);
  c.fillStyle = color; c.fillText(str, x, y);
}

// ---------- spelaren ----------
export class Santa {
  constructor(x, ground, sprite) {
    Object.assign(this, {
      x, y: ground, ground, sprite, vx: 0, vy: 0, facing: 1, onGround: true,
      squash: 0, walk: 0, inv: 0, hurtT: 0,
      attack: null, comboStep: 0, comboWindow: 0, buffered: false, spin: 0, giveT: 0
    });
  }

  move(dt, input, speed) {
    let dir = 0;
    if (input.down('left')) dir -= 1;
    if (input.down('right')) dir += 1;
    if (this.hurtT > 0) dir = 0;
    else {
      this.vx = dir * speed * (this.attack ? .35 : 1);
      if (dir && !this.attack) this.facing = dir;
    }
    if (input.hit('jump') && this.onGround && this.hurtT <= 0) {
      this.vy = -900; this.onGround = false; this.squash = -.18;
      audio.sfx('jump');
    }
  }

  physics(dt) {
    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.hurtT > 0) this.vx *= 1 - dt * 5;
    this.inv = Math.max(0, this.inv - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.giveT = Math.max(0, this.giveT - dt);
    this.squash *= Math.max(0, 1 - dt * 10);
    if (this.onGround && Math.abs(this.vx) > 20) this.walk += dt * 12;
  }

  land(y) {
    if (!this.onGround && this.vy > 300) this.squash = .22;
    this.y = y; this.vy = 0; this.onGround = true;
  }

  // 3-slagskombo med basebollträ
  updateAttack(dt, input) {
    this.comboWindow -= dt;
    if (input.hit('attack')) this.buffered = true;
    if (this.attack) {
      this.attack.t += dt;
      if (this.attack.t >= this.attack.dur) { this.attack = null; this.comboWindow = .45; }
    }
    if (!this.attack && this.buffered && this.hurtT <= 0 && this.spin <= 0) {
      this.comboStep = this.comboWindow > 0 ? (this.comboStep + 1) % 3 : 0;
      const last = this.comboStep === 2;
      this.attack = { t: 0, dur: last ? .36 : .24, step: this.comboStep, hits: new Set() };
      this.buffered = false;
      audio.sfx('swing');
    }
    if (!this.attack) this.buffered = false;
  }

  // Aktiv träffruta, eller null
  hitbox() {
    const a = this.attack;
    if (!a) return null;
    const p = a.t / a.dur;
    if (p < .2 || p > .75) return null;
    const reach = a.step === 2 ? 185 : 160;
    return { x0: this.facing > 0 ? this.x - 20 : this.x - reach, x1: this.facing > 0 ? this.x + reach : this.x + 20, y0: this.y - 230, y1: this.y + 20 };
  }

  hurt(fromX, fx) {
    this.inv = 1.1; this.hurtT = .3;
    this.vx = (this.x < fromX ? -1 : 1) * 380; this.vy = -330; this.onGround = false;
    this.attack = null;
    fx.shake(14); fx.burst(this.x, this.y - 100, 'cloth', 8);
    audio.sfx('hurt');
  }

  draw(c, camX) {
    const x = this.x - camX;
    if (this.onGround) shadow(c, x, this.y, 60);
    else shadow(c, x, this.ground, 40);
    const bob = this.onGround ? Math.abs(Math.sin(this.walk)) * (Math.abs(this.vx) > 20 ? 8 : 0) : 0;
    const breathe = Math.sin(performance.now() / 350) * .015;
    const o = { facing: this.facing, sx: 1 + this.squash, sy: 1 - this.squash + breathe, rot: Math.sin(this.walk) * .04 * (this.vx ? 1 : 0) };
    if (this.inv > 0 && this.spin <= 0 && Math.floor(this.inv * 14) % 2) o.alpha = .4;
    if (this.attack) {
      const p = this.attack.t / this.attack.dur;
      o.swing = p;
      o.rot = this.facing * (p < .2 ? -.2 : Math.sin((p - .2) * 3.4) * .22);
      o.sx *= 1 + Math.sin(p * Math.PI) * .08;
    }
    if (this.giveT > 0) o.rot = this.facing * Math.sin(this.giveT * 10) * .15;
    if (this.spin > 0) { o.facing = Math.floor(this.spin * 16) % 2 ? 1 : -1; o.swing = .6; o.filter = 'drop-shadow(0 0 18px #ffcf3a)'; }
    let key = 'santa_l1_walk', dx = 0;
    if (this.sprite === 'santa_l2') {
      key = 'santa_l2_idle';
      if (this.attack) {
        const from = this.attack.dur * .2, t = this.attack.t;
        if (t >= from && t < from + .19) {   // svingbilden visas ~190 ms
          key = 'santa_l2_swing';
          dx = this.facing * Math.sin((t - from) / .19 * Math.PI) * 26;   // utfall framåt
          o.rot = this.facing * .05;
        } else o.rot = -this.facing * (t < from ? .12 : .02);
      }
      if (this.spin > 0) {
        key = 'santa_l2_swing';
        o.rot = o.facing * .12;
        // rörelsespår och glöd
        for (let i = 3; i > 0; i--) {
          drawSprite(c, key, x - o.facing * i * 28, this.y - bob, { ...o, facing: i % 2 ? -o.facing : o.facing, alpha: .28 / i + .06, filter: 'brightness(3)' });
        }
      }
    }
    drawSprite(c, key, x + dx, this.y - bob, o);
    if (this.spin > 0 || (this.attack && !hasImage('santa_l2_swing'))) this.drawSwoosh(c, x);
  }

  drawSwoosh(c, x) {
    c.save();
    c.translate(x, this.y - 105);
    c.lineCap = 'round';
    if (this.spin > 0) {
      const a = this.spin * 22;
      c.strokeStyle = 'rgba(255,230,140,.8)';
      for (let i = 0; i < 2; i++) {
        c.lineWidth = 16 - i * 8;
        c.beginPath(); c.ellipse(0, 20, 170 + i * 30, 70 + i * 15, 0, a + i * 3, a + i * 3 + 4); c.stroke();
      }
    } else {
      const p = this.attack.t / this.attack.dur;
      if (p > .18 && p < .8) {
        c.scale(this.facing, 1);
        c.strokeStyle = `rgba(255,255,255,${1 - p})`;
        c.lineWidth = this.attack.step === 2 ? 30 : 18;
        const end = -1.9 + Math.min(1, (p - .18) * 2.4) * 2.8;
        c.beginPath(); c.arc(10, 0, 125, -1.9, end); c.stroke();
      }
    }
    c.restore();
  }
}

export function shadow(c, x, y, w) {
  c.fillStyle = 'rgba(0,0,0,.22)';
  c.beginPath(); c.ellipse(x, y + 2, w, w * .2, 0, 0, 7); c.fill();
}

// ---------- zombier ----------
const TYPES = {
  kid: { hp: 2, speed: 80, score: 250, range: 75, windup: .55, dmg: 10 },
  sugar: { hp: 1, speed: 270, score: 300, range: 65, windup: .2, dmg: 14 },
  thrower: { hp: 2, speed: 90, score: 350, range: 420, windup: .6, dmg: 12 }
};

export class Zombie {
  constructor(type, x, ground) {
    const t = TYPES[type];
    Object.assign(this, {
      type, x, y: ground, ground, hp: t.hp, stats: t, vx: 0, vy: 0, facing: -1,
      state: 'walk', timer: rand(0, 1), flash: 0, t: rand(0, 9), rot: 0,
      variant: (Math.random() * 4) | 0, speed: t.speed * rand(.85, 1.15), dead: false, gone: false
    });
  }

  update(dt, santa, world) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    if (this.dead) {
      this.vy += 1500 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.rot += Math.sign(this.vx) * 12 * dt;
      if (this.y > 900 || this.x < world.camX - 200 || this.x > world.camX + W + 200) this.gone = true;
      return;
    }
    const dx = santa.x - this.x, dist = Math.abs(dx);
    if (this.state === 'hurt') {
      this.x += this.vx * dt; this.vx *= 1 - dt * 7;
      if ((this.timer -= dt) <= 0) this.state = 'walk';
    } else if (this.state === 'windup') {
      if ((this.timer -= dt) <= 0) {
        this.state = 'recover'; this.timer = this.type === 'thrower' ? 1.8 : this.type === 'sugar' ? .7 : .9;
        if (this.type === 'thrower') {
          world.projectiles.push(new Projectile('poison', this.x + this.facing * 40, this.ground - 80, this.facing * 360, 0));
          audio.sfx('throw');
        } else if (dist < this.stats.range + 30 && santa.y > this.ground - 90) {
          world.damageSanta(this.stats.dmg, this.x);
        }
      }
    } else if (this.state === 'recover') {
      if ((this.timer -= dt) <= 0) this.state = 'walk';
    } else {
      this.facing = Math.sign(dx) || 1;
      const inView = this.x > world.camX + 30 && this.x < world.camX + W - 30;
      if (this.type === 'thrower') {
        if (dist > this.stats.range + 60 || !inView) this.x += this.facing * this.speed * dt;
        else if (dist < 220) this.x -= this.facing * this.speed * dt;
        if (inView && dist < 620 && (this.timer -= dt) <= 0) { this.state = 'windup'; this.timer = this.stats.windup; }
      } else if (dist > this.stats.range) {
        this.x += this.facing * this.speed * dt;
      } else {
        this.state = 'windup'; this.timer = this.stats.windup;
      }
    }
    // håll dem inom synfältet när de väl kommit in
    if (this.x > world.camX + 40 && this.x < world.camX + W - 40) this.entered = true;
    if (this.entered) this.x = clamp(this.x, world.camX + 40, world.camX + W - 40);
  }

  // returnerar true om zombien dog
  hit(dmg, dir, launch) {
    this.hp -= dmg;
    this.flash = .12;
    if (this.hp <= 0) {
      this.dead = true;
      this.vx = dir * rand(420, 700) * (launch ? 1.5 : 1); this.vy = -rand(420, 650) * (launch ? 1.3 : 1);
      return true;
    }
    this.state = 'hurt'; this.timer = .35; this.vx = dir * (launch ? 650 : 320);
    return false;
  }

  draw(c, camX) {
    const x = this.x - camX;
    if (!this.dead) shadow(c, x, this.ground, 42);
    const knocked = this.dead || this.state === 'hurt';
    const walking = this.state === 'walk';
    const o = { facing: this.facing, variant: this.variant, t: this.t };
    let lift = 0;
    o.rot = walking ? Math.sin(this.t * (this.type === 'sugar' ? 18 : 6)) * .09 : 0;
    o.sy = 1 + Math.sin(this.t * 8) * .025;
    if (walking) lift = Math.abs(Math.sin(this.t * (this.type === 'sugar' ? 18 : 6))) * 5;
    if (this.state === 'windup') { o.rot = -this.facing * .18; o.sy = 1.08; }
    if (this.state === 'recover' && this.timer > .5) o.rot = this.facing * .2;
    if (this.state === 'hurt') { o.rot = -this.facing * .25; o.sy = .95; lift = Math.sin(clamp(this.timer / .35, 0, 1) * Math.PI) * 34; }
    if (this.type === 'sugar') { o.scale = .85; o.filter = 'hue-rotate(260deg) saturate(1.6)'; }
    if (this.type === 'thrower') { o.scale = 1.05; o.filter = 'hue-rotate(60deg) brightness(1.05)'; }
    if (this.flash > 0) o.filter = 'brightness(3)';
    if (this.dead) { o.rot = this.rot; o.pivot = 75; }
    drawSprite(c, knocked ? 'zombie_kid_hit' : 'zombie_kid_walk', x, this.y - lift, o);
    if (!this.dead) {
      if (this.type === 'thrower') drawCookie(c, x + this.facing * (this.state === 'windup' ? -10 : 46), this.y - (this.state === 'windup' ? 150 : 72), 17, true, 0);
      if (this.type === 'sugar') drawCandy(c, x, this.y - 160 - lift, this.t);
      if (this.state === 'windup') comicText(c, '!', x, this.y - 186, 36, '#ff5a45');
    }
  }
}

function drawCandy(c, x, y, t) {
  c.save(); c.translate(x, y); c.rotate(t * 5);
  circle(c, 0, 0, 13, '#fff', '#2b1a14', 3);
  c.fillStyle = '#ff3f8e';
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 11, i * 1.57, i * 1.57 + .8); c.fill(); }
  c.restore();
}

export class NiceKid {
  constructor(x, y, variant) { Object.assign(this, { x, y, variant, got: false, t: rand(0, 9) }); }
  draw(c, camX, santaX) {
    this.t += 1 / 60;
    const x = this.x - camX;
    if (x < -100 || x > W + 100) return;
    shadow(c, x, this.y, 38);
    c.save();
    c.translate(x, this.y - (this.got ? Math.abs(Math.sin(this.t * 7)) * 22 : 0));
    c.scale(santaX < this.x ? 1 : -1, 1);
    drawKid(c, { variant: this.variant, t: this.t, happy: this.got }, false);
    c.restore();
    if (this.got) drawGift(c, x + (santaX < this.x ? -36 : 36), this.y - 56, 30, this.variant);
    else comicText(c, Math.abs(santaX - this.x) < 120 ? isTouch ? 'GE PAKET!' : 'J: GE PAKET' : '🎁?', x, this.y - 195 + Math.sin(this.t * 4) * 4, 20, '#fff');
  }
}

export function drawGift(c, x, y, s, variant = 0) {
  const [a, b] = [['#e8485a', '#ffd34d'], ['#3fae6a', '#fff'], ['#4aa3df', '#ff7aa2'], ['#b06ad6', '#ffd34d']][variant % 4];
  box(c, x - s / 2, y - s / 2, s, s, 4, a);
  c.fillStyle = b; c.fillRect(x - s * .1, y - s / 2, s * .2, s); c.fillRect(x - s / 2, y - s * .1, s, s * .2);
  circle(c, x - s * .18, y - s * .62, s * .17, b, '#2b1a14', 2); circle(c, x + s * .18, y - s * .62, s * .17, b, '#2b1a14', 2);
}

export function drawCookie(c, x, y, r, poison, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot);
  if (poison) { c.shadowColor = '#7dff4a'; c.shadowBlur = 20; }
  const col = poison ? '#a98a3a' : '#c4813f';
  c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = r * .7;
  c.beginPath();
  c.moveTo(-r, -r * .1); c.lineTo(r, -r * .1);
  c.moveTo(-r * .6, r); c.lineTo(0, r * .2); c.lineTo(r * .6, r);
  c.moveTo(0, -r * .3); c.lineTo(0, r * .3); c.stroke();
  circle(c, 0, -r * .65, r * .5, col);
  c.shadowBlur = 0;
  circle(c, -r * .17, -r * .72, r * .09, poison ? '#c6ff7a' : '#fff'); circle(c, r * .17, -r * .72, r * .09, poison ? '#c6ff7a' : '#fff');
  circle(c, 0, -r * .05, r * .11, poison ? '#7dff4a' : '#e8485a'); circle(c, 0, r * .27, r * .11, poison ? '#7dff4a' : '#3fae6a');
  c.restore();
}

export class Projectile {
  constructor(type, x, y, vx, vy) { Object.assign(this, { type, x, y, vx, vy, t: 0, friendly: false, gone: false }); }
  update(dt, ground) {
    this.t += dt;
    if (this.type === 'dough' && !this.friendly) this.vy += 900 * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.y > ground || this.t > 6) this.gone = true;
  }
  deflect(dir) {
    this.friendly = true; this.t = 0;
    this.vx = dir * 900; this.vy = 0;
  }
  draw(c, camX) {
    const x = this.x - camX;
    if (this.type === 'poison') drawCookie(c, x, this.y, 22, true, this.t * 9 * Math.sign(this.vx));
    else {
      circle(c, x, this.y, 24, '#e9d8ae', '#2b1a14');
      circle(c, x - 8, this.y - 7, 9, '#f7ecc9'); circle(c, x + 9, this.y + 6, 7, '#8dff4f');
    }
  }
}

export class Minion {
  constructor(x, ground, dir) { Object.assign(this, { x, y: ground - 120, ground, vx: dir * rand(90, 170), vy: -300, t: rand(0, 5), dead: false, gone: false, rot: 0 }); }
  update(dt, santa, arena) {
    this.t += dt;
    this.vy += 1500 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.dead) { this.rot += 14 * dt; if (this.y > 900) this.gone = true; return; }
    if (this.y >= this.ground) {
      this.y = this.ground; this.vy = 0;
      this.vx = Math.sign(santa.x - this.x) * 120;
    }
    this.x = clamp(this.x, arena[0], arena[1]);
  }
  kill(dir) { this.dead = true; this.vx = dir * rand(350, 600); this.vy = -500; }
  draw(c, camX) {
    drawCookie(c, this.x - camX, this.y - 26, 26, true, this.dead ? this.rot : Math.sin(this.t * 10) * .2);
  }
}

export class Pickup {
  constructor(x, y, type) { Object.assign(this, { x, y, type, t: 0, gone: false }); }
  draw(c, camX) {
    this.t += 1 / 60;
    const x = this.x - camX, y = this.y - 26 + Math.sin(this.t * 4) * 5;
    c.save(); c.shadowColor = '#fff3a0'; c.shadowBlur = 20;
    if (this.type === 'ham') {
      c.fillStyle = '#c96a4a'; c.beginPath(); c.ellipse(x, y, 30, 20, -.3, 0, 7); c.fill();
      box(c, x + 20, y - 24, 22, 10, 5, '#f4efe0');
    } else {
      box(c, x - 18, y - 16, 36, 36, 8, '#d6202f');
      c.strokeStyle = '#d6202f'; c.lineWidth = 6; c.beginPath(); c.arc(x + 20, y + 2, 11, -1.4, 1.4); c.stroke();
      circle(c, x - 6, y - 17, 8, '#fff'); circle(c, x + 7, y - 19, 9, '#fff');
    }
    c.restore();
  }
}

export class Crate {
  constructor(x, ground, drop) { Object.assign(this, { x, y: ground, drop, hp: 2, gone: false, shake: 0 }); }
  draw(c, camX) {
    this.shake = Math.max(0, this.shake - 1 / 60);
    const x = this.x - camX + (this.shake ? rand(-4, 4) : 0);
    box(c, x - 40, this.y - 72, 80, 72, 4, '#8a5f35');
    c.strokeStyle = '#5c3d21'; c.lineWidth = 8; c.beginPath();
    c.moveTo(x - 34, this.y - 66); c.lineTo(x + 34, this.y - 6); c.moveTo(x + 34, this.y - 66); c.lineTo(x - 34, this.y - 6); c.stroke();
  }
}

// ---------- Stora Bagar-Besten ----------
export class Boss {
  constructor(x, ground) {
    Object.assign(this, { x, y: ground, ground, hp: 100, facing: -1, state: 'walk', timer: 1.6, phase: 1, flash: 0, t: 0, spawnT: 1, rot: 0 });
  }

  get open() { return this.state === 'stuck' || this.state === 'dizzy'; }

  setState(s, time) { this.state = s; this.timer = time; }

  update(dt, santa, world) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.timer -= dt;
    const dx = santa.x - this.x, dist = Math.abs(dx), [L, R] = world.arena;
    const face = () => { this.facing = Math.sign(dx) || -1; };
    const fx = world.fx;

    switch (this.state) {
      case 'roar':
        if (this.timer <= 0) this.setState('walk', this.phase === 3 ? .5 : 1.2);
        break;
      case 'walk':
        face();
        if (dist > 230) this.x += this.facing * (this.phase === 2 ? 70 : 110) * dt;
        if (this.phase === 1) {
          if (this.timer <= 0 && dist < 520) this.setState('windup', .85);
        } else if (this.phase === 2) {
          if (this.timer <= 0) this.setState('lob', .6);
        } else if (this.timer <= 0) {
          this.setState('telegraph', .75); audio.sfx('roar');
        }
        break;
      case 'windup':
        if (this.timer <= 0) {
          this.setState('stuck', 2);
          fx.shake(22); audio.sfx('slam');
          const ix = this.x + this.facing * 180;
          fx.burst(ix, this.ground, 'wood', 14); fx.burst(ix, this.ground, 'slime', 14);
          world.shockwaves.push({ x: ix, dir: 1, hit: false }, { x: ix, dir: -1, hit: false });
        }
        break;
      case 'stuck':
        if (this.timer <= 0) this.setState('walk', 1.3);
        break;
      case 'lob':
        face();
        if (this.timer <= 0) {
          const flight = .95, sx = this.x + this.facing * 60, sy = this.ground - 290;
          const vy = (this.ground - 40 - sy - .5 * 900 * flight * flight) / flight;
          world.projectiles.push(new Projectile('dough', sx, sy, (santa.x - sx) / flight, vy));
          audio.sfx('throw');
          this.setState('walk', 1.7);
        }
        break;
      case 'telegraph':
        face();
        if (this.timer <= 0) { this.setState('charge', 5); this.jumped = false; this.struck = false; }
        break;
      case 'charge': {
        this.x += this.facing * 880 * dt;
        if (Math.random() < dt * 30) fx.burst(this.x, this.ground, 'slime', 2, .5);
        if (Math.random() < dt * 45) fx.burst(this.x - this.facing * 90, this.ground - 8, 'dust', 3, .45);
        if (Math.abs(santa.x - this.x) < 110) {
          if (santa.y > this.ground - 95) {
            if (santa.inv <= 0) { world.damageSanta(18, this.x); this.struck = true; }
          } else this.jumped = true;
        }
        if ((this.facing > 0 && this.x >= R) || (this.facing < 0 && this.x <= L)) {
          this.x = clamp(this.x, L, R);
          if (this.jumped && !this.struck) {
            this.setState('dizzy', 2.5);
            fx.shake(24); audio.sfx('slam'); fx.burst(this.x, this.ground - 200, 'spark', 24);
            fx.text(this.x, this.ground - 420, 'KRASCH!', '#ff9a3a', 46);
          } else this.setState('walk', .9);
          face();
        }
        break;
      }
      case 'dizzy':
        if (this.timer <= 0) this.setState('walk', .8);
        break;
    }

    // Fas 2+: ugnen spottar ut gift-pepparkaksgubbar
    if (this.phase === 2 && this.state !== 'roar') {
      if ((this.spawnT -= dt) <= 0 && world.minions.filter(m => !m.dead).length < 4) {
        this.spawnT = 2.6;
        const side = Math.random() < .5 ? -1 : 1;
        world.minions.push(new Minion(world.camX + 640 + side * 60, this.ground, side));
        fx.burst(world.camX + 640, this.ground - 130, 'slime', 8);
      }
    }
    if (this.state !== 'charge') this.x = clamp(this.x, L, R);
  }

  hit(dmg, world) {
    if (this.state === 'roar' || this.hp <= 0) return 0;
    const mult = this.open ? 1.5 : this.state === 'charge' ? .25 : this.phase === 1 ? .35 : .9;
    const real = dmg * mult;
    this.hp = Math.max(0, this.hp - real);
    this.flash = .1;
    const next = this.hp <= 25 ? 3 : this.hp <= 60 ? 2 : 1;
    if (next > this.phase && this.hp > 0) {
      this.phase = next;
      this.setState('roar', 1.4);
      audio.sfx('roar'); world.fx.shake(20);
      world.fx.text(this.x, this.ground - 440, `FAS ${next}!`, '#ff5a45', 52);
    }
    return real;
  }

  draw(c, camX) {
    const x = this.x - camX;
    shadow(c, x, this.ground, 150);
    const o = { facing: this.facing, arm: -.2, sy: 1 + Math.sin(this.t * 3) * .015 };
    let shakeX = 0, key = 'boss_idle';
    if (this.state === 'walk') { o.rot = Math.sin(this.t * 6) * .03; o.arm = .1; }
    if (this.state === 'windup') { key = 'boss_slam'; const p = clamp(1 - this.timer / .85, 0, 1); o.arm = .1 + p * 1.5; o.rot = -this.facing * p * .14; o.sy = 1 + p * .08; shakeX = rand(-4, 4); }
    if (this.state === 'stuck') { key = 'boss_slam'; o.arm = -.95; o.rot = 0; o.sy = this.timer > 1.8 ? .9 : .97; shakeX = this.timer > 1.7 ? rand(-5, 5) : 0; }
    if (this.state === 'lob') { o.arm = 1.0; o.sy = 1.06; }
    if (this.state === 'roar') { o.sx = 1.08; o.sy = 1.08; shakeX = rand(-6, 6); o.arm = 1.3; }
    if (this.state === 'telegraph') { o.rot = -this.facing * .12; shakeX = rand(-7, 7); }
    if (this.state === 'charge') { o.rot = this.facing * .18; o.arm = 0; o.sx = 1.05; shakeX = rand(-3, 3); }
    if (this.state === 'dizzy') { key = 'boss_stunned'; o.rot = Math.sin(this.t * 4) * .07; o.sy = .97 + Math.sin(this.t * 8) * .015; }
    if (this.phase === 3) o.filter = 'sepia(.45) saturate(1.9) hue-rotate(-25deg)';
    const raging = this.state === 'telegraph' || this.state === 'charge';
    if (raging && Math.floor(this.t * 12) % 2) o.filter = 'sepia(1) saturate(6) hue-rotate(-45deg)';
    if (this.flash > 0) o.filter = 'brightness(2.6)';
    drawSprite(c, key, x + shakeX, this.y, o);
    if (this.state === 'dizzy' && !hasImage('boss_stunned')) {
      for (let i = 0; i < 4; i++) {
        const a = this.t * 5 + i * 1.57;
        comicText(c, '★', x + Math.cos(a) * 80, this.y - 400 + Math.sin(a) * 20, 34, '#ffd34d');
      }
    }
    if (this.open) comicText(c, 'SLÅ NU!', x, this.y - 445, 28, '#8dff4f');
  }
}
