# Luce della Pace di Betlemme — I.I.S. "Asproni - Fermi" (Iglesias) · 5ª A Informatici

Applicazione web con **database SQLite** (`luce_betlemme.db`) per invitare gli studenti ad andare a Cagliari a prendere la **Luce della Pace di Betlemme**, completare il **quiz di 5 domande** e ottenere un **codice univoco** da mostrare alla **5ª A Informatici** per ritirare il premio fino a esaurimento scorte.

## Come avviare il sito con il database

1. Apri il terminale nella cartella del progetto.
2. Avvia il server Python (non richiede pacchetti esterni):
   ```bash
   python server.py
   ```
3. Apri il browser su `http://localhost:4173/`.

## Area Database per la 5ª A Informatici

Scorri fino alla sezione **"Database Codici & Premi Consegnati"** (o clicca su **Registro 5ª A Informatici** nel menu o nel footer):
- **PIN predefinito**: `5AI2026` (modificabile in `server.py` nella variabile `ADMIN_PIN`).
- Puoi cercare i codici mostrati dagli studenti, cliccare **"Segna Consegnato"**, aggiornare le scorte totali ed **esportare tutto in CSV**.

## Personalizzazione testi

Puoi modificare i dettagli dell'evento, il nome del premio o le scorte iniziali in `config.js`.
