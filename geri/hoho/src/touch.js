// Skärmknappar för iPhone/iPad. Knapparna skickar samma tangentkoder som tangentbordet.
// iPad säger sig vara en Mac, därför kontrolleras även antalet pekpunkter. PC med pekskärm och mus räknas inte.
export const isTouch = matchMedia('(pointer: coarse)').matches || /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const BUTTONS = [
  ['left', 'KeyA', '◀'], ['right', 'KeyD', '▶'],
  ['jump', 'KeyW', 'HOPP'], ['attack', 'KeyJ', 'SLÅ'], ['special', 'KeyK', 'RAGE'],
  ['pause', 'KeyP', 'II'], ['skip', 'Escape', 'HOPPA ÖVER'], ['title', 'KeyT', 'TITEL']
];
const PLAY = ['LEVEL_1', 'LEVEL_2', 'BOSS_FIGHT'];

export function initTouch(press, release) {
  const els = {};
  if (!isTouch) return () => {};
  const layer = document.createElement('div');
  layer.id = 'touch';
  for (const [name, code, label] of BUTTONS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tb tb-' + name; b.textContent = label;
    const up = () => { b.classList.remove('on'); release(code); };
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      b.classList.add('on');
      press(code);
    });
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
    layer.append(b);
    els[name] = b;
  }
  document.body.append(layer);

  let key = '';
  return (state, rageReady, intro) => {
    const next = state + rageReady + intro;
    if (next === key) return;
    key = next;
    const play = PLAY.includes(state), brawl = state === 'LEVEL_2' || state === 'BOSS_FIGHT';
    const show = {
      left: play, right: play, jump: play, attack: play, pause: play, special: brawl,
      skip: state.startsWith('CUTSCENE') || intro || state === 'VICTORY',
      title: state === 'GAME_OVER'
    };
    for (const name in els) {
      els[name].hidden = !show[name];
      if (els[name].hidden) els[name].classList.remove('on');
    }
    els.attack.textContent = brawl ? 'SLÅ' : 'PAKET';
    els.special.classList.toggle('ready', rageReady);
  };
}
