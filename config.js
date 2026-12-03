/**
 * ============================================================================
 * CONFIGURAZIONE DEL SITO - LUCE DELLA PACE DI BETLEMME (CAGLIARI)
 * ============================================================================
 * Modifica i valori qui sotto tra virgolette per personalizzare il sito.
 * Salva il file e ricarica index.html per vedere subito le modifiche.
 */

window.SITE_CONFIG = {
  // Nome della scuola organizzatrice
  schoolName: 'I.I.S. "Giorgio Asproni - Enrico Fermi" · Iglesias',

  // Classe / gruppo che verifica i codici e consegna i premi
  organizersGroup: "5ª A Informatici",

  // Tag breve mostrato nell'intestazione
  initiativeTag: 'I.I.S. "Asproni - Fermi" (Iglesias) · 5ª A Informatici',

  // Informazioni sull'invito ad andare a Cagliari per prendere la Luce
  event: {
    city: "Cagliari",
    date: "Periodo natalizio (vedi staffetta su lucedellapace.it)",
    time: "Orari della staffetta cittadina",
    locationName: "Stazione FS / Piazza Matteotti, Cagliari",
    address: "Piazza Giacomo Matteotti, 09124 Cagliari (CA)",
    mapsUrl: "https://maps.google.com/?q=Piazza+Matteotti+Cagliari",
    noteForStudents:
      "Porta una lanterna, un barattolo di vetro o un lumino antivento per custodire la fiammella fino a casa!"
  },

  // Dettagli del premio e delle scorte
  reward: {
    title: "Premio della Pace · 5ª A Informatici",
    description:
      "Mostra il tuo codice univoco ai ragazzi della 5ª A Informatici per ritirare il premio (fino a esaurimento scorte).",
    totalStock: 50,
    passingScore: 3,
    allowRetry: true
  },

  // Contatti ufficiali I.I.S. Asproni - Fermi (Iglesias)
  contact: {
    referent: "5ª A Informatici · I.I.S. Asproni-Fermi (Iglesias)"
  },

  // Database centrale cloud Supabase (sempre attivo anche a PC spento)
  // Inserisci qui Project URL e anon public key dal tuo progetto Supabase
  supabase: {
    url: "",
    anonKey: ""
  }
};
