/**
 * ============================================================================
 * LOGICA DEL SITO, QUIZ, ANIMAZIONI E DATABASE - LUCE DI BETLEMME (CAGLIARI)
 * ============================================================================
 */

(function () {
  "use strict";

  const config = window.SITE_CONFIG;
  const LOCAL_VOUCHER_KEY = "luce_betlemme_my_voucher";

  // 5 domande sulla storia della Luce di Betlemme e sui valori della pace
  const QUIZ_QUESTIONS = [
    {
      question: "Dove viene accesa originariamente la fiammella della Luce della Pace?",
      options: [
        "Nella Basilica della Natività a Betlemme",
        "Sul Monte Olimpo in Grecia",
        "In Piazza San Pietro a Roma",
        "Nel Duomo di Vienna"
      ],
      correctIndex: 0,
      explanation:
        "Esatto! La fiamma viene accesa dalla lampada a olio che arde da secoli nella Grotta della Natività a Betlemme."
    },
    {
      question: "In quale Paese europeo è nata nel 1986 l'iniziativa 'Luce nel Buio' che ha dato origine a questa tradizione?",
      options: [
        "Francia",
        "Austria",
        "Spagna",
        "Svizzera"
      ],
      correctIndex: 1,
      explanation:
        "Proprio così: l'iniziativa è nata in Austria nel 1986 grazie alla radiotelevisione ORF per sostenere persone in difficoltà."
    },
    {
      question: "Come si diffonde ogni anno la Luce di Betlemme fino a raggiungere città come Cagliari?",
      options: [
        "Viene spedita per posta in buste sigillate",
        "Viene accesa solo tramite internet in diretta streaming",
        "Viene passata di mano in mano da volontari, scout, scuole e famiglie",
        "Viene trasportata solo dai vigili del fuoco"
      ],
      correctIndex: 2,
      explanation:
        "La bellezza della Luce di Betlemme è proprio il passaggio diretto di persona in persona, creando una catena di pace."
    },
    {
      question: "Qual è l'oggetto più adatto da portare a Cagliari per ricevere la fiammella?",
      options: [
        "Un ombrello aperto",
        "Una lanterna o un lumino antivento",
        "Una bottiglia di plastica chiusa",
        "Una torcia elettrica a LED"
      ],
      correctIndex: 1,
      explanation:
        "Una lanterna o un barattolo/lumino antivento protegge la fiamma dal vento e permette di portarla a casa in sicurezza!"
    },
    {
      question: "Qual è il messaggio principale che simboleggia condividere la Luce di Betlemme con la propria scuola e città?",
      options: [
        "Vince chi ha la candela più grande",
        "La pace, la speranza e la solidarietà crescono quando vengono condivise",
        "Bisogna tenere la fiamma nascosta in casa",
        "È una gara di velocità tra classi"
      ],
      correctIndex: 1,
      explanation:
        "Una candela non perde nulla accendendo un'altra candela: la pace cresce ogni volta che scegliamo di condividerla."
    }
  ];

  // Stato applicativo
  let currentQuestionIndex = 0;
  let score = 0;
  let hasAnsweredCurrent = false;
  let liveStats = {
    totalStock: config.reward.totalStock,
    claimedCount: 0,
    deliveredCount: 0,
    remainingStock: config.reward.totalStock,
    passingScore: config.reward.passingScore
  };

  // Stato area gestionale 5ª A Informatici
  let adminPin = "";
  let adminVouchers = [];
  let isStaticMode = false;
  const hasSupabase = Boolean(
    config.supabase && config.supabase.url && config.supabase.anonKey
  );

  async function supabaseRpc(fnName, params = {}) {
    const baseUrl = config.supabase.url.replace(/\/+$/, "");
    const res = await fetch(`${baseUrl}/rest/v1/rpc/${fnName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: config.supabase.anonKey,
        Authorization: `Bearer ${config.supabase.anonKey}`
      },
      body: JSON.stringify(params)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || data.error || "Errore Supabase");
    }
    return data;
  }
  const STATIC_VOUCHERS_KEY = "luce_betlemme_static_vouchers";
  const STATIC_STOCK_KEY = "luce_betlemme_static_stock";

  function getStaticVouchers() {
    try {
      return JSON.parse(localStorage.getItem(STATIC_VOUCHERS_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveStaticVouchers(list) {
    localStorage.setItem(STATIC_VOUCHERS_KEY, JSON.stringify(list));
  }

  function getStaticStats() {
    const total = parseInt(localStorage.getItem(STATIC_STOCK_KEY) || String(config.reward.totalStock), 10);
    const list = getStaticVouchers();
    const claimed = list.length;
    const delivered = list.filter((v) => v.delivered).length;
    return {
      totalStock: Number.isNaN(total) ? config.reward.totalStock : total,
      claimedCount: claimed,
      deliveredCount: delivered,
      remainingStock: Math.max(0, (Number.isNaN(total) ? config.reward.totalStock : total) - claimed),
      passingScore: config.reward.passingScore
    };
  }

  function generateStaticUniqueCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(8);
    window.crypto.getRandomValues(bytes);
    let a = "";
    let b = "";
    for (let i = 0; i < 4; i += 1) {
      a += alphabet[bytes[i] % alphabet.length];
      b += alphabet[bytes[i + 4] % alphabet.length];
    }
    return `LBC-5AI-${a}-${b}`;
  }

  // Elementi DOM
  const els = {
    siteHeader: document.getElementById("site-header"),
    menuOpenBtn: document.getElementById("menu-open-btn"),
    menuCloseBtn: document.getElementById("menu-close-btn"),
    fullscreenMenu: document.getElementById("fullscreen-menu"),
    menuStockCount: document.getElementById("menu-stock-count"),
    darkStatement: document.getElementById("statement"),
    headerSchool: document.getElementById("header-school-name"),
    headerTag: document.getElementById("header-initiative-tag"),
    heroOrganizers: document.getElementById("hero-organizers"),
    eventOrganizersInline: document.getElementById("event-organizers-inline"),
    heroStockCount: document.getElementById("hero-stock-count"),
    heroStockCaption: document.getElementById("hero-stock-caption"),
    eventLocation: document.getElementById("event-location"),
    eventAddress: document.getElementById("event-address"),
    eventMapsLink: document.getElementById("event-maps-link"),
    eventDate: document.getElementById("event-date"),
    eventTime: document.getElementById("event-time"),
    eventSchoolBadge: document.getElementById("event-school-badge"),
    eventNote: document.getElementById("event-note"),
    rewardTitle: document.getElementById("reward-title"),
    rewardDescription: document.getElementById("reward-description"),
    passingScoreLabel: document.getElementById("passing-score-label"),
    quizStartStock: document.getElementById("quiz-start-stock"),
    quizStartThreshold: document.getElementById("quiz-start-threshold"),
    quizQuestionView: document.getElementById("quiz-question-view"),
    quizResultView: document.getElementById("quiz-result-view"),
    questionCounter: document.getElementById("question-counter"),
    liveScorePill: document.getElementById("live-score-pill"),
    quizProgressFill: document.getElementById("quiz-progress-fill"),
    questionText: document.getElementById("question-text"),
    optionsList: document.getElementById("options-list"),
    answerFeedback: document.getElementById("answer-feedback"),
    feedbackMessage: document.getElementById("feedback-message"),
    nextQuestionBtn: document.getElementById("next-question-btn"),
    resultIcon: document.getElementById("result-icon"),
    resultTitle: document.getElementById("result-title"),
    resultSummary: document.getElementById("result-summary"),
    claimForm: document.getElementById("claim-form"),
    claimSubmitBtn: document.getElementById("claim-submit-btn"),
    studentNameInput: document.getElementById("student-name"),
    studentClassInput: document.getElementById("student-class"),
    voucherCard: document.getElementById("voucher-card"),
    voucherSchoolLabel: document.getElementById("voucher-school-label"),
    voucherStudentName: document.getElementById("voucher-student-name"),
    voucherStudentClass: document.getElementById("voucher-student-class"),
    voucherCode: document.getElementById("voucher-code"),
    voucherRewardTitle: document.getElementById("voucher-reward-title"),
    voucherEventDetails: document.getElementById("voucher-event-details"),
    voucherTimestamp: document.getElementById("voucher-timestamp"),
    copyCodeBtn: document.getElementById("copy-code-btn"),
    printVoucherBtn: document.getElementById("print-voucher-btn"),
    newQuizBtn: document.getElementById("new-quiz-btn"),
    copyFeedback: document.getElementById("copy-feedback"),
    retryBox: document.getElementById("retry-box"),
    retryQuizBtn: document.getElementById("retry-quiz-btn"),
    footerSchool: document.getElementById("footer-school"),
    footerReferent: document.getElementById("footer-referent"),
    // Area gestionale
    adminLoginForm: document.getElementById("admin-login-form"),
    adminPinInput: document.getElementById("admin-pin-input"),
    adminLoginError: document.getElementById("admin-login-error"),
    adminDashboard: document.getElementById("admin-dashboard"),
    statTotal: document.getElementById("stat-total"),
    statClaimed: document.getElementById("stat-claimed"),
    statDelivered: document.getElementById("stat-delivered"),
    statRemaining: document.getElementById("stat-remaining"),
    adminSearch: document.getElementById("admin-search"),
    adminFilter: document.getElementById("admin-filter"),
    adminRefreshBtn: document.getElementById("admin-refresh-btn"),
    adminExportBtn: document.getElementById("admin-export-btn"),
    adminStockInput: document.getElementById("admin-stock-input"),
    adminStockSave: document.getElementById("admin-stock-save"),
    adminTableBody: document.getElementById("admin-table-body")
  };

  function updateStockUI() {
    const { remainingStock, totalStock } = liveStats;
    els.heroStockCount.textContent = `${remainingStock} / ${totalStock}`;
    els.quizStartStock.textContent = `${remainingStock} su ${totalStock}`;
    if (els.menuStockCount) {
      els.menuStockCount.textContent = `${remainingStock} / ${totalStock}`;
    }

    if (remainingStock === 0) {
      els.heroStockCaption.textContent =
        "Scorte esaurite! Puoi comunque fare il quiz per scoprire la storia della Luce di Betlemme.";
    } else if (remainingStock <= 5) {
      els.heroStockCaption.textContent =
        "Ultimi premi rimasti nel database! Completa subito il quiz prima che finiscano.";
    } else {
      els.heroStockCaption.textContent =
        "Rispondi al quiz, genera il tuo codice personale e mostralo alla 5ª A Informatici.";
    }
  }

  async function fetchLiveStatus() {
    if (hasSupabase) {
      try {
        liveStats = await supabaseRpc("get_public_stats");
        isStaticMode = false;
        updateStockUI();
        return;
      } catch (err) {
        console.warn("Errore lettura Supabase:", err);
      }
    }
    try {
      const res = await fetch("/api/status");
      if (!res.ok) throw new Error("API non disponibile");
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) throw new Error("Risposta non JSON");
      liveStats = await res.json();
      isStaticMode = false;
      updateStockUI();
    } catch {
      isStaticMode = true;
      liveStats = getStaticStats();
      updateStockUI();
    }
  }

  function getSavedVoucher() {
    const raw = localStorage.getItem(LOCAL_VOUCHER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  // Popola i testi da config.js
  function hydrateFromConfig() {
    els.headerSchool.textContent = config.schoolName;
    els.headerTag.textContent = config.initiativeTag;
    if (els.heroOrganizers) {
      els.heroOrganizers.textContent = config.organizersGroup;
    }
    if (els.eventOrganizersInline) {
      els.eventOrganizersInline.textContent = config.organizersGroup;
    }

    els.eventLocation.textContent = config.event.locationName;
    els.eventAddress.textContent = config.event.address;
    if (config.event.mapsUrl) {
      els.eventMapsLink.href = config.event.mapsUrl;
    } else {
      els.eventMapsLink.classList.add("hidden");
    }

    els.eventDate.textContent = config.event.date;
    els.eventTime.textContent = config.event.time;
    els.eventSchoolBadge.textContent = config.schoolName;
    els.eventNote.textContent = config.event.noteForStudents;

    els.rewardTitle.textContent = config.reward.title;
    els.rewardDescription.textContent = config.reward.description;

    els.passingScoreLabel.textContent = String(config.reward.passingScore);
    els.quizStartThreshold.textContent = `${config.reward.passingScore}/${QUIZ_QUESTIONS.length}`;

    els.footerSchool.textContent = config.schoolName;
    els.footerReferent.textContent = config.contact.referent;

    updateStockUI();
  }

  // Mostra una schermata del quiz nascondendo le altre
  function showQuizView(viewName) {
    els.quizQuestionView.classList.toggle("hidden", viewName !== "question");
    els.quizResultView.classList.toggle("hidden", viewName !== "result");
  }

  function startQuiz() {
    currentQuestionIndex = 0;
    score = 0;
    hasAnsweredCurrent = false;
    showQuizView("question");
    renderQuestion();
  }

  function renderQuestion() {
    const q = QUIZ_QUESTIONS[currentQuestionIndex];
    const total = QUIZ_QUESTIONS.length;
    hasAnsweredCurrent = false;

    els.quizQuestionView.classList.remove("question-animating");
    void els.quizQuestionView.offsetWidth;
    els.quizQuestionView.classList.add("question-animating");

    els.questionCounter.textContent = `DOMANDA ${currentQuestionIndex + 1} DI ${total}`;
    els.liveScorePill.textContent = `PUNTEGGIO: ${score}`;
    els.quizProgressFill.style.width = `${((currentQuestionIndex + 1) / total) * 100}%`;
    els.questionText.textContent = q.question;

    els.answerFeedback.classList.add("hidden");
    els.answerFeedback.classList.remove("feedback-ok", "feedback-ko");
    els.nextQuestionBtn.classList.add("hidden");
    els.nextQuestionBtn.textContent =
      currentQuestionIndex === total - 1 ? "Vedi il Risultato →" : "Prossima Domanda →";

    els.optionsList.innerHTML = "";
    const letters = ["A", "B", "C", "D"];

    q.options.forEach((optionText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");

      const letterSpan = document.createElement("span");
      letterSpan.className = "option-letter";
      letterSpan.textContent = letters[idx];

      const textSpan = document.createElement("span");
      textSpan.textContent = optionText;

      btn.appendChild(letterSpan);
      btn.appendChild(textSpan);
      btn.addEventListener("click", () => handleAnswer(idx));
      els.optionsList.appendChild(btn);
    });
  }

  function handleAnswer(selectedIndex) {
    if (hasAnsweredCurrent) return;
    hasAnsweredCurrent = true;

    const q = QUIZ_QUESTIONS[currentQuestionIndex];
    const buttons = els.optionsList.querySelectorAll(".option-btn");
    const isCorrect = selectedIndex === q.correctIndex;

    if (isCorrect) {
      score += 1;
      els.liveScorePill.textContent = `PUNTEGGIO: ${score}`;
    }

    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === q.correctIndex) {
        btn.classList.add("is-correct");
      } else if (idx === selectedIndex && !isCorrect) {
        btn.classList.add("is-wrong");
      }
      if (idx === selectedIndex) {
        btn.setAttribute("aria-checked", "true");
      }
    });

    els.answerFeedback.classList.remove("hidden");
    els.answerFeedback.classList.add(isCorrect ? "feedback-ok" : "feedback-ko");
    els.feedbackMessage.textContent = isCorrect
      ? q.explanation
      : `Risposta non esatta. ${q.explanation}`;

    els.nextQuestionBtn.classList.remove("hidden");
  }

  function nextStep() {
    if (currentQuestionIndex < QUIZ_QUESTIONS.length - 1) {
      currentQuestionIndex += 1;
      renderQuestion();
    } else {
      showResults();
    }
  }

  async function showResults() {
    await fetchLiveStatus();
    showQuizView("result");

    const total = QUIZ_QUESTIONS.length;
    const passed = score >= config.reward.passingScore;
    const remaining = liveStats.remainingStock;
    const existingVoucher = getSavedVoucher();

    els.claimForm.classList.add("hidden");
    els.voucherCard.classList.add("hidden");
    els.retryBox.classList.add("hidden");

    if (existingVoucher) {
      els.resultIcon.textContent = "✦";
      els.resultTitle.textContent = "Hai già un Codice Registrato!";
      els.resultSummary.textContent = "Ecco il tuo codice univoco già salvato nel database:";
      renderVoucher(existingVoucher);
      return;
    }

    if (passed && remaining > 0) {
      els.resultIcon.textContent = "✦";
      els.resultTitle.textContent = `Complimenti! Hai risposto bene a ${score} su ${total}!`;
      els.resultSummary.textContent =
        "Hai sbloccato il premio! Inserisci il tuo nome e la tua classe per registrare il codice nel database e mostrarlo alla 5ª A Informatici.";
      els.claimForm.classList.remove("hidden");
    } else if (passed && remaining === 0) {
      els.resultIcon.textContent = "🕊";
      els.resultTitle.textContent = `Ottimo punteggio (${score}/${total}), ma i premi sono esauriti!`;
      els.resultSummary.textContent =
        "Le scorte dei premi nel database sono terminate, ma ti invitiamo comunque ad andare a Cagliari per prendere la Luce della Pace di Betlemme!";
    } else {
      els.resultIcon.textContent = "✧";
      els.resultTitle.textContent = `Hai totalizzato ${score} su ${total}`;
      els.resultSummary.textContent = `Servono almeno ${config.reward.passingScore} risposte esatte per ottenere il premio. Riprova subito!`;
      if (config.reward.allowRetry) {
        els.retryBox.classList.remove("hidden");
      }
    }
  }

  function renderVoucher(voucherData) {
    els.voucherSchoolLabel.textContent = config.schoolName;
    els.voucherStudentName.textContent = voucherData.studentName;
    els.voucherStudentClass.textContent = voucherData.studentClass;
    els.voucherCode.textContent = voucherData.code;
    els.voucherRewardTitle.textContent = config.reward.title;
    els.voucherEventDetails.textContent = `Invito a ${config.event.city} (${config.event.locationName}) · Mostra il codice alla ${config.organizersGroup}`;
    if (els.voucherTimestamp && voucherData.createdAt) {
      const formattedDate = new Date(voucherData.createdAt).toLocaleString("it-IT");
      els.voucherTimestamp.textContent = `Codice salvato nel database il ${formattedDate} · Valido per 1 solo ritiro`;
    }
    els.voucherCard.classList.remove("hidden");
  }

  // Invio form riscatto premio al database SQLite
  els.claimForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const studentName = els.studentNameInput.value.trim();
    const studentClass = els.studentClassInput.value.trim();
    if (!studentName || !studentClass) return;

    els.claimSubmitBtn.disabled = true;
    els.claimSubmitBtn.textContent = "Salvataggio nel database...";

    try {
      if (hasSupabase) {
        const payload = await supabaseRpc("claim_voucher", {
          p_name: studentName,
          p_class: studentClass,
          p_score: score
        });
        liveStats = payload.stats;
        updateStockUI();
        localStorage.setItem(LOCAL_VOUCHER_KEY, JSON.stringify(payload.voucher));
        els.claimForm.classList.add("hidden");
        els.resultTitle.textContent = "Ecco il tuo Codice Univoco!";
        els.resultSummary.textContent =
          `Codice salvato nel database centrale! Mostralo ai ragazzi della ${config.organizersGroup} per ritirare il tuo premio.`;
        renderVoucher(payload.voucher);
        if (adminPin) loadAdminVouchers();
        return;
      }

    if (isStaticMode) {
        const stats = getStaticStats();
        if (stats.remainingStock <= 0) {
          liveStats = stats;
          updateStockUI();
          alert("Premi esauriti!");
          await showResults();
          return;
        }
        const voucher = {
          code: generateStaticUniqueCode(),
          studentName,
          studentClass,
          score,
          delivered: false,
          createdAt: new Date().toISOString()
        };
        const list = getStaticVouchers();
        list.unshift(voucher);
        saveStaticVouchers(list);
        liveStats = getStaticStats();
        updateStockUI();
        localStorage.setItem(LOCAL_VOUCHER_KEY, JSON.stringify(voucher));
        els.claimForm.classList.add("hidden");
        els.resultTitle.textContent = "Ecco il tuo Codice Univoco!";
        els.resultSummary.textContent =
          `Mostra questo codice ai ragazzi della ${config.organizersGroup} per ritirare il tuo premio.`;
        renderVoucher(voucher);
        if (adminPin) loadAdminVouchers();
        return;
      }

      const res = await fetch("/api/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentName, studentClass, score })
      });
      const payload = await res.json();

      if (!res.ok) {
        if (payload.stats) {
          liveStats = payload.stats;
          updateStockUI();
        }
        alert(payload.error || "Errore durante il salvataggio del codice.");
        await showResults();
        return;
      }

      liveStats = payload.stats;
      updateStockUI();
      localStorage.setItem(LOCAL_VOUCHER_KEY, JSON.stringify(payload.voucher));

      els.claimForm.classList.add("hidden");
      els.resultTitle.textContent = "Ecco il tuo Codice Univoco!";
      els.resultSummary.textContent =
        `Codice registrato nel database! Mostralo ai ragazzi della ${config.organizersGroup} per ritirare il tuo premio.`;
      renderVoucher(payload.voucher);

      // Se l'area admin è aperta nella stessa pagina, aggiornala subito
      if (adminPin) {
        loadAdminVouchers();
      }
    } catch {
      alert("Errore di connessione al server del database.");
    } finally {
      els.claimSubmitBtn.disabled = false;
      els.claimSubmitBtn.textContent = "Genera & Salva Codice Univoco →";
    }
  });

  // Copia codice negli appunti
  els.copyCodeBtn.addEventListener("click", async () => {
    const code = els.voucherCode.textContent;
    try {
      await navigator.clipboard.writeText(code);
      els.copyFeedback.textContent = "Codice copiato negli appunti!";
    } catch {
      els.copyFeedback.textContent = `Copia manualmente il codice: ${code}`;
    }
  });

  els.printVoucherBtn.addEventListener("click", () => {
    window.print();
  });

  if (els.newQuizBtn) {
    els.newQuizBtn.addEventListener("click", () => {
      localStorage.removeItem(LOCAL_VOUCHER_KEY);
      els.studentNameInput.value = "";
      els.studentClassInput.value = "";
      els.copyFeedback.textContent = "";
      startQuiz();
    });
  }

  els.nextQuestionBtn.addEventListener("click", nextStep);
  els.retryQuizBtn.addEventListener("click", startQuiz);

  // ==========================================================================
  // AREA GESTIONALE DATABASE (5ª A INFORMATICI)
  // ==========================================================================

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function loadAdminVouchers() {
    if (!adminPin) return;
    if (hasSupabase) {
      try {
        const data = await supabaseRpc("admin_list_vouchers", { p_pin: adminPin });
        liveStats = data.stats;
        adminVouchers = data.vouchers || [];
        updateStockUI();
        renderAdminDashboard();
      } catch (err) {
        console.warn("Errore caricamento Supabase admin:", err);
      }
      return;
    }
    if (hasSupabase) {
      try {
        await supabaseRpc("admin_set_stock", {
          p_pin: adminPin,
          p_total_stock: newStock
        });
        await loadAdminVouchers();
      } catch (err) {
        console.warn("Errore scorte Supabase:", err);
      }
      return;
    }

    if (isStaticMode) {
      liveStats = getStaticStats();
      adminVouchers = getStaticVouchers();
      updateStockUI();
      renderAdminDashboard();
      return;
    }
    try {
      const res = await fetch("/api/admin/vouchers", {
        headers: { "X-Admin-Pin": adminPin }
      });
      if (!res.ok) return;
      const data = await res.json();
      liveStats = data.stats;
      adminVouchers = data.vouchers || [];
      updateStockUI();
      renderAdminDashboard();
    } catch (err) {
      console.warn("Errore caricamento database admin:", err);
    }
  }

  function renderAdminDashboard() {
    els.statTotal.textContent = String(liveStats.totalStock);
    els.statClaimed.textContent = String(liveStats.claimedCount);
    els.statDelivered.textContent = String(liveStats.deliveredCount);
    els.statRemaining.textContent = String(liveStats.remainingStock);
    els.adminStockInput.value = String(liveStats.totalStock);

    const query = els.adminSearch.value.trim().toLowerCase();
    const filter = els.adminFilter.value;

    const filtered = adminVouchers.filter((v) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "delivered" && v.delivered) ||
        (filter === "pending" && !v.delivered);
      const matchesQuery =
        !query ||
        v.code.toLowerCase().includes(query) ||
        v.studentName.toLowerCase().includes(query) ||
        v.studentClass.toLowerCase().includes(query);
      return matchesFilter && matchesQuery;
    });

    if (filtered.length === 0) {
      els.adminTableBody.innerHTML =
        '<tr><td colspan="6" class="empty-cell">Nessun codice trovato con questi filtri.</td></tr>';
      return;
    }

    els.adminTableBody.innerHTML = filtered
      .map((v) => {
        const statusBadge = v.delivered
          ? '<span class="status-badge status-delivered">Consegnato</span>'
          : '<span class="status-badge status-pending">Da consegnare</span>';
        const btnLabel = v.delivered ? "Annulla consegna" : "Segna Consegnato";
        const nextState = v.delivered ? "false" : "true";

        return `
          <tr>
            <td class="code-cell">${escapeHtml(v.code)}</td>
            <td>${escapeHtml(v.studentName)}</td>
            <td>${escapeHtml(v.studentClass)}</td>
            <td>${v.score}/5</td>
            <td>${statusBadge}</td>
            <td>
              <div class="table-actions">
                <button
                  type="button"
                  class="btn-table js-toggle-deliver"
                  data-code="${escapeHtml(v.code)}"
                  data-next="${nextState}"
                >
                  ${btnLabel}
                </button>
                <button
                  type="button"
                  class="btn-table btn-table-danger js-delete-voucher"
                  data-code="${escapeHtml(v.code)}"
                  data-name="${escapeHtml(v.studentName)}"
                >
                  Rimuovi
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  const STATIC_PIN_SHA256 = "2602c1ae1e0897c69697c44709da63676bfa8a959a61260764bdea7bb67a56d4";

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  els.adminLoginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pin = els.adminPinInput.value.trim();
    els.adminLoginError.classList.add("hidden");

    try {
      if (hasSupabase) {
        const ok = await supabaseRpc("admin_verify_pin", { p_pin: pin });
        if (!ok) {
          els.adminLoginError.textContent = "PIN errato. Riprova.";
          els.adminLoginError.classList.remove("hidden");
          return;
        }
        adminPin = pin;
        els.adminLoginForm.classList.add("hidden");
        els.adminDashboard.classList.remove("hidden");
        await loadAdminVouchers();
        return;
      }

    if (isStaticMode) {
        const pinHash = await sha256Hex(pin);
        if (pinHash !== STATIC_PIN_SHA256) {
          els.adminLoginError.textContent = "PIN errato. Riprova.";
          els.adminLoginError.classList.remove("hidden");
          return;
        }
        adminPin = pin;
        els.adminLoginForm.classList.add("hidden");
        els.adminDashboard.classList.remove("hidden");
        await loadAdminVouchers();
        return;
      }

      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin })
      });

      if (!res.ok) {
        els.adminLoginError.textContent = "PIN errato. Riprova.";
        els.adminLoginError.classList.remove("hidden");
        return;
      }

      adminPin = pin;
      els.adminLoginForm.classList.add("hidden");
      els.adminDashboard.classList.remove("hidden");
      await loadAdminVouchers();
    } catch {
      els.adminLoginError.textContent = "Errore di connessione al server.";
      els.adminLoginError.classList.remove("hidden");
    }
  });

  els.adminTableBody.addEventListener("click", async (e) => {
    const toggleBtn = e.target.closest(".js-toggle-deliver");
    if (toggleBtn && adminPin) {
      const code = toggleBtn.dataset.code;
      const delivered = toggleBtn.dataset.next === "true";

      if (hasSupabase) {
        try {
          await supabaseRpc("admin_toggle_deliver", {
            p_pin: adminPin,
            p_code: code,
            p_delivered: delivered
          });
          await loadAdminVouchers();
        } catch (err) {
          console.warn("Errore consegna Supabase:", err);
        }
        return;
      }

    if (isStaticMode) {
        const list = getStaticVouchers().map((v) =>
          v.code === code ? { ...v, delivered } : v
        );
        saveStaticVouchers(list);
        await loadAdminVouchers();
        return;
      }

      try {
        const res = await fetch("/api/admin/deliver", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-Pin": adminPin
          },
          body: JSON.stringify({ code, delivered })
        });
        if (res.ok) {
          await loadAdminVouchers();
        }
      } catch (err) {
        console.warn("Errore aggiornamento consegna:", err);
      }
      return;
    }

    const deleteBtn = e.target.closest(".js-delete-voucher");
    if (deleteBtn && adminPin) {
      const code = deleteBtn.dataset.code;
      const studentName = deleteBtn.dataset.name || code;
      if (!window.confirm(`Vuoi davvero rimuovere ${studentName} (${code}) dal database?`)) {
        return;
      }

      if (hasSupabase) {
        try {
          await supabaseRpc("admin_delete_voucher", {
            p_pin: adminPin,
            p_code: code
          });
          await loadAdminVouchers();
        } catch (err) {
          console.warn("Errore rimozione Supabase:", err);
        }
        return;
      }

    if (isStaticMode) {
        const list = getStaticVouchers().filter((v) => v.code !== code);
        saveStaticVouchers(list);
        await loadAdminVouchers();
        return;
      }

      try {
        const res = await fetch("/api/admin/delete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-Pin": adminPin
          },
          body: JSON.stringify({ code })
        });
        if (res.ok) {
          await loadAdminVouchers();
        }
      } catch (err) {
        console.warn("Errore rimozione vincitore:", err);
      }
    }
  });

  els.adminSearch.addEventListener("input", renderAdminDashboard);
  els.adminFilter.addEventListener("change", renderAdminDashboard);
  els.adminRefreshBtn.addEventListener("click", loadAdminVouchers);

  els.adminStockSave.addEventListener("click", async () => {
    if (!adminPin) return;
    const newStock = parseInt(els.adminStockInput.value, 10);
    if (Number.isNaN(newStock) || newStock < 0) return;

    if (hasSupabase) {
      try {
        await supabaseRpc("admin_set_stock", {
          p_pin: adminPin,
          p_total_stock: newStock
        });
        await loadAdminVouchers();
      } catch (err) {
        console.warn("Errore scorte Supabase:", err);
      }
      return;
    }

    if (isStaticMode) {
      localStorage.setItem(STATIC_STOCK_KEY, String(newStock));
      await loadAdminVouchers();
      return;
    }

    try {
      const res = await fetch("/api/admin/stock", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Pin": adminPin
        },
        body: JSON.stringify({ totalStock: newStock })
      });
      if (res.ok) {
        await loadAdminVouchers();
      }
    } catch (err) {
      console.warn("Errore aggiornamento scorte:", err);
    }
  });

  els.adminExportBtn.addEventListener("click", async () => {
    if (!adminPin) return;
    if (isStaticMode || hasSupabase) {
      const rows = hasSupabase ? adminVouchers : getStaticVouchers();
      const lines = ["Codice;Studente;Classe;Punteggio;Stato;Creato il"];
      rows.forEach((r) => {
        lines.push(
          `${r.code};${r.studentName};${r.studentClass};${r.score};${r.delivered ? "Consegnato" : "Da consegnare"};${r.createdAt || ""}`
        );
      });
      const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "codici_luce_betlemme.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }
    try {
      const res = await fetch("/api/admin/export", {
        headers: { "X-Admin-Pin": adminPin }
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "codici_luce_betlemme.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.warn("Errore esportazione CSV:", err);
    }
  });

  // ==========================================================================
  // MENU FULLSCREEN, HEADER DINAMICO E SCROLL REVEAL ANIMATO
  // ==========================================================================

  function openMenu() {
    if (!els.fullscreenMenu) return;
    els.fullscreenMenu.classList.add("is-open");
    els.fullscreenMenu.setAttribute("aria-hidden", "false");
    els.menuOpenBtn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }

  function closeMenu() {
    if (!els.fullscreenMenu) return;
    els.fullscreenMenu.classList.remove("is-open");
    els.fullscreenMenu.setAttribute("aria-hidden", "true");
    els.menuOpenBtn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }

  if (els.menuOpenBtn && els.menuCloseBtn && els.fullscreenMenu) {
    els.menuOpenBtn.addEventListener("click", openMenu);
    els.menuCloseBtn.addEventListener("click", closeMenu);
    els.fullscreenMenu.querySelectorAll(".menu-link").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && els.fullscreenMenu.classList.contains("is-open")) {
        closeMenu();
      }
    });
  }

  function updateHeaderThemeOnScroll() {
    if (!els.siteHeader || !els.darkStatement) return;
    const rect = els.darkStatement.getBoundingClientRect();
    const isOverDark = rect.top <= 60 && rect.bottom >= 60;
    els.siteHeader.classList.toggle("header-on-dark", isOverDark);
  }

  function initScrollReveal() {
    const items = document.querySelectorAll("[data-reveal]");
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove("reveal-pending");
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );

    items.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top > window.innerHeight * 0.92) {
        el.classList.add("reveal-pending");
        observer.observe(el);
      } else {
        el.classList.add("is-visible");
      }
    });
  }

  window.addEventListener("scroll", updateHeaderThemeOnScroll, { passive: true });

  // ==========================================================================
  // FASCIO DI LUCE DINAMICO CHE ILLUMINA AL PASSAGGIO DELLO SCROLL
  // ==========================================================================

  const lightBeam = document.getElementById("scroll-light-beam");
  let pointerX = 50;
  let pointerY = 45;

  function updateScrollLight() {
    if (!lightBeam) return;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));

    // Oscilla dolcemente in orizzontale e scende lungo lo schermo mentre scorri
    const swayX = 50 + Math.sin(progress * Math.PI * 3) * 24;
    const beamX = pointerX * 0.35 + swayX * 0.65;
    const beamY = 22 + progress * 56;
    const beamScale = 1 + Math.sin(progress * Math.PI * 2) * 0.14;

    lightBeam.style.setProperty("--light-x", `${beamX.toFixed(1)}%`);
    lightBeam.style.setProperty("--light-y", `${beamY.toFixed(1)}%`);
    lightBeam.style.setProperty("--light-scale", beamScale.toFixed(2));

    // Illumina le card/sezioni nella fascia centrale del viewport
    const viewportMid = window.innerHeight * 0.55;
    document
      .querySelectorAll(".editorial-card, .timeline-step, .mini-card, .quiz-shell, .admin-shell")
      .forEach((card) => {
        const rect = card.getBoundingClientRect();
        const isInLight = rect.top < window.innerHeight * 0.85 && rect.bottom > window.innerHeight * 0.12;
        const cardCenter = rect.top + rect.height / 2;
        const dist = Math.abs(cardCenter - viewportMid);
        const isPeakLit = dist < window.innerHeight * 0.38;
        card.classList.toggle("is-lit", isInLight);
        card.classList.toggle("is-peak-lit", isPeakLit);
      });
  }

  window.addEventListener("scroll", updateScrollLight, { passive: true });
  window.addEventListener("resize", updateScrollLight, { passive: true });
  window.addEventListener(
    "pointermove",
    (e) => {
      pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 100;
      pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 100;
      if (lightBeam) {
        lightBeam.style.setProperty("--cursor-x", `${pointerX.toFixed(1)}%`);
        lightBeam.style.setProperty("--cursor-y", `${pointerY.toFixed(1)}%`);
      }
    },
    { passive: true }
  );

  // Inizializzazione
  hydrateFromConfig();
  fetchLiveStatus();
  updateHeaderThemeOnScroll();
  initScrollReveal();
  updateScrollLight();

  // Mostra subito il Quiz alla prima domanda (o il voucher se già generato)
  const savedVoucher = getSavedVoucher();
  if (savedVoucher) {
    score = QUIZ_QUESTIONS.length;
    showResults();
  } else {
    startQuiz();
  }
})();
