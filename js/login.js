// Pagina iniziale: login, oppure dritti alla mappa se la sessione è già aperta.
import { signedClient, login } from './auth.js';

const form = document.querySelector('#login');
const error = document.querySelector('#login-error');
const submit = form.querySelector('[type=submit]');
// si comincia dalla mappa; l'hash è la puntata da aprire: i link condivisi puntano qui e devono arrivare fino al salotto
const enter = () => location.replace(location.hash ? `salottino.html${location.hash}` : 'mappa.html');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  submit.disabled = true;
  error.textContent = '';
  try {
    await login(form.email.value.trim(), form.password.value);
    enter();
  } catch (err) {
    console.error(err);
    // gli errori di login() sono già in italiano; un TypeError è l'SDK che non si scarica
    error.textContent = err instanceof TypeError ? 'Connessione non riuscita, riprova tra poco.' : err.message;
    submit.disabled = false;
  }
});

// tornando indietro il browser può ripescare la pagina com'era, col pulsante ancora spento
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

if (await signedClient().catch(console.error)) enter();
else form.hidden = false;
