# Il Salottino 3D

Web app statica (three.js, ES modules, niente build) su GitHub Pages, da `main`. Comandi e moduli: vedi `README.md`.

- **Repo pubblica:** mai nomi reali, squadre della lega, puntate vere, profili o chat, nemmeno negli esempi e nei test.
  `demo/` contiene solo contenuti inventati.
- Le puntate vere stanno nella tabella `puntate(file, testo)` su Supabase, leggibile solo con un account. Le genera e
  le pubblica un'altra repo, privata. Il formato è l'unico contratto: se cambia `js/parser.js` va allineata anche quella.
- In `js/auth.js` solo la chiave `sb_publishable_`. Mai `service_role` o `sb_secret_`.
- Nuovi personaggi e alias: `js/cast.js`.
- Commit e push sempre con l'account `Dooney-dotcom`.
