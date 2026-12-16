# ONE Hire – bacheca candidati ONE Tech (GitHub Pages)

Bacheca in sola lettura dei candidati tecnici. La fonte è il CRM, aggiornato dall'agente HR.
Esiti e decisioni si danno nel canale Slack `#hr-colloqui`, non qui.

## Come funziona

1. Un job di GitHub Actions (`.github/workflows/pages.yml`) parte ogni ora nei giorni feriali.
2. `scripts/build.mjs` legge i Joblead tecnici con lo scenario Make di sola lettura, li **cifra** con la
   password del team (AES-256-GCM, chiave derivata con PBKDF2) e prepara il sito.
3. GitHub Pages pubblica il sito. Sulla pagina pubblica c'è solo il file cifrato: senza password non si legge nulla.

I dati dei candidati non vengono mai salvati nel repository: esistono solo, cifrati, nel sito pubblicato.

## Configurazione (una volta sola)

In **Settings → Secrets and variables → Actions → New repository secret** creare:

| Secret | Valore |
| --- | --- |
| `DASHBOARD_PASSWORD` | La password del team, almeno 16 caratteri (meglio una frase lunga). |
| `MAKE_API_BASE` | L'indirizzo della zona Make dell'organizzazione, ad esempio `https://eu1.make.com` (è l'inizio dell'indirizzo che si vede in Make). |
| `MAKE_API_TOKEN` | Un token API di Make (Profilo → API) con il solo permesso di eseguire scenari. |
| `MAKE_SCENARIO_ID` | `9212292` (scenario "HR Dashboard - Elenco Joblead tecnici (sola lettura)"). |

Poi in **Settings → Pages → Build and deployment → Source** scegliere **GitHub Actions**,
e lanciare il job a mano la prima volta da **Actions → Aggiorna e pubblica la bacheca → Run workflow**.

## Da sapere

- **Password unica.** Se cambia il team, cambiare `DASHBOARD_PASSWORD` e rilanciare il job. Chi conosceva la
  vecchia password può ancora aprire le copie dei dati scaricate prima del cambio.
- **Consumo Make.** Ogni esecuzione usa circa 3 operazioni: circa 800 al mese con l'orario impostato.
- **Job programmati.** GitHub sospende i job programmati nei repository senza attività per circa 60 giorni:
  in quel caso basta riattivarli dalla scheda Actions.
- **Cosa non c'è rispetto alla versione in Claude:** controllo delle candidature in Gmail, email non lette e
  stato dei thread Slack. Servono accessi a Gmail e Slack che questo job non ha.

## Prova in locale

```
SAMPLE_FILE=risposta-make.sample.json DASHBOARD_PASSWORD='una-password-di-prova-lunga' node scripts/build.mjs
npx serve _site
```
