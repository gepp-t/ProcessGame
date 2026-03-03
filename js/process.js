// ============================================
// Process Maze – Prüfungsdurchführung
// v5 – Realistic loops, consequences, new steps
//       based on "Info für Aufsichtspersonen"
// ============================================

// BPMN Swim Lanes
const LANES = [
  { id: 'aufsicht', name: 'Aufsicht', icon: '👨‍🏫', color: '#6366f1' },
  { id: 'office', name: 'Prüfungsoffice', icon: '🏢', color: '#10b981' },
  { id: 'student', name: 'Studierende', icon: '🎓', color: '#ec4899' }
];

const PHASES = [
  { id: 1, name: 'Vorbereitung', icon: '📝', color: '#6366f1' },
  { id: 2, name: 'Prüfungsdurchführung', icon: '🏫', color: '#f59e0b' }
];

const PROCESS_STEPS = [

  // ══════════════════════════════════════════
  // Phase 1: Vorbereitung (Setup für Recalls)
  // ══════════════════════════════════════════
  {
    id: 'step_setup_01',
    phase: 1,
    title: 'Notenskala & Prüfungszeit',
    description: 'Wie viele Punkte hat deine Prüfung? (ca. 1 Punkt = 1 Minute)',
    type: 'decision',
    icon: '📏',
    lane: 'office',
    options: [
      { value: '60p', label: '60 Punkte (60 min)' },
      { value: '90p', label: '90 Punkte (90 min)' }
    ],
    storesAs: 'notenskala',
    nextStep: 'step_setup_02'
  },
  {
    id: 'step_setup_02',
    phase: 1,
    title: 'Hilfsmittel festlegen',
    description: 'Sind Hilfsmittel bei der Prüfung zugelassen?',
    type: 'decision',
    icon: '📚',
    lane: 'office',
    options: [
      { value: 'ja', label: '✅ Hilfsmittel zugelassen' },
      { value: 'nein', label: '🚫 Keine Hilfsmittel' }
    ],
    storesAs: 'hilfsmittel',
    nextStep: 'transition_1_2'
  },

  // ── Phase Transition 1 → 2 ──
  {
    id: 'transition_1_2',
    phase: 2,
    title: '🏫 Auf zur Prüfung!',
    description: 'Los geht\'s mit der Prüfungsdurchführung!',
    type: 'info',
    icon: '➡️',
    isPhaseTransition: true,
    nextStep: 'step_08'
  },

  // ══════════════════════════════════════════
  // Phase 2: Prüfungsdurchführung
  // ══════════════════════════════════════════

  // ── 1. Ablauf vor der Prüfung ──
  {
    id: 'step_08',
    phase: 2,
    title: 'Prüfungstermin festlegen',
    description: 'Der Prüfungstermin wird dir mitgeteilt. Wann ist deine Prüfung?',
    type: 'decision',
    icon: '📅',
    lane: 'office',
    options: [
      { value: '15jan', label: '📅 15. Januar' },
      { value: '22jan', label: '📅 22. Januar' }
    ],
    storesAs: 'pruefungstermin',
    nextStep: 'step_08b'
  },
  {
    id: 'step_08b',
    phase: 2,
    title: 'Wann zum Prüfungsoffice?',
    description: 'Es ist Prüfungstag! Wann musst du im Prüfungsoffice (SW 110) sein? Erinnerst du dich an den Prüfungstermin?',
    type: 'recall',
    icon: '🗓️',
    lane: 'aufsicht',
    recallOf: 'pruefungstermin',
    options: [
      { value: '15jan', label: '📅 15. Januar' },
      { value: '22jan', label: '📅 22. Januar' }
    ],
    explanation: 'Alle Aufsichtspersonen finden sich im Prüfungsoffice (SW 110) ein, um sicherzustellen, dass alle anwesend sind.',
    loopTarget: 'step_08',
    nextStep: 'step_arrival'
  },

  // ── NEU: Einfindungszeit (basierend auf Aufsichtsdokument) ──
  {
    id: 'step_arrival',
    phase: 2,
    title: 'Einfindungszeit',
    description: 'Du hast die Prüfung in einem Standardraum. Wie früh musst du mindestens dort sein?',
    type: 'knowledge',
    icon: '⏰',
    lane: 'aufsicht',
    options: [
      { value: '15min', label: '⏱️ 15 Minuten vorher' },
      { value: '30min', label: '⏱️ 30 Minuten vorher' },
      { value: '60min', label: '⏱️ 60 Minuten vorher' }
    ],
    correctAnswer: '30min',
    explanation: 'Standardräume: mind. 30 Min vorher. Grosse Räume (PMS, ZAN): 60 Min. AKS/MB: 45 Min. Kleingruppen: 15-20 Min.',
    consequence: {
      timePenalty: 5,
      message: 'Du kommst zu spät im Prüfungsraum an! Hektischer Start.'
    },
    nextStep: 'step_09'
  },

  {
    id: 'step_09',
    phase: 2,
    title: 'Prüfung bei Aufsicht abholen',
    description: 'Du holst die Prüfungsunterlagen, die Einlasskontrollliste und alle Unterlagen beim Prüfungsoffice ab.',
    type: 'info',
    icon: '📦',
    lane: 'office',
    nextStep: 'step_10'
  },

  // ── Einlasskontrolle (aus Abschnitt 1 des Dokuments) ──
  {
    id: 'step_10',
    phase: 2,
    title: 'Einlasskontrolle',
    description: 'Ca. 20 Minuten vor Prüfungsbeginn startest du die Einlasskontrolle. Was prüfst du beim Einlass?',
    type: 'knowledge',
    icon: '🚪',
    lane: 'student',
    options: [
      { value: 'campuscard', label: '🪪 CampusCard oder amtlicher Ausweis' },
      { value: 'kleidung', label: '👔 Dresscode kontrollieren' },
      { value: 'gebuehren', label: '💰 Prüfungsgebühr kassieren' }
    ],
    correctAnswer: 'campuscard',
    explanation: 'Einlass NUR mit CampusCard (physisch oder SecandaApp) oder amtlichem Ausweis. Ohne → Tageslegitimation bei Student Services (SW E24).',
    consequence: {
      timePenalty: 10,
      message: 'Ein Unbefugter sitzt im Raum! Du musst alle Ausweise nochmal prüfen.'
    },
    nextStep: 'step_late'
  },

  // ── NEU: Zuspätkommer (aus Abschnitt 1) ──
  {
    id: 'step_late',
    phase: 2,
    title: 'Zuspätkommer',
    description: 'Ein Studierender erscheint 25 Minuten nach Prüfungsbeginn. Was tust du?',
    type: 'knowledge',
    icon: '🏃',
    lane: 'aufsicht',
    options: [
      { value: 'reinlassen', label: '🚪 Noch reinlassen, er bekommt keine Extra-Zeit' },
      { value: 'abweisen', label: '🚫 Abweisen – zu spät!' },
      { value: 'office', label: '📞 Prüfungsoffice anrufen und fragen' }
    ],
    correctAnswer: 'abweisen',
    explanation: 'Studierende werden nur bis 15 Minuten nach Prüfungsbeginn zugelassen – ohne Zeitverlängerung. Nach 15 Min ist Schluss!',
    consequence: {
      timePenalty: 5,
      message: 'Du hast einen Studenten reingelassen, der kein Recht mehr hatte – Regelungsverstoss!'
    },
    nextStep: 'step_11'
  },

  // ── Prüfungen verteilen ──
  {
    id: 'step_11',
    phase: 2,
    title: 'Prüfungen verteilen',
    description: '',
    type: 'dynamic_decision',
    icon: '📋',
    lane: 'aufsicht',
    dynamicConfig: {
      min: 30,
      max: 100,
      storesAs: 'anzahl_verteilt',
      descriptionTemplate: 'Du hast im Office {n} Prüfungen übernommen. Wie viele verteilst du?'
    },
    nextStep: 'step_instructions'
  },

  // ── NEU: Mündliche Anweisungen (aus Abschnitt 2) ──
  {
    id: 'step_instructions',
    phase: 2,
    title: 'Ansage vor Prüfungsbeginn',
    description: 'Die Hauptaufsicht muss vor Prüfungsbeginn mündliche Anweisungen geben. Was sagst du den Studierenden?',
    type: 'knowledge',
    icon: '📢',
    lane: 'aufsicht',
    options: [
      { value: 'hilfsmittel_handy', label: '📱 "Handys ausschalten & am Rand deponieren, Deckblatt unterschreiben, Couvert öffnen"' },
      { value: 'motivation', label: '💪 "Gebt euer Bestes und viel Erfolg!"' },
      { value: 'schweigen', label: '🤫 Nichts sagen, einfach Prüfung starten' }
    ],
    correctAnswer: 'hilfsmittel_handy',
    explanation: 'Vor Prüfungsbeginn: Handys & SmartWatches AUS und am Rand deponieren. Ein Handy in der Hosentasche ist bereits ein Verstoss! Deckblatt unterschreiben und Couvert erst auf Anweisung öffnen.',
    consequence: {
      timePenalty: 5,
      message: 'Studierende wissen nicht Bescheid – ein Student hat sein Handy noch in der Tasche!'
    },
    nextStep: 'step_12'
  },

  // ── Prüfung beginnt ──
  {
    id: 'step_12',
    phase: 2,
    title: 'Prüfung durchführen',
    description: 'Die Prüfung beginnt. Die Studierenden schreiben konzentriert...',
    type: 'info',
    icon: '✍️',
    lane: 'student',
    nextStep: 'step_cheating'
  },

  // ── NEU: Unredlichkeit (aus Abschnitt 4) ──
  {
    id: 'step_cheating',
    phase: 2,
    title: 'Unredlichkeit entdeckt!',
    description: 'Du entdeckst, dass ein Studierender einen Spickzettel benutzt! Was tust du zuerst?',
    type: 'knowledge',
    icon: '🕵️',
    lane: 'aufsicht',
    options: [
      { value: 'konfiszieren_weiter', label: '📋 Spickzettel sofort konfiszieren & Prüfung fertig schreiben lassen' },
      { value: 'rauswerfen', label: '🚪 Sofort aus dem Raum werfen' },
      { value: 'ignorieren', label: '🙈 Ignorieren, nach der Prüfung melden' }
    ],
    correctAnswer: 'konfiszieren_weiter',
    explanation: 'Spickzettel sofort konfiszieren! Die Prüfung darf (mit dem unerlaubten Hilfsmittel, ausser Spickzettel) fertig geschrieben werden. Danach: Unredlichkeitsprotokoll ausfüllen & ans Prüfungsoffice melden.',
    consequence: {
      timePenalty: 10,
      message: 'Falsche Reaktion auf Unredlichkeit! Der Vorfall muss korrekt dokumentiert werden.'
    },
    nextStep: 'step_13'
  },

  // ── Hilfsmittel kontrollieren (Recall) ──
  {
    id: 'step_13',
    phase: 2,
    title: 'Hilfsmittel kontrollieren',
    description: 'Während der Prüfung kontrollierst du die Hilfsmittel. Erinnerst du dich, was du in der Vorbereitung festgelegt hast?',
    type: 'recall',
    icon: '🔍',
    lane: 'aufsicht',
    recallOf: 'hilfsmittel',
    options: [
      { value: 'ja', label: '✅ Ja, Hilfsmittel zugelassen' },
      { value: 'nein', label: '🚫 Nein, keine Hilfsmittel' }
    ],
    explanation: 'Hilfsmittel stehen auf dem Prüfungsdeckblatt und im Merkblatt Hilfsmittel. Bei Zweifel: Prüfungsoffice unter 7044 kontaktieren!',
    // Consequence statt Loop zurück zu Phase 1!
    consequence: {
      timePenalty: 10,
      message: 'Du kontrollierst die falschen Hilfsmittel – Verwirrung bei den Studierenden!'
    },
    nextStep: 'step_14'
  },

  // ── Toiletten-Regelung (aus Abschnitt 5 – BUG FIXED) ──
  {
    id: 'step_14',
    phase: 2,
    title: 'Toiletten-Regelung',
    description: 'Ein Studierender möchte auf die Toilette. Darfst du das erlauben?',
    type: 'conditional_knowledge',
    icon: '🚽',
    lane: 'student',
    conditionKey: 'pruefungszeit',
    conditionMap: {
      '90min': { correctAnswer: 'ja', explanation: 'Bei Prüfungen ab 90 Minuten Dauer sind Toilettenbesuche erlaubt. Die Prüfung bleibt am Platz liegen, die Zeiten werden auf der Einlasskontrollliste vermerkt.' },
      '60min': { correctAnswer: 'nein', explanation: 'Bei Prüfungen unter 90 Minuten ist kein Toilettenbesuch erlaubt!' }
    },
    options: [
      { value: 'ja', label: '✅ Ja, darf auf die Toilette' },
      { value: 'nein', label: '🚫 Nein, nicht erlaubt' }
    ],
    // Self-loop is realistic here — try again
    loopTarget: 'step_14',
    nextStep: 'step_15'
  },

  // ── Durchsage 20 Min vor Ende (aus Abschnitt 6) ──
  {
    id: 'step_15',
    phase: 2,
    title: 'Durchsage: 20 Min vor Ende',
    description: 'Was musst du 20 Minuten vor Prüfungsende durchsagen?',
    type: 'knowledge',
    icon: '⏰',
    lane: 'aufsicht',
    options: [
      { value: 'abgabe', label: '🚫 „Ab jetzt darf nicht mehr vorzeitig abgegeben werden!"' },
      { value: 'motivation', label: '💪 „Gebt nochmal alles!"' },
      { value: 'nichts', label: '😴 Nichts, einfach warten' }
    ],
    correctAnswer: 'abgabe',
    explanation: '20 Minuten vor Ende: Die Hauptaufsicht kündigt an, dass ab jetzt keine vorzeitigen Abgaben mehr möglich sind!',
    // Self-loop is realistic — try again
    loopTarget: 'step_15',
    nextStep: 'step_16'
  },

  // ── Durchsage 5 Min vor Ende ──
  {
    id: 'step_16',
    phase: 2,
    title: 'Durchsage: 5 Min vor Ende',
    description: '5 Minuten vor Schluss – letzte Durchsage: „Noch 5 Minuten!"',
    type: 'info',
    icon: '⏰',
    lane: 'aufsicht',
    nextStep: 'step_end_announce'
  },

  // ── NEU: Prüfungsende-Ansage (aus Abschnitt 6) ──
  {
    id: 'step_end_announce',
    phase: 2,
    title: 'Prüfungsende-Ansage',
    description: 'Die Prüfung ist zu Ende! Was sagst du den Studierenden?',
    type: 'knowledge',
    icon: '📢',
    lane: 'aufsicht',
    options: [
      { value: 'umschlag', label: '📋 "Prüfung in Umschlag, stillsitzen bis eingesammelt, leise das Gebäude verlassen"' },
      { value: 'frei', label: '🎉 "Ihr seid frei, geht nach Hause!"' },
      { value: 'nachsitzen', label: '📝 "Bitte noch 5 Minuten nachschreiben"' }
    ],
    correctAnswer: 'umschlag',
    explanation: 'Prüfung mit unterschriebenem Deckblatt zurück in den Umschlag. Stillsitzen bis alles eingesammelt ist. Leise das Gebäude verlassen!',
    consequence: {
      timePenalty: 5,
      message: 'Studierende stehen schon auf – Chaos beim Einsammeln!'
    },
    nextStep: 'step_17'
  },

  // ── Einsammeln & Zählen (Dynamic Recall) ──
  {
    id: 'step_17',
    phase: 2,
    title: 'Einsammeln & Zählen',
    description: 'Die Prüfung ist vorbei! Wie viele Prüfungen hast du vorhin ausgeteilt?',
    type: 'dynamic_recall',
    icon: '🔢',
    lane: 'aufsicht',
    dynamicRecallOf: 'anzahl_verteilt',
    explanation: 'Die eingesammelten Prüfungen müssen mit der Anzahl der verteilten übereinstimmen! Abgabe auf der Einlasskontrollliste vermerken.',
    // Consequence statt Loop zu step_11!
    consequence: {
      timePenalty: 15,
      message: 'Es fehlt eine Prüfung! Alle Plätze müssen nochmal abgegangen werden.'
    },
    nextStep: 'step_sort'
  },

  // ── NEU: Prüfungen sortieren (aus Abschnitt 7) ──
  {
    id: 'step_sort',
    phase: 2,
    title: 'Prüfungen sortieren',
    description: 'Du hast alle Prüfungen eingesammelt. Wie sortierst du sie?',
    type: 'knowledge',
    icon: '🗂️',
    lane: 'aufsicht',
    options: [
      { value: 'sitzplatz', label: '💺 Nach Sitzplatznummern (= alphabetisch)' },
      { value: 'zufall', label: '🎲 Egal, einfach zusammenpacken' },
      { value: 'note', label: '📊 Nach geschätzter Note sortieren' }
    ],
    correctAnswer: 'sitzplatz',
    explanation: 'Prüfungen nach Sitzplatznummern sortieren (entspricht der alphabetischen Reihenfolge). Nichtantretende separat zurückbringen!',
    consequence: {
      timePenalty: 10,
      message: 'Unsortierte Prüfungen – Mehraufwand beim Prüfungsoffice!'
    },
    nextStep: 'step_18'
  },

  // ── Abgabe beim Office ──
  {
    id: 'step_18',
    phase: 2,
    title: 'Abgabe beim Office',
    description: 'Du gibst die sortierten Prüfungen zusammen mit dem Prüfungslaufzettel, der Einlasskontrollliste und eventuellen unerlaubten Hilfsmitteln beim Prüfungsoffice ab.',
    type: 'info',
    icon: '🏢',
    lane: 'office',
    nextStep: 'step_finish'
  },
  {
    id: 'step_finish',
    phase: 2,
    title: 'Prozess abgeschlossen!',
    description: 'Gratulation! Du hast die Prüfungsdurchführung erfolgreich gemeistert! 🏆',
    type: 'finish',
    icon: '🏆',
    lane: 'aufsicht',
    nextStep: null
  }
];

function getStepById(id) {
  return PROCESS_STEPS.find(s => s.id === id);
}

function getPhaseById(id) {
  return PHASES.find(p => p.id === id);
}

function getLaneById(id) {
  return LANES.find(l => l.id === id);
}

function getAnswerableStepCount() {
  return PROCESS_STEPS.filter(s =>
    ['knowledge', 'recall', 'conditional_knowledge', 'dynamic_recall'].includes(s.type)
  ).length;
}

function getInteractiveStepCount() {
  return PROCESS_STEPS.filter(s =>
    ['decision', 'knowledge', 'recall', 'dice', 'conditional_knowledge', 'dynamic_decision', 'dynamic_recall'].includes(s.type)
  ).length;
}
