// Accesso alle puntate vere, che stanno su Supabase. Gli account si creano dal pannello, non da qui.
// URL e chiave publishable sono pubblici per natura: a proteggere i dati sono login e RLS.
const URL = 'https://wstxyzlzgubemcufypgd.supabase.co';
const KEY = 'sb_publishable_4rRO-Ie43-K-kEOOQ3RM-g_zj_G8-1K';
const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';
const STORAGE_KEY = 'salottino-auth';

let client = null;

async function connect() {
  if (!client) {
    const { createClient } = await import(SDK);
    client = createClient(URL, KEY, { auth: { storageKey: STORAGE_KEY } });
  }
  return client;
}

/** Client con la sessione aperta, o null se non si è fatto login. */
export async function signedClient() {
  // chi guarda solo la demo non scarica l'SDK
  if (!client && !localStorage.getItem(STORAGE_KEY)) return null;
  const db = await connect();
  const { data, error } = await db.auth.getSession();
  if (error) throw error;
  return data.session ? db : null;
}

export async function login(email, password) {
  const { error } = await (await connect()).auth.signInWithPassword({ email, password });
  if (error?.code === 'invalid_credentials') throw new Error('Email o password sbagliate.');
  if (error) throw new Error('Accesso non riuscito, riprova tra poco.');
}

/** Il pulsante "Accedi" o "Esci": l'accesso si fa nella pagina iniziale, tenendo la puntata del link; chi esce ci torna. */
export function authButton(button, signedIn) {
  button.textContent = signedIn ? 'Esci' : 'Accedi';
  button.onclick = async () => {
    if (signedIn) await logout().catch(console.error);
    location.href = signedIn ? './' : `./${location.hash}`;
  };
}

/** Esce solo da questo browser. */
async function logout() {
  await (await connect()).auth.signOut({ scope: 'local' });
}
