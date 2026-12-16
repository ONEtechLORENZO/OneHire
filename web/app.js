/* ONE Hire – ONE Tech candidate board. Data arrives encrypted (data.enc.json) and opens only with the team password. */
(function () {
  'use strict';
  const HR_SOGLIA = 8;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  // ---------- Apertura dei dati ----------
  async function apri(password) {
    const res = await fetch('data.enc.json?t=' + Date.now(), {cache: 'no-store'});
    if (!res.ok) throw new Error('dati');
    const p = await res.json();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt: b64(p.salt), iterations: p.iter}, base, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
    let clear;
    try { clear = await crypto.subtle.decrypt({name: 'AES-GCM', iv: b64(p.iv)}, key, b64(p.ct)); }
    catch (e) { throw new Error('password'); }
    return JSON.parse(new TextDecoder().decode(clear));
  }

  // ---------- Calcoli ----------
  const FASI = {
    'DA CONTATTARE': 'New', 'TASK RICHIESTA': 'Questionnaire', 'TASK RICEVUTA': 'Questionnaire',
    'CALENDAR INVIATO': 'First call', 'INTERVIEW FISSATA': 'First call', '1A CALL - ESITO DA DARE': 'First call', 'IN ATTESA FEEDBACK': 'First call',
    '2A CALL LORENZO': 'Second call', 'PROVA DA FISSARE': 'On-site test', 'PROVA FISSATA': 'On-site test', 'OFFERTA': 'Offer',
    'ASSUNTO': 'Closed', 'SCARTATO': 'Closed', 'NON INTERESSATO': 'Closed'
  };
  const ORDINE_STATI = ['DA CONTATTARE', 'TASK RICHIESTA', 'TASK RICEVUTA', 'CALENDAR INVIATO', 'INTERVIEW FISSATA', '1A CALL - ESITO DA DARE', '2A CALL LORENZO', 'PROVA DA FISSARE', 'PROVA FISSATA', 'OFFERTA'];
  const NOMI_CHI = {'LORENZO': 'Lorenzo', 'MAHMOUD': 'Mahmoud', 'NISHANT': 'Nishant', 'CANDIDATO': 'Candidate', 'AGENTE HR': 'HR agent'};
  const STATI_EN = {
    'DA CONTATTARE': 'To contact', 'TASK RICHIESTA': 'Questionnaire sent', 'TASK RICEVUTA': 'Questionnaire received',
    'CALENDAR INVIATO': 'Call link sent', 'INTERVIEW FISSATA': 'Call booked', '1A CALL - ESITO DA DARE': '1st call – outcome due', 'IN ATTESA FEEDBACK': 'Awaiting feedback',
    '2A CALL LORENZO': '2nd call with Lorenzo', 'PROVA DA FISSARE': 'Test to schedule', 'PROVA FISSATA': 'Test scheduled', 'OFFERTA': 'Offer',
    'ASSUNTO': 'Hired', 'SCARTATO': 'Rejected', 'NON INTERESSATO': 'Not interested'
  };
  const RUOLI_EN = {'SOFTWARE ENGINEER': 'Software Engineer', 'AI ENGINEER': 'AI Engineer'};
  const statoEn = (s) => STATI_EN[s] || s || '(no status)';
  const txt = (v) => (v == null ? '' : String(v).trim());

  function schede(joblead) {
    const t = new Date();
    const oggi = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
    const valida = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
    return joblead.map((r) => {
      const stato = txt(r.stato), entroIl = txt(r.entroIl), chi = txt(r.chi), azione = txt(r.prossimaAzione);
      const fase = FASI[stato] || 'New';
      const chiuso = fase === 'Closed';
      const m = Date.parse(r.modificato);
      return {
        id: txt(r.id), candidato: (txt(r.nome) + ' ' + txt(r.cognome)).trim(), ruolo: txt(r.ruolo), livello: txt(r.livello), punteggio: txt(r.punteggio),
        stato: stato, fase: fase, chiuso: chiuso, prossimaAzione: azione, chi: chi, entroIl: entroIl,
        giorniRitardo: !chiuso && valida(entroIl) ? Math.round((Date.parse(oggi) - Date.parse(entroIl)) / 86400000) : null,
        giorniFermo: isNaN(m) ? null : Math.max(0, Math.floor((t.getTime() - m) / 86400000)),
        manca: !chiuso && (!chi || !valida(entroIl) || !azione),
        modificato: txt(r.modificato), nota: txt(r.ultimaNota)
      };
    });
  }

  // ---------- Disegno ----------
  let TUTTE = [];
  const F = {q: '', ruolo: '', chi: '', azione: '', chiusi: false};
  let ESITO = '';
  const giorno = (iso) => { const p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
  const fermo = (g) => (g == null ? '' : g === 0 ? 'updated today' : 'idle ' + g + (g === 1 ? ' day' : ' days'));
  const giorni = (n) => n + (n === 1 ? ' day' : ' days');
  const linkCrm = (id) => {
    const num = String(id).split('x')[1];
    if (!/^\d+$/.test(num || '')) return null;
    const a = el('a', 'hr-link', 'CRM'); a.href = 'https://crm.otech.one/index.php?module=Joblead&view=Detail&record=' + num; a.target = '_blank'; a.rel = 'noopener';
    return a;
  };
  const ordina = (a, b) => (a.manca === b.manca ? 0 : (a.manca ? -1 : 1))
    || (b.giorniRitardo == null ? -9999 : b.giorniRitardo) - (a.giorniRitardo == null ? -9999 : a.giorniRitardo)
    || String(b.modificato).localeCompare(String(a.modificato));
  const filtrate = () => {
    const q = F.q.trim().toLowerCase();
    return TUTTE.filter((r) => {
      if (!F.chiusi && r.chiuso) return false;
      if (F.ruolo && r.ruolo !== F.ruolo) return false;
      if (F.chi && (F.chi === '__manca' ? !!r.chi : r.chi !== F.chi)) return false;
      if (F.azione === 'ritardo' && !(r.giorniRitardo > 0)) return false;
      if (F.azione === 'oggi' && r.giorniRitardo !== 0) return false;
      if (F.azione === 'manca' && !r.manca) return false;
      if (q && (r.candidato + ' ' + r.ruolo + ' ' + r.stato + ' ' + statoEn(r.stato) + ' ' + r.livello).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(ordina);
  };
  const set = (sel, v) => $$(sel).forEach((n) => { n.textContent = String(v); });
  const pillStato = (r) => el('span', 'hr-pill' + (r.chiuso ? (r.stato === 'ASSUNTO' ? ' hr-pill-ok' : ' hr-pill-muted') : ''), statoEn(r.stato));
  const meta = (r) => [RUOLI_EN[r.ruolo] || r.ruolo, r.livello, r.punteggio ? 'CV ' + r.punteggio + '/10' : ''].filter(Boolean).join(' · ');

  function numeri() {
    const ap = TUTTE.filter((r) => !r.chiuso);
    const kpi = (id, v, tono) => $$('[data-n="' + id + '"]').forEach((n) => {
      n.textContent = String(v);
      if (n.classList.contains('hr-kpi-num')) { n.classList.remove('hr-is-bad', 'hr-is-warn'); if (tono && v > 0) n.classList.add(tono); }
    });
    kpi('aperte', ap.length);
    kpi('ritardo', ap.filter((r) => r.giorniRitardo > 0).length, 'hr-is-bad');
    kpi('oggi', ap.filter((r) => r.giorniRitardo === 0).length, 'hr-is-warn');
    kpi('senza', ap.filter((r) => r.manca).length, 'hr-is-bad');
    kpi('assunti', TUTTE.filter((r) => r.stato === 'ASSUNTO').length);
    kpi('scartati', TUTTE.filter((r) => r.stato === 'SCARTATO').length);
    kpi('noninteressati', TUTTE.filter((r) => r.stato === 'NON INTERESSATO').length);
    kpi('totale', TUTTE.length);
  }

  function bacheca() {
    const rows = filtrate();
    set('[data-n="mostrati"]', rows.length);
    $$('[data-fase]').forEach((box) => {
      const fase = box.getAttribute('data-fase');
      const mie = rows.filter((r) => r.fase === fase);
      $$('[data-conta="' + fase + '"]').forEach((n) => { n.textContent = String(mie.length); });
      if (!mie.length) { box.replaceChildren(el('div', 'hr-empty', 'No candidates')); return; }
      const limite = fase === 'Closed' ? 40 : 200;
      const nodes = mie.slice(0, limite).map((r) => {
        const bad = !r.chiuso && (r.manca || r.giorniRitardo > 0), warn = !r.chiuso && !bad && r.giorniRitardo === 0;
        const card = el('div', 'hr-kcard' + (bad ? ' hr-k-bad' : warn ? ' hr-k-warn' : ''));
        const r1 = el('div', 'hr-krow');
        r1.append(el('span', 'hr-kname', r.candidato || '(no name)'));
        if (!r.chiuso) r1.append(el('span', 'hr-kwho' + (!r.chi ? ' hr-kwho-none' : (r.chi === 'CANDIDATO' || r.chi === 'AGENTE HR') ? ' hr-kwho-soft' : ''), r.chi ? (NOMI_CHI[r.chi] || r.chi) : 'Nobody'));
        card.append(r1, el('div', 'hr-kmeta', meta(r)));
        const r3 = el('div', 'hr-krow');
        r3.append(pillStato(r), el('span', 'hr-kmeta', r.chiuso ? '' : fermo(r.giorniFermo)));
        card.append(r3);
        if (!r.chiuso) {
          let quando;
          if (r.giorniRitardo == null) quando = ' · no deadline';
          else if (r.giorniRitardo > 0) quando = ' · ' + giorni(r.giorniRitardo) + ' overdue';
          else if (r.giorniRitardo === 0) quando = ' · due today';
          else quando = ' · due ' + giorno(r.entroIl).slice(0, 5);
          card.append(el('div', 'hr-kact' + (bad ? ' hr-bad' : warn ? ' hr-warn' : ''), '→ ' + (r.prossimaAzione || 'Next action missing') + quando));
        } else if (r.nota) card.append(el('div', 'hr-kmeta', r.nota.length > 150 ? r.nota.slice(0, 150) + '…' : r.nota));
        const crm = linkCrm(r.id);
        if (crm) { const l = el('div', 'hr-klinks'); l.append(crm); card.append(l); }
        return card;
      });
      if (mie.length > limite) nodes.push(el('div', 'hr-empty', 'and ' + (mie.length - limite) + ' more: use search to find them'));
      box.replaceChildren(...nodes);
    });
    // Tabella
    const tb = $('[data-righe="candidati"]');
    if (!rows.length) { const tr = el('tr'); const td = el('td', 'hr-msg', 'No candidates match these filters.'); td.colSpan = 5; tr.append(td); tb.replaceChildren(tr); return; }
    tb.replaceChildren(...rows.slice(0, 250).map((r) => {
      const tr = el('tr');
      const c1 = el('td'); c1.append(el('span', 'hr-main', r.candidato || '(no name)'));
      const sub = el('span', 'hr-sub', meta(r)); const crm = linkCrm(r.id); if (crm) sub.append(' · ', crm); c1.append(sub);
      const c2 = el('td'); c2.append(pillStato(r));
      const c3 = el('td'); c3.append(el('span', r.prossimaAzione || r.chiuso ? null : 'hr-bad', r.prossimaAzione || (r.chiuso ? '—' : 'missing')));
      if (r.nota) c3.append(el('span', 'hr-sub', r.nota.length > 180 ? r.nota.slice(0, 180) + '…' : r.nota));
      const c4 = el('td', r.chi || r.chiuso ? 'hr-nowrap' : 'hr-bad', r.chi ? (NOMI_CHI[r.chi] || r.chi) : (r.chiuso ? '—' : 'missing'));
      const c5 = el('td', 'hr-nowrap');
      if (r.chiuso) c5.textContent = '—';
      else if (r.giorniRitardo == null) c5.append(el('span', 'hr-bad', 'missing'));
      else {
        c5.append(el('span', null, giorno(r.entroIl)));
        if (r.giorniRitardo > 0) c5.append(el('span', 'hr-sub hr-bad', giorni(r.giorniRitardo) + ' overdue'));
        else if (r.giorniRitardo === 0) c5.append(el('span', 'hr-sub hr-warn', 'today'));
      }
      tr.append(c1, c2, c3, c4, c5);
      return tr;
    }));
  }

  function migliori() {
    const esito = (r) => (r.stato === 'ASSUNTO' ? 'Hired' : r.stato === 'SCARTATO' ? 'Rejected by us' : r.stato === 'NON INTERESSATO' ? 'Lost' : 'In progress');
    const ord = {'Lost': 0, 'In progress': 1, 'Rejected by us': 2, 'Hired': 3};
    const tutti = TUTTE.filter((r) => Number(r.punteggio) >= HR_SOGLIA).map((r) => Object.assign({esito: esito(r)}, r))
      .sort((a, b) => ord[a.esito] - ord[b.esito] || (a.esito === 'In progress' ? (b.giorniFermo || 0) - (a.giorniFermo || 0) : 0) || Number(b.punteggio) - Number(a.punteggio));
    set('[data-n="soglia"]', HR_SOGLIA);
    set('[data-n="m-totale"]', tutti.length);
    ['Lost', 'In progress', 'Rejected by us', 'Hired'].forEach((e, i) => set('[data-n="m-' + i + '"]', tutti.filter((r) => r.esito === e).length));
    const rows = tutti.filter((r) => !ESITO || r.esito === ESITO);
    const tb = $('[data-righe="migliori"]');
    if (!rows.length) { const tr = el('tr'); const td = el('td', 'hr-msg', 'No candidates with this outcome.'); td.colSpan = 5; tr.append(td); tb.replaceChildren(tr); return; }
    tb.replaceChildren(...rows.map((r) => {
      const tr = el('tr');
      const c1 = el('td'); c1.append(el('span', 'hr-main', r.candidato || '(no name)'));
      const sub = el('span', 'hr-sub', [RUOLI_EN[r.ruolo] || r.ruolo, r.livello].filter(Boolean).join(' · ')); const crm = linkCrm(r.id); if (crm) sub.append(' · ', crm); c1.append(sub);
      const c2 = el('td', 'hr-nowrap', r.punteggio + '/10');
      const c3 = el('td');
      c3.append(el('span', 'hr-pill' + (r.esito === 'Lost' ? ' hr-pill-bad' : r.esito === 'Hired' ? ' hr-pill-ok' : r.esito === 'Rejected by us' ? ' hr-pill-muted' : ''), r.esito), el('span', 'hr-sub', statoEn(r.stato)));
      const c4 = el('td', 'hr-nowrap');
      if (r.giorniFermo == null) c4.textContent = '—';
      else if (r.esito === 'In progress') c4.append(el('span', r.giorniFermo >= 3 ? 'hr-warn' : null, r.giorniFermo === 0 ? 'today' : giorni(r.giorniFermo)));
      else { const t = new Date(r.modificato); c4.append(el('span', 'hr-sub', 'closed ' + String(t.getDate()).padStart(2, '0') + '/' + String(t.getMonth() + 1).padStart(2, '0'))); }
      tr.append(c1, c2, c3, c4, el('td', null, r.nota || '—'));
      return tr;
    }));
  }

  function percorso() {
    const box = $('[data-grafico="percorso"]');
    const ap = TUTTE.filter((r) => !r.chiuso);
    const stati = ORDINE_STATI.concat(Array.from(new Set(ap.map((r) => r.stato))).filter((s) => ORDINE_STATI.indexOf(s) < 0));
    const rows = stati.map((s) => ({stato: statoEn(s), n: ap.filter((r) => r.stato === s).length}));
    const max = Math.max(1, ...rows.map((r) => r.n));
    box.replaceChildren(...rows.map((r) => {
      const row = el('div', 'hr-bar-row'); const track = el('div', 'hr-bar-track'); const fill = el('div', 'hr-bar-fill');
      fill.style.width = (r.n / max * 100) + '%'; fill.style.background = r.n ? 'var(--hr-brand)' : 'transparent';
      track.append(fill); row.append(el('div', 'hr-bar-label', r.stato), track, el('div', 'hr-bar-num', String(r.n)));
      return row;
    }));
  }

  function tutto() { numeri(); bacheca(); migliori(); percorso(); }

  // ---------- Comandi ----------
  $$('[data-f]').forEach((c) => {
    const k = c.getAttribute('data-f');
    c.addEventListener(c.type === 'search' ? 'input' : 'change', () => {
      F[k] = c.type === 'checkbox' ? c.checked : c.value;
      if (k === 'chiusi') $$('[data-col="Closed"]').forEach((col) => { col.hidden = !c.checked; });
      bacheca();
    });
  });
  $$('[data-vista-btn]').forEach((b) => b.addEventListener('click', () => {
    const v = b.getAttribute('data-vista-btn');
    $$('[data-vista-btn]').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    $$('[data-vista]').forEach((x) => { x.hidden = x.getAttribute('data-vista') !== v; });
  }));
  $$('[data-esito]').forEach((s) => s.addEventListener('change', () => { ESITO = s.value; migliori(); }));
  $$('[data-vai]').forEach((b) => b.addEventListener('click', () => { const t = document.getElementById(b.getAttribute('data-vai')); if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); }));

  // ---------- Accesso ----------
  const form = $('#accesso-form'), errore = $('#accesso-errore'), campo = $('#accesso-password'), bottone = $('#accesso-entra');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    errore.hidden = true; bottone.disabled = true;
    try {
      const dati = await apri(campo.value.trim());
      TUTTE = schede(Array.isArray(dati.joblead) ? dati.joblead : []);
      const quando = new Date(dati.aggiornato);
      set('[data-n="aggiornato"]', isNaN(quando) ? '—' : quando.toLocaleString('en-GB', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}));
      campo.value = '';
      $('#accesso').hidden = true; $('#bacheca').hidden = false;
      tutto();
    } catch (e) {
      errore.textContent = e.message === 'password' ? 'Wrong password.' : 'Could not load the data: try again in a few minutes.';
      errore.hidden = false;
    } finally { bottone.disabled = false; }
  });
})();
