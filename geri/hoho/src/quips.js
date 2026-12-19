// Tomtens slagrepliker i Chuck Norris-stil. Lägg till eller byt ut fritt.
export const QUIPS = [
  'Tomten sover inte. Han väntar... till julafton.',
  'Jag har ingen stygg lista. Jag har en överlevandelista.',
  'När jag går ner genom skorstenen är det skorstenen som får sot på sig.',
  'Rudolfs nos lyser inte. Den rodnar när jag tittar på den.',
  'Jag delar inte ut paket. Paketen flyr till barnen.',
  'Jag har räknat till oändligheten. Två gånger. Med julklappar.',
  'Nordpolen ligger i norr för att den inte vågar flytta.',
  'Pepparkakor doppar inte mig i glögg. Jag doppar glöggen i mig.',
  'Snögubbar smälter inte. De ger upp.',
  'Mitt basebollträ har ett eget basebollträ.',
  'Julgranen klär sig själv när jag kommer in i rummet.',
  'Jag behöver inga renar. Jag sparkar iväg släden.',
  'Adventsljusen tänder sig i rätt ordning. De vet bättre.',
  'Kalle Anka tittar på MIG klockan tre.'
];

const CHANCE = .3, PAUSE = 4.5, TIME = 2.8;

export class Quips {
  constructor() { this.text = ''; this.left = 0; this.wait = .5; this.queue = []; }
  update(dt) {
    this.left = Math.max(0, this.left - dt);
    this.wait = Math.max(0, this.wait - dt);
  }
  // anropas vid varje nytt slag
  swing() {
    if (this.wait > 0 || Math.random() > CHANCE) return;
    // alla repliker visas innan någon upprepas
    if (!this.queue.length) this.queue = [...QUIPS].sort(() => Math.random() - .5);
    this.text = this.queue.pop();
    this.left = TIME;
    this.wait = PAUSE;
  }
}
