/* Schulungen: verschlüsselter Abgleich über ein privates GitHub-Repo (wie bei der Zeiterfassung).
   Im Repo liegen nur verschlüsselte Dateien im Ordner schulungen/:
     kurse.json.enc        alle Kurse (lädt der Laptop hoch, das iPhone liest)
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
  function loeschen() { localStorage.removeItem(SCHLUESSEL); localStorage.removeItem('schulungen.kurseHash'); }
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
    const best = new Map();
    for (const q of [a, b]) for (const x of (q.bestellungen || [])) {
      const y = best.get(x.id);
      best.set(x.id, !y ? x : ((x.geaendert || x.bestellt || '') >= (y.geaendert || y.bestellt || '') ? x : y));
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

  /* Kurse hochladen (nur Laptop), wenn sich etwas geändert hat. */
  async function kurseHochladen(e, kurse) {
    const text = JSON.stringify(kurse);
    const h = await hash(text + '|' + e.repo);
    if (localStorage.getItem('schulungen.kurseHash') === h) return false;
    const fern = await holen(e, 'kurse.json.enc');
    if (!await ablegen(e, 'kurse.json.enc', await verschluesseln({stand: new Date().toISOString(), kurse}, e.passwort), fern && fern.sha))
      throw new Error('Kurse konnten nicht hochgeladen werden (Konflikt).');
    localStorage.setItem('schulungen.kurseHash', h);
    return true;
  }

  /* Kurse holen (iPhone). Rückgabe {stand, kurse} oder null. */
  async function kurseHolen(e) {
    const fern = await holen(e, 'kurse.json.enc');
    return fern ? entschluesseln(fern.text, e.passwort) : null;
  }

  return {laden, speichern, loeschen, ausZeiterfassung, fortschritt, kurseHochladen, kurseHolen, vereinen, verschluesseln, entschluesseln};
})();
