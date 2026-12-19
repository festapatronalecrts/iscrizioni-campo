/**
 * Google Apps Script collegato al Foglio Google delle iscrizioni al CAMPO ACR.
 * Riceve i dati dalla funzione Cloudflare e aggiunge una riga per ogni iscrizione.
 *
 * Usa un Foglio Google NUOVO e separato da quello del bivacco.
 * Prima di distribuirlo: Impostazioni progetto > Proprietà script >
 *   aggiungi SHARED_SECRET = (una stringa lunga e casuale, uguale a quella su Cloudflare)
 */

const NOME_FOGLIO = 'Iscrizioni';

const COLONNE = [
  ['Data e ora invio', null],
  ['Codice', 'id'],
  ['Nome', 'nome'],
  ['Cognome', 'cognome'],
  ['Data di nascita', 'dataNascita'],
  ['Gruppo ACR', 'gruppo'],
  ['Luogo di nascita', 'luogoNascita'],
  ['Indirizzo', 'indirizzo'],
  ['Città', 'citta'],
  ['Provincia', 'provincia'],
  ['CAP', 'cap'],
  ['Paese', 'paese'],
  ['Salute e allergie', 'salute'],
  ['Madre', 'madre'],
  ['Padre', 'padre'],
  ['Recapito genitore', 'telefono1'],
  ['Recapito secondo genitore/tutore', 'telefono2'],
  ['E-mail', 'email'],
  ['Foto e video', 'foto'],
  ['Autorizzazioni necessarie', 'autorizzazioniNecessarie'],
  ['Metodo di pagamento', 'pagamento'],
  ['Importo indicato (€)', 'importo'],
  ['N. iscrizione dal dispositivo', 'numeroIscrizione'],
  ['Ricevuta bonifico (link)', null],
];

const COL_ID = 2;        // colonna "Codice"
const COL_RICEVUTA = 24; // colonna "Ricevuta bonifico (link)"
const NOME_CARTELLA = 'Ricevute campo ACR';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const dati = JSON.parse(e.postData.contents);

    const segreto = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET');
    if (!segreto || dati.secret !== segreto) {
      return risposta({ ok: false, error: 'non autorizzato' });
    }

    if (dati.azione === 'ricevuta') return salvaRicevuta(dati);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let foglio = ss.getSheetByName(NOME_FOGLIO);
    if (!foglio) foglio = ss.insertSheet(NOME_FOGLIO);

    if (foglio.getLastRow() === 0) {
      const intest = foglio.getRange(1, 1, 1, COLONNE.length);
      intest.setValues([COLONNE.map((c) => c[0])]);
      intest.setFontWeight('bold').setBackground('#1d4e89').setFontColor('#ffffff');
      foglio.setFrozenRows(1);
    }

    const adesso = Utilities.formatDate(new Date(), 'Europe/Rome', 'dd/MM/yyyy HH:mm:ss');
    const riga = COLONNE.map((c) => (c[1] === null ? (c[0] === 'Data e ora invio' ? adesso : '') : String(dati[c[1]] == null ? '' : dati[c[1]])));

    const numRiga = foglio.getLastRow() + 1;
    const range = foglio.getRange(numRiga, 1, 1, riga.length);
    range.setNumberFormat('@'); // tutto come testo: niente formule accidentali, telefoni e date intatti
    range.setValues([riga]);

    return risposta({ ok: true });
  } catch (err) {
    return risposta({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function risposta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Salva la ricevuta su Google Drive (cartella privata) e scrive il link nella riga dell'iscrizione.
function salvaRicevuta(dati) {
  const foglio = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NOME_FOGLIO);
  if (!foglio) return risposta({ ok: false, error: 'iscrizione non trovata' });
  const codici = foglio.getRange(1, COL_ID, foglio.getLastRow(), 1).getValues();
  let riga = -1;
  for (let i = codici.length - 1; i >= 1; i--) {
    if (String(codici[i][0]) === dati.id) { riga = i + 1; break; }
  }
  if (riga < 0) return risposta({ ok: false, error: 'iscrizione non trovata' });

  const estensioni = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
  const ext = estensioni[dati.mime];
  if (!ext) return risposta({ ok: false, error: 'formato non valido' });

  const cartelle = DriveApp.getFoldersByName(NOME_CARTELLA);
  const cartella = cartelle.hasNext() ? cartelle.next() : DriveApp.createFolder(NOME_CARTELLA);

  const cognome = String(foglio.getRange(riga, 4).getValue()).replace(/[^A-Za-z0-9À-ÿ]+/g, '_');
  const nome = String(foglio.getRange(riga, 3).getValue()).replace(/[^A-Za-z0-9À-ÿ]+/g, '_');
  const adesso = Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyyMMdd-HHmmss');
  const blob = Utilities.newBlob(Utilities.base64Decode(dati.dati), dati.mime, 'Ricevuta_' + cognome + '_' + nome + '_' + dati.id + '_' + adesso + '.' + ext);
  const file = cartella.createFile(blob);

  const cella = foglio.getRange(riga, COL_RICEVUTA);
  const prima = String(cella.getValue());
  cella.setNumberFormat('@');
  cella.setValue(prima ? prima + '\n' + file.getUrl() : file.getUrl());
  return risposta({ ok: true });
}

// Da eseguire UNA VOLTA a mano dall'editor (menu a tendina delle funzioni > autorizzaDrive > Esegui)
// per concedere allo script il permesso COMPLETO di scrivere su Google Drive (serve per le ricevute).
// Crea e subito cestina un file di prova: così Google chiede il permesso di scrittura, non solo di lettura.
function autorizzaDrive() {
  const f = DriveApp.createFile('prova-permessi.txt', 'ok');
  f.setTrashed(true);
  Logger.log('Permesso Drive (scrittura) OK');
}
