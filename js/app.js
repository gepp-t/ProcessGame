// ============================================
// App – Main Application Logic & State
// v4 – Player name, phase timestamps,
//       leaderboard integration
// ============================================

// ─── Game State ───
const gameState = {
    currentStepId: 'step_setup_01',
    playerName: '',
    decisions: {},
    dynamicNumbers: {},
    errors: 0,
    loops: [],
    stepResults: [],
    visitedSteps: new Set(),
    startTime: null,
    phaseStartTimes: {},
    _feedbackCallback: null,
    lastResult: null
};

// ─── Screen Navigation ───
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');

    // Render leaderboard on start screen when shown
    if (screenId === 'start-screen') {
        renderLeaderboard('start-leaderboard');
    }
}

function goToNameScreen() {
    showScreen('name-screen');
    const nameInput = document.getElementById('player-name');
    if (nameInput) nameInput.focus();
}

// ─── Start Game ───
function startGame() {
    const nameInput = document.getElementById('player-name');
    gameState.playerName = (nameInput ? nameInput.value.trim() : '') || 'Anonym';

    gameState.currentStepId = 'step_setup_01';
    gameState.decisions = {};
    gameState.dynamicNumbers = {};
    gameState.errors = 0;
    gameState.loops = [];
    gameState.stepResults = [];
    gameState.visitedSteps = new Set();
    gameState.startTime = Date.now();
    gameState.phaseStartTimes = { 1: Date.now() };
    gameState._feedbackCallback = null;

    showScreen('maze-screen');
    if (typeof setInGameProcessView === 'function') {
        setInGameProcessView('mypath');
    }
    renderCurrentStep();
}

// ─── Finish Game ───
function finishGame() {
    const endTime = Date.now();
    const durationMs = endTime - gameState.startTime;
    const durationSec = Math.round(durationMs / 1000);
    const minutes = Math.floor(durationSec / 60);
    const seconds = durationSec % 60;

    // Count only answerable questions
    const answerableTypes = ['knowledge', 'recall', 'conditional_knowledge', 'dynamic_recall', 'dynamic_decision'];
    const answerableResults = gameState.stepResults.filter(sr => answerableTypes.includes(sr.type));
    const correctAnswers = answerableResults.filter(sr => sr.data && sr.data.correct === true).length;
    const totalAnswerable = answerableResults.length;
    const diceRolls = gameState.stepResults.filter(sr => sr.type === 'dice').length;

    const result = {
        id: 'game_' + Date.now(),
        playerName: gameState.playerName,
        timestamp: new Date().toISOString(),
        duration: durationSec,
        durationFormatted: `${minutes}:${String(seconds).padStart(2, '0')}`,
        errors: gameState.errors,
        loops: [...gameState.loops],
        stepResults: [...gameState.stepResults],
        visitedSteps: [...gameState.visitedSteps],
        decisions: { ...gameState.decisions },
        correctAnswers,
        totalQuestions: totalAnswerable,
        diceRolls
    };

    gameState.lastResult = result;

    // Redirect to the external page with mypath view enabled
    window.location.href = 'pruefungsdurchfuehrung.html?view=mypath';
}

// ─── Restart ───
function restartGame() {
    showScreen('start-screen');
}

// ─── Initialize ───
document.addEventListener('DOMContentLoaded', () => {
    initAnalytics();

    // Seed data is run via IIFE in seed_data.js, but let's ensure allResults has it
    if (typeof allResults !== 'undefined' && allResults.length === 0) {
        if (typeof loadLocalResults === 'function') {
            allResults = loadLocalResults();
            if (typeof updatePlayerCount === 'function') updatePlayerCount();
        }
    }

    const container = document.getElementById('phase-segments');
    PHASES.forEach(phase => {
        const segment = document.createElement('div');
        segment.className = 'phase-segment';
        segment.style.setProperty('--segment-color', phase.color);
        container.appendChild(segment);
    });

    // Render leaderboard on start
    renderLeaderboard('start-leaderboard');

    // Enter to start game
    const nameInput = document.getElementById('player-name');
    if (nameInput) {
        nameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') startGame();
        });
    }
});
