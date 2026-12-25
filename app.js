/* Schulungen: Lern-App (reines JS, kein Build). Daten: /api/kurse, /api/kurs/<id>, /api/fortschritt, /api/bestellungen */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- Ränge und Abzeichen ---------- */
/* Auf Touch-Geräten scrollt der body selbst (ohne Scrollleiste, ohne Gummiband der ganzen Seite). */
const TOUCH = matchMedia('(pointer: coarse) and (hover: none)').matches;   /* nur Handy/Tablet, nicht PC mit Touchscreen */
if (TOUCH) document.documentElement.classList.add('touch');
const scroller = () => document.scrollingElement || document.documentElement;
const scrollPos = () => scroller().scrollTop;
const scrollOben = () => scroller().scrollTo(0, 0);

/* ---------- Ränge ----------
   1) Eigene Ränge bis 2500 Sterne (STUFEN, Schwelle „ab“). Bis 1000 Sterne liegen höchstens
      100 Sterne zwischen zwei Rängen, danach werden die Abschnitte größer.
   2) Danach Titel mit Stufen: Großmeister, Großmeister II, Großmeister III, Guru, Guru II …
      Jede Titelstufe kostet TITEL_ABSTAND Sterne. Nach dem letzten Titel zählt dieser einfach
      weiter (Mythos IV, V, …), es gibt also kein Ende.
   Erweitern, wenn es viele Schulungen gibt: einen neuen Titel HINTEN an TITEL anhängen und ein
   Bild in RANGBILDER zeichnen. Vorhandene Schwellen nie ändern. Wer schon über der Schwelle des
   neuen Titels liegt, behält seine Sternzahl; nur der Name seiner Stufe ändert sich. */
const STUFEN = [
  {name: 'Zuckerkorn', ab: 0, bild: 'zucker'},
  {name: 'Kakaobohne', ab: 15, bild: 'bohne'},
  {name: 'Haselnuss', ab: 35, bild: 'nuss'},
  {name: 'Mandel', ab: 60, bild: 'mandel'},
  {name: 'Bonbon', ab: 90, bild: 'bonbon'},
  {name: 'Lolli', ab: 125, bild: 'lolli'},
  {name: 'Karamell', ab: 165, bild: 'karamell'},
  {name: 'Naschwerk', ab: 210, bild: 'baer'},
  {name: 'Lakritz', ab: 260, bild: 'lakritz'},
  {name: 'Waffel', ab: 315, bild: 'waffel'},
  {name: 'Keks', ab: 375, bild: 'keks'},
  {name: 'Marzipan', ab: 440, bild: 'marzipan'},
  {name: 'Nougat', ab: 510, bild: 'nougat'},
  {name: 'Praline', ab: 585, bild: 'praline'},
  {name: 'Trüffel', ab: 665, bild: 'trueffel'},
  {name: 'Baumkuchen', ab: 750, bild: 'baumkuchen'},
  {name: 'Chocolatier', ab: 840, bild: 'tafel'},
  {name: 'Konfiseur', ab: 935, bild: 'muetze'},
  {name: 'Patissier', ab: 1035, bild: 'spritzbeutel'},
  {name: 'Hofkonditor', ab: 1200, bild: 'torte'},
  {name: 'Chefkonditor', ab: 1400, bild: 'chefmuetze'},
  {name: 'Meisterkonfiseur', ab: 1600, bild: 'besen'},
  {name: 'Zuckerbaron', ab: 1850, bild: 'zylinder'},
  {name: 'Schokoladenkönig', ab: 2150, bild: 'krone'},
  {name: 'Kakaokaiser', ab: 2500, bild: 'kaiserkrone'},
];
const TITEL = [
  {name: 'Großmeister', bild: 'orden'},
  {name: 'Guru', bild: 'lotus'},
  {name: 'Koryphäe', bild: 'lorbeer'},
  {name: 'Legende', bild: 'strahlstern'},
  {name: 'Mythos', bild: 'flamme'},
];
const TITEL_START = 3000, TITEL_ABSTAND = 500, TITEL_STUFEN = 3;
const ROEMISCH = n => [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  .reduce((s, [w, z]) => { while (n >= w) { s += z; n -= w; } return s; }, '');

/* Alle Ränge mit Schwelle „ab“ und Stufe (0 = ohne Zahl). Es kommen so viele Titelstufen dazu,
   dass nach dem aktuellen Rang immer noch einer folgt. */
function rangListe(sterne = 0) {
  const l = STUFEN.map(s => ({...s, stufe: 0}));
  let n = 0;
  const titelStufe = () => {
    const t = Math.min(Math.floor(n / TITEL_STUFEN), TITEL.length - 1);
    const st = n - t * TITEL_STUFEN;
    const r = {...TITEL[t], stufe: st, ab: TITEL_START + n * TITEL_ABSTAND};
    if (st) r.name = `${r.name} ${ROEMISCH(st + 1)}`;
    n++; return r;
  };
  while (n < TITEL.length * TITEL_STUFEN || l[l.length - 1].ab <= sterne) l.push(titelStufe());
  return l;
}

const ABZEICHEN = [
  {id: 'erstes', t: 'Erster Bissen', m: 'Das erste Kapitel abgeschlossen', farbe: '#8C5636', pruef: s => s.durchlaeufe >= 1},
  {id: 'drei', t: 'Volle Punktzahl', m: 'Ein Kapitel mit 3 Sternen', farbe: '#E09A00', pruef: s => s.voll >= 1},
  {id: 'zehnvoll', t: 'Perfektionist', m: '10 Kapitel mit 3 Sternen', farbe: '#FFC531', pruef: s => s.voll >= 10},
  {id: 'kurs', t: 'Themenwelt durch', m: 'Alle Kapitel einer Themenwelt geschafft', farbe: '#2BD9A8', pruef: s => s.kurseDurch >= 1},
  {id: 'kursvoll', t: 'Meister der Welt', m: 'Eine Themenwelt komplett mit 3 Sternen', farbe: '#21B88E', pruef: s => s.kurseVoll >= 1},
  {id: 'drei5', t: 'Fünfmal volle Punktzahl', m: '5 Kapitel mit 3 Sternen', farbe: '#FF5A3C', pruef: s => s.voll >= 5},
  {id: 'zwei', t: 'Zwei Welten', m: 'In zwei Themenwelten mindestens ein Kapitel geschafft', farbe: '#ED1C24', pruef: s => s.welten >= 2},
  {id: 'fragen100', t: 'Hundert Antworten', m: '100 Quizfragen richtig beantwortet', farbe: '#B3121A', pruef: s => s.richtigGesamt >= 100},
  {id: 'fleiss', t: 'Fleißig', m: '25 Kapitel-Durchläufe', farbe: '#38B6FF', pruef: s => s.durchlaeufe >= 25},
  {id: 'fehler', t: 'Fehlerjäger', m: '20 falsche Fragen später richtig beantwortet', farbe: '#7F77DD', pruef: s => s.nachgeholt >= 20},
  {id: 'bestellt', t: 'Wissensdurst', m: 'Die erste Schulung bestellt', farbe: '#D4537E', pruef: s => s.bestellt >= 1},
];

/* ---------- Grafiken ---------- */
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gChoc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8C5636"/><stop offset="1" stop-color="#5A3220"/></linearGradient>
<linearGradient id="gChocD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5A3220"/><stop offset="1" stop-color="#3A1E10"/></linearGradient>
<linearGradient id="gRot" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF3B3B"/><stop offset="1" stop-color="#C0121A"/></linearGradient>
<linearGradient id="gGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE07A"/><stop offset="1" stop-color="#F2A900"/></linearGradient>
<linearGradient id="gSilber" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9EDF5"/><stop offset="1" stop-color="#9BA3B8"/></linearGradient>
<path id="pStern" d="M0,-10 L2.9,-3.9 9.5,-3.1 4.6,1.5 5.9,8.1 0,4.8 -5.9,8.1 -4.6,1.5 -9.5,-3.1 -2.9,-3.9Z"/>
<path id="pSchild" d="M32 2 L60 12 V36 C60 52 48 63 32 68 C16 63 4 52 4 36 V12Z"/>
</defs></svg>`;

const sternIcon = (f = '#FFC531', g = 18) => `<svg width="${g}" height="${g}" viewBox="-11 -11 22 22" aria-hidden="true"><use href="#pStern" fill="${f}"/></svg>`;
const flamme = (g = 18) => `<svg width="${g}" height="${g}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" fill="#FF5A3C"/></svg>`;

const tafel = (z = 3, s = 3) => {
  let r = '';
  const w = 84 / s, h = 56 / z;
  for (let y = 0; y < z; y++) for (let x = 0; x < s; x++)
    r += `<rect x="${-42 + x * w + 2}" y="${-28 + y * h + 2}" width="${w - 4}" height="${h - 4}" rx="3"/>`;
  return r;
};

function rangBild(stufe, zu) {
  if (zu) return `<svg viewBox="0 0 64 70" aria-hidden="true"><use href="#pSchild" fill="#262C55"/><rect x="22" y="32" width="20" height="16" rx="3" fill="#59628F"/><path d="M26 32v-5a6 6 0 0 1 12 0v5" fill="none" stroke="#59628F" stroke-width="3"/></svg>`;
  const b = RANGBILDER[stufe.bild] || RANGBILDER.krone;
  const edel = stufe.ab >= 210;   // ab Naschwerk goldener Rand und Band
  const rz = stufe.stufe ? ROEMISCH(stufe.stufe + 1) : '';
  const zahl = rz ? `<rect x="${32 - (5 + 3 * rz.length)}" y="54" width="${2 * (5 + 3 * rz.length)}" height="13" rx="6.5" fill="#FFC531" stroke="#3A2500" stroke-width="1.2"/><text x="32" y="63.8" font-size="10" font-weight="900" text-anchor="middle" fill="#3A2500">${rz}</text>` : '';
  return `<svg viewBox="0 0 64 70" aria-hidden="true"><use href="#pSchild" fill="${b.grund}"/><path d="M32 6L56 14.5V36C56 49.5 46 59 32 63.5 18 59 8 49.5 8 36V14.5Z" fill="none" stroke="${edel ? '#FFD27A' : '#A9744C'}" stroke-width="1.5"/>${b.innen}${edel ? '<path d="M8 50Q32 44 56 50L54 57Q32 51 10 57Z" fill="#FFC531"/>' : ''}${zahl}</svg>`;
}

/* Symbole der Ränge, eigene Zeichnungen im Schild (Mitte bei 32/36). */
const RANGBILDER = {
  zucker: {grund: '#2E4A6B', innen: `<g transform="translate(32,36)"><path d="M-11 -6l11 -6 11 6v13l-11 6 -11 -6z" fill="#F4F1EA"/><path d="M-11 -6l11 6 11 -6M0 0v13" stroke="#C9C2B4" stroke-width="1.2" fill="none"/><circle cx="-5" cy="-6" r="1.2" fill="#fff"/></g>`},
  bohne: {grund: '#24502E', innen: `<g transform="translate(32,35) rotate(-28)"><ellipse rx="9" ry="14" fill="#8C5636"/><path d="M0 -13q-4 13 0 26" stroke="#4A2816" stroke-width="1.8" fill="none"/><ellipse cx="-4" cy="-5" rx="2" ry="4.5" fill="#B9845A" opacity=".75"/></g>`},
  nuss: {grund: '#3E5A2A', innen: `<g transform="translate(32,36)"><path d="M0 -14c-3 0-5 2-5 4 -6 2-9 8-8 14 1 7 7 10 13 10s12-3 13-10c1-6-2-12-8-14 0-2-2-4-5-4z" fill="#A9652E"/><path d="M-6 -9q6 -3 12 0" stroke="#5A3220" stroke-width="2" fill="none"/><ellipse cx="-5" cy="3" rx="3" ry="5" fill="#C98B4E" opacity=".7"/></g>`},
  mandel: {grund: '#2A4A5A', innen: `<g transform="translate(32,36) rotate(20)"><path d="M0 -15c8 6 10 16 0 27 -10-11 -8-21 0-27z" fill="#C98B4E"/><path d="M0 -12c3 6 3 14 0 21" stroke="#8C5636" stroke-width="1.2" fill="none"/><path d="M-4 -6l2 1M-5 0l2 1M-4 6l2 1" stroke="#8C5636" stroke-width="1"/></g>`},
  bonbon: {grund: '#7A1E4A', innen: `<g transform="translate(32,35)"><path d="M-9 0l-9 -7v14z" fill="#FF8FB1"/><path d="M9 0l9 -7v14z" fill="#FF8FB1"/><ellipse rx="10" ry="8" fill="#FF5A8A"/><path d="M-6 -5q6 10 12 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".8"/></g>`},
  lolli: {grund: '#1C5A6B', innen: `<g transform="translate(32,31)"><rect x="-1.5" y="8" width="3" height="14" rx="1.5" fill="#F4F1EA"/><circle r="11" fill="#FFC531"/><path d="M0 0m-7 0a7 7 0 1 1 7 7a4.5 4.5 0 1 1 -4.5 -4.5a2.5 2.5 0 1 1 2.5 2.5" stroke="#ED1C24" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`},
  karamell: {grund: '#5A3A12', innen: `<g transform="translate(32,37) rotate(-8)"><rect x="-11" y="-9" width="22" height="19" rx="4" fill="#B8681A"/><rect x="-11" y="-13" width="22" height="19" rx="4" fill="#F0A93B"/><path d="M-6 -9h8" stroke="#FFE3A8" stroke-width="2.2" stroke-linecap="round"/><path d="M-9 6q4 6 8 0" stroke="#F0A93B" stroke-width="3" stroke-linecap="round" fill="none"/></g>`},
  baer: {grund: 'url(#gRot)', innen: `<g transform="translate(32,34)" fill="#FFB020"><circle cx="-6" cy="-13" r="3.2"/><circle cx="6" cy="-13" r="3.2"/><circle cy="-8" r="7"/><ellipse cy="4" rx="9" ry="9"/><circle cx="-9" cy="-1" r="3"/><circle cx="9" cy="-1" r="3"/><circle cx="-6" cy="12" r="3.4"/><circle cx="6" cy="12" r="3.4"/><circle cx="-2.5" cy="-9" r="1" fill="#7A4A00"/><circle cx="2.5" cy="-9" r="1" fill="#7A4A00"/></g>`},
  lakritz: {grund: '#5A1E3A', innen: `<g transform="translate(32,34)"><circle r="12" fill="#1A1A1A"/><path d="M0 0m-9 0a9 9 0 1 1 9 9a6 6 0 1 1 -6 -6a3 3 0 1 1 3 3" stroke="#444" stroke-width="2.2" fill="none"/><circle r="2.2" fill="#FF5A8A"/></g>`},
  waffel: {grund: '#6B2A1E', innen: `<g transform="translate(32,34) rotate(-10)"><rect x="-13" y="-10" width="26" height="20" rx="3" fill="#E7B27A"/><path d="M-13 -3h26M-13 4h26M-6 -10v20M1 -10v20M8 -10v20" stroke="#B9844E" stroke-width="1.6"/><rect x="-13" y="-10" width="26" height="20" rx="3" fill="none" stroke="#B9844E" stroke-width="1.6"/></g>`},
  keks: {grund: '#245A5A', innen: `<g transform="translate(32,34)"><circle r="12.5" fill="#D9A066"/><circle r="12.5" fill="none" stroke="#B87A40" stroke-width="1.5" stroke-dasharray="2 2.5"/><g fill="#4A2816"><circle cx="-5" cy="-4" r="2"/><circle cx="4" cy="-6" r="1.7"/><circle cx="5" cy="3" r="2.2"/><circle cx="-3" cy="5" r="1.8"/><circle cx="0" cy="-1" r="1.2"/></g></g>`},
  marzipan: {grund: '#7A3A5A', innen: `<g transform="translate(32,34)"><ellipse rx="12" ry="10" fill="#C9935E"/><ellipse cx="-3" cy="-3" rx="6" ry="4" fill="#DDAA74"/><g fill="#7A4A2A"><circle cx="5" cy="-2" r="1.1"/><circle cx="-4" cy="5" r="1.1"/><circle cx="3" cy="5" r="1.1"/><circle cx="-7" cy="-1" r="1.1"/></g></g>`},
  nougat: {grund: '#3A4A2A', innen: `<g transform="translate(32,34) rotate(-6)"><rect x="-12" y="-11" width="24" height="22" rx="3" fill="#F4E3C8"/><rect x="-12" y="-11" width="24" height="7" rx="3" fill="#8C5636"/><rect x="-12" y="4" width="24" height="7" rx="3" fill="#8C5636"/><g fill="#C98B4E"><circle cx="-5" cy="0" r="1.6"/><circle cx="3" cy="-1" r="1.4"/><circle cx="7" cy="1" r="1.2"/></g></g>`},
  praline: {grund: '#3E2A5A', innen: `<g transform="translate(32,34)"><path d="M-13 2h26l-3 10h-20z" fill="#E9EDF5"/><path d="M-9 3v8M-4 3v9M1 3v9M6 3v8" stroke="#C8CFDC" stroke-width="1"/><path d="M-12 3a12 12 0 0 1 24 0z" fill="url(#gChoc)"/><path d="M-8 -4q2 -3 4 0t4 0t4 0t4 0" stroke="#F4E3C8" stroke-width="1.5" fill="none"/></g>`},
  trueffel: {grund: '#1E2A3E', innen: `<g transform="translate(32,34)"><circle r="12" fill="#3A1E10"/><circle cx="-4" cy="-4" r="5" fill="#5A3220"/><g fill="#A9744C"><circle cx="5" cy="-6" r="1.1"/><circle cx="-6" cy="5" r="1.1"/><circle cx="6" cy="5" r="1.1"/><circle cx="0" cy="8" r="1.1"/><circle cx="-8" cy="-1" r="1.1"/><circle cx="1" cy="-1" r="1.1"/><circle cx="8" cy="-1" r="1.1"/></g></g>`},
  baumkuchen: {grund: '#4A2A5A', innen: `<g transform="translate(32,34)"><circle r="13" fill="#3A1E10"/><circle r="11" fill="#F0C27A"/><circle r="8.5" fill="#D99A4E"/><circle r="6" fill="#F0C27A"/><circle r="3.5" fill="#4A2A5A"/></g>`},
  tafel: {grund: '#6B3E26', innen: `<g transform="translate(32,35) rotate(-12)"><rect x="-14" y="-9" width="28" height="22" rx="3" fill="#2A140A"/><rect x="-14" y="-12" width="28" height="22" rx="3" fill="url(#gChoc)"/><g fill="url(#gChocD)" stroke="#A06C48" stroke-width=".8"><rect x="-12" y="-10" width="7" height="8" rx="1.5"/><rect x="-3.5" y="-10" width="7" height="8" rx="1.5"/><rect x="5" y="-10" width="7" height="8" rx="1.5"/><rect x="-12" y="0" width="7" height="8" rx="1.5"/><rect x="-3.5" y="0" width="7" height="8" rx="1.5"/><rect x="5" y="0" width="7" height="8" rx="1.5"/></g></g>`},
  muetze: {grund: '#1F6B5A', innen: `<g transform="translate(32,34)"><path d="M-11 4h22v8h-22z" fill="#E9EDF5"/><path d="M-12 4c-6 -2 -6 -12 1 -12c1 -6 9 -8 11 -3c3 -5 11 -3 11 3c7 0 7 10 1 12z" fill="#fff"/><path d="M-11 8h22" stroke="#C8CFDC" stroke-width="1.2"/></g>`},
  spritzbeutel: {grund: '#2A3A6B', innen: `<g transform="translate(30,32) rotate(-35)"><path d="M-9 -12h18l-7 22h-4z" fill="#E9EDF5"/><path d="M-9 -12q9 -4 18 0" stroke="#C8CFDC" stroke-width="1.5" fill="none"/><path d="M-2 10h4l-1 5h-2z" fill="#9BA3B8"/></g><path d="M40 44q-4 0 -4 -3t4 -3q4 0 4 -3" stroke="#FFF3E0" stroke-width="3" fill="none" stroke-linecap="round"/>`},
  torte: {grund: '#7A1E2E', innen: `<g transform="translate(32,35)"><rect x="-14" y="1" width="28" height="11" rx="2" fill="#FFF3E0"/><rect x="-9" y="-8" width="18" height="10" rx="2" fill="#FFE0EC"/><path d="M-14 4q3.5 4 7 0t7 0t7 0t7 0M-9 -5q3 3 6 0t6 0t6 0" stroke="#FF8FB1" stroke-width="1.6" fill="none"/><circle cy="-12" r="3.2" fill="#ED1C24"/><path d="M0 -15q2 -3 4 -3" stroke="#2BD9A8" stroke-width="1.4" fill="none"/></g>`},
  chefmuetze: {grund: '#0F4A40', innen: `<g transform="translate(32,35)"><path d="M-11 4h22v8h-22z" fill="#E9EDF5"/><path d="M-12 4c-6 -2 -6 -12 1 -12c1 -6 9 -8 11 -3c3 -5 11 -3 11 3c7 0 7 10 1 12z" fill="#fff"/><path d="M-11 8h22" stroke="#C8CFDC" stroke-width="1.2"/><use href="#pStern" transform="translate(0,-2) scale(.5)" fill="#FFC531"/></g>`},
  besen: {grund: '#16304A', innen: `<g transform="translate(32,35) rotate(-22)"><rect x="-1.8" y="3" width="3.6" height="13" rx="1.8" fill="#E09A00"/><g fill="none" stroke="url(#gGold)" stroke-width="1.8"><path d="M0 3c-9 -4 -8 -19 0 -19s9 15 0 19"/><path d="M0 3c-4 -4 -4 -19 0 -19s4 15 0 19"/><path d="M0 3v-19"/></g></g><use href="#pStern" transform="translate(46,22) scale(.45)" fill="#FFC531"/>`},
  zylinder: {grund: '#8A6A1E', innen: `<g transform="translate(32,35)"><rect x="-8" y="-14" width="16" height="20" rx="2" fill="#1A1A1A"/><rect x="-8" y="1" width="16" height="4" fill="#ED1C24"/><ellipse cy="7" rx="14" ry="3.5" fill="#1A1A1A"/><path d="M-5 -12v12" stroke="#3A3A3A" stroke-width="1.5"/></g>`},
  krone: {grund: '#3A2E7A', innen: `<g transform="translate(32,35)"><path d="M-16 6l4-16 7 9 5-13 5 13 7-9 4 16z" fill="url(#gGold)"/><rect x="-16" y="6" width="32" height="6" rx="2" fill="#E09A00"/></g>`},
  kaiserkrone: {grund: '#5A1020', innen: `<g transform="translate(32,36)"><path d="M-14 8l-2-12 8 5 8-10 8 10 8-5-2 12z" fill="url(#gGold)"/><rect x="-14" y="8" width="28" height="5" rx="2" fill="#E09A00"/><path d="M0 -15v-5M-2.5 -17.5h5" stroke="#FFD27A" stroke-width="1.6"/><circle cx="0" cy="-11" r="2.2" fill="#ED1C24"/><circle cx="-8" cy="3" r="1.6" fill="#2BD9A8"/><circle cx="8" cy="3" r="1.6" fill="#38B6FF"/></g>`},
  orden: {grund: '#1E2A5A', innen: `<g transform="translate(32,33)"><path d="M-6 -16h12l-3 12h-6z" fill="#ED1C24"/><path d="M-1.6 -16h3.2l-.8 12h-1.6z" fill="#F4F1EA"/><circle cy="4" r="10" fill="url(#gGold)"/><use href="#pStern" transform="translate(0,4) scale(.65)" fill="#fff"/></g>`},
  lotus: {grund: '#2A1E5A', innen: `<g transform="translate(32,37)"><path d="M0 -14c5 5 5 12 0 16 -5-4-5-11 0-16z" fill="#FF8FB1"/><path d="M-2 2c-8 0-12-6-12-10 6 0 10 4 12 10zM2 2c8 0 12-6 12-10 -6 0-10 4-12 10z" fill="#FF5A8A"/><path d="M-12 5q12 6 24 0" stroke="#FFC531" stroke-width="2" fill="none"/></g>`},
  lorbeer: {grund: '#123A3A', innen: `<g transform="translate(32,35)"><path d="M-3 12c-10-4-12-16-6-24M3 12c10-4 12-16 6-24" stroke="#21B88E" stroke-width="1.6" fill="none"/><g fill="#2BD9A8"><ellipse cx="-10" cy="5" rx="2" ry="4.5" transform="rotate(-40 -10 5)"/><ellipse cx="-12" cy="-2" rx="2" ry="4.5" transform="rotate(-15 -12 -2)"/><ellipse cx="-11" cy="-9" rx="2" ry="4.5" transform="rotate(15 -11 -9)"/><ellipse cx="10" cy="5" rx="2" ry="4.5" transform="rotate(40 10 5)"/><ellipse cx="12" cy="-2" rx="2" ry="4.5" transform="rotate(15 12 -2)"/><ellipse cx="11" cy="-9" rx="2" ry="4.5" transform="rotate(-15 11 -9)"/></g><use href="#pStern" transform="translate(0,-1) scale(.6)" fill="url(#gGold)"/></g>`},
  strahlstern: {grund: '#4A0A2A', innen: `<g transform="translate(32,34)"><path d="M0 -15v3M0 12v3M-15 0h3M12 0h3M-10 -10l2 2M10 -10l-2 2M-10 10l2 -2M10 10l-2 -2" stroke="#FFD27A" stroke-width="1.6" stroke-linecap="round"/><use href="#pStern" fill="url(#gGold)"/></g>`},
  flamme: {grund: '#1A1030', innen: `<g transform="translate(32,35)"><path d="M0 -16c2 7 10 10 10 19a10 10 0 0 1-20 0c0-6 4-9 5-12 1 4 2 5 4 6 0-6-1-9 1-13z" fill="#FF5A3C"/><path d="M0 -4c1 4 5 6 5 10a5 5 0 0 1-10 0c0-3 2-5 3-7 1 3 2 3 2 3z" fill="#FFC531"/></g>`},
};

/* Kutterschüssel als vereinfachtes Symbol, Mitte bei 0,0, Breite 104 */
const schuessel = farbe => `<path d="M-52 0C-52 20-30 33 0 33S52 20 52 0z" fill="${farbe}"/><path d="M14 32C38 28 52 16 52 0H34C34 14 27 25 14 32z" fill="#000" opacity=".2"/><ellipse rx="52" ry="18" fill="${farbe}"/><ellipse rx="52" ry="18" fill="#fff" opacity=".45"/><ellipse cy="1" rx="44" ry="13.5" fill="#20263F"/><path d="M-41 5C-34 12-18 14.5 0 14.5S34 12 41 5C32 0 18-1 0-1S-32 0-41 5z" fill="#6B3E26"/><path d="M-30 6q14 5 30 5" stroke="#A9744C" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M-14 5L-7-7H7L14 5C8 9-8 9-14 5z" fill="${farbe}"/><path d="M-14 5L-7-7H7L14 5C8 9-8 9-14 5z" fill="#fff" opacity=".3"/><ellipse cy="-7" rx="7" ry="2.6" fill="#F4F5FB"/>`;
const MOTIVE = {
  waage: {grund: 'linear-gradient(135deg,#4A2A5A,#1A1030)', svg: `<svg width="146" height="104" viewBox="0 0 140 100" aria-hidden="true"><ellipse cx="70" cy="93" rx="34" ry="5" fill="#000" opacity=".28"/><path d="M67 20h6l3 66H64z" fill="#E09A00"/><rect x="50" y="84" width="40" height="8" rx="4" fill="#FFC531"/><path d="M24 34L70 22 116 14" stroke="#FFC531" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="70" cy="22" r="7" fill="#FFD98A"/><path d="M24 34L6 60M24 34L42 60M116 14L98 40M116 14L134 40" stroke="#FFD98A" stroke-width="1.8"/><g transform="translate(24,60.2) scale(.407)">${schuessel('#E5262B')}</g><g transform="translate(116,40.2) scale(.407)">${schuessel('#5B8FC7')}</g></svg>`},
  tafel: {grund: 'linear-gradient(135deg,#6B3E26,#2A140A)', svg: `<svg width="150" height="104" viewBox="0 0 150 104" aria-hidden="true"><g transform="translate(72,54) rotate(-10)"><rect x="-50" y="-30" width="100" height="66" rx="8" fill="#2A140A"/><g fill="url(#gChocD)" stroke="#A06C48" stroke-width="1"><rect x="-50" y="-34" width="100" height="66" rx="8" fill="url(#gChoc)"/>${tafel(3, 3).replace(/-42/g, '-46')}</g></g><g transform="translate(122,26) rotate(12)"><rect x="-13" y="-10" width="26" height="22" rx="4" fill="#2A140A"/><rect x="-13" y="-13" width="26" height="22" rx="4" fill="url(#gChoc)" stroke="#B07850"/><use href="#pStern" transform="translate(0,-2) scale(.75)" fill="url(#gGold)"/></g></svg>`},
  kutter: {grund: 'linear-gradient(135deg,#B3121A,#4A0A10)', svg: `<svg width="140" height="100" viewBox="0 0 140 100" aria-hidden="true"><ellipse cx="70" cy="76" rx="52" ry="12" fill="#2A0508" opacity=".5"/><path d="M18 52a52 18 0 0 0 104 0v-8H18z" fill="url(#gSilber)"/><ellipse cx="70" cy="44" rx="52" ry="18" fill="#D8DEE9"/><ellipse cx="70" cy="44" rx="40" ry="12" fill="#7B8496"/><ellipse cx="70" cy="44" rx="11" ry="4" fill="#C4CBD8"/><path d="M70 44l30-12 4 3-30 11z" fill="#F3F5FA"/><path d="M70 44l-28 10-3-3 29-9z" fill="#F3F5FA"/></svg>`},
  nuss: {grund: 'linear-gradient(135deg,#1C6B5A,#0A2A26)', svg: `<svg width="140" height="100" viewBox="0 0 140 100" aria-hidden="true"><ellipse cx="70" cy="91" rx="50" ry="5" fill="#000" opacity=".22"/><g transform="translate(97,60) rotate(10)"><ellipse rx="24" ry="25" fill="#8A4E20"/><ellipse rx="21.5" ry="22.5" fill="#F3DDB3"/><ellipse rx="6" ry="13" fill="#DDBB82"/><path d="M-13-9q-4 8 0 17" stroke="#fff" stroke-width="2.5" fill="none" opacity=".55" stroke-linecap="round"/></g><g transform="translate(52,57) rotate(-10)"><path d="M0-31C9-26 28-19 28 4 28 20 16 28 0 28S-28 20-28 4C-28-19-9-26 0-31z" fill="#A9652E"/><path d="M-9-23C-22-14-24 2-20 14c4-2 7-3 9-3C-15-2-14-13-9-23z" fill="#C98B4E"/><path d="M6-25c8 10 11 24 9 36M0-28c2 12 2 26 1 38" stroke="#8A4E20" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M-26 13C-14 7 14 7 26 13 22 24 12 28 0 28S-22 24-26 13z" fill="#E3BC8A"/><path d="M-15 18h.1M-5 21h.1M6 18h.1M15 20h.1M0 15h.1" stroke="#B98A54" stroke-width="2.6" stroke-linecap="round"/></g></svg>`},
  gummi: {grund: 'linear-gradient(135deg,#7A1E4A,#2A0A1C)', svg: `<svg width="140" height="100" viewBox="0 0 140 100" aria-hidden="true"><g opacity=".95"><path d="M40 78c-14 0-16-20-6-34 8-12 20-12 28 0 10 14 8 34-6 34z" fill="#FF4D6D"/><path d="M84 80c-14 0-16-22-4-36 8-10 18-10 26 0 12 14 10 36-4 36z" fill="#FFC531"/><path d="M62 52c-10 0-12-16-4-26 6-8 14-8 20 0 8 10 6 26-4 26z" fill="#2BD9A8"/></g><path d="M36 50q4-6 10-6M80 52q4-6 10-6M58 32q3-5 8-5" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55" fill="none"/></svg>`},
  mischer: {grund: 'linear-gradient(135deg,#16304A,#0A1424)', svg: `<svg width="140" height="100" viewBox="0 0 140 100" aria-hidden="true"><path d="M24 34h92v30a46 22 0 0 1-92 0z" fill="url(#gSilber)"/><ellipse cx="70" cy="34" rx="46" ry="12" fill="#D8DEE9"/><ellipse cx="70" cy="34" rx="36" ry="8" fill="#5A6478"/><path d="M40 34c10-6 20 6 30 0s20 6 30 0" stroke="#F3F5FA" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`},
  start: {grund: 'linear-gradient(135deg,#2A3266,#121633)', svg: `<svg width="96" height="96" viewBox="0 0 120 120" aria-hidden="true"><use href="#logoB"/></svg>`},
};
const motiv = m => MOTIVE[m] || MOTIVE.tafel;

const LOGO_SYMBOL = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="logoB" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="url(#gRot)"/><g transform="translate(60,64) rotate(-12)"><rect x="-38" y="-34" width="76" height="70" rx="9" fill="#3A1E10"/><rect x="-38" y="-38" width="76" height="70" rx="9" fill="url(#gChoc)"/><g fill="url(#gChocD)" stroke="#9B6542" stroke-width="1.2"><rect x="-33" y="-33" width="20" height="18" rx="3.5"/><rect x="-10" y="-33" width="20" height="18" rx="3.5"/><rect x="-33" y="-12" width="20" height="18" rx="3.5"/><rect x="-10" y="-12" width="20" height="18" rx="3.5"/><rect x="13" y="-12" width="20" height="18" rx="3.5"/><rect x="-33" y="9" width="20" height="18" rx="3.5"/><rect x="-10" y="9" width="20" height="18" rx="3.5"/><rect x="13" y="9" width="20" height="18" rx="3.5"/></g><rect x="13" y="-33" width="20" height="18" rx="3.5" fill="#2A140A" opacity=".55"/></g><g transform="translate(86,30) rotate(10)"><rect x="-15" y="-12" width="30" height="27" rx="5" fill="#3A1E10"/><rect x="-15" y="-15" width="30" height="27" rx="5" fill="url(#gChoc)" stroke="#B07850" stroke-width="1.4"/><use href="#pStern" transform="translate(0,-1.5) scale(.95)" fill="url(#gGold)"/></g></symbol></svg>`;

function abzeichenBild(a, offen) {
  const f = offen ? a.farbe : '#3A4270';
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M26 50l-8 26 12-6 6 10 6-22z" fill="${offen ? '#B3121A' : '#2C3463'}"/><path d="M54 50l8 26-12-6-6 10-6-22z" fill="${offen ? '#ED1C24' : '#2C3463'}"/><circle cx="40" cy="36" r="27" fill="${f}"/><circle cx="40" cy="36" r="21" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2.5"/><use href="#pStern" transform="translate(40,37) scale(1.3)" fill="${offen ? '#fff' : '#59628F'}"/></svg>`;
}

/* ---------- Zustand ---------- */
const Z = {kurse: [], kurs: {}, fp: null, bestellungen: [], filter: 'Alle'};

const leererFortschritt = () => ({v: 2, kapitel: {}, falsch: {}, geloest: {}, zaehler: {}, bestellungen: [], merk: {}, lernzeit: {}, zuletzt: null});

/* Gerätekennung: Zähler werden je Gerät geführt, damit der Abgleich sie nicht doppelt zählt. */
const GERAET = localStorage.getItem('schulungen.geraet') || (() => {
  const g = Math.random().toString(36).slice(2, 10); localStorage.setItem('schulungen.geraet', g); return g; })();
const zaehler = () => (Z.fp.zaehler[GERAET] = Z.fp.zaehler[GERAET] || {nachgeholt: 0, richtig: 0});
const summe = f => Object.values(Z.fp.zaehler || {}).reduce((a, z) => a + (z[f] || 0), 0);

/* ---------- Lernzeit ----------
   Gezählt wird nur, solange wirklich gelernt wird: ein Kapitel, eine Einzelfolie oder „Wiederholen“ ist offen,
   das Fenster ist sichtbar und hat den Fokus, und in den letzten 2 Minuten gab es eine Eingabe
   (bei einem laufenden Video im Fenster gilt 15 Minuten). Wechselt man in ein anderes Programm,
   minimiert das Fenster oder sperrt das iPhone, steht die Uhr. Abgelegt je Gerät, Tag und Kapitel:
   fp.lernzeit[geraet][JJJJ-MM-TT]["kurs/kapitel"] = Sekunden; der Abgleich nimmt je Feld den größeren Wert. */
const LZ = {takt: 5, leerlauf: 120, leerlaufVideo: 900, letzteEingabe: Date.now(), ungespeichert: 0};
const heuteSchluessel = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function lernOrt() {
  const h = location.hash.replace(/^#\/?/, '').split('/');
  if ((h[0] === 'kapitel' || h[0] === 'folie') && h[1] && h[2]) return schluessel(decodeURIComponent(h[1]), decodeURIComponent(h[2]));
  if (h[0] === 'wiederholen') return '_wiederholen/_';
  return null;
}
function lernzeitTakt() {
  if (!Z.fp) return;
  const ort = lernOrt();
  if (!ort || document.visibilityState !== 'visible' || !document.hasFocus()) return;
  const video = document.activeElement && document.activeElement.tagName === 'IFRAME';
  if ((Date.now() - LZ.letzteEingabe) / 1000 > (video ? LZ.leerlaufVideo : LZ.leerlauf)) return;
  const g = (Z.fp.lernzeit = Z.fp.lernzeit || {})[GERAET] = Z.fp.lernzeit[GERAET] || {};
  const tag = g[heuteSchluessel()] = g[heuteSchluessel()] || {};
  tag[ort] = (tag[ort] || 0) + LZ.takt;
  LZ.ungespeichert += LZ.takt;
  if (LZ.ungespeichert >= 60) lernzeitSichern(true);
}
function lernzeitSichern(ohneAbgleich) {
  if (!LZ.ungespeichert) return;
  LZ.ungespeichert = 0;
  speichern(ohneAbgleich);
}
function lernzeitStarten() {
  const eingabe = () => { LZ.letzteEingabe = Date.now(); };
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(e => window.addEventListener(e, eingabe, {passive: true, capture: true}));
  window.addEventListener('focus', eingabe);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') eingabe(); else lernzeitSichern(false); });
  window.addEventListener('pagehide', () => lernzeitSichern(false));
  setInterval(lernzeitTakt, LZ.takt * 1000);
}
/* Summen über alle Geräte; filter(tag, ort) wählt aus. */
function lernzeitSumme(filter = () => true) {
  let s = 0;
  for (const g of Object.values(Z.fp.lernzeit || {})) for (const [tag, orte] of Object.entries(g)) for (const [ort, sek] of Object.entries(orte)) if (filter(tag, ort)) s += sek;
  return s;
}
function dauerText(sek) {
  const m = Math.round(sek / 60);
  if (m < 1) return sek > 0 ? 'unter 1 Min.' : '0 Min.';
  const h = Math.floor(m / 60);
  return h ? `${h} Std. ${m % 60} Min.` : `${m} Min.`;
}

/* Alte Speicherform (v1) in die neue übernehmen. */
function aufbereiten(fp) {
  if (!fp || !fp.kapitel) return leererFortschritt();
  fp = Object.assign(leererFortschritt(), fp);
  if ((fp.v || 1) < 2) {
    fp.zaehler = {[GERAET]: {nachgeholt: fp.nachgeholt || 0, richtig: fp.richtigGesamt || 0}};
    delete fp.nachgeholt; delete fp.richtigGesamt; delete fp.tage; delete fp.nacht; fp.v = 2;
  }
  return fp;
}

async function api(pfad, opt) {
  const r = await fetch(pfad, opt);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).fehler || r.statusText);
  return r.json();
}

async function fortschrittLaden() {
  let lokal = null;
  try { lokal = JSON.parse(localStorage.getItem('schulungen.fp') || 'null'); } catch {}
  try {
    const srv = await api('/api/fortschritt');
    Z.fp = aufbereiten((srv && srv.kapitel) ? Abgleich.vereinen(srv, lokal || {}) : lokal);
  } catch { Z.fp = aufbereiten(lokal); }
}

let speichernTimer;
function speichern(ohneAbgleich) {
  try { localStorage.setItem('schulungen.fp', JSON.stringify(Z.fp)); }
  catch { toast('Speicher voll, Fortschritt nur auf dem Laptop gesichert'); }
  clearTimeout(speichernTimer);
  speichernTimer = setTimeout(() => {
    if (Z.modus === 'laptop') api('/api/fortschritt', {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(Z.fp)})
      .catch(() => toast('Fortschritt nur lokal gespeichert'));
    if (!ohneAbgleich) abgleichBald();
  }, 300);
}

/* ---------- Abgleich ---------- */
let abgleichTimer, abgleichLaeuft = false;
Z.abgleich = {zuletzt: localStorage.getItem('schulungen.abgleichZuletzt') || '', fehler: ''};
function abgleichBald() { clearTimeout(abgleichTimer); abgleichTimer = setTimeout(abgleichen, 1500); }

const kursKopf = k => Object.assign({}, k, {kapitel: (k.kapitel || []).map(c => ({id: c.id, titel: c.titel, dauer: c.dauer || 0,
  fragen: (c.abschnitte || []).filter(a => a.typ === 'quiz').reduce((n, a) => n + a.fragen.length, 0)}))});

function kurseUebernehmen(paket) {
  if (!paket || !paket.kurse) return;
  Z.kurs = {};
  paket.kurse.forEach(k => { Z.kurs[k.id] = k; });
  Z.kurse = paket.kurse.map(kursKopf).sort((a, b) => ((a.reihenfolge || 50) - (b.reihenfolge || 50)) || String(a.titel).localeCompare(b.titel));
  Z.kurseStand = paket.stand || '';
  Z.kurseHashes = paket.hashes || null;
}

async function abgleichen(sichtbar) {
  const e = Abgleich.laden();
  if (!e || abgleichLaeuft) return false;
  abgleichLaeuft = true;
  try {
    if (Z.modus === 'laptop') {
      const voll = await Promise.all(Z.kurse.map(k => api(`/api/kurs/${encodeURIComponent(k.id)}`)));
      try {
        const n = await Abgleich.kurseHochladen(e, voll, m => ladeAnzeige(m, 'hoch'));
        if (n) toast(n === 1 ? 'Kurs hochgeladen, das iPhone kann ihn jetzt holen' : `${n} Kurse hochgeladen, das iPhone kann sie jetzt holen`);
      } catch (err) { if (!sichtbar) toast(`Kurse nicht hochgeladen: ${err.message}`); throw err; }
      finally { ladeAnzeige(null); }
      Z.fp.bestellungen = Abgleich.vereinen({bestellungen: Z.fp.bestellungen}, {bestellungen: Z.bestellungen}).bestellungen;
    }
    const vorher = JSON.stringify(Z.fp);
    Z.fp = aufbereiten(Abgleich.vereinen(Z.fp, await Abgleich.fortschritt(e, Z.fp)));
    if (Z.modus === 'laptop') {
      for (const b of Z.fp.bestellungen) await api('/api/bestellungen', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)}).catch(() => {});
      Z.bestellungen = await api('/api/bestellungen').catch(() => Z.bestellungen);
    } else {
      let paket;
      try { paket = await Abgleich.kurseHolen(e, {stand: Z.kurseStand, kurse: Object.values(Z.kurs), hashes: Z.kurseHashes}, m => ladeAnzeige(m, 'holen')); }
      finally { ladeAnzeige(null); }
      if (paket && (paket.hashes || paket.stand !== Z.kurseStand)) { kurseUebernehmen(paket); await paketMerken(paket); }
      Z.bestellungen = Z.fp.bestellungen;
    }
    speichern(true);
    Z.abgleich = {zuletzt: new Date().toISOString(), fehler: ''};
    localStorage.setItem('schulungen.abgleichZuletzt', Z.abgleich.zuletzt);
    if (!L && (sichtbar || JSON.stringify(Z.fp) !== vorher)) { kopfAktualisieren(); route(); }
    return true;
  } catch (err) {
    Z.abgleich.fehler = err.message;
    if (sichtbar) toast(err.message);
    return false;
  } finally { abgleichLaeuft = false; }
}

/* Balken oben, solange Kurse übertragen werden. Beim Hochladen warnt das Fenster vor dem Schließen. */
let uebertragung = null;
function ladeAnzeige(m, art) {
  uebertragung = m ? art : null;
  let el = $('#uebertragung');
  if (!m) { if (el) { el.classList.remove('da'); setTimeout(() => { if (!uebertragung) el.remove(); }, 300); } return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'uebertragung'; el.className = 'uebertragung'; el.setAttribute('role', 'status');
    el.innerHTML = '<div class="uz"><span></span><b></b></div><div class="ub"><i></i></div><small></small>';
    document.body.append(el);
    requestAnimationFrame(() => el.classList.add('da'));
  } else el.classList.add('da');
  const p = Math.round(m.anteil * 100);
  el.querySelector('span').textContent = `${m.titel} ${art === 'hoch' ? 'wird hochgeladen' : 'wird geladen'}`;
  el.querySelector('b').textContent = art === 'hoch' ? `${p} %` : `${m.nr} von ${m.von}`;
  el.querySelector('i').style.width = `${Math.max(3, p)}%`;
  el.querySelector('small').textContent = art === 'hoch' ? 'Fenster bitte offen lassen' : 'App bitte offen lassen';
}
window.addEventListener('beforeunload', ev => { if (uebertragung === 'hoch') { ev.preventDefault(); ev.returnValue = ''; } });

/* Kurse auf dem iPhone offline vorhalten (Cache Storage verträgt größere Mengen als localStorage). */
async function paketMerken(p) { try { const c = await caches.open('schulungen-kurse'); await c.put('kurse.json', new Response(JSON.stringify(p))); } catch {} }
async function paketLaden() { try { const c = await caches.open('schulungen-kurse'); const r = await c.match('kurse.json'); return r ? r.json() : null; } catch { return null; } }

/* ---------- Kennzahlen ---------- */
const schluessel = (k, c) => `${k}/${c}`;
const sterneVon = (k, c) => (Z.fp.kapitel[schluessel(k, c)] || {}).sterne || 0;

function statistik() {
  const eintraege = Object.values(Z.fp.kapitel);
  const s = {
    sterne: eintraege.reduce((a, e) => a + (e.sterne || 0), 0),
    durchlaeufe: eintraege.reduce((a, e) => a + (e.versuche || 0), 0),
    geschafft: eintraege.filter(e => e.sterne > 0).length,
    voll: eintraege.filter(e => e.sterne === 3).length,
    nachgeholt: summe('nachgeholt'), richtigGesamt: summe('richtig'),
    welten: new Set(Object.keys(Z.fp.kapitel).filter(k => Z.fp.kapitel[k].sterne > 0).map(k => k.split('/')[0])).size,
    bestellt: Z.bestellungen.length, kurseDurch: 0, kurseVoll: 0,
    kapitelGesamt: 0,
  };
  for (const k of Z.kurse) {
    const kap = k.kapitel || [];
    s.kapitelGesamt += kap.length;
    if (kap.length && (k.status || 'fertig') === 'fertig') {
      if (kap.every(c => sterneVon(k.id, c.id) > 0)) s.kurseDurch++;
      if (kap.every(c => sterneVon(k.id, c.id) === 3)) s.kurseVoll++;
    }
  }
  return s;
}

function rangInfo(sterne) {
  let i = 0;
  const liste = rangListe(sterne);
  liste.forEach((r, j) => { if (sterne >= r.ab) i = j; });
  const naechst = liste[i + 1];
  return {i, liste, rang: liste[i], naechst, fehlt: naechst ? naechst.ab - sterne : 0};
}

const sterneText = n => `<span class="sterne" aria-label="${n} von 3 Sternen">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;

/* ---------- Rahmen ---------- */
function kopfAktualisieren() {
  const s = statistik();
  $('#ich').innerHTML = `<span class="stern" title="Sterne">${sternIcon('#FFC531', 17)}${s.sterne}</span><a href="#/einstellungen" class="zahnrad" aria-label="Abgleich und Einstellungen"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" fill="none" stroke="currentColor" stroke-width="2"/></svg></a>`;
}

function navMarkieren(name) {
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('an', a.dataset.nav === name));
}

function toast(t) {
  const el = $('#toast');
  el.textContent = t; el.classList.add('da');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('da'), 2600);
}

/* ---------- Rangleiste und Aufstiegsanimation ----------
   rangHtml(ziel, anzeige): Fenster von 5 Rängen um den Rang bei „ziel“ Sternen, gezeigt im Stand „anzeige“.
   rangAnimieren(box, von, nach): Leiste läuft von „von“ bis „nach“ Sterne; an jeder Schwelle springt das
   Schloss auf, das neue Abzeichen wächst mit Funkenkranz nach vorn. Bei neuem Rang zum Schluss Text und Konfetti.
   Bei „Bewegung reduzieren“ springt alles sofort in den Endstand.
   Gemerkt wird je Gerät in localStorage (RANG_GESEHEN), welcher Sternestand zuletzt gezeigt wurde. */
const RANG_GESEHEN = 'schulungen.rangGesehen';
const rangGesehen = () => { const v = localStorage.getItem(RANG_GESEHEN); return v === null ? null : Number(v); };
const rangGesehenSetzen = n => localStorage.setItem(RANG_GESEHEN, String(n));

function rangFenster(sterne) {
  const r = rangInfo(sterne), L = r.liste, von = Math.max(0, Math.min(r.i - 2, L.length - 5));
  return {r, L, fenster: L.slice(von, von + 5).map((x, k) => ({...x, j: von + k}))};
}
const rangAnteil = (L, j, s) => {
  const a = L[j].ab, b = L[j + 1] ? L[j + 1].ab : a + TITEL_ABSTAND;
  return Math.max(0, Math.min(1, (s - a) / (b - a)));
};
const rangMarke = (x, i, s) => x.j === i ? `<span class="akt"><span class="zz">${s}</span> ★</span>` : `${x.ab}`;

/* Rangnamen stehen immer in einer Zeile. Sind lange dabei, zeigt das Handy nur drei Ränge („fern“ = dort ausgeblendet). */
function rangHtml(ziel, anzeige = ziel) {
  const {L, fenster} = rangFenster(ziel);
  const i = rangInfo(anzeige).i;
  const lang = fenster.some(x => x.name.length > 10), t = rangInfo(ziel).i;
  const von = Math.max(0, Math.min(fenster.findIndex(x => x.j === t) - 1, fenster.length - 3));
  const fern = n => lang && (n < von || n > von + 2) ? 'fern' : '';
  return `<section class="raenge${lang ? ' lang' : ''}" aria-label="Dein Rang">
    <div class="rangreihe">${fenster.map((x, n) => `<div class="rang ${fern(n)} ${x.j === i ? 'akt' : ''} ${x.j > i ? 'zu' : ''}" data-j="${x.j}">${rangBild(x, x.j > i)}<span class="rn">${esc(x.name)}</span></div>`).join('')}</div>
    <div class="rangbalken">${fenster.map((x, n) => `<i class="${fern(n)}"><b data-j="${x.j}" style="width:${rangAnteil(L, x.j, anzeige) * 100}%"></b></i>`).join('')}</div>
    <div class="rangmarken">${fenster.map((x, n) => `<span class="${fern(n)}" data-j="${x.j}">${rangMarke(x, i, anzeige)}</span>`).join('')}</div>
    <div class="aufstiegtext" aria-live="polite"></div>
  </section>`;
}

async function rangAnimieren(box, von, nach) {
  if (!box || nach <= von) return;
  const {L} = rangFenster(nach);
  const iVon = rangInfo(von).i, iNach = rangInfo(nach).i;
  const text = box.querySelector('.aufstiegtext');
  const neuText = () => { if (iNach > iVon && text) { text.innerHTML = `Neuer Rang: <b>${esc(L[iNach].name)}</b>`; text.classList.add('da'); } };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    box.outerHTML = rangHtml(nach); const b2 = $('.raenge'); if (b2 && iNach > iVon) { const t = b2.querySelector('.aufstiegtext'); t.innerHTML = `Neuer Rang: <b>${esc(L[iNach].name)}</b>`; t.classList.add('da'); }
    return;
  }
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const zahl = () => box.querySelector('.rangmarken .zz');
  const zaehlen = (a, b, ms) => new Promise(fertig => {
    const t0 = performance.now();
    const schritt = t => {
      const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      const z = zahl(); if (z) z.textContent = Math.round(a + (b - a) * e);
      p < 1 ? requestAnimationFrame(schritt) : fertig();
    };
    requestAnimationFrame(schritt);
  });
  box.classList.add('laeuft');
  await warte(350);
  let s = von;
  for (let j = iVon; j <= iNach; j++) {
    const ende = j < iNach ? L[j + 1].ab : nach;
    const balken = box.querySelector(`.rangbalken b[data-j="${j}"]`);
    const ms = Math.round(450 + 900 * Math.max(0, rangAnteil(L, j, ende) - rangAnteil(L, j, s)));
    if (balken) {
      balken.style.transition = `width ${ms}ms cubic-bezier(.33,.8,.3,1)`;
      balken.classList.add('glimmt');
      requestAnimationFrame(() => { balken.style.width = rangAnteil(L, j, ende) * 100 + '%'; });
    }
    await zaehlen(s, ende, ms);
    if (balken) balken.classList.remove('glimmt');
    s = ende;
    if (j < iNach) await rangAufsteigen(box, L, j, j + 1, s);
  }
  box.classList.remove('laeuft');
  if (iNach > iVon) { neuText(); konfetti(3); }
}

async function rangAufsteigen(box, L, alt, neu, s) {
  const altEl = box.querySelector(`.rang[data-j="${alt}"]`), neuEl = box.querySelector(`.rang[data-j="${neu}"]`);
  if (altEl) altEl.classList.remove('akt');
  const mAlt = box.querySelector(`.rangmarken [data-j="${alt}"]`), mNeu = box.querySelector(`.rangmarken [data-j="${neu}"]`);
  if (mAlt) mAlt.textContent = L[alt].ab;
  if (mNeu) mNeu.innerHTML = `<span class="akt"><span class="zz">${s}</span> ★</span>`;
  if (neuEl) {
    neuEl.querySelector('svg').outerHTML = rangBild({...L[neu]}, false);
    neuEl.classList.remove('zu');
    neuEl.classList.add('akt', 'aufstieg');
    const f = document.createElement('div'); f.className = 'funken';
    for (let k = 0; k < 14; k++) { const i = document.createElement('i'); i.style.setProperty('--w', `${k * 360 / 14}deg`); i.style.animationDelay = `${(k % 2) * 60}ms`; f.appendChild(i); }
    neuEl.appendChild(f);
    setTimeout(() => { f.remove(); neuEl.classList.remove('aufstieg'); }, 1400);
  }
  await new Promise(r => setTimeout(r, 950));
}

/* ---------- Bibliothek ---------- */
function ansichtBibliothek() {
  navMarkieren('bibliothek');
  const s = statistik();
  // Rangleiste: sind seit dem letzten Besuch Sterne dazugekommen, läuft sie vom alten Stand nach.
  const gesehen = rangGesehen();
  const startSterne = gesehen === null ? s.sterne : Math.min(gesehen, s.sterne);
  rangGesehenSetzen(s.sterne);

  // Weiterlernen: zuletzt bearbeitetes Kurs/Kapitel, sonst erstes offenes
  let weiter = null;
  if (Z.fp.zuletzt) {
    const [kid] = Z.fp.zuletzt.split('/');
    const k = Z.kurse.find(x => x.id === kid);
    if (k) {
      const offen = k.kapitel.find(c => sterneVon(k.id, c.id) === 0) || k.kapitel.find(c => sterneVon(k.id, c.id) < 3);
      if (offen) weiter = {k, c: offen};
    }
  }
  if (!weiter) for (const k of Z.kurse) {
    const c = k.kapitel.find(c => sterneVon(k.id, c.id) === 0);
    if (c) { weiter = {k, c}; break; }
  }

  const faellig = [];
  for (const k of Z.kurse) for (const c of k.kapitel) {
    const st = sterneVon(k.id, c.id);
    if (st > 0 && st < 3) faellig.push({k, c, st});
  }

  const kats = ['Alle', ...new Set(Z.kurse.map(k => k.kategorie).filter(Boolean)), 'Begonnen'];
  const sichtbar = Z.kurse.filter(k => Z.filter === 'Alle' ? true
    : Z.filter === 'Begonnen' ? k.kapitel.some(c => sterneVon(k.id, c.id) > 0) : k.kategorie === Z.filter);
  const offeneBest = Z.bestellungen.filter(b => b.status === 'offen' || b.status === 'in Arbeit');

  $('#inhalt').innerHTML = `
  ${rangHtml(s.sterne, startSterne)}

  <section class="raster${faellig.length ? '' : ' zwei'}">
    <div class="kachel weiter">
      ${weiter ? `<div class="lbl">Weiterlernen</div>
        <h3>${esc(weiter.k.titel)} · Kapitel ${weiter.k.kapitel.indexOf(weiter.c) + 1}<br>${esc(weiter.c.titel)}</h3>
        <p>${weiter.c.dauer ? `${weiter.c.dauer} Minuten` : ''}${weiter.c.fragen ? ` · ${weiter.c.fragen} Quizfragen` : ''}</p>
        <div class="knoepfe"><a class="knopf" href="#/kapitel/${weiter.k.id}/${weiter.c.id}">Weiter ▸</a><a class="knopf zweit" href="#/kurs/${weiter.k.id}">Kapitel wählen</a></div>`
      : `<div class="lbl">Los geht's</div><h3>Was willst du als Nächstes lernen?</h3>
        <p>Bestelle eine Schulung, zum Beispiel „Fruchtgummi“ oder „Kugelmühlen“. Claude recherchiert und baut die Kapitel nach und nach.</p>
        <div class="knoepfe"><a class="knopf" href="#/bestellen">Schulung bestellen</a></div>`}
    </div>
    <div class="zahlen">
      <div class="kachel zahl"><div class="k"><div class="ico" style="background:#3A3115">${sternIcon()}</div>Sterne</div><div class="v">${s.sterne}</div></div>
      <div class="kachel zahl"><div class="k"><div class="ico" style="background:#3A1A1A"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M4 4h5v16H4zM10.5 4h4v16h-4zM16 5l3.6-1 3 14.6-3.6 1z" fill="#FF5A3C"/></svg></div>Themenwelten</div><div class="v">${s.welten}<small> / ${Z.kurse.length}</small></div></div>
      <div class="kachel zahl"><div class="k"><div class="ico" style="background:#123A33"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M5 12l4 4 10-10" stroke="#2BD9A8" stroke-width="3" fill="none" stroke-linecap="round"/></svg></div>Kapitel</div><div class="v">${s.geschafft}<small> / ${s.kapitelGesamt}</small></div></div>
      <div class="kachel zahl"><div class="k"><div class="ico" style="background:#16304A"><svg width="18" height="18" viewBox="0 0 24 24"><circle cx="12" cy="9" r="6" fill="none" stroke="#38B6FF" stroke-width="2.4"/><path d="M8 14l-2 8 6-3 6 3-2-8" fill="none" stroke="#38B6FF" stroke-width="2.4" stroke-linejoin="round"/></svg></div>Abzeichen</div><div class="v">${ABZEICHEN.filter(a => a.pruef(s)).length}<small> / ${ABZEICHEN.length}</small></div></div>
    </div>
    ${faellig.length ? `<div class="kachel faellig">
      <div class="z"><b style="font-size:15px;font-weight:700">Sterne nachholen</b><span style="color:var(--muted);font-size:12.5px">${faellig.length} Kapitel</span></div>
      ${faellig.slice(0, 4).map(f => `<a class="z" href="#/kapitel/${f.k.id}/${f.c.id}"><span>${esc(f.c.titel)}</span>${sterneText(f.st)}</a>`).join('')}
      <a class="knopf zweit" style="margin-top:auto" href="#/wiederholen">Wiederholen</a>
    </div>` : ''}
  </section>
  ${neuigkeitenHtml()}

  <div class="bibkopf"><h2>Deine Bibliothek</h2>
    <div class="filter" role="tablist">${kats.map(k => `<button class="chip ${k === Z.filter ? 'an' : ''}" data-filter="${esc(k)}" role="tab" aria-selected="${k === Z.filter}">${esc(k)}</button>`).join('')}</div>
  </div>
  <section class="bib">
    ${sichtbar.map(weltKarte).join('')}
    <a class="welt bestellen" href="#/bestellen">
      <div class="plus"><svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 4v16M4 12h16" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></svg></div>
      <div><div class="t">Neue Schulung bestellen</div>
      <div class="m" style="margin-top:6px;line-height:1.45">${offeneBest.length ? `In Arbeit: ${offeneBest.map(b => esc(b.thema)).join(', ')}` : 'Thema eingeben, Claude baut die Kapitel.'}</div></div>
    </a>
  </section>`;

  document.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => {
    const links = $('.filter').scrollLeft;
    Z.filter = b.dataset.filter; ansichtBibliothek();
    /* Zeile bleibt, wo sie war; der gewählte Knopf rückt ganz ins Bild */
    const f = $('.filter'), an = f.querySelector('.an'), r = f.getBoundingClientRect(), a = an.getBoundingClientRect();
    f.scrollLeft = links;
    const x = a.left - r.left, rand = 40;
    if (x - links < rand) f.scrollTo({left: x - rand, behavior: 'smooth'});
    else if (x + a.width - links > r.width - rand) f.scrollTo({left: x + a.width - r.width + rand, behavior: 'smooth'});
  });
  if (startSterne < s.sterne) rangAnimieren($('#inhalt .raenge'), startSterne, s.sterne);
}

function weltKarte(k) {
  const m = motiv(k.motiv);
  const n = k.kapitel.length;
  const st = k.kapitel.reduce((a, c) => a + sterneVon(k.id, c.id), 0);
  const fertig = k.kapitel.filter(c => sterneVon(k.id, c.id) > 0).length;
  const geplant = k.kapitelGeplant && k.kapitelGeplant > n ? k.kapitelGeplant : n;
  const inArbeit = (k.status || 'fertig') !== 'fertig';
  return `<a class="welt" href="#/kurs/${k.id}">
    <div class="bild" style="background:${m.grund}">${inArbeit ? `<span class="pille l">wächst noch</span>` : ''}<span class="pille">${geplant} Kapitel</span>${m.svg}</div>
    <div class="koerper"><div class="t">${esc(k.titel)}</div>
      <div class="m">${fertig ? `${fertig} von ${n} geschafft` : `${n} Kapitel bereit`}${inArbeit ? ` · ${geplant - n} folgen` : ''}</div>
      <div class="fort"><i style="width:${n ? st / (n * 3) * 100 : 0}%"></i></div>
      <div class="sterne" style="font-size:12.5px">★ ${st} / ${n * 3}</div></div></a>`;
}

/* ---------- Kursseite ---------- */
async function ansichtKurs(kid) {
  navMarkieren('bibliothek');
  const k = await kursLaden(kid);
  if (!k) return;
  const m = motiv(k.motiv);
  const n = k.kapitel.length;
  const st = k.kapitel.reduce((a, c) => a + sterneVon(k.id, c.id), 0);
  const min = k.kapitel.reduce((a, c) => a + (c.dauer || 0), 0);
  const geplant = (k.geplant || []).slice(n);
  const gelernt = lernzeitSumme((t, o) => o.startsWith(k.id + '/'));
  $('#inhalt').innerHTML = `
  <a class="zurueck" href="#/">‹ Bibliothek</a>
  <section class="held" style="background:${m.grund}">
    <div class="txt"><div class="lbl">${esc(k.kategorie || '')}</div><h1>${esc(k.titel)}</h1>
      ${k.beschreibung ? `<p>${esc(k.beschreibung)}</p>` : ''}
      <div class="werte"><span><b>${n}</b> Kapitel</span><span><b>${min}</b> Minuten</span><span><b>${st}</b> / ${n * 3} Sterne</span>${gelernt >= 60 ? `<span><b>${dauerText(gelernt)}</b> gelernt</span>` : ''}${k.stand ? `<span>Stand ${esc(k.stand)}</span>` : ''}</div></div>
    <div class="bild">${m.svg}</div>
  </section>
  <section class="kapliste">
    ${k.kapitel.map((c, i) => {
      const s = sterneVon(k.id, c.id);
      const fr = c.abschnitte.filter(a => a.typ === 'quiz').reduce((a, q) => a + q.fragen.length, 0);
      const lz = lernzeitSumme((t, o) => o === schluessel(k.id, c.id));
      return `<a class="kap ${s ? 'fertig' : ''} ${s === 3 ? 'voll' : ''}" href="#/kapitel/${k.id}/${c.id}">
        <div class="nr">${i + 1}</div><div><div class="t">${esc(c.titel)}</div><div class="m">${c.dauer || '?'} Min.${fr ? ` · ${fr} Fragen` : ''}${lz >= 60 ? ` · ${dauerText(lz)} gelernt` : ''}${c.untertitel ? ` · ${esc(c.untertitel)}` : ''}</div></div>
        <div class="rechts">${sterneText(s)}<span class="knopf ${s ? 'zweit' : ''}" style="padding:10px 16px;font-size:14px">${s ? (s === 3 ? 'Nochmal' : 'Sterne holen') : 'Start'}</span></div></a>`;
    }).join('')}
    ${geplant.map((t, i) => `<div class="kap geplant"><div class="nr">${n + i + 1}</div><div><div class="t">${esc(t)}</div><div class="m">wird erstellt</div></div></div>`).join('')}
  </section>`;
}

async function kursLaden(kid) {
  if (Z.kurs[kid]) return Z.kurs[kid];
  if (Z.modus !== 'laptop') { $('#inhalt').innerHTML = `<p class="laden">Kurs nicht gefunden. <a href="#/">Zur Bibliothek</a></p>`; return null; }
  try { return (Z.kurs[kid] = await api(`/api/kurs/${encodeURIComponent(kid)}`)); }
  catch { $('#inhalt').innerHTML = `<p class="laden">Kurs nicht gefunden. <a href="#/">Zur Bibliothek</a></p>`; return null; }
}

/* ---------- Einfaches Markdown ---------- */
function md(t, quellen) {
  const inline = s => esc(s)
    .replace(/\{EW\}/g, '<sup class="ew">*</sup>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[(\d+)\]/g, (x, n) => quellen && quellen.find(q => String(q.nr) === n) ? `<sup><a href="#" data-q="${n}">[${n}]</a></sup>` : x);
  const zeilen = String(t || '').split('\n');
  let html = '', liste = null, tabelle = [];
  const tabelleSchliessen = () => {
    if (!tabelle.length) return;
    const zeile = z => z.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    const kopf = zeile(tabelle[0]);
    const rumpf = tabelle.slice(2).map(zeile);
    html += `<div class="tabelle"><table><thead><tr>${kopf.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rumpf.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    tabelle = [];
  };
  const listeSchliessen = () => { if (liste) { html += `</${liste}>`; liste = null; } };
  let absatz = [];
  const absatzSchliessen = () => { if (absatz.length) { html += `<p>${inline(absatz.join(' '))}</p>`; absatz = []; } };
  for (const z of zeilen) {
    const s = z.trim();
    if (s.startsWith('|')) { absatzSchliessen(); listeSchliessen(); tabelle.push(s); continue; }
    tabelleSchliessen();
    if (!s) { absatzSchliessen(); listeSchliessen(); continue; }
    let m;
    if ((m = s.match(/^#{2,4}\s+(.*)/))) { absatzSchliessen(); listeSchliessen(); html += `<h3>${inline(m[1])}</h3>`; continue; }
    if ((m = s.match(/^>\s*(.*)/))) { absatzSchliessen(); listeSchliessen(); html += `<div class="merke">${sternIcon('#FFC531', 20)}<div>${inline(m[1])}</div></div>`; continue; }
    if ((m = s.match(/^[-*]\s+(.*)/)) || (m = s.match(/^\d+\.\s+(.*)/))) {
      absatzSchliessen();
      const typ = /^\d/.test(s) ? 'ol' : 'ul';
      if (liste !== typ) { listeSchliessen(); html += `<${typ}>`; liste = typ; }
      html += `<li>${inline(m[1])}</li>`; continue;
    }
    listeSchliessen(); absatz.push(s);
  }
  absatzSchliessen(); listeSchliessen(); tabelleSchliessen();
  return html;
}

/* ---------- Lernen ---------- */
let L = null;   // laufendes Kapitel

function mischen(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

async function ansichtKapitel(kid, cid) {
  const k = await kursLaden(kid);
  if (!k) return;
  const c = k.kapitel.find(x => x.id === cid);
  if (!c) { location.hash = `#/kurs/${kid}`; return; }
  // Schritte: Inhaltsabschnitte einzeln, Quizfragen einzeln
  const schritte = [];
  for (const a of c.abschnitte) {
    if (a.typ === 'quiz') a.fragen.forEach((f, i) => schritte.push({typ: 'frage', f, qi: `${a.id || 'q'}-${i}`}));
    else schritte.push(a);
  }
  L = {k, c, schritte, i: 0, richtig: 0, fragen: schritte.filter(s => s.typ === 'frage').length, falsch: [], beantwortet: new Set(), quizBegonnen: false, gespickt: false};
  document.body.classList.add('lernen');
  zeigeSchritt();
}

function lernRahmen(innen, fuss) {
  const anteil = L.i / L.schritte.length;
  // Zähler: Folien (inkl. Videos) ohne Fragen, im Quiz die Fragen für sich
  const akt = L.schritte[Math.min(L.i, L.schritte.length - 1)], frage = akt && akt.typ === 'frage';
  const gleich = L.schritte.filter(s => (s.typ === 'frage') === frage);
  const zaehler = `${frage ? 'Frage' : 'Folie'} ${gleich.indexOf(akt) + 1}/${gleich.length}`;
  $('#inhalt').innerHTML = `<div class="lern">
    <div class="lernkopf"><button class="zu" aria-label="Kapitel verlassen" id="zu">✕</button>
      <div class="schritte" role="progressbar" aria-valuenow="${Math.round(anteil * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.max(3, anteil * 100)}%"></i></div>
      <span class="zaehler">${zaehler}</span>
      <span style="color:var(--gold);font-weight:700;white-space:nowrap">${sternIcon('#FFC531', 18)} ${L.richtig}/${L.fragen}</span></div>
    <div class="blatt">${innen}</div>${fuss || ''}</div>`;
  $('#zu').onclick = () => { if (L.i === 0 || confirm('Kapitel verlassen? Der Fortschritt in diesem Durchgang geht verloren.')) verlassen(); };
}

function verlassen() {
  document.body.classList.remove('lernen');
  $('.rueck')?.remove();
  const kid = L.k.id; L = null;
  location.hash = `#/kurs/${kid}`;
}

function zeigeSchritt(ansehen = false) {
  $('.rueck')?.remove();
  scrollOben();
  while (!ansehen && L.i < L.schritte.length && L.schritte[L.i].typ === 'frage' && L.beantwortet.has(L.schritte[L.i].qi)) L.i++;
  if (L.i >= L.schritte.length) return kapitelEnde();
  const s = L.schritte[L.i];
  const kopf = `<div class="lerntitel">${esc(L.k.titel)} · Kapitel ${L.k.kapitel.indexOf(L.c) + 1}: ${esc(L.c.titel)}</div>`;
  const weiterKnopf = `<div class="lernfuss">${zurueckKnopf()}<button class="knopf" id="weiter">Weiter</button></div>`;
  if (s.typ === 'frage') return zeigeFrage(s, kopf);
  const innen = kopfZeile(kopf, L.k, L.c, s) + inhaltHtml(s, L.c);
  lernRahmen(innen, weiterKnopf);
  $('#weiter').onclick = () => { L.i++; zeigeSchritt(); };
  zurueckVerdrahten();
  aktionenVerdrahten(L.k, L.c, s);
  $('#weiter').focus({preventScroll: true});
}

function inhaltHtml(s, c) {
  let innen = s.typ === 'folie' ? '' : (s.titel ? `<h2>${esc(s.titel)}</h2>` : '');
  if (s.typ === 'video') {
    innen += `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(s.youtube)}?rel=0${s.start ? `&start=${+s.start}` : ''}" title="${esc(s.titel || 'Video')}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <div class="videoinfo">${s.kanal ? `YouTube · ${esc(s.kanal)}` : 'YouTube'}${s.hinweis ? ` · ${esc(s.hinweis)}` : ''}</div>`;
    if (s.text) innen += `<div class="text" style="margin-top:16px">${md(s.text, c.quellen)}</div>`;
  } else if (s.typ === 'text') {
    innen += `<div class="text">${md(s.text, c.quellen)}</div>`;
  } else if (s.typ === 'folie') {
    innen = folieHtml(s, c);
  } else if (s.typ === 'bild') {
    innen += `<figure class="abbildung"><img src="${esc(s.src || '')}" alt="${esc(s.alt || s.titel || 'Abbildung')}" loading="lazy">
      ${s.quelle ? `<figcaption>Quelle: ${esc(s.quelle)}</figcaption>` : ''}</figure>`;
    if (s.text) innen += `<div class="text" style="margin-top:16px">${md(s.text, c.quellen)}</div>`;
  } else if (s.typ === 'fakten') {
    innen += `<div class="fakten">${(s.werte || []).map(w => `<div><b>${esc(w.wert)}</b><span>${esc(w.label)}</span></div>`).join('')}</div>`;
    if (s.text) innen += `<div class="text" style="margin-top:16px">${md(s.text, c.quellen)}</div>`;
  }
  if (s.nachtrag && s.nachtrag.length) innen += s.nachtrag.map(n => `<div class="nachtrag"><div class="lbl">Nachgeliefert${n.datum ? ' · ' + esc(n.datum.split('-').reverse().join('.')) : ''}</div>
    ${n.frage ? `<div class="nfrage">${esc(n.frage)}</div>` : ''}<div class="text">${md(n.antwort, c.quellen)}</div></div>`).join('');
  if (innen.includes('class="ew"')) innen += '<p class="fussnote"><sup>*</sup> Erfahrungswert: Richtwert aus der Praxis, nicht gemessen oder genormt.</p>';
  if (c.quellen) {
    const nr = new Set([...JSON.stringify(s).matchAll(/\[(\d+)\]/g)].map(m => m[1]));
    (s.quellenNr || []).forEach(n => nr.add(String(n)));
    const q = c.quellen.filter(x => nr.has(String(x.nr)));
    if (q.length) innen += quellenBlock(q);
  }
  return innen;
}

const LESEZEICHEN = an => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.5L5 21V4.5a1 1 0 0 1 1-1z" fill="${an ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;
const folienSchluessel = (k, c, s) => `${k.id}/${c.id}/${s.id || 'a' + c.abschnitte.indexOf(s)}`;
const gemerktIst = sl => !!(Z.fp.merk && Z.fp.merk[sl] && Z.fp.merk[sl].an);

/* Kopfzeile über einer Folie: Kapitelname links, Lesezeichen und „Mehr dazu“ rechts. */
function kopfZeile(kopf, k, c, s) {
  const sl = folienSchluessel(k, c, s), an = gemerktIst(sl);
  const offen = (Z.fp.bestellungen || []).some(b => b.art === 'vertiefung' && b.folieSchluessel === sl && b.status === 'offen' && !((Z.kurse.find(x => x.id === k.id) || {}).antworten || {})[b.id]);
  return `<div class="kopfzeile">${kopf}<div class="aktionen">
    <button class="aktion" id="mehr" aria-label="Mehr Wissen zu dieser Folie anfordern"${offen ? ' disabled title="Anfrage läuft"' : ''}>${offen ? 'Angefragt' : 'Mehr dazu'}</button>
    <button class="aktion merk${an ? ' an' : ''}" id="merk" aria-pressed="${an}" aria-label="${an ? 'Lesezeichen entfernen' : 'Folie merken'}">${LESEZEICHEN(an)}</button></div></div>`;
}
function aktionenVerdrahten(k, c, s) {
  const sl = folienSchluessel(k, c, s);
  const m = $('#merk'); if (m) m.onclick = () => {
    const an = !gemerktIst(sl);
    Z.fp.merk = Z.fp.merk || {};
    Z.fp.merk[sl] = {an, t: new Date().toISOString(), titel: s.titel || ''};
    speichern();
    m.classList.toggle('an', an); m.setAttribute('aria-pressed', an); m.setAttribute('aria-label', an ? 'Lesezeichen entfernen' : 'Folie merken');
    m.innerHTML = LESEZEICHEN(an);
    toast(an ? 'Folie gemerkt, zu finden unter Wiederholen' : 'Lesezeichen entfernt');
  };
  const b = $('#mehr'); if (b) b.onclick = () => mehrDazu(k, c, s, sl, b);
}
function mehrDazu(k, c, s, sl, knopf) {
  if ($('.mehrfeld')) return;
  const box = document.createElement('div');
  box.className = 'mehrfeld';
  box.innerHTML = `<label for="mehrtext">Was willst du zu „${esc(s.titel || 'dieser Folie')}“ genauer wissen?</label>
    <textarea class="feld" id="mehrtext" placeholder="Leer lassen für allgemein mehr Tiefe, oder z. B.: Welche Hersteller bauen das? Gibt es Messwerte?"></textarea>
    <div class="fehler" id="mehrfehler" aria-live="polite"></div>
    <div class="mehrknopf"><button class="knopf zweit" id="mehrab">Abbrechen</button><button class="knopf" id="mehrok">Anfordern</button></div>`;
  $('.kopfzeile').after(box);
  $('#mehrtext').focus();
  $('#mehrab').onclick = () => box.remove();
  $('#mehrok').onclick = async () => {
    const b = {id: Math.random().toString(16).slice(2, 10), art: 'vertiefung', thema: `Vertiefung: ${s.titel || 'Folie'}`,
      wunsch: $('#mehrtext').value.trim(), kurs: k.id, kapitel: c.id, folie: s.id || '', folieSchluessel: sl, folieTitel: s.titel || '',
      kapitelTitel: `${k.titel} · Kapitel ${k.kapitel.indexOf(c) + 1}: ${c.titel}`, bestellt: zeitstempel(), status: 'offen'};
    const f = await bestellungSenden(b);
    if (f) { $('#mehrfehler').textContent = f; return; }
    box.remove(); knopf.textContent = 'Angefragt'; knopf.disabled = true;
    toast('Angefragt. Die Antwort kommt als Nachtrag auf diese Folie oder, wenn sie größer ist, als eigene Folie. Unter Bestellen siehst du, wann sie da ist.');
  };
}

/* Einzelne Folie ansehen (aus „Gemerkte Folien“), ohne Quiz und ohne Einfluss auf Sterne. */
async function ansichtFolie(kid, cid, fid) {
  navMarkieren(Z.vonSeite || 'bibliothek');
  const k = await kursLaden(kid); if (!k) return;
  const c = k.kapitel.find(x => x.id === cid);
  const s = c && c.abschnitte.find((a, i) => (a.id || 'a' + i) === fid);
  if (!s) { $('#inhalt').innerHTML = '<p class="leer">Diese Folie gibt es nicht mehr.</p>'; return; }
  const kopf = `<div class="lerntitel">${esc(k.titel)} · Kapitel ${k.kapitel.indexOf(c) + 1}: ${esc(c.titel)}</div>`;
  $('#inhalt').innerHTML = `<div class="lern einzeln"><div class="blatt">${kopfZeile(kopf, k, c, s)}${inhaltHtml(s, c)}</div>
    <div class="lernfuss"><button class="knopf zweit" id="folieZurueck">‹ Zurück</button><a class="knopf" href="#/kapitel/${kid}/${cid}">Kapitel öffnen</a></div></div>`;
  aktionenVerdrahten(k, c, s);
  $('#folieZurueck').onclick = () => { if (history.length > 1) history.back(); else location.hash = '#/'; };
}

function quellenBlock(q) {
  return `<details class="quellen"><summary>Quellen (${q.length})</summary><div>${q.map(x => `<span id="q${x.nr}">[${x.nr}] ${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.titel)}</a>` : esc(x.titel)}</span>`).join('<br>')}</div></details>`;
}

function zeigeFrage(s, kopf) {
  const f = s.f;
  if (L.beantwortet.has(s.qi)) {
    const w = (L.wahl || {})[s.qi];
    const innen = `${kopf}<div class="frage"><h3>${esc(f.frage)}</h3>
      <div class="antworten">${f.antworten.map((t, i) => `<button class="antwort ${i === f.richtig ? 'richtig' : i === w ? 'falsch' : ''}" disabled><span>${esc(t)}</span></button>`).join('')}</div>
      ${f.erklaerung ? `<p class="leer" style="margin-top:14px">${esc(f.erklaerung).replace(/\{EW\}/g, '<sup class="ew">*</sup>')}</p>` : ''}</div>`;
    lernRahmen(innen, `<div class="lernfuss">${zurueckKnopf()}<button class="knopf" id="weiter">Weiter</button></div>`);
    zurueckVerdrahten();
    $('#weiter').onclick = () => { L.i++; zeigeSchritt(); };
    return;
  }
  const reihen = mischen(f.antworten.map((t, i) => ({t, i})));
  const innen = `${kopf}<div class="frage"><h3>${esc(f.frage)}</h3>
    <div class="antworten">${reihen.map((a, n) => `<button class="antwort" data-i="${a.i}"><kbd>${n + 1}</kbd><span>${esc(a.t)}</span></button>`).join('')}</div></div>`;
  L.quizBegonnen = true;
  lernRahmen(innen, `<div class="lernfuss">${zurueckKnopf()}<button class="knopf" id="pruefen" disabled>Prüfen</button></div>`);
  zurueckVerdrahten();
  let wahl = null;
  const knoepfe = [...document.querySelectorAll('.antwort')];
  knoepfe.forEach(b => b.onclick = () => {
    knoepfe.forEach(x => x.classList.remove('gewaehlt'));
    b.classList.add('gewaehlt'); wahl = +b.dataset.i; $('#pruefen').disabled = false;
  });
  const pruefen = () => {
    if (wahl === null) return;
    const ok = wahl === f.richtig;
    knoepfe.forEach(b => { b.disabled = true; const i = +b.dataset.i;
      if (i === f.richtig) b.classList.add('richtig'); else if (i === wahl) b.classList.add('falsch'); b.classList.remove('gewaehlt'); });
    const key = `${L.k.id}/${L.c.id}/${s.qi}`;
    L.beantwortet.add(s.qi); (L.wahl = L.wahl || {})[s.qi] = wahl;
    if (ok) {
      L.richtig++;
      if (Z.fp.falsch[key]) { delete Z.fp.falsch[key]; Z.fp.geloest[key] = new Date().toISOString(); zaehler().nachgeholt++; }
    } else {
      Z.fp.falsch[key] = {frage: f.frage, kurs: L.k.id, kapitel: L.c.id, mal: ((Z.fp.falsch[key] || {}).mal || 0) + 1, t: new Date().toISOString()};
    }
    $('.lernfuss').remove();
    const r = document.createElement('div');
    r.className = `rueck ${ok ? 'ok' : 'nein'}`;
    r.innerHTML = `<div class="info"><b>${ok ? ['Richtig!', 'Genau!', 'Stark!', 'Sitzt!'][Math.floor(Math.random() * 4)] : 'Nicht ganz.'}</b>
      <p>${ok ? '' : `Richtig ist: <strong>${esc(f.antworten[f.richtig])}</strong>. `}${esc(f.erklaerung || '').replace(/\{EW\}/g, '<sup class="ew">*</sup>')}</p>${/\{EW\}/.test(f.erklaerung || '') ? '<p class="fussnote" style="margin-top:6px"><sup>*</sup> Erfahrungswert: Richtwert aus der Praxis, nicht gemessen oder genormt.</p>' : ''}</div>
      <button class="knopf ${ok ? 'gruen' : ''}" id="naechste">Weiter</button>`;
    document.body.appendChild(r);
    requestAnimationFrame(() => r.classList.add('da'));
    $('#naechste').onclick = () => { L.i++; zeigeSchritt(); };
    $('#naechste').focus({preventScroll: true});
  };
  $('#pruefen').onclick = pruefen;
  L.tasten = e => {
    if (!$('.antwort') || $('.antwort').disabled) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= knoepfe.length) document.querySelectorAll('.antwort')[n - 1].click();
    if (e.key === 'Enter' && wahl !== null) { e.preventDefault(); pruefen(); }
  };
}

document.addEventListener('keydown', e => { if (L && L.tasten) L.tasten(e); });
document.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (!q) return; e.preventDefault(); const d = document.querySelector('details.quellen'); if (d) d.open = true; document.getElementById('q' + q.dataset.q)?.scrollIntoView({behavior: 'smooth', block: 'center'}); });

function kapitelEnde() {
  const anteil = L.fragen ? L.richtig / L.fragen : 1;
  const sterne = Math.min(L.gespickt ? 2 : 3, anteil >= 1 ? 3 : anteil >= .8 ? 2 : anteil >= .5 ? 1 : 0);
  const key = schluessel(L.k.id, L.c.id);
  const alt = Z.fp.kapitel[key] || {sterne: 0, versuche: 0, bestAnteil: 0};
  const neuBest = sterne > alt.sterne;
  const vorher = ABZEICHEN.filter(a => a.pruef(statistik())).map(a => a.id);
  const sterneVor = statistik().sterne;
  Z.fp.kapitel[key] = {sterne: Math.max(alt.sterne, sterne), versuche: (alt.versuche || 0) + 1,
    bestAnteil: Math.max(alt.bestAnteil || 0, anteil), zuletzt: new Date().toISOString()};
  zaehler().richtig += L.richtig;
  Z.fp.zuletzt = key;
  speichern();
  const neueAbz = ABZEICHEN.filter(a => a.pruef(statistik()) && !vorher.includes(a.id));
  const sterneNach = statistik().sterne;
  const aufstieg = rangInfo(sterneNach).i > rangInfo(sterneVor).i;
  kopfAktualisieren();

  const idx = L.k.kapitel.indexOf(L.c);
  const naechstes = L.k.kapitel[idx + 1];
  $('#inhalt').innerHTML = `<div class="lern"><div class="ende blatt">
    <div class="endsterne">${[0, 1, 2].map(i => `<svg viewBox="-11 -11 22 22" class="${i < sterne ? 'an' : ''}" style="animation-delay:${.25 + i * .35}s"><use href="#pStern" fill="url(#gGold)"/></svg>`).join('')}</div>
    <h2>${sterne === 3 ? 'Perfekt!' : sterne ? 'Kapitel geschafft!' : 'Noch einmal versuchen?'}</h2>
    <p class="leer">${L.gespickt && anteil >= 1 ? 'Alle Fragen richtig, aber du bist im Quiz zurückgegangen: höchstens 2 Sterne. ' : ''}${sterne === 3 ? 'Alle Fragen richtig.' : sterne ? `Wiederhole das Kapitel, um ${3 - sterne === 1 ? 'den dritten Stern' : 'alle 3 Sterne'} zu holen.` : 'Für den ersten Stern brauchst du mindestens die Hälfte richtig.'}${neuBest && alt.sterne ? ' Neuer Bestwert!' : ''}</p>
    <div class="endwerte"><div><b>${L.richtig} / ${L.fragen}</b><span>richtig</span></div><div><b>${Math.round(anteil * 100)} %</b><span>Trefferquote</span></div><div><b>${Z.fp.kapitel[key].sterne} ★</b><span>Bestwert im Kapitel</span></div></div>
    ${aufstieg ? `<div class="kachel rangauf">${rangHtml(sterneNach, sterneVor)}</div>` : ''}
    ${neueAbz.map(a => `<div class="kachel" style="display:flex;align-items:center;gap:14px;text-align:left"><div style="width:60px">${abzeichenBild(a, true)}</div><div><div class="lbl">Neues Abzeichen</div><b style="font-size:17px">${esc(a.t)}</b><div class="leer" style="font-size:13px">${esc(a.m)}</div></div></div>`).join('')}
    <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-top:10px">
      ${sterne < 3 ? `<button class="knopf zweit" id="nochmal">Nochmal</button>` : ''}
      <a class="knopf zweit" href="#/kurs/${L.k.id}" id="uebersicht">Zur Übersicht</a>
      ${naechstes ? `<a class="knopf" href="#/kapitel/${L.k.id}/${naechstes.id}">Nächstes Kapitel ▸</a>` : ''}
    </div></div></div>`;
  if (sterne > 0) konfetti(sterne);
  if (aufstieg) {
    // erst die Kapitelsterne, dann läuft die Rangleiste; die Startseite wiederholt es nicht
    rangGesehenSetzen(sterneNach);
    setTimeout(() => rangAnimieren($('.rangauf .raenge'), sterneVor, sterneNach), 1500);
  }
  const nochmal = $('#nochmal');
  if (nochmal) nochmal.onclick = () => ansichtKapitel(L.k.id, L.c.id);
  document.body.classList.remove('lernen');
}

function konfetti(st) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'konfetti';
  const farben = ['#ED1C24', '#FFC531', '#2BD9A8', '#38B6FF', '#FF5A3C', '#8C5636'];
  for (let i = 0; i < 30 + st * 25; i++) {
    const e = document.createElement('i');
    e.style.left = Math.random() * 100 + 'vw';
    e.style.background = farben[i % farben.length];
    e.style.animationDuration = 1.8 + Math.random() * 1.8 + 's';
    e.style.animationDelay = Math.random() * .6 + 's';
    e.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.appendChild(e);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4500);
}

/* ---------- Abzeichen ---------- */
function ansichtAbzeichen() {
  navMarkieren('abzeichen');
  const s = statistik();
  const r = rangInfo(s.sterne);
  $('#inhalt').innerHTML = `
  <div class="seitenkopf"><h1>Abzeichen und Ränge</h1><p>Du bist <b style="color:var(--text)">${esc(r.rang.name)}</b>${r.naechst ? `, noch ${r.fehlt} Sterne bis ${esc(r.naechst.name)}` : ', der höchste Rang'}. Sterne bekommst du in jedem Kapitel: halb richtig 1, ab 80 % 2, alles richtig 3.</p></div>
  <div class="abz" style="margin-bottom:28px">${r.liste.map((x, j) => ({x, j})).filter(({j}) => j < STUFEN.length + TITEL.length * TITEL_STUFEN || j >= r.i).map(({x, j}) => `<div class="a ${j > r.i ? 'zu' : ''}">${rangBild(x, j > r.i)}<div class="t">${esc(x.name)}</div><div class="w">ab ${x.ab} ★</div></div>`).join('')}</div>
  ${lernzeitBlock()}
  <h2 class="h2">Abzeichen</h2>
  <div class="abz">${ABZEICHEN.map(a => { const o = a.pruef(s); return `<div class="a ${o ? '' : 'zu'}">${abzeichenBild(a, o)}<div class="t">${esc(a.t)}</div><div class="m">${esc(a.m)}</div>${o ? '<div class="w">erreicht</div>' : ''}</div>`; }).join('')}</div>`;
}

function lernzeitBlock() {
  const heute = new Date(), tage = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(heute); d.setDate(d.getDate() - i); tage.push(d); }
  const proTag = tage.map(d => lernzeitSumme(t => t === heuteSchluessel(d)));
  const max = Math.max(60, ...proTag);
  const woche = proTag.slice(-7).reduce((a, b) => a + b, 0);
  const kurse = Z.kurse.map(k => ({t: k.titel, s: lernzeitSumme((t, o) => o.startsWith(k.id + '/'))})).filter(x => x.s >= 60).sort((a, b) => b.s - a.s);
  const wt = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  return `<h2 class="h2">Lernzeit</h2>
  <div class="lernzeit">
    <div class="lz-zahlen"><div><b>${dauerText(proTag[13])}</b><span>heute</span></div><div><b>${dauerText(woche)}</b><span>letzte 7 Tage</span></div><div><b>${dauerText(lernzeitSumme())}</b><span>insgesamt</span></div></div>
    <div class="lz-balken" role="img" aria-label="Lernzeit der letzten 14 Tage">${tage.map((d, i) => `<div class="lz-tag${i === 13 ? ' heute' : ''}" title="${d.getDate()}.${d.getMonth() + 1}.: ${dauerText(proTag[i])}"><i style="height:${Math.round(proTag[i] / max * 100)}%"></i><span>${wt[d.getDay()]}</span></div>`).join('')}</div>
    ${kurse.length ? `<div class="lz-kurse">${kurse.map(x => `<div><span>${esc(x.t)}</span><b>${dauerText(x.s)}</b></div>`).join('')}</div>` : ''}
    <p class="lz-hinweis">Gezählt wird nur, solange ein Kapitel offen ist und du dabei bist: Fenster im Vordergrund und eine Eingabe in den letzten 2 Minuten, bei einem Video 15 Minuten.</p>
  </div>`;
}

/* ---------- Wiederholen ---------- */
function ansichtWiederholen() {
  navMarkieren('wiederholen');
  const offen = [];
  for (const k of Z.kurse) for (const c of k.kapitel) {
    const st = sterneVon(k.id, c.id);
    if (st > 0 && st < 3) offen.push({k, c, st});
  }
  const falsch = Object.values(Z.fp.falsch);
  const nachKapitel = {};
  falsch.forEach(f => { const s = `${f.kurs}/${f.kapitel}`; nachKapitel[s] = (nachKapitel[s] || 0) + 1; });
  const titel = s => { const [kid, cid] = s.split('/'); const k = Z.kurse.find(x => x.id === kid); const c = k && k.kapitel.find(x => x.id === cid); return {k, c}; };
  const gemerkt = Object.entries(Z.fp.merk || {}).filter(([, m]) => m.an).sort((x, y) => (y[1].t || '').localeCompare(x[1].t || ''));
  $('#inhalt').innerHTML = `
  <div class="seitenkopf"><h1>Wiederholen</h1><p>Hier holst du fehlende Sterne und übst Fragen, die du falsch beantwortet hast. Jedes Kapitel ist beliebig oft wiederholbar; es zählt dein Bestwert.</p></div>
  <h2 class="h2">Fehlende Sterne</h2>
  <div class="kapliste">${offen.length ? offen.map(o => `<a class="kap fertig" href="#/kapitel/${o.k.id}/${o.c.id}"><div class="nr">${o.k.kapitel.indexOf(o.c) + 1}</div><div><div class="t">${esc(o.c.titel)}</div><div class="m">${esc(o.k.titel)}</div></div><div class="rechts">${sterneText(o.st)}<span class="knopf" style="padding:10px 16px;font-size:14px">Sterne holen</span></div></a>`).join('')
    : `<p class="leer">Nichts offen. Kapitel mit 1 oder 2 Sternen erscheinen hier.</p>`}</div>
  <h2 class="h2">Falsch beantwortete Fragen</h2>
  <div class="kapliste">${Object.keys(nachKapitel).length ? Object.entries(nachKapitel).map(([s, n]) => { const {k, c} = titel(s); if (!k || !c) return ''; return `<a class="kap" href="#/kapitel/${k.id}/${c.id}"><div class="nr" style="background:var(--bad2);color:var(--bad)">${n}</div><div><div class="t">${esc(c.titel)}</div><div class="m">${esc(k.titel)} · ${n} Frage${n > 1 ? 'n' : ''} offen</div></div><div class="rechts"><span class="knopf zweit" style="padding:10px 16px;font-size:14px">Üben</span></div></a>`; }).join('')
    : `<p class="leer">Keine offenen Fehlerfragen.</p>`}</div>
  <h2 class="h2" id="gemerkt">Gemerkte Folien</h2>
  <div class="kapliste">${gemerkt.length ? gemerkt.map(([sl, m]) => { const [kid, cid, fid] = sl.split('/'); const {k, c} = titel(`${kid}/${cid}`); if (!k || !c) return '';
    return `<a class="kap" href="#/folie/${kid}/${cid}/${fid}"><div class="nr merknr">${LESEZEICHEN(true)}</div><div><div class="t">${esc(m.titel || fid)}</div><div class="m">${esc(k.titel)} · Kapitel ${k.kapitel.indexOf(c) + 1}: ${esc(c.titel)}</div></div><div class="rechts"><span class="knopf zweit" style="padding:10px 16px;font-size:14px">Ansehen</span></div></a>`; }).join('')
    : `<p class="leer">Noch nichts gemerkt. Tippe in einem Kapitel oben rechts auf das Lesezeichen, um eine Folie hier abzulegen.</p>`}</div>`;
}

/* ---------- Bestellen ---------- */
/* Bestellung oder Vertiefungsanfrage ablegen; Rückgabe: Fehlertext oder ''. */
async function bestellungSenden(b) {
  if (Z.modus === 'laptop') {
    try { await api('/api/bestellungen', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)}); }
    catch (err) { return `Ging nicht durch: ${err.message}`; }
  } else if (!Abgleich.laden()) return 'Erst den Abgleich einrichten (Zahnrad oben), sonst kommt es nicht bei Claude an.';
  Z.fp.bestellungen.push(b);
  if (Z.modus === 'laptop') Z.bestellungen.push(b); else Z.bestellungen = Z.fp.bestellungen;
  speichern();
  return '';
}
const zeitstempel = () => { const d = new Date(), zwei = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())} ${zwei(d.getHours())}:${zwei(d.getMinutes())}`; };

/* Neuigkeiten: was sich an Kursen geändert hat (Antworten auf „Mehr dazu“, neue Folien, Videos, Kapitel).
   Stehen in kurs.json unter "neuigkeiten"; gesehene merkt sich der Fortschritt (fp.gesehen), auf allen Geräten. */
const NEU_ART = {nachtrag: 'Antwort auf deine Frage', folie: 'Neue Folie', video: 'Neues Video', kapitel: 'Neues Kapitel', aenderung: 'Geändert'};
function vorherAbgeschlossen(k, c, n) {
  const e = Z.fp.kapitel[schluessel(k.id, c.id)];
  return !!(e && e.sterne > 0 && e.zuletzt && e.zuletzt < (n.zeit || n.datum));
}
function neuigkeitenListe() {
  const g = Z.fp.gesehen || {}, l = [];
  for (const k of Z.kurse) for (const n of (k.neuigkeiten || [])) if (!g[n.id]) {
    const c = k.kapitel.find(x => x.id === n.kapitel);
    if (n.kapitel && !c) continue;
    // Antworten auf eigene „Mehr dazu“-Anfragen immer; neue Folien nur, wenn das Kapitel vorher schon abgeschlossen war.
    // Alles andere wird still ins Kapitel eingebaut.
    if (!n.anfrage && !(n.hinweis && c && vorherAbgeschlossen(k, c, n))) continue;
    l.push({k, c, n});
  }
  return l.sort((a, b) => String(b.n.datum).localeCompare(String(a.n.datum)));
}
function neuigkeitenHtml() {
  const l = neuigkeitenListe();
  if (!l.length) return '';
  return `<section class="neuigkeiten" aria-label="Neu für dich"><div class="neukopf"><h2 class="h2">Neu für dich <span class="anzahl">${l.length}</span></h2>
    <button class="knopf zweit klein" id="allegesehen">Alle als gesehen markieren</button></div>
    <div class="neuliste">${neuGruppen(l).map(g => {
      const {k, c} = g[0], n = g[0].n;
      const ziel = x => x.n.folie ? `#/folie/${k.id}/${x.n.kapitel}/${x.n.folie}` : x.n.kapitel ? `#/kapitel/${k.id}/${x.n.kapitel}` : `#/kurs/${k.id}`;
      const ort = `${esc(k.titel)}${c ? ` · Kapitel ${k.kapitel.indexOf(c) + 1}: ${esc(c.titel)}` : ''}${n.datum ? ` · ${esc(n.datum.split('-').reverse().join('.'))}` : ''}`;
      if (g.length === 1) return `<a class="neu" href="${ziel(g[0])}" data-neu="${esc(n.id)}"><span class="neuart na-${esc(n.art || 'neu')}">${esc(NEU_ART[n.art] || 'Neu')}</span>
        <b>${esc(n.titel || '')}</b><span class="m">${ort}</span>
        ${n.text ? `<span class="neutext">${md(n.text).replace(/^<p>|<\/p>$/g, '')}</span>` : ''}</a>`;
      return `<div class="neu gruppe"><span class="neuart na-aenderung">${g.length} ${g.every(x => x.n.art === 'folie') ? 'neue Folien' : 'Folien überarbeitet'}</span><span class="m">${ort}</span>
        <ul>${g.map(x => `<li><a href="${ziel(x)}" data-neu="${esc(x.n.id)}"><b>${esc(x.n.titel || '')}</b>${x.n.text ? `<span>${esc(x.n.text)}</span>` : ''}</a></li>`).join('')}</ul>
        <button class="knopf zweit klein" data-neugruppe="${esc(g.map(x => x.n.id).join(' '))}">Alle gesehen</button></div>`;
    }).join('')}</div></section>`;
}
/* Änderungen am selben Kapitel und Tag zu einer Karte bündeln (neue Kapitel und Antworten bleiben einzeln). */
function neuGruppen(l) {
  const gruppen = new Map();
  for (const x of l) {
    const b = ['aenderung', 'folie', 'video'].includes(x.n.art) ? `${x.k.id}|${x.n.kapitel}|${x.n.datum}|${x.n.art === 'video' ? 'v' : 'a'}` : x.n.id;
    if (!gruppen.has(b)) gruppen.set(b, []);
    gruppen.get(b).push(x);
  }
  return [...gruppen.values()];
}
function gesehen(ids) {
  Z.fp.gesehen = Z.fp.gesehen || {};
  const t = new Date().toISOString();
  ids.forEach(id => { Z.fp.gesehen[id] = t; });
  speichern();
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-neu]'); if (a) gesehen([a.dataset.neu]);
  const ng = e.target.closest('[data-neugruppe]'); if (ng) { gesehen(ng.dataset.neugruppe.split(' ')); ng.closest('.neu').remove(); if (!document.querySelector('.neuliste .neu')) $('.neuigkeiten')?.remove(); }
  if (e.target.closest('#allegesehen')) { gesehen(neuigkeitenListe().map(x => x.n.id)); $('.neuigkeiten')?.remove(); }
});

/* Ältere Server liefern in der Kursübersicht keine Antworten und Neuigkeiten mit: dann aus dem vollen Kurs holen. */
async function kurseErgaenzen() {
  for (const k of Z.kurse) {
    if ('neuigkeiten' in k && 'antworten' in k) continue;
    try { const v = await api(`/api/kurs/${encodeURIComponent(k.id)}`); k.neuigkeiten = v.neuigkeiten || []; k.antworten = v.antworten || {}; } catch (e) {}
  }
}

function ansichtBestellen() {
  navMarkieren('bestellen');
  const st = {offen: ['offen', 'bestellt'], 'in Arbeit': ['arbeit', 'in Arbeit'], fertig: ['fertig', 'fertig'], 'zurückgezogen': ['zurueck', 'zurückgezogen']};
  $('#inhalt').innerHTML = `
  <div class="seitenkopf"><h1>Neue Schulung bestellen</h1><p>Beschreibe, was du lernen willst. Die Bestellung landet bei Claude und wird beim nächsten Sitzungsstart gemeldet. Claude recherchiert, baut die Themenwelt in Etappen und stellt die ersten Kapitel zur Ansicht in die Bibliothek.</p></div>
  <form class="formular" id="form" novalidate>
    <label>Thema<input class="feld" id="thema" placeholder="Fruchtgummi" autocomplete="off"></label>
    <label>Detailtiefe
      <div class="regler"><input type="range" id="umfang" min="1" max="10" step="1" value="5" aria-describedby="umfangtext"><output id="umfangwert">5/10</output></div>
      <span class="notiz" id="umfangtext"></span></label>
    <label>Schlagworte
      <input class="feld" id="schlagworte" placeholder="Gelatine gegen Pektin, Mogul-Anlagen, Kochen unter Vakuum, wo passt ein Kutter" autocomplete="off"></label>
    <label>Anmerkungen
      <textarea class="feld" id="wunsch" placeholder="Anlass, Kunde, Fragen, die du beantwortet haben willst"></textarea></label>
    <label>Gebraucht bis<input class="feld" id="bis" type="date" style="max-width:220px"></label>
    <div class="fehler" id="fehler" aria-live="polite"></div>
    <button class="knopf" type="submit" style="align-self:flex-start">Bestellen</button>
  </form>
  <h2 class="h2">Deine Bestellungen und Anfragen</h2>
  <div class="bestliste">${Z.bestellungen.length ? Z.bestellungen.slice().reverse().map(b => {
    const aw = b.art === 'vertiefung' && ((Z.kurse.find(k => k.id === b.kurs) || {}).antworten || {})[b.id];
    const s = aw ? ['fertig', 'beantwortet'] : (st[b.status] || ['offen', b.status]);
    const ziel = b.art === 'vertiefung' && b.kurs && (aw || b.status === 'fertig') ? `#/folie/${esc(b.kurs)}/${esc((aw && aw.kapitel) || b.kapitel)}/${esc((aw && aw.folie) || b.folie)}` : '';
    return `<${ziel ? `a href="${ziel}"` : 'div'} class="best${aw ? ' mitantwort' : ''}${ziel ? ' klickbar' : ''}"><div><div class="t">${b.art === 'vertiefung' ? `<span class="vtag">Mehr dazu</span> ${esc(b.folieTitel || b.thema)}` : esc(b.thema)}</div><div class="m">${b.art === 'vertiefung' ? esc(b.kapitelTitel || '') + ' · ' : ''}bestellt ${esc(b.bestellt)}${b.umfang && b.art !== 'vertiefung' ? ` · Tiefe ${b.umfang}/10` : ''}${b.bis ? ` · bis ${esc(b.bis.split('-').reverse().join('.'))}` : ''}${b.wunsch ? ` · ${esc(b.wunsch.slice(0, 90))}${b.wunsch.length > 90 ? '…' : ''}` : ''}</div>${aw ? `<div class="antwort-kurz">${aw.kurz ? md(aw.kurz) : ''}<span class="mehrlink">${aw.art === 'folie' ? 'Neue Folie ansehen' : 'Auf der Folie ansehen'} ›</span></div>` : ''}</div>
      <span class="status ${s[0]}">${esc(s[1])}</span>${ziel && !aw ? '<span class="mehrlink" style="margin-left:8px">Ansehen ›</span>' : ''}${b.status === 'offen' && !aw ? `<button class="knopf zweit" style="padding:8px 12px;font-size:13px" data-zurueck="${b.id}">Zurückziehen</button>` : ''}</${ziel ? 'a' : 'div'}>`;
  }).join('') : '<p class="leer">Noch keine Bestellungen.</p>'}</div>`;

  const UMFANG = ['', 'Steckbrief: das Wichtigste in Kürze', 'Kurzüberblick', 'Überblick mit Beispielen', 'Grundwissen',
    'Solides Grundwissen mit Zahlen', 'Fachwissen', 'Fachwissen mit Details und Praxis', 'Fachbuch-Tiefe', 'Fachbuch plus Spezialwissen', 'Expertenwissen bis ins Letzte'];
  const umfangZeigen = () => { const v = +$('#umfang').value; $('#umfangwert').textContent = `${v}/10`; $('#umfangtext').textContent = UMFANG[v]; };
  $('#umfang').oninput = umfangZeigen; umfangZeigen();
  $('#thema').oninput = () => { $('#fehler').textContent = ''; };
  $('#form').onsubmit = async e => {
    e.preventDefault();
    const thema = $('#thema').value.trim();
    if (!thema) { $('#fehler').textContent = 'Gib ein Thema ein.'; $('#thema').focus(); return; }
    const d = new Date(), zwei = n => String(n).padStart(2, '0');
    const b = {id: Math.random().toString(16).slice(2, 10), thema, wunsch: $('#wunsch').value.trim(), umfang: +$('#umfang').value,
      schlagworte: $('#schlagworte').value.split(',').map(x => x.trim()).filter(Boolean), bis: $('#bis').value,
      bestellt: `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())} ${zwei(d.getHours())}:${zwei(d.getMinutes())}`, status: 'offen'};
    const fehler = await bestellungSenden(b);
    if (fehler) { $('#fehler').textContent = fehler; return; }
    toast(`„${thema}“ bestellt`);
    ansichtBestellen(); kopfAktualisieren();
  };
  document.querySelectorAll('[data-zurueck]').forEach(b => b.onclick = async () => {
    if (!confirm('Bestellung zurückziehen?')) return;
    const jetzt = new Date().toISOString();
    for (const liste of [Z.fp.bestellungen, Z.bestellungen]) for (const x of liste) if (x.id === b.dataset.zurueck) { x.status = 'zurückgezogen'; x.geaendert = jetzt; }
    if (Z.modus === 'laptop') await api(`/api/bestellungen/${b.dataset.zurueck}`, {method: 'DELETE'}).catch(() => {});
    speichern();
    ansichtBestellen();
  });
}

/* ---------- Einstellungen und Abgleich ---------- */
function ansichtEinstellungen() {
  navMarkieren('');
  const e = Abgleich.laden();
  const zf = Abgleich.ausZeiterfassung();
  const zeit = Z.abgleich.zuletzt ? new Date(Z.abgleich.zuletzt).toLocaleString('de-DE', {dateStyle: 'short', timeStyle: 'short'}) : 'noch nie';
  $('#inhalt').innerHTML = `
  <div class="seitenkopf"><h1>Abgleich</h1><p>Kurse und Fortschritt gehen verschlüsselt in dein privates GitHub-Repo, Ordner <b style="color:var(--text)">schulungen</b>. So hast du am Laptop und auf dem iPhone denselben Stand. Token und Passwort bleiben nur auf diesem Gerät.</p></div>
  <div class="formular">
    <div class="best" style="background:var(--bg2)"><div><div class="t">${e ? 'Eingerichtet' : 'Nicht eingerichtet'}</div>
      <div class="m">${Z.modus === 'laptop' ? 'Laptop: lädt Kurse und Fortschritt hoch' : 'Unterwegs: holt Kurse und gleicht Fortschritt ab'} · zuletzt ${esc(zeit)}${Z.abgleich.fehler ? ` · <span style="color:var(--bad)">${esc(Z.abgleich.fehler)}</span>` : ''}</div></div>
      ${e ? '<button class="knopf" id="jetzt" style="margin-left:auto">Jetzt abgleichen</button>' : ''}</div>
    ${!e && zf ? `<button class="knopf gruen" id="uebernehmen" style="align-self:flex-start">Von der Zeiterfassung übernehmen</button><p class="leer" style="font-size:13px">Nimmt Repo, Token und Passwort der Zeiterfassung auf diesem Gerät.</p>` : ''}
    <label>Privates Repo<input class="feld" id="repo" placeholder="name/zeiterfassung-daten" value="${esc(e ? e.repo : '')}" autocomplete="off"></label>
    <label>Token <small>Fine-grained Token mit „Contents: Read and write“ für dieses Repo</small><input class="feld" id="token" type="password" placeholder="${e ? 'gespeichert' : 'Token einfügen'}" autocomplete="off"></label>
    <label>Passwort <small>dasselbe auf allen Geräten, sonst lassen sich die Daten nicht lesen</small><input class="feld" id="pw" type="password" placeholder="${e ? 'gespeichert' : ''}" autocomplete="new-password"></label>
    <div class="fehler" id="fehler" aria-live="polite"></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="knopf" id="sichern">Speichern und abgleichen</button>${e ? '<button class="knopf zweit" id="trennen">Abgleich entfernen</button>' : ''}</div>
  </div>`;
  const los = async () => { $('#fehler').textContent = 'Gleiche ab …'; const ok = await abgleichen(true); if (location.hash === '#/einstellungen') { ansichtEinstellungen(); if (ok) toast('Abgeglichen'); } };
  if ($('#jetzt')) $('#jetzt').onclick = los;
  if ($('#uebernehmen')) $('#uebernehmen').onclick = () => { Abgleich.speichern(zf); los(); };
  if ($('#trennen')) $('#trennen').onclick = () => { if (confirm('Abgleich auf diesem Gerät entfernen? Die Daten im Repo bleiben.')) { Abgleich.loeschen(); ansichtEinstellungen(); } };
  $('#sichern').onclick = () => {
    const repo = $('#repo').value.trim(), token = $('#token').value.trim() || (e && e.token), pw = $('#pw').value || (e && e.passwort);
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo.replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/\.git$/i, ''))) { $('#fehler').textContent = 'Repo bitte als name/repo angeben.'; return; }
    if (!token) { $('#fehler').textContent = 'Token fehlt.'; return; }
    if (!pw || pw.length < 8) { $('#fehler').textContent = 'Passwort fehlt oder ist kürzer als 8 Zeichen.'; return; }
    Abgleich.speichern({repo, token, passwort: pw}); los();
  };
}

/* ---------- Router ---------- */
async function route() {
  const h = location.hash.replace(/^#\/?/, '').split('/');
  if (h[0] !== 'kapitel') { document.body.classList.remove('lernen'); $('.rueck')?.remove(); L = null; }
  scrollOben();
  switch (h[0]) {
    case 'kurs': return ansichtKurs(h[1]);
    case 'kapitel': return ansichtKapitel(h[1], h[2]);
    case 'abzeichen': return ansichtAbzeichen();
    case 'wiederholen': return ansichtWiederholen();
    case 'folie': return ansichtFolie(h[1], h[2], h[3]);
    case 'bestellen': return ansichtBestellen();
    case 'einstellungen': return ansichtEinstellungen();
    default: return ansichtBibliothek();
  }
}

async function start() {
  document.body.insertAdjacentHTML('afterbegin', DEFS + LOGO_SYMBOL);
  $('#inhalt').innerHTML = '<p class="laden">Lädt …</p>';
  try {
    [Z.kurse, Z.bestellungen] = await Promise.all([api('/api/kurse'), api('/api/bestellungen').catch(() => [])]);
    await kurseErgaenzen();
    Z.modus = 'laptop';
  } catch {
    Z.modus = 'netz';
    kurseUebernehmen(await paketLaden());
  }
  await fortschrittLaden();
  if (Z.modus === 'netz') Z.bestellungen = Z.fp.bestellungen;
  kopfAktualisieren();
  window.addEventListener('hashchange', route);
  if (Z.modus === 'netz' && !Abgleich.laden()) location.hash = '#/einstellungen';
  route();
  abgleichen(Z.modus === 'netz' && !Z.kurse.length);
  ziehenZumAktualisieren();
  lernzeitStarten();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hatteAlten = !!navigator.serviceWorker.controller;
    let neuGeladen = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatteAlten && !neuGeladen && !L && !uebertragung) { neuGeladen = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(r => r.update()).catch(() => {});
  }
}

start();

/* Nach unten ziehen zum Aktualisieren (wie in iOS-Apps): oben an der Seite nach unten ziehen,
   ab der Schwelle loslassen → neue App-Version prüfen, Abgleich, Ansicht neu aufbauen. Nicht in einem laufenden Kapitel. */
function ziehenZumAktualisieren() {
  const SCHWELLE = 70, MAX = 110;
  const el = document.createElement('div');
  el.className = 'ziehen';
  el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="44 100"/></svg>';
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  let start = null, weg = 0, laeuft = false;
  const setze = (d, sanft) => {
    el.style.transition = sanft ? 'transform .3s cubic-bezier(.2,.9,.3,1.2), opacity .3s' : 'none';
    el.style.transform = `translate(-50%, ${d - 50}px) rotate(${d * 3}deg)`;
    el.style.opacity = Math.min(1, d / SCHWELLE);
    el.classList.toggle('bereit', d >= SCHWELLE);
  };
  addEventListener('touchstart', e => {
    if (laeuft || L || scrollPos() > 0 || e.touches.length !== 1) return;
    if (e.target.closest('input, textarea, select, button, label, .regler')) return;
    start = e.touches[0].clientY; weg = 0;
  }, {passive: true});
  addEventListener('touchmove', e => {
    if (start === null) return;
    const dy = e.touches[0].clientY - start;
    if (dy <= 0 || scrollPos() > 0) { if (weg) setze(0, false); weg = 0; return; }
    if (e.cancelable) e.preventDefault();   /* oben angekommen: Seite nicht mitziehen, nur der Kreisel bewegt sich */
    weg = Math.min(MAX, dy * 0.5);
    setze(weg, false);
  }, {passive: false});
  addEventListener('touchend', async () => {
    if (start === null) return;
    start = null;
    if (weg < SCHWELLE) { setze(0, true); weg = 0; return; }
    laeuft = true; weg = 0;
    el.classList.add('dreht'); setze(SCHWELLE, true);
    if (navigator.vibrate) navigator.vibrate(10);
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) await reg.update().catch(() => {});
      if (reg && (reg.installing || reg.waiting)) return;   /* neue Version: controllerchange lädt die Seite neu */
      if (Z.modus === 'laptop') { Z.kurse = await api('/api/kurse').catch(() => Z.kurse); await kurseErgaenzen(); }
      await abgleichen(false);
      kopfAktualisieren(); await route();
    } finally {
      el.classList.remove('dreht'); setze(0, true); laeuft = false;
    }
  });
}

/* ---------- Folien: Titel, Kernsatz, Bild oder Diagramm, Punkte mit Symbol, Kacheln, Merksatz ---------- */
const SYMBOLE = {
  sonne: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  baum: '<path d="M12 22v-7"/><path d="M12 15c-4 0-7-2.5-7-6a7 7 0 0 1 14 0c0 3.5-3 6-7 6z"/>',
  blatt: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19l8-8"/>',
  bluete: '<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5c-1.5-3-1.5-5 0-6.5 1.5 1.5 1.5 3.5 0 6.5zM12 14.5c1.5 3 1.5 5 0 6.5-1.5-1.5-1.5-3.5 0-6.5zM9.5 12c-3 1.5-5 1.5-6.5 0 1.5-1.5 3.5-1.5 6.5 0zM14.5 12c3-1.5 5-1.5 6.5 0-1.5 1.5-3.5 1.5-6.5 0z"/>',
  schote: '<path d="M12 3c4 2 6 6 6 9s-2 7-6 9c-4-2-6-6-6-9s2-7 6-9z"/><path d="M12 3v18M9 7c2 3 2 7 0 10M15 7c-2 3-2 7 0 10"/>',
  welt: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  karte: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
  waage: '<path d="M12 3v18M5 21h14M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
  fabrik: '<path d="M3 21V10l6 4V10l6 4V6l6 3v12z"/><path d="M7 17h2M12 17h2M17 17h2"/>',
  warnung: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  virus: '<circle cx="12" cy="12" r="5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5L19 19M5 19l3.5-3.5M15.5 8.5L19 5"/>',
  regen: '<path d="M7 15a4 4 0 0 1 .5-8A6 6 0 0 1 19 9a3 3 0 0 1-1 6z"/><path d="M8 19l-1 2M12 19l-1 2M16 19l-1 2"/>',
  geld: '<circle cx="12" cy="12" r="9"/><path d="M15 9a3 3 0 0 0-3-1.5c-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2a3 3 0 0 1-3-1.5M12 6v1.5M12 16.5V18"/>',
  uhr: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  trendab: '<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
  zahnrad: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  haken: '<path d="M4 12l5 5L20 6"/>',
  menschen: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c3 0 5 2.2 5 5"/>',
  lupe: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  tropfen: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  thermometer: '<path d="M14 14V5a2 2 0 0 0-4 0v9a4 4 0 1 0 4 0z"/>',
  schiff: '<path d="M3 17l2 4h14l2-4zM5 17V11h14v6M9 11V6h6v5"/>',
};
const FARBEN = {gold: '#FFC531', gruen: '#2BD9A8', cyan: '#38B6FF', rot: '#FF5A3C', rosa: '#FF8FB1', lila: '#9B8CFF', braun: '#C88B5C'};
const farbe = f => FARBEN[f] || f || '#38B6FF';
const symbol = (n, f) => `<svg class="sym" viewBox="0 0 24 24" fill="none" stroke="${farbe(f)}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYMBOLE[n] || SYMBOLE.info}</svg>`;

function folieHtml(f, c = L.c) {
  const q = c.quellen;
  const z = t => md(t, q).replace(/^<p>|<\/p>$/g, '');
  let v = '';
  if (f.bild) v = `<figure class="abbildung"><img src="${esc(f.bild.src || '')}" alt="${esc(f.bild.alt || f.titel || '')}" loading="lazy">${f.bild.quelle ? `<figcaption>Quelle: ${esc(f.bild.quelle)}</figcaption>` : ''}</figure>`;
  else if (f.diagramm) v = `<figure class="diagramm">${diagrammSvg(f.diagramm)}${f.diagramm.quelle ? `<figcaption>Daten: ${esc(f.diagramm.quelle)}</figcaption>` : ''}</figure>`;
  const punkte = (f.punkte || []).map(p => `<div class="punkt">${symbol(p.symbol, p.farbe)}<div><b>${z(p.titel)}</b>${p.text ? `<span>${z(p.text)}</span>` : ''}</div></div>`).join('');
  const kacheln = (f.kacheln || []).map(k => `<div class="kachel"><b style="color:${k.farbe ? farbe(k.farbe) : 'var(--text)'}">${esc(k.wert).replace(/\{EW\}/g, '<sup class="ew">*</sup>')}</b><span>${z(k.label)}</span></div>`).join('');
  const breit = f.layout === 'breit' || !punkte;
  return `${f.vertiefung ? `<div class="vertiefung">Vertiefung${f.neu ? ' · neu' : ''}</div>` : ''}<h2>${esc(f.titel)}</h2>${f.kern ? `<p class="kern">${z(f.kern)}</p>` : ''}
    ${v || punkte ? `<div class="folie ${v && punkte && !breit ? 'zwei' : ''}">${v}${punkte ? `<div class="punkte">${punkte}</div>` : ''}</div>` : ''}
    ${f.ablauf ? `<ol class="ablauf">${f.ablauf.map((x, i) => `<li><span class="anr">${i + 1}</span><div><b>${z(x.titel)}</b>${x.werte ? `<span class="awerte">${z(x.werte)}</span>` : ''}${x.text ? `<span>${z(x.text)}</span>` : ''}</div></li>`).join('')}</ol>` : ''}
    ${kacheln ? `<div class="kacheln">${kacheln}</div>` : ''}
    ${f.tabelle ? `<div class="text">${md(f.tabelle, q)}</div>` : ''}
    ${f.text ? `<div class="text">${md(f.text, q)}</div>` : ''}
    ${f.merksatz ? `<div class="merke">${sternIcon('#FFC531', 20)}<div>${z(f.merksatz)}</div></div>` : ''}`;
}

/* Diagramme als SVG: art "balken" (gruppiert, senkrecht), "linie", "hbalken" (waagerecht, Rangliste). */
function diagrammSvg(d) {
  const W = 720, H = d.art === 'hbalken' ? 40 + d.kategorien.length * 34 : 300, R = d.reihen || [];
  // Nachkommastellen aus den Daten ablesen (0,10 darf nie als 0 erscheinen); "nachkomma" im Diagramm überschreibt.
  const stellen = v => { const s = String(v); return s.includes('e-') ? 3 : (s.split('.')[1] || '').length; };
  const nk = d.nachkomma ?? Math.min(3, Math.max(0, ...(R.flatMap(r => r.werte || []).filter(v => v != null).map(stellen))));
  const fmt = (v, n = nk) => Number(v).toLocaleString('de-DE', {minimumFractionDigits: Math.min(d.nachkomma ?? 0, n), maximumFractionDigits: n});
  const leg = R.length > 1 ? R.map((r, i) => `<g transform="translate(${70 + i * 150},14)"><rect width="12" height="12" rx="3" fill="${farbe(r.farbe)}"/><text x="18" y="11" class="dl">${esc(r.name)}</text></g>`).join('') : '';
  if (d.art === 'hbalken') {
    /* als HTML statt SVG: Schrift bleibt auf dem Handy lesbar, lange Namen brechen um statt abgeschnitten zu werden */
    const max = d.max || Math.max(...R[0].werte);
    /* Platz für die längste Beschriftung freihalten, damit sie nie über den Rand läuft; die Balken bleiben zueinander maßstäblich */
    const platz = Math.max(...R[0].werte.map(v => (fmt(v) + (d.einheit || '')).length)) + 2;
    return `<div class="hb" role="img" aria-label="${esc(d.titel || 'Diagramm')}">${d.kategorien.map((k, i) => {
      const w = Math.max(1, R[0].werte[i] / max * 100), f = d.hervorheben && d.hervorheben.includes(k) ? farbe(d.hervorhebFarbe || 'gold') : farbe(R[0].farbe);
      return `<div class="hbz"><span class="hbk">${esc(k)}</span><span class="hbs"><i style="width:calc((100% - ${platz}ch) * ${(w / 100).toFixed(3)});background:${f}"></i><b>${fmt(R[0].werte[i])}${esc(d.einheit || '')}</b></span></div>`;
    }).join('')}</div>`;
  }
  if (d.art === 'verlauf') {
    /* Messkurven über der Zeit: reihen[].punkte = [[x, y], …], achse 'r' = rechte Skala; Skalen als {min, max, schritt, einheit} */
    const X = d.x, A = {l: d.links, r: d.rechts}, vx0 = 52, vx1 = W - (A.r ? 66 : 16), vy0 = 262, vy1 = 46;
    const px = v => vx0 + (v - X.min) / (X.max - X.min) * (vx1 - vx0), py = (v, s) => vy0 - (v - s.min) / (s.max - s.min) * (vy0 - vy1);
    const reihe = s => { const o = []; for (let v = s.min; v <= s.max + 1e-9; v += s.schritt) o.push(+v.toFixed(6)); return o; };
    let v = reihe(A.l).map(w => `<line x1="${vx0}" x2="${vx1}" y1="${py(w, A.l)}" y2="${py(w, A.l)}" class="dg"/><text x="${vx0 - 8}" y="${py(w, A.l) + 4}" text-anchor="end" class="dl">${fmt(w, 1)}</text>`).join('');
    if (A.r) v += reihe(A.r).map(w => `<text x="${vx1 + 8}" y="${py(w, A.r) + 4}" class="dl">${fmt(w, 1)}</text>`).join('') + `<text x="${W - 4}" y="${vy1 - 14}" text-anchor="end" class="dl">${esc(A.r.einheit)}</text>`;
    v += `<text x="4" y="${vy1 - 14}" class="dl">${esc(A.l.einheit)}</text>`;
    v += reihe(X).map(w => `<text x="${px(w)}" y="${vy0 + 18}" text-anchor="middle" class="dl">${fmt(w, 1)}</text>`).join('') + `<text x="${(vx0 + vx1) / 2}" y="${H - 3}" text-anchor="middle" class="dl">${esc(X.titel || '')}</text>`;
    v += R.map(r => `<polyline points="${r.punkte.map(q => `${px(q[0]).toFixed(1)},${py(q[1], A[r.achse || 'l']).toFixed(1)}`).join(' ')}" fill="none" stroke="${farbe(r.farbe)}" stroke-width="${r.haupt ? 3.5 : 2}" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
    v += (d.marken || []).map(m => { const s = A[m.achse || 'l'], mx = px(m.bei), my = py(m.wert, s); return `<circle cx="${mx}" cy="${my}" r="4.5" fill="#FF8A70"/><text x="${mx}" y="${my + (m.unten ? 22 : -10)}" text-anchor="middle" class="dm">${esc(m.text)}</text>`; }).join('');
    const vl = R.map((r, i) => `<g transform="translate(${vx0 + 60 + i * 180},4)"><rect width="12" height="12" rx="3" fill="${farbe(r.farbe)}"/><text x="18" y="11" class="dl">${esc(r.name)}</text></g>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(d.titel || 'Verlauf')}">${vl}${v}</svg>`;
  }
  const alle = R.flatMap(r => r.werte).filter(v => v != null);
  // Achse in runden Schritten (1, 2, 2,5, 5 mal Zehnerpotenz), damit die Teilstriche glatte Zahlen tragen
  const roh = d.min ?? Math.min(0, ...alle), rohHi = d.max ?? Math.max(...alle);
  const p = 10 ** Math.floor(Math.log10((rohHi - roh) / 4 || 1)), st = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s * 4 >= (rohHi - roh)) || 10 * p;
  const lo = d.min ?? Math.floor(roh / st) * st, hi = d.max ?? Math.ceil(rohHi * 1.0001 / st) * st;
  const x0 = 64, x1 = W - 16, y0 = 262, y1 = 34, n = d.kategorien.length;
  const y = v => y0 - (v - lo) / (hi - lo) * (y0 - y1);
  const ticks = []; for (let t = Math.ceil(lo / st - 1e-9) * st; t <= hi + st / 1000; t += st) ticks.push(+t.toFixed(10));
  const tnk = stellen(+st.toFixed(10));
  let g = ticks.map(t => `<line x1="${x0}" x2="${x1}" y1="${y(t)}" y2="${y(t)}" class="dg"/><text x="${x0 - 8}" y="${y(t) + 4}" text-anchor="end" class="dl">${fmt(t, tnk)}</text>`).join('');
  const schritt = (x1 - x0) / n, jedes = Math.ceil(n / 12);
  g += d.kategorien.map((k, i) => i % jedes ? '' : `<text x="${x0 + schritt * (i + .5)}" y="${y0 + 20}" text-anchor="middle" class="dl">${esc(k)}</text>`).join('');
  if (d.art === 'linie') {
    g += R.map(r => { const pts = r.werte.map((v, i) => v == null ? null : [x0 + schritt * (i + .5), y(v)]).filter(Boolean);
      return `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${farbe(r.farbe)}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${pts.length < 30 ? pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${farbe(r.farbe)}"/>`).join('') : ''}`; }).join('');
  } else {
    const bw = Math.min(34, schritt * .8 / R.length);
    g += R.map((r, j) => r.werte.map((v, i) => { if (v == null) return '';
      const x = x0 + schritt * (i + .5) - bw * R.length / 2 + j * bw, top = Math.min(y(v), y(Math.max(lo, 0))), h = Math.abs(y(v) - y(Math.max(lo, 0)));
      return `<rect x="${x + 1}" y="${top}" width="${bw - 2}" height="${Math.max(1, h)}" rx="3" fill="${farbe(r.farbe)}"/>`; }).join('')).join('');
  }
  if (d.markierung) { const m = d.markierung, i = d.kategorien.indexOf(m.bei);
    if (i >= 0) g += `<rect x="${x0 + schritt * i}" y="${y1 - 6}" width="${schritt}" height="${y0 - y1 + 6}" fill="#FF5A3C" opacity=".10" rx="6"/><text x="${x0 + schritt * (i + .5)}" y="${y1 + 8}" text-anchor="middle" class="dm">${esc(m.text)}</text>`; }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(d.titel || 'Diagramm')}">${leg}${d.einheit ? `<text x="${x0 - 8}" y="${y1 - 12}" text-anchor="end" class="dl">${esc(d.einheit)}</text>` : ''}${g}</svg>`;
}

/* Zurück: auf Inhaltsfolien und zwischen Quizfragen frei; nur der Sprung aus dem Quiz zurück zum Inhalt kostet den dritten Stern (sonst könnte man nachschlagen). */
function vorherigerInhalt() {
  let j = L.i - 1;
  while (j >= 0 && L.schritte[j].typ === 'frage') j--;
  return j;
}
const imQuiz = () => !!L && (L.schritte[L.i] || {}).typ === 'frage';
/* Innerhalb des Quiz: zur vorigen Frage zurück ist frei (nur ansehen); erst der Sprung aus dem Quiz zurück zum Inhalt kostet. */
const vorigeFrage = () => (imQuiz() && L.i > 0 && L.schritte[L.i - 1].typ === 'frage') ? L.i - 1 : -1;
function zurueckKnopf() {
  if (vorherigerInhalt() < 0 && vorigeFrage() < 0) return '';
  const kostet = imQuiz() && vorigeFrage() < 0 && !L.gespickt;
  return `<button class="knopf zweit" id="zurueck" title="${kostet ? 'Ab jetzt sind höchstens 2 Sterne möglich' : ''}">‹ Zurück${kostet ? ' <small>(max. 2 ★)</small>' : ''}</button>`;
}
function zurueckVerdrahten() {
  const b = $('#zurueck'); if (!b) return;
  b.onclick = () => {
    const vf = vorigeFrage();
    if (vf >= 0) { L.i = vf; zeigeSchritt(true); return; }
    if (imQuiz() && !L.gespickt) {
      if (!confirm('Zurückgehen während des Quiz: In diesem Durchgang sind dann höchstens 2 Sterne möglich. Trotzdem zurück?')) return;
      L.gespickt = true;
    }
    L.i = vorherigerInhalt(); zeigeSchritt();
  };
}

/* Bilder und Diagramme antippen: groß anzeigen; auf dem Handy hochkant breite Grafiken quer drehen. */
document.addEventListener('click', e => {
  const fig = e.target.closest('.blatt .abbildung, .blatt .diagramm');
  if (!fig || e.target.closest('a, details')) return;
  e.preventDefault();
  const inhalt = fig.querySelector('img, svg'); if (!inhalt) return;
  const kopie = inhalt.cloneNode(true);
  const breit = inhalt.tagName === 'svg' ? true : (inhalt.naturalWidth / Math.max(1, inhalt.naturalHeight)) > 1.15;
  const drehen = breit && innerHeight > innerWidth * 1.2;
  const o = document.createElement('div');
  o.className = 'gross' + (drehen ? ' quer' : '') + (inhalt.tagName === 'svg' ? ' grossdia' : '');
  o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Vergrößerte Ansicht, antippen zum Schließen');
  const cap = fig.querySelector('figcaption');
  o.innerHTML = `<div class="grossinnen"></div><button class="grosszu" aria-label="Schließen">✕</button>`;
  o.firstChild.appendChild(kopie);
  if (cap) o.firstChild.insertAdjacentHTML('beforeend', `<div class="grosscap">${cap.innerHTML}</div>`);
  const zu = () => { o.remove(); removeEventListener('keydown', esc_); };
  const esc_ = ev => { if (ev.key === 'Escape') zu(); };
  o.onclick = zu; addEventListener('keydown', esc_);
  document.body.appendChild(o);
});
