// Entry point per Cloudflare Workers (con file statici in ./public).
// Gestisce POST /api/iscrizione riusando la stessa logica della funzione;
// tutto il resto viene servito come sito statico.
import { onRequestPost } from '../functions/api/iscrizione.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/iscrizione') {
      if (request.method !== 'POST') {
        return new Response('Metodo non consentito', { status: 405, headers: { Allow: 'POST' } });
      }
      return onRequestPost({ request, env });
    }

    return env.ASSETS.fetch(request);
  },
};
