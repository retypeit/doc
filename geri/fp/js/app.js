(() => {
  'use strict';

  // Inbyggda kopior av data/*.json – används när fetch blockeras (file://).
  const FALLBACK_EVENTS = {
    "acts": [
      {
        "act": 1,
        "title": "Akt 1: Bara en snabb avrundning",
        "timeRange": "14:30–14:55",
        "intro": "14:30 – Avdelning 4, Geriatriken. Det regnar mot fönstret. Överläkaren har redan smitit till tåget. Kaffet i muggen är ljummet, men du har bara en och en halv timme kvar. Vad kan egentligen gå fel?"
      },
      {
        "act": 2,
        "title": "Akt 2: Fredags-gravitationen",
        "timeRange": "15:00–15:35",
        "intro": "15:00 – Klockan verkar ha stannat. Plötsligt ringer två telefoner samtidigt, en rullator blockerar dörröppningen och någon har skrivit 'AKUT?' med blyerts på whiteboarden."
      },
      {
        "act": 3,
        "title": "Akt 3: Mellan dig och cykeln",
        "timeRange": "15:38–16:00",
        "intro": "15:38 – 22 minuter kvar. Du kan nästan känna regnet i ansiktet och fredagstacosen i fjärran. Bara kaffet och de sista signeringarna kvar."
      }
    ],
    "events": [
      {
        "id": "akuten-1430",
        "act": 1,
        "time": "14:30",
        "zone": "akuten",
        "title": "Akuten på linje 2",
        "patientIndex": 0,
        "iconIndex": 0,
        "text": "Sjuksköterskan Karin håller fram luren. Akuten vill lägga in en 'pigg 92-åring med lite trötthet och lågt tryck – säkert bara en vanlig UVI'.",
        "options": [
          {
            "label": "Begär blododling, laktat och ordentligt status – lågt tryck + ny trötthet luktar dold sepsis.",
            "chaos": -10,
            "caffeine": -10,
            "score": 25,
            "shortcut": false,
            "flag": null,
            "note": "Bra geriatrisk blick. UVI-spåret var ett sidospår."
          },
          {
            "label": "Skriv ut lite antibiotika på telefon så tar vi resten på måndag.",
            "chaos": 25,
            "caffeine": 5,
            "score": -10,
            "shortcut": true,
            "flag": "missed_sepsis",
            "note": "Snabbt nu, men avdelningen kommer ringa igen innan 16:00."
          }
        ]
      },
      {
        "id": "anhorig-1448",
        "act": 1,
        "time": "14:48",
        "zone": "rum",
        "title": "Korridorbakhållet",
        "patientIndex": 3,
        "iconIndex": 1,
        "text": "På väg mot kaffet blir du stoppad av en mycket påläst anhörig: 'Varför har pappa inte fått en MR-hjärna än? Och kan du ringa min kusin i Australien, han är tandläkare?'",
        "options": [
          {
            "label": "Lyssna två minuter, förklara planen konkret och boka en fast telefontid på måndag.",
            "chaos": -5,
            "caffeine": -10,
            "score": 20,
            "shortcut": false,
            "flag": null,
            "note": "Artigt, tydligt och tidsbegränsat."
          },
          {
            "label": "Håll en 20-minuters föreläsning om åldrande hjärnor och MR-indikationer.",
            "chaos": 20,
            "caffeine": -25,
            "score": 0,
            "shortcut": true,
            "flag": "long_lecture",
            "note": "Mycket pedagogiskt, men nu är klockan snart 15:15."
          }
        ]
      },
      {
        "id": "bistand-1505",
        "act": 2,
        "time": "15:05",
        "zone": "journal",
        "title": "Utskrivningen som sprack",
        "patientIndex": 1,
        "iconIndex": 2,
        "text": "Biståndshandläggaren väntar på grönt ljus för hemgång, men Karin viskar att patienten på rum 6 plötsligt ser ekorrar i taket efter en nyinsatt sömntablett igår kväll.",
        "options": [
          {
            "label": "Sätt ut sömntabletten, gör en snabb delirium-koll och skjut på hemgången.",
            "chaos": 5,
            "caffeine": -10,
            "score": 30,
            "shortcut": false,
            "flag": null,
            "note": "Klassisk geriatrisk vinst."
          },
          {
            "label": "Signera ändå – han är säkert bara lite trött och sover bättre hemma.",
            "chaos": 35,
            "caffeine": 0,
            "score": -20,
            "shortcut": true,
            "flag": "rushed_discharge",
            "note": "Bakslag direkt. Hemtjänsten ringer inom en timme."
          }
        ]
      },
      {
        "id": "lakemedel-1522",
        "act": 2,
        "time": "15:22",
        "zone": "journal",
        "title": "Medicinlistan från 2014",
        "patientIndex": 2,
        "iconIndex": 2,
        "text": "Du öppnar en läkemedelslista med 18 preparat. Fyra står som 'insatt på prov 2014' och två motverkar varandra. Patienten har ramlat två gånger i veckan.",
        "options": [
          {
            "label": "Gör en riktad läkemedelsgenomgång och sätt ut de värsta fallbovarna.",
            "chaos": -10,
            "caffeine": -15,
            "score": 25,
            "shortcut": false,
            "flag": null,
            "note": "Färre fallrisker och lugnare helg på avdelningen."
          },
          {
            "label": "Blunda och lämna listan orörd – rör inget som inte brinner på en fredag.",
            "chaos": 20,
            "caffeine": 5,
            "score": -10,
            "shortcut": true,
            "flag": "ignored_meds",
            "note": "Helgens jour kommer tacka dig... inte alls."
          }
        ]
      },
      {
        "id": "kaffe-1538",
        "act": 3,
        "time": "15:38",
        "zone": "kaffe",
        "title": "Kaffemaskinens hämnd",
        "patientIndex": null,
        "iconIndex": 3,
        "text": "Maskinen blinkar ilsket rött. Någon har lämnat exakt tre millimeter bränt kaffe i kannan för att slippa brygga nytt.",
        "options": [
          {
            "label": "Ta två minuter och brygg en färsk kanna. Hela expeditionen jublar tyst.",
            "chaos": -15,
            "caffeine": 35,
            "score": 15,
            "shortcut": false,
            "flag": null,
            "note": "Hjälteinsats för både dig och Karin."
          },
          {
            "label": "Drick det tjärliknande bottenskrapet stående vid skrivaren.",
            "chaos": 10,
            "caffeine": 15,
            "score": 5,
            "shortcut": true,
            "flag": "bad_coffee",
            "note": "Kort koffeinpåslag, men magen protesterar."
          }
        ]
      },
      {
        "id": "epikris-1552",
        "act": 3,
        "time": "15:52",
        "zone": "journal",
        "title": "Spök-epikrisen",
        "patientIndex": 0,
        "iconIndex": 1,
        "callbackFlags": [
          "missed_sepsis",
          "rushed_discharge"
        ],
        "callbackText": " (Dessutom blinkar telefonen från akuten igen efter din tidigare genväg... +10 Kaos!)",
        "callbackChaos": 10,
        "text": "Tre epikriser kvar innan hemgång. Den sista är en kopierad mall från i tisdags med fel datum och en bortglömd spökdiagnos.",
        "options": [
          {
            "label": "Rensa mallen, diktera kort och skarpt, signera.",
            "chaos": -5,
            "caffeine": -10,
            "score": 25,
            "shortcut": false,
            "flag": null,
            "note": "Rent avslut innan cykeln."
          },
          {
            "label": "Tryck spara och spring – ingen läser ändå epikriser på helgen.",
            "chaos": 25,
            "caffeine": 0,
            "score": -15,
            "shortcut": true,
            "flag": "ghost_epicrisis",
            "note": "Måndags-jag kommer att hata dig."
          }
        ]
      }
    ],
    "endings": {
      "overlakare": {
        "title": "Månadens Överläkare",
        "image": "assets/outro-dusk.jpg",
        "text": "16:00. Epikriserna är signerade, ingen patient har kvar sin mystiska sömntablett från 2014 och din cykel väntar utanför. Trevlig helg!"
      },
      "stabil": {
        "title": "Stabil i motvind",
        "image": "assets/outro-dusk.jpg",
        "text": "16:04. Det blev några genvägar och kaffet var bitvis tvivelaktigt, men du tog dig ut med både legitimationen och förståndet i behåll."
      },
      "overtid": {
        "title": "Övertid & Brandsläckning",
        "image": "assets/outro-chaos.jpg",
        "text": "16:47. Telefonen ringer fortfarande, pappershögen har egen gravitation och kanelbullen är torr. Vi ses på måndag – eller om två timmar."
      },
      "smitare": {
        "title": "Smitaren i regnet",
        "image": "assets/outro-dusk.jpg",
        "text": "Du smet ut bakvägen före 16:00 medan Karin skakade på huvudet. Cykeln rullar snabbt – men samvetet (och måndagens inkorg) kommer ikapp."
      }
    }
  };
  const FALLBACK_MUTTER = {
    "vill_hem": [
      "16:00. Cykeln. Hem. Det är planen.",
      "Jag kan nästan höra fredagstacosen ropa i fjärran.",
      "Bara en liten grej till... sa ingen som någonsin gick hem i tid.",
      "Det regnar ute, men det är i alla fall inte lysrörsregn."
    ],
    "idle_tick": [
      "Hallå? Klockan tickar och jag vill inte bo på avdelning 4 i helgen.",
      "Om jag står stilla tillräckligt länge kanske ingen ser mig.",
      "Kaffet kallnar i realtid här.",
      "Ska vi klicka på något, eller ska vi bara stirra på rullatorn?"
    ],
    "lag_koffein": [
      "...signera... fredag... nej vänta, vilken patient var det här?",
      "Hjärnan går på ångor och ett halvt kex från i morse.",
      "Allt ser lite suddigt ut. Eller så är det bara fredag.",
      "Ge mig kaffe innan jag dikterar mitt eget personnummer."
    ],
    "hogt_kaos": [
      "Varför ringer alla telefoner samtidigt exakt klockan kvart i fyra?",
      "Det här stod definitivt inte i platsannonsen.",
      "Okej, andas. En patient, en pärm, ett andetag.",
      "Någon har skrivit 'AKUT?' på tavlan utan namn. Klassiskt."
    ],
    "bra_val": [
      "Snyggt. Kanske hinner jag före regnet ändå.",
      "Det där var faktiskt riktigt geriatriskt av mig.",
      "En sak mindre på måndag. Nu siktar vi på dörren.",
      "Karin nickade gillande. Då vet man att det var rätt."
    ],
    "bakslag": [
      "Jaha, då var det återuppringning klockan 16:12.",
      "Måndags-jag kommer att hata fredags-jag för det där.",
      "Det där kändes som en genväg direkt ner i ett kaninhål.",
      "Suck. Hej då, fredagskväll."
    ],
    "fortid_neka": [
      "Inte med tre osignerade epikriser och en tappad hörapparat på rum 2.",
      "Karin tittar rakt på mig. Jag kan inte smita nu.",
      "Okej, tryck en gång till om du verkligen vill göra en skamlig fejk-hemgång."
    ],
    "overtid": [
      "16:47. Kaffet är kallt, bullen är torr och jag bor tydligen här nu."
    ]
  };

  const HIGHSCORE_KEY = 'fredagsronden.highscores';
  const IDLE_MS = 12000;

  const ZONES = {
    akuten:  { name: 'Akuten',  peek: '96% 50%', path: [[1130, 400], [900, 390], [840, 500], [670, 500]] },
    rum:     { name: 'Rum',     peek: '3% 8%',   path: [[235, 215], [250, 300], [250, 390], [470, 390], [500, 500], [670, 500]] },
    journal: { name: 'Journal', peek: '50% 45%', path: [[670, 410], [670, 500]] },
    kaffe:   { name: 'Kaffe',   peek: '37% 5%',  path: [[515, 225], [480, 300], [470, 390], [500, 500], [670, 500]] }
  };

  // sprite = ruta i patients-sprites.png, portrait = motsvarande patientIndex
  const MAP_PATIENTS = [
    { sprite: 0, portrait: 0, x: 360, y: 405 },
    { sprite: 1, portrait: 1, x: 1150, y: 270 },
    { sprite: 3, portrait: 2, x: 1110, y: 640 },
    { sprite: 2, portrait: 3, x: 260, y: 640 }
  ];

  const DOCTORS = ['neutral', 'boosted', 'stressed', 'exhausted'];

  const $ = (id) => document.getElementById(id);
  const clamp = (n) => Math.max(0, Math.min(100, n));
  const signed = (n) => (n > 0 ? '+' : '') + n;
  const pos2x2 = (i) => `${(i % 2) * 100}% ${Math.floor(i / 2) * 100}%`;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let data = FALLBACK_EVENTS;
  let mutter = FALLBACK_MUTTER;
  let state = null;
  let lastLine = '';
  let followTimer = 0;
  let idleTimer = 0;

  /* ---------- Data ---------- */

  async function loadJson(url, fallback, isValid) {
    if (location.protocol === 'file:') return fallback;
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return fallback;
      const json = await res.json();
      return isValid(json) ? json : fallback;
    } catch {
      return fallback;
    }
  }

  /* ---------- Ljud ---------- */

  let audio = null;
  let soundOn = false;

  function tone(freq, start, length, type = 'sine') {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t = audio.currentTime + start;
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  const SOUNDS = {
    good:  [[523, 0, .14], [784, .12, .22]],
    bad:   [[220, 0, .18, 'square'], [165, .16, .28, 'square']],
    phone: [[880, 0, .1], [660, .11, .1], [880, .22, .1]],
    click: [[440, 0, .07]],
    end:   [[392, 0, .18], [523, .18, .18], [659, .36, .4]]
  };

  function play(name) {
    if (!soundOn || !audio) return;
    SOUNDS[name].forEach((args) => tone(...args));
  }

  function toggleSound() {
    soundOn = !soundOn;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (soundOn && Ctx) {
      audio = audio || new Ctx();
      if (audio.state !== 'running') audio.resume();
    } else {
      soundOn = false;
    }
    document.querySelectorAll('[data-sound]').forEach((b) => {
      b.textContent = `Ljud: ${soundOn ? 'på' : 'av'}`;
      b.setAttribute('aria-pressed', String(soundOn));
    });
    play('click');
  }

  /* ---------- Mutter ---------- */

  function showLine(line) {
    lastLine = line;
    const bubble = $('mutter');
    bubble.textContent = line;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
  }

  function say(category) {
    const lines = mutter[category] || [];
    const fresh = lines.filter((l) => l !== lastLine);
    if (fresh.length) showLine(fresh[Math.floor(Math.random() * fresh.length)]);
  }

  // Säger först huvudrepliken och sedan ev. en kommentar om mätarna.
  function sayWithStatus(category) {
    clearTimeout(followTimer);
    say(category);
    const status = [];
    if (state.caffeine < 25) status.push('lag_koffein');
    if (state.chaos >= 65) status.push('hogt_kaos');
    if (status.length) {
      followTimer = setTimeout(() => say(status[Math.floor(Math.random() * status.length)]), 3500);
    }
  }

  function resetIdle() {
    clearTimeout(idleTimer);
    if (!state || state.over) return;
    idleTimer = setTimeout(() => {
      if (!document.hidden && !document.querySelector('dialog[open]')) say('idle_tick');
      resetIdle();
    }, IDLE_MS);
  }

  /* ---------- Karta ---------- */

  const walker = { x: 670, y: 500, zone: null, raf: 0 };

  function placeWalker(row, frame) {
    const el = $('walker');
    el.style.left = `${walker.x / 13.44}%`;
    el.style.top = `${walker.y / 7.56}%`;
    el.style.backgroundPosition = `${(frame / 3) * 100}% ${(row / 3) * 100}%`;
  }

  function routeTo(zone) {
    const target = [...ZONES[zone].path].reverse();
    const start = walker.zone ? [...ZONES[walker.zone].path] : [[670, 500]];
    // Klipp bort gemensam korridorsträcka så att läkaren inte går fram och tillbaka.
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    while (start.length > 1 && target.length > 1 && same(start.at(-2), target[1])) {
      start.pop();
      target.shift();
    }
    return [...start, ...target];
  }

  function walkTo(zone) {
    cancelAnimationFrame(walker.raf);
    const route = routeTo(zone);
    walker.zone = zone;
    const end = route.at(-1);
    if (reducedMotion.matches) {
      [walker.x, walker.y] = end;
      placeWalker(0, 0);
      return;
    }
    let last = performance.now();
    let walked = 0;
    const step = (now) => {
      let dist = Math.min(64, now - last) * 0.5;
      last = now;
      walked += dist;
      let row = 0;
      while (dist > 0 && route.length) {
        const [tx, ty] = route[0];
        const dx = tx - walker.x;
        const dy = ty - walker.y;
        const len = Math.hypot(dx, dy);
        if (len > 0) row = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 3) : (dy > 0 ? 0 : 1);
        if (len <= dist) {
          walker.x = tx;
          walker.y = ty;
          route.shift();
          dist -= len;
        } else {
          walker.x += (dx / len) * dist;
          walker.y += (dy / len) * dist;
          dist = 0;
        }
      }
      if (route.length) {
        placeWalker(row, Math.floor(walked / 35) % 4);
        walker.raf = requestAnimationFrame(step);
      } else {
        placeWalker(0, 0);
      }
    };
    walker.raf = requestAnimationFrame(step);
  }

  function buildMap() {
    for (const p of MAP_PATIENTS) {
      const el = document.createElement('div');
      el.className = 'map-patient';
      el.dataset.portrait = p.portrait;
      el.style.left = `${p.x / 13.44}%`;
      el.style.top = `${p.y / 7.56}%`;
      el.style.backgroundPosition = pos2x2(p.sprite);
      $('map-patients').append(el);
    }
    for (const [id, zone] of Object.entries(ZONES)) {
      const label = document.createElement('span');
      label.className = 'map-zone';
      label.dataset.zone = id;
      label.textContent = zone.name;
      label.style.left = `${zone.path[0][0] / 13.44}%`;
      label.style.top = `${zone.path[0][1] / 7.56}%`;
      $('map-zones').append(label);

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.dataset.zone = id;
      chip.textContent = zone.name;
      chip.setAttribute('aria-expanded', 'false');
      chip.addEventListener('click', () => togglePeek(chip));
      $('zone-switch').append(chip);
    }
  }

  function togglePeek(chip) {
    const open = chip.getAttribute('aria-expanded') !== 'true';
    closePeek();
    if (!open) return;
    chip.setAttribute('aria-expanded', 'true');
    const peek = $('zone-peek');
    peek.style.backgroundPosition = ZONES[chip.dataset.zone].peek;
    peek.setAttribute('role', 'img');
    peek.setAttribute('aria-label', `Kartutsnitt: ${ZONES[chip.dataset.zone].name}`);
    peek.hidden = false;
  }

  function closePeek() {
    $('zone-peek').hidden = true;
    document.querySelectorAll('#zone-switch button').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  }

  /* ---------- HUD ---------- */

  function doctorMood() {
    if (state.caffeine >= 70) return 'boosted';
    if (state.chaos >= 65) return 'stressed';
    if (state.caffeine <= 25) return 'exhausted';
    return 'neutral';
  }

  function updateHud() {
    for (const [key, value] of [['caffeine', state.caffeine], ['chaos', state.chaos]]) {
      const bar = $(`bar-${key}`);
      bar.firstElementChild.style.width = `${value}%`;
      bar.setAttribute('aria-valuenow', value);
      $(`val-${key}`).textContent = `${value} %`;
    }
    $('score').textContent = state.score;
    const mood = doctorMood();
    $('doctor').src = `assets/doctor-${mood}.png`;
    $('doctor').alt = { neutral: 'Läkaren, neutral', boosted: 'Läkaren, kaffeboostad', stressed: 'Läkaren, stressad', exhausted: 'Läkaren, trött' }[mood];
    $('screen-game').classList.toggle('tired', state.caffeine < 25);
  }

  /* ---------- Spelflöde ---------- */

  function showScreen(name) {
    for (const s of ['start', 'game', 'end']) $(`screen-${s}`).hidden = s !== name;
    scrollTo(0, 0);
  }

  function startGame() {
    state = { index: 0, act: 0, caffeine: 80, chaos: 15, score: 0, flags: new Set(), history: [], leaveTries: 0, answered: false, over: false };
    cancelAnimationFrame(walker.raf);
    Object.assign(walker, { x: 670, y: 500, zone: null });
    placeWalker(0, 0);
    $('log').replaceChildren();
    showScreen('game');
    showEvent();
    resetIdle();
  }

  function showEvent() {
    const ev = data.events[state.index];
    if (ev.act !== state.act) {
      openAct(ev.act);
      return;
    }
    state.answered = false;

    let text = ev.text;
    const called = (ev.callbackFlags || []).some((f) => state.flags.has(f));
    if (called) {
      text += ev.callbackText || '';
      state.chaos = clamp(state.chaos + (ev.callbackChaos || 0));
    }

    $('clock').textContent = ev.time;
    $('card-meta').textContent = `${ev.time} · ${ZONES[ev.zone].name}`;
    $('card-title').textContent = ev.title;
    $('card-text').textContent = text;

    const patient = $('patient');
    patient.hidden = ev.patientIndex == null;
    if (!patient.hidden) {
      patient.style.backgroundPosition = pos2x2(ev.patientIndex);
      patient.setAttribute('aria-label', 'Porträtt av patienten');
    }
    $('icon').style.backgroundPosition = pos2x2(ev.iconIndex);

    $('options').replaceChildren(...ev.options.map((opt, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn option';
      const key = document.createElement('kbd');
      key.textContent = i + 1;
      const label = document.createElement('span');
      label.textContent = opt.label;
      b.append(key, label);
      b.addEventListener('click', () => choose(i));
      return b;
    }));
    $('result').hidden = true;

    document.querySelectorAll('.map-zone, #zone-switch button').forEach((el) => {
      const active = el.dataset.zone === ev.zone;
      el.classList.toggle('active', active);
      if (el.tagName === 'BUTTON') el.setAttribute('aria-current', String(active));
    });
    document.querySelectorAll('.map-patient').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.portrait) === ev.patientIndex);
    });
    closePeek();
    walkTo(ev.zone);
    updateHud();
    if (ev.iconIndex === 0) play('phone');

    // Callbacken kan ensam fylla kaosmätaren.
    if (state.chaos >= 100) {
      state.answered = true;
      $('options').replaceChildren();
      showResult('Kaos 100 %. Din tidigare genväg hann ikapp dig.', `Kaos ${signed(ev.callbackChaos)}`);
    } else if (called) {
      sayWithStatus('bakslag');
    }
  }

  function openAct(number) {
    const act = data.acts.find((a) => a.act === number);
    state.act = number;
    $('clock').textContent = act.timeRange.slice(0, 5);
    // Töm kortet så att förra händelsen inte ligger kvar bakom introt.
    $('card').hidden = true;
    updateHud();
    $('act-time').textContent = act.timeRange;
    $('act-title').textContent = act.title;
    $('act-intro').textContent = act.intro;
    $('act-dialog').showModal();
  }

  function onActClosed() {
    if (!state || state.over) return;
    $('card').hidden = false;
    sayWithStatus('vill_hem');
    showEvent();
    resetIdle();
  }

  function choose(i) {
    if (!state || state.over || state.answered) return;
    const ev = data.events[state.index];
    const opt = ev.options[i];
    if (!opt) return;
    state.answered = true;
    state.chaos = clamp(state.chaos + opt.chaos);
    state.caffeine = clamp(state.caffeine + opt.caffeine);
    state.score += opt.score;
    if (opt.flag) state.flags.add(opt.flag);
    state.history.push({ time: ev.time, title: ev.title, label: opt.label, note: opt.note, shortcut: opt.shortcut });

    [...$('options').children].forEach((b, n) => {
      b.disabled = true;
      b.classList.toggle('chosen', n === i);
    });
    const item = document.createElement('li');
    item.textContent = `${ev.time} ${ev.title} – ${opt.shortcut ? 'genväg' : 'bra val'}`;
    $('log').append(item);

    updateHud();
    play(opt.shortcut ? 'bad' : 'good');
    sayWithStatus(opt.shortcut ? 'bakslag' : 'bra_val');
    showResult(opt.note, `Poäng ${signed(opt.score)} · Koffein ${signed(opt.caffeine)} · Kaos ${signed(opt.chaos)}`);
  }

  function showResult(note, deltas) {
    $('result-note').textContent = note;
    $('result-deltas').textContent = deltas;
    $('result').hidden = false;
    $('next-btn').focus({ preventScroll: true });
    $('result').scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }

  function next() {
    if (!state || state.over || !state.answered) return;
    if (state.chaos >= 100) return finish('overtid');
    state.index += 1;
    if (state.index >= data.events.length) return finish(rateEnding());
    scrollTo(0, 0);
    showEvent();
  }

  function rateEnding() {
    const great = state.score >= 110 && state.chaos < 40 && !state.flags.has('rushed_discharge');
    return great ? 'overlakare' : 'stabil';
  }

  function tryLeave() {
    if (!state || state.over) return;
    clearTimeout(followTimer);
    state.leaveTries += 1;
    const lines = mutter.fortid_neka;
    const line = lines[Math.min(state.leaveTries, lines.length) - 1];
    showLine(line);
    play('click');
    if (state.leaveTries >= 3) {
      $('leave-line').textContent = line;
      $('leave-dialog').returnValue = '';
      $('leave-dialog').showModal();
    }
  }

  /* ---------- Slut och highscore ---------- */

  function finish(endingId) {
    state.over = true;
    clearTimeout(idleTimer);
    clearTimeout(followTimer);
    cancelAnimationFrame(walker.raf);
    if (endingId === 'smitare') state.score = 0;

    const ending = data.endings[endingId];
    $('end-image').src = ending.image;
    $('end-image').alt = endingId === 'overtid' ? 'Kaos på avdelningen en sen fredag.' : 'Cykeln väntar i skymningen.';
    $('end-title').textContent = ending.title;
    $('end-text').textContent = ending.text;
    $('end-mutter').textContent = endingId === 'overtid' ? `”${mutter.overtid[0]}”` : '';
    $('end-stats').textContent = `Poäng ${state.score} · Koffein ${state.caffeine} % · Kaos ${state.chaos} %`;

    $('summary').replaceChildren(...state.history.map((h) => {
      const li = document.createElement('li');
      li.className = h.shortcut ? 'shortcut' : '';
      const head = document.createElement('strong');
      head.textContent = `${h.time} ${h.title}: `;
      const note = document.createElement('em');
      note.textContent = `${h.shortcut ? 'Genväg' : 'Bra val'} – ${h.note}`;
      li.append(head, h.label, note);
      return li;
    }));
    if (!state.history.length) {
      const li = document.createElement('li');
      li.textContent = 'Inga val hann göras.';
      $('summary').append(li);
    }

    const scores = loadScores();
    const qualifies = state.score > 0 && (scores.length < 10 || state.score > scores.at(-1).score);
    $('score-form').hidden = !qualifies;
    $('initials').value = '';
    renderScores(scores);
    showScreen('end');
    $('end-title').focus({ preventScroll: true });
    play('end');
  }

  let memoryScores = [];

  function loadScores() {
    try {
      const list = JSON.parse(localStorage.getItem(HIGHSCORE_KEY) || '[]');
      return Array.isArray(list)
        ? list.filter((e) => e && typeof e.name === 'string' && Number.isFinite(e.score)).slice(0, 10)
        : [];
    } catch {
      return memoryScores;
    }
  }

  function saveScore(event) {
    event.preventDefault();
    const name = $('initials').value.trim().toUpperCase().slice(0, 3);
    if (!name || $('score-form').hidden) return;
    const entry = { name, score: state.score };
    const list = [...loadScores(), entry].sort((a, b) => b.score - a.score).slice(0, 10);
    memoryScores = list;
    try {
      localStorage.setItem(HIGHSCORE_KEY, JSON.stringify(list));
    } catch { /* privat läge: listan finns bara i minnet */ }
    $('score-form').hidden = true;
    renderScores(list, list.indexOf(entry));
    $('again-btn').focus({ preventScroll: true });
  }

  function renderScores(list, mine = -1) {
    $('highscores').replaceChildren(...list.map((e, i) => {
      const li = document.createElement('li');
      li.textContent = `${e.name} – ${e.score} p`;
      if (i === mine) li.className = 'me';
      return li;
    }));
    if (!list.length) {
      const li = document.createElement('li');
      li.textContent = 'Ingen har hunnit hem än.';
      $('highscores').append(li);
    }
  }

  /* ---------- Start ---------- */

  function onKey(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.tagName === 'INPUT' || document.querySelector('dialog[open]')) return;
    if (!$('screen-game').hidden) {
      if (e.key === '1' || e.key === '2') choose(Number(e.key) - 1);
      else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && state.answered) {
        e.preventDefault();
        next();
      }
    } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && data) {
      e.preventDefault();
      if (!$('screen-start').hidden) startGame();
      else if ($('score-form').hidden) startGame();
    }
  }

  async function init() {
    buildMap();
    document.querySelectorAll('[data-sound]').forEach((b) => b.addEventListener('click', toggleSound));
    $('next-btn').addEventListener('click', next);
    $('leave-btn').addEventListener('click', tryLeave);
    $('score-form').addEventListener('submit', saveScore);
    $('act-dialog').addEventListener('close', onActClosed);
    $('leave-dialog').addEventListener('close', () => {
      if ($('leave-dialog').returnValue === 'leave') finish('smitare');
      else resetIdle();
    });
    document.addEventListener('keydown', onKey);
    document.addEventListener('keydown', resetIdle);
    document.addEventListener('pointerdown', resetIdle);

    [data, mutter] = await Promise.all([
      loadJson('data/events.json', FALLBACK_EVENTS, (j) => Array.isArray(j?.events) && j.acts && j.endings),
      loadJson('data/mutter.json', FALLBACK_MUTTER, (j) => Array.isArray(j?.fortid_neka))
    ]);

    for (const id of ['start-btn', 'hero-start', 'again-btn']) $(id).addEventListener('click', startGame);
    $('start-btn').disabled = false;
    // Förladda porträtten så att bytet inte blinkar.
    DOCTORS.forEach((d) => { new Image().src = `assets/doctor-${d}.png`; });
  }

  init();
})();
