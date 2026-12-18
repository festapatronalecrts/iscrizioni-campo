# Iscrizioni Campo ACR – guida rapida

Progetto SEPARATO da quello del bivacco: nuovo Google Foglio, nuovo Apps Script, nuovo progetto Cloudflare.

## 1\. Google Foglio + Apps Script

1. Crea un nuovo Google Foglio (es. "Iscrizioni campo ACR").
2. Estensioni > Apps Script. Incolla tutto il contenuto di `google-apps-script/Code.gs`.
3. Impostazioni progetto > Proprietà script: aggiungi `SHARED\\\_SECRET` = una password lunga a caso (nuova, diversa da quella del bivacco).
4. Distribuisci > Nuova distribuzione > App web. Esegui come: te. Chi ha accesso: Chiunque. Copia l'URL (finisce con /exec).
5. Condividi il foglio solo con gli educatori che ne hanno bisogno.

## 2\. GitHub + Cloudflare

1. Carica il contenuto di questa cartella in un nuovo repository GitHub (cartelle `public`, `functions`, `src` e i file `wrangler.jsonc`).
2. Cloudflare > Workers \& Pages > Create > collega il repo. Root directory `/`, deploy command `npx wrangler deploy`.
3. Il nome del progetto deve essere uguale a "name" in `wrangler.jsonc` (ora `iscrizioni-campo`).
4. Settings > Variables and secrets (sezione runtime), tipo **Secret**:

   * `APPS\\\_SCRIPT\\\_URL` = URL /exec del punto 1.4
   * `SHARED\\\_SECRET` = la stessa password del punto 1.3
5. Rilancia il deploy.

## 3\. Cosa modificare (in `public/index.html`, blocco CONFIG in alto)

* `descrizione`: luogo e date (ora sono quelle del vecchio modulo, 18-25 luglio 2026).
* `prezzi`: le quote (l'importo nella carta del bonifico e nel PDF si aggiorna da solo).
* `iscrizioniAperte: false` chiude le iscrizioni (messaggio in `messaggioChiusura`).
* Prove: aggiungi `?demo=1` all'indirizzo (non invia nulla), `?reset=1` azzera il contatore del dispositivo.

