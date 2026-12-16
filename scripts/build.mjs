// Legge i Joblead tecnici dal CRM (scenario Make di sola lettura), li cifra con la password del team
// e prepara la cartella _site da pubblicare su GitHub Pages. Nessun dato in chiaro viene scritto su disco.
import {webcrypto as crypto} from 'node:crypto';
import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises';

// Spazi e a capo all'inizio o alla fine (copiando la password nei secrets) non contano.
const password = (process.env.DASHBOARD_PASSWORD || '').trim();
if (password.length < 16) throw new Error('DASHBOARD_PASSWORD mancante o troppo corta: servono almeno 16 caratteri.');

const COLONNE = ['id', 'nome', 'cognome', 'ruolo', 'stato', 'punteggio', 'livello', 'prossimaAzione', 'chi', 'entroIl', 'creato', 'modificato', 'ultimaNota'];

function trovaElenco(o) {
  if (Array.isArray(o)) return o.length && o[0] && typeof o[0] === 'object' && 'stato' in o[0] ? o : o.map(trovaElenco).find(Boolean) || null;
  if (o && typeof o === 'object') { for (const v of Object.values(o)) { const r = trovaElenco(v); if (r) return r; } }
  return null;
}

async function leggiCrm() {
  if (process.env.SAMPLE_FILE) return JSON.parse(await readFile(process.env.SAMPLE_FILE, 'utf8')); // solo per le prove in locale
  const base = (process.env.MAKE_API_BASE || '').replace(/\/+$/, '');
  const token = process.env.MAKE_API_TOKEN, scenario = process.env.MAKE_SCENARIO_ID;
  if (!base || !token || !scenario) throw new Error('Servono MAKE_API_BASE, MAKE_API_TOKEN e MAKE_SCENARIO_ID.');
  const res = await fetch(`${base}/api/v2/scenarios/${scenario}/run`, {
    method: 'POST',
    headers: {'Authorization': `Token ${token}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({responsive: true})
  });
  if (!res.ok) throw new Error(`Make ha risposto ${res.status}`); // il corpo non si stampa: può contenere dati
  return res.json();
}

const elenco = trovaElenco(await leggiCrm());
if (!elenco) throw new Error('La risposta di Make non contiene l\'elenco dei Joblead.');
const joblead = elenco.map((r) => Object.fromEntries(COLONNE.map((c) => [c, r[c] == null ? '' : String(r[c])])));

const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const iter = 600000;
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt']);
const chiaro = new TextEncoder().encode(JSON.stringify({aggiornato: new Date().toISOString(), joblead}));
const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, chiaro));
const b64 = (u) => Buffer.from(u).toString('base64');

await mkdir('_site', {recursive: true});
await writeFile('_site/data.enc.json', JSON.stringify({v: 1, kdf: 'PBKDF2-SHA256', iter, salt: b64(salt), iv: b64(iv), ct: b64(ct)}));
await copyFile('web/index.html', '_site/index.html');
await copyFile('web/app.js', '_site/app.js');
await writeFile('_site/robots.txt', 'User-agent: *\nDisallow: /\n');
console.log(`Pubblicati ${joblead.length} Joblead (cifrati).`);
