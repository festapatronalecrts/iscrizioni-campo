// Funzione Cloudflare: POST /api/iscrizione
// Riceve l'iscrizione dal sito, la valida e la inoltra a Google Apps Script (Google Fogli).
//
// Variabili da impostare su Cloudflare (Settings > Variables and Secrets, tipo Secret):
//   APPS_SCRIPT_URL   -> URL della web app di Apps Script (finisce con /exec)
//   SHARED_SECRET     -> stessa stringa segreta impostata nello script di Google
// Facoltativa:
//   ISCRIZIONI_CHIUSE -> 1 per rifiutare le iscrizioni anche lato server

const LIMITI = {
  nome: 60, cognome: 60, luogoNascita: 80, indirizzo: 120, citta: 80, provincia: 40, cap: 10, paese: 60,
  salute: 1000, madre: 100, padre: 100, telefono1: 20, telefono2: 20, email: 120,
};
const GRUPPI = ['Radio Piccoli', 'Radio Medi', 'Radio Grandi'];
const PAGAMENTI = ['Contanti', 'Bonifico'];

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const clean = (v, max) =>
  String(v ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);

function isoValida(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return false;
  return s >= '2000-01-01' && d.getTime() <= Date.now() + 24 * 3600 * 1000;
}

function telefonoValido(t) {
  const cifre = t.replace(/\D/g, '');
  return /^\+?[\d\s.\-()]+$/.test(t) && cifre.length >= 8 && cifre.length <= 15;
}

function nuovoId() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => alfabeto[b % alfabeto.length]).join('');
}

export async function onRequestPost({ request, env }) {
  const varMancanti = ['APPS_SCRIPT_URL', 'SHARED_SECRET'].filter((k) => !env[k]);
  if (varMancanti.length) {
    return json({ ok: false, error: 'Server non configurato, manca: ' + varMancanti.join(', ') }, 500);
  }

  if (env.ISCRIZIONI_CHIUSE === '1' || env.ISCRIZIONI_CHIUSE === 'true') {
    return json({ ok: false, error: 'Le iscrizioni sono chiuse' }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Richiesta non valida' }, 400);
  }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'Richiesta non valida' }, 400);

  // Honeypot: i bot compilano il campo nascosto. Fingiamo successo senza salvare nulla.
  if (body.website) return json({ ok: true, id: nuovoId() });

  const d = {};
  for (const [campo, max] of Object.entries(LIMITI)) d[campo] = clean(body[campo], max);
  d.dataNascita = clean(body.dataNascita, 10);
  d.gruppo = GRUPPI.includes(body.gruppo) ? body.gruppo : '';
  d.pagamento = PAGAMENTI.includes(body.pagamento) ? body.pagamento : '';
  d.foto = body.foto === 'Autorizzo' ? 'Autorizzo' : body.foto === 'Non autorizzo' ? 'Non autorizzo' : '';
  d.consenso = body.consenso === true;
  const n = Math.trunc(Number(body.n));
  const importo = Math.trunc(Number(body.importo));

  const obbligatori = [
    'nome', 'cognome', 'luogoNascita', 'indirizzo', 'citta', 'cap', 'paese',
    'madre', 'padre', 'telefono1', 'telefono2', 'email',
  ];
  const mancanti = obbligatori.filter((c) => !d[c]);
  if (mancanti.length) return json({ ok: false, error: 'Campi mancanti: ' + mancanti.join(', ') }, 400);
  if (!isoValida(d.dataNascita)) return json({ ok: false, error: 'Data di nascita non valida' }, 400);
  if (!d.gruppo) return json({ ok: false, error: 'Gruppo ACR mancante' }, 400);
  if (!d.pagamento) return json({ ok: false, error: 'Metodo di pagamento mancante' }, 400);
  if (!d.foto) return json({ ok: false, error: 'Autorizzazione foto/video mancante' }, 400);
  if (!d.consenso) return json({ ok: false, error: 'Autorizzazioni necessarie non confermate' }, 400);
  if (!telefonoValido(d.telefono1) || !telefonoValido(d.telefono2)) {
    return json({ ok: false, error: 'Telefono non valido' }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) return json({ ok: false, error: 'E-mail non valida' }, 400);
  if (!(n >= 1 && n <= 10) || !(importo >= 0 && importo <= 5000)) {
    return json({ ok: false, error: 'Dati del pagamento non validi' }, 400);
  }

  const id = nuovoId();
  const [y, m, g] = d.dataNascita.split('-');

  const payload = {
    secret: env.SHARED_SECRET,
    id,
    nome: d.nome,
    cognome: d.cognome,
    dataNascita: `${g}/${m}/${y}`,
    luogoNascita: d.luogoNascita,
    indirizzo: d.indirizzo,
    citta: d.citta,
    provincia: d.provincia,
    cap: d.cap,
    paese: d.paese,
    gruppo: d.gruppo,
    salute: d.salute,
    madre: d.madre,
    padre: d.padre,
    telefono1: d.telefono1,
    telefono2: d.telefono2,
    email: d.email,
    foto: d.foto,
    autorizzazioniNecessarie: 'Lette e accettate',
    pagamento: d.pagamento,
    importo: String(importo),
    numeroIscrizione: String(n),
  };

  try {
    const res = await fetch(env.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'follow',
    });
    const testo = await res.text();
    let esito;
    try {
      esito = JSON.parse(testo);
    } catch {
      esito = null;
    }
    if (!res.ok || !esito || !esito.ok) {
      console.error('Apps Script ha risposto con errore', res.status, testo.slice(0, 300));
      return json({ ok: false, error: 'Salvataggio non riuscito' }, 502);
    }
  } catch (err) {
    console.error('Errore di rete verso Apps Script', err);
    return json({ ok: false, error: 'Salvataggio non riuscito' }, 502);
  }

  return json({ ok: true, id });
}

// Qualsiasi altro metodo non è consentito.
export const onRequest = () =>
  new Response('Metodo non consentito', { status: 405, headers: { Allow: 'POST' } });
