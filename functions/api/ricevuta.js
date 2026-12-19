// Funzione Cloudflare: POST /api/ricevuta
// Riceve la ricevuta del bonifico (foto o PDF, in base64) e la inoltra ad Apps Script,
// che la salva su Google Drive e ne mette il link nella riga dell'iscrizione.
// Usa le stesse variabili di /api/iscrizione (APPS_SCRIPT_URL, SHARED_SECRET).

const MIME_OK = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_BASE64 = 6 * 1024 * 1024; // ~4,5 MB di file reale

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export async function onRequestPost({ request, env }) {
  const varMancanti = ['APPS_SCRIPT_URL', 'SHARED_SECRET'].filter((k) => !env[k]);
  if (varMancanti.length) return json({ ok: false, error: 'Server non configurato, manca: ' + varMancanti.join(', ') }, 500);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Richiesta non valida' }, 400);
  }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'Richiesta non valida' }, 400);
  if (body.website) return json({ ok: true }); // honeypot

  const id = String(body.id || '');
  const mime = String(body.mime || '');
  const dati = String(body.dati || '');
  if (!/^[A-Z2-9]{8}$/.test(id)) return json({ ok: false, error: 'Codice iscrizione non valido' }, 400);
  if (!MIME_OK.includes(mime)) return json({ ok: false, error: 'Formato non consentito (usa JPG, PNG o PDF)' }, 400);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(dati) || dati.length < 100) return json({ ok: false, error: 'File non valido' }, 400);
  if (dati.length > MAX_BASE64) return json({ ok: false, error: 'File troppo grande (massimo 4 MB)' }, 413);

  try {
    const res = await fetch(env.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.SHARED_SECRET, azione: 'ricevuta', id, mime, dati }),
      redirect: 'follow',
    });
    const testo = await res.text();
    let esito = null;
    try { esito = JSON.parse(testo); } catch {}
    if (!res.ok || !esito || !esito.ok) {
      console.error('Apps Script (ricevuta) errore', res.status, testo.slice(0, 300));
      // dettaglio tecnico (breve) per capire cosa non va in Apps Script
      const dettaglio = esito && esito.error ? String(esito.error).slice(0, 200) : 'risposta non valida da Apps Script (HTTP ' + res.status + ')';
      return json({ ok: false, error: (esito && esito.error === 'iscrizione non trovata') ? 'Iscrizione non trovata' : 'Salvataggio non riuscito', dettaglio }, 502);
    }
  } catch (err) {
    console.error('Errore di rete verso Apps Script (ricevuta)', err);
    return json({ ok: false, error: 'Salvataggio non riuscito', dettaglio: 'errore di rete verso Apps Script' }, 502);
  }
  return json({ ok: true });
}

export const onRequest = () =>
  new Response('Metodo non consentito', { status: 405, headers: { Allow: 'POST' } });
