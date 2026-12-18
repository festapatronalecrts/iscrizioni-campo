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
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const dati = JSON.parse(e.postData.contents);

    const segreto = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET');
    if (!segreto || dati.secret !== segreto) {
      return risposta({ ok: false, error: 'non autorizzato' });
    }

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
    const riga = COLONNE.map((c) => (c[1] === null ? adesso : String(dati[c[1]] == null ? '' : dati[c[1]])));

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
