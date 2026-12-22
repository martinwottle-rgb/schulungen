/* Schulungen: verschlüsselter Abgleich über ein privates GitHub-Repo (wie bei der Zeiterfassung).
   Im Repo liegen nur verschlüsselte Dateien im Ordner schulungen/:
     kurse-index.json.enc  Verzeichnis: je Kurs Titel und Prüfsumme
     kurs-<id>.json.enc    ein Kurs je Datei (lädt der Laptop hoch, das iPhone liest); übertragen wird nur, was sich geändert hat
     kurse.json.enc        frühere Form, alle Kurse in einer Datei; wird nur noch gelesen, solange es kein Verzeichnis gibt
     fortschritt.json.enc  Sterne, Fehlerfragen, Bestellungen (beide Geräte, zusammengeführt)
   Verschlüsselung: PBKDF2 (SHA-256, 310000) → AES-GCM-256, Format wie Zeiterfassung {"v":1,salt,iv,daten}.
   Token und Passwort bleiben im localStorage des Geräts. */
'use strict';

const Abgleich = (() => {
  const SCHLUESSEL = 'schulungen.abgleich';
  const ORDNER = 'schulungen';
  const ITER = 310000;
  const enc = new TextEncoder(), dec = new TextDecoder();

  const b64 = bytes => { let t = ''; for (let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(t); };
  const ausB64 = s => { const r = atob(String(s).replace(/\s+/g, '')); const b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b; };

  async function schluessel(pw, salz) {
    const g = await crypto.subtle.importKey('raw', enc.encode(String(pw)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name: 'PBKDF2', salt: salz, iterations: ITER, hash: 'SHA-256'}, g, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  }
  async function verschluesseln(obj, pw) {
    const salz = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const geheim = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await schluessel(pw, salz), enc.encode(JSON.stringify(obj)));
    return JSON.stringify({v: 1, salt: b64(salz), iv: b64(iv), daten: b64(new Uint8Array(geheim))});
  }
  async function entschluesseln(text, pw) {
    try {
      const k = JSON.parse(text);
      const klar = await crypto.subtle.decrypt({name: 'AES-GCM', iv: ausB64(k.iv)}, await schluessel(pw, ausB64(k.salt)), ausB64(k.daten));
      return JSON.parse(dec.decode(klar));
    } catch { throw new Error('Das Passwort passt nicht zu den Daten.'); }
  }
  async function hash(text) {
    const h = await crypto.subtle.digest('SHA-256', enc.encode(text));
    return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, '0')).join('');
  }

  /* Einrichtung */
  function laden() { try { const e = JSON.parse(localStorage.getItem(SCHLUESSEL) || 'null'); return e && e.repo && e.token && e.passwort ? e : null; } catch { return null; } }
  function speichern({repo, token, passwort}) { localStorage.setItem(SCHLUESSEL, JSON.stringify({repo: repoName(repo), token: String(token).trim(), passwort})); }
  function loeschen() { localStorage.removeItem(SCHLUESSEL); localStorage.removeItem('schulungen.kurseHash'); localStorage.removeItem('schulungen.kurseHash2'); }
  /* Auf github.io teilt sich die App den Speicher mit der Zeiterfassung: deren Einrichtung kann übernommen werden. */
  function ausZeiterfassung() { try { const e = JSON.parse(localStorage.getItem('zeit.abgleich') || 'null'); return e && e.repo && e.token && e.passwort ? e : null; } catch { return null; } }
  const repoName = t => String(t || '').trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');

  /* GitHub */
  const adresse = (e, datei) => `https://api.github.com/repos/${repoName(e.repo).split('/').map(encodeURIComponent).join('/')}/contents/${ORDNER}/${datei}`;
  const kopf = (e, json) => Object.assign({'Authorization': 'Bearer ' + e.token, 'Accept': 'application/vnd.github+json'}, json ? {'Content-Type': 'application/json'} : {});
  function status(r) {
    if (r.ok) return;
    if (r.status === 401) throw new Error('Der Token wird nicht angenommen.');
    if (r.status === 403) throw new Error('Der Token darf nicht schreiben: bei „Contents“ muss „Read and write“ stehen.');
    if (r.status === 404) throw new Error('Repository nicht gefunden oder der Token hat keinen Zugriff.');
    throw new Error(`GitHub meldet einen Fehler (${r.status}).`);
  }
  async function anfrage(url, opt) { try { return await fetch(url, Object.assign({cache: 'no-store'}, opt)); } catch { throw new Error('GitHub ist nicht erreichbar.'); } }

  /* Datei holen: {text, sha} oder null. Inhalt immer roh nachladen (auch über 1 MB). */
  async function holen(e, datei) {
    const r = await anfrage(adresse(e, datei), {headers: kopf(e)});
    if (r.status === 404) return null;
    status(r);
    const meta = await r.json();
    const roh = await anfrage(adresse(e, datei), {headers: Object.assign(kopf(e), {'Accept': 'application/vnd.github.raw'})});
    status(roh);
    return {text: await roh.text(), sha: meta.sha};
  }
  async function ablegen(e, datei, text, sha) {
    const inhalt = b64(enc.encode(text));
    const r = await anfrage(adresse(e, datei), {method: 'PUT', headers: kopf(e, true),
      body: JSON.stringify(Object.assign({message: 'Schulungen: ' + datei, content: inhalt}, sha ? {sha} : {}))});
    if (r.status === 409 || r.status === 422) return false;
    status(r);
    return true;
  }

  /* Prüfsummen aller Dateien im Ordner, ohne deren Inhalt zu laden: Map Name → sha */
  async function verzeichnis(e) {
    const r = await anfrage(adresse(e, '').replace(/\/$/, ''), {headers: kopf(e)});
    if (r.status === 404) return new Map();
    status(r);
    return new Map((await r.json()).map(d => [d.name, d.sha]));
  }
  /* Wie ablegen, aber mit Rückmeldung über die gesendeten Bytes (fetch kann das nicht). melden(anteil 0 bis 1) */
  function ablegenMitAnzeige(e, datei, text, sha, melden) {
    return new Promise((ok, fehler) => {
      const x = new XMLHttpRequest();
      x.open('PUT', adresse(e, datei));
      for (const [k, v] of Object.entries(kopf(e, true))) x.setRequestHeader(k, v);
      x.upload.onprogress = ev => { if (ev.lengthComputable) melden(ev.loaded / ev.total); };
      x.onerror = x.onabort = x.ontimeout = () => fehler(new Error('GitHub ist nicht erreichbar.'));
      x.onload = () => {
        if (x.status === 409 || x.status === 422) return ok(false);
        try { status({ok: x.status >= 200 && x.status < 300, status: x.status}); ok(true); } catch (err) { fehler(err); }
      };
      x.send(JSON.stringify(Object.assign({message: 'Schulungen: ' + datei, content: b64(enc.encode(text))}, sha ? {sha} : {})));
    });
  }

  /* Fortschritt zusammenführen: nichts geht verloren, Bestwerte gewinnen. */
  function vereinen(a, b) {
    a = a || {}; b = b || {};
    const z = {v: 2, kapitel: {}, falsch: {}, geloest: {}, zaehler: {}, bestellungen: [], merk: {}, gesehen: {}, lernzeit: {}, zuletzt: null};
    // Lesezeichen: je Folie gewinnt die jüngste Änderung (auch das Entfernen)
    for (const q of [a, b]) for (const [k, m] of Object.entries(q.merk || {})) if (!z.merk[k] || (m.t || '') > (z.merk[k].t || '')) z.merk[k] = Object.assign({}, m);
    for (const q of [a, b]) Object.assign(z.gesehen, q.gesehen || {});   // gesehene Neuigkeiten: einmal gesehen bleibt gesehen
    for (const q of [a, b]) for (const [k, w] of Object.entries(q.kapitel || {})) {
      const x = z.kapitel[k];
      z.kapitel[k] = !x ? Object.assign({}, w) : {
        sterne: Math.max(x.sterne || 0, w.sterne || 0), versuche: Math.max(x.versuche || 0, w.versuche || 0),
        bestAnteil: Math.max(x.bestAnteil || 0, w.bestAnteil || 0), zuletzt: [x.zuletzt, w.zuletzt].filter(Boolean).sort().pop() || null};
    }
    for (const q of [a, b]) for (const [k, t] of Object.entries(q.geloest || {})) if (!z.geloest[k] || t > z.geloest[k]) z.geloest[k] = t;
    for (const q of [a, b]) for (const [k, w] of Object.entries(q.falsch || {})) {
      const t = w.t || '';
      if (z.geloest[k] && z.geloest[k] >= t) continue;
      const x = z.falsch[k];
      z.falsch[k] = !x ? Object.assign({}, w) : Object.assign({}, w, {mal: Math.max(x.mal || 0, w.mal || 0), t: [x.t, w.t].filter(Boolean).sort().pop()});
    }
    for (const q of [a, b]) for (const [g, w] of Object.entries(q.zaehler || {})) {
      const x = z.zaehler[g] || {};
      z.zaehler[g] = {nachgeholt: Math.max(x.nachgeholt || 0, w.nachgeholt || 0), richtig: Math.max(x.richtig || 0, w.richtig || 0)};
    }
    // Lernzeit je Gerät, Tag und Kapitel: Werte wachsen nur, also gewinnt der größere
    for (const q of [a, b]) for (const [g, tage] of Object.entries(q.lernzeit || {})) for (const [tag, orte] of Object.entries(tage || {})) for (const [ort, s] of Object.entries(orte || {})) {
      const gg = z.lernzeit[g] = z.lernzeit[g] || {}, tt = gg[tag] = gg[tag] || {};
      tt[ort] = Math.max(tt[ort] || 0, s || 0);
    }
    // Bestellungen: der weitere Bearbeitungsstand gewinnt (fertig bleibt fertig), erst bei Gleichstand die jüngere Änderung
    const stufe = x => ({'in Arbeit': 1, 'zurückgezogen': 2, fertig: 3})[x.status] || 0;
    const best = new Map();
    for (const q of [a, b]) for (const x of (q.bestellungen || [])) {
      const y = best.get(x.id);
      best.set(x.id, !y ? x : stufe(x) !== stufe(y) ? (stufe(x) > stufe(y) ? x : y) : ((x.geaendert || x.bestellt || '') >= (y.geaendert || y.bestellt || '') ? x : y));
    }
    z.bestellungen = [...best.values()].sort((x, y) => (x.bestellt || '').localeCompare(y.bestellt || ''));
    const kz = Object.entries(z.kapitel).filter(([, w]) => w.zuletzt).sort((x, y) => x[1].zuletzt.localeCompare(y[1].zuletzt)).pop();
    z.zuletzt = kz ? kz[0] : (a.zuletzt || b.zuletzt || null);
    return z;
  }

  /* Fortschritt abgleichen. lokal → zusammengeführt (wird zurückgegeben und hochgeladen, wenn anders). */
  async function fortschritt(e, lokal) {
    for (let versuch = 0; versuch < 3; versuch++) {
      const fern = await holen(e, 'fortschritt.json.enc');
      const fernDaten = fern ? await entschluesseln(fern.text, e.passwort) : null;
      const neu = vereinen(fernDaten, lokal);
      if (fernDaten && JSON.stringify(vereinen(fernDaten, {})) === JSON.stringify(neu)) return neu;
      if (await ablegen(e, 'fortschritt.json.enc', await verschluesseln(neu, e.passwort), fern && fern.sha)) return neu;
    }
    throw new Error('Abgleich kam mehrfach in Konflikt, bitte später nochmal.');
  }

  const kursDatei = id => `kurs-${id}.json.enc`;
  const INDEX = 'kurse-index.json.enc';

  /* Kurse hochladen (nur Laptop): nur geänderte. Das Verzeichnis wird nach jedem Kurs geschrieben, damit ein Abbruch
     nichts kostet: beim nächsten Mal geht es mit dem Rest weiter. melden({titel, nr, von, anteil}) */
  async function kurseHochladen(e, kurse, melden = () => {}) {
    const teile = [];
    for (const k of kurse) { const text = JSON.stringify(k); teile.push({k, groesse: text.length, hash: await hash(text)}); }
    const gesamt = await hash(teile.map(t => t.k.id + ':' + t.hash).join('|') + '|' + e.repo);
    if (localStorage.getItem('schulungen.kurseHash2') === gesamt) return 0;
    const fern = await holen(e, INDEX);
    const alt = fern ? (await entschluesseln(fern.text, e.passwort)).kurse : {};
    const shas = await verzeichnis(e);
    const stand = {};
    for (const t of teile) if (alt[t.k.id] && shas.has(kursDatei(t.k.id))) stand[t.k.id] = alt[t.k.id];
    const neu = teile.filter(t => !stand[t.k.id] || stand[t.k.id].hash !== t.hash);
    const summe = neu.reduce((n, t) => n + t.groesse, 0) || 1;
    const indexAblegen = async () => {
      const text = await verschluesseln({stand: new Date().toISOString(), kurse: stand}, e.passwort);
      for (let versuch = 0; versuch < 2; versuch++) if (await ablegen(e, INDEX, text, (await verzeichnis(e)).get(INDEX))) return;
      throw new Error('Kurse konnten nicht hochgeladen werden (Konflikt).');
    };
    let fertig = 0;
    for (const [i, t] of neu.entries()) {
      const zeige = a => melden({titel: t.k.titel, nr: i + 1, von: neu.length, anteil: (fertig + t.groesse * a) / summe});
      zeige(0);
      const datei = kursDatei(t.k.id), text = await verschluesseln(t.k, e.passwort);
      if (!await ablegenMitAnzeige(e, datei, text, shas.get(datei), zeige)
        && !await ablegenMitAnzeige(e, datei, text, (await verzeichnis(e)).get(datei), zeige)) throw new Error('Kurse konnten nicht hochgeladen werden (Konflikt).');
      stand[t.k.id] = {titel: t.k.titel, hash: t.hash};
      await indexAblegen();
      fertig += t.groesse;
    }
    if (!neu.length && Object.keys(alt).length !== Object.keys(stand).length) await indexAblegen();   // ein Kurs wurde entfernt
    localStorage.setItem('schulungen.kurseHash2', gesamt);
    return neu.length;
  }

  /* Kurse holen (iPhone): nur geänderte laden, den Rest aus dem vorhandenen Paket nehmen.
     alt = {stand, kurse, hashes}. Rückgabe {stand, kurse, hashes} oder null, wenn es nichts Neues gibt. */
  async function kurseHolen(e, alt, melden = () => {}) {
    const fern = await holen(e, INDEX);
    if (!fern) {
      const f = await holen(e, 'kurse.json.enc');
      return f ? entschluesseln(f.text, e.passwort) : null;
    }
    const index = await entschluesseln(fern.text, e.passwort);
    if (alt && alt.hashes && alt.stand === index.stand && Object.entries(index.kurse).every(([id, k]) => alt.hashes[id] === k.hash)) return null;
    const vorhanden = new Map(((alt && alt.kurse) || []).map(k => [k.id, k])), hashes = (alt && alt.hashes) || {};
    const ids = Object.keys(index.kurse), neu = ids.filter(id => !vorhanden.has(id) || hashes[id] !== index.kurse[id].hash);
    const paket = {stand: index.stand, kurse: [], hashes: {}};
    for (const id of ids) {
      if (!neu.includes(id)) { paket.kurse.push(vorhanden.get(id)); paket.hashes[id] = hashes[id]; continue; }
      const i = neu.indexOf(id);
      melden({titel: index.kurse[id].titel, nr: i + 1, von: neu.length, anteil: i / neu.length});
      const f = await holen(e, kursDatei(id));
      if (!f) throw new Error('Ein Kurs fehlt noch, bitte später nochmal abgleichen.');
      const k = await entschluesseln(f.text, e.passwort);
      paket.kurse.push(k);
      paket.hashes[id] = await hash(JSON.stringify(k));
    }
    return paket;
  }

  return {laden, speichern, loeschen, ausZeiterfassung, fortschritt, kurseHochladen, kurseHolen, vereinen, verschluesseln, entschluesseln};
})();
