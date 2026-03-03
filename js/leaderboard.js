// ============================================
// Leaderboard – Rangliste & Statistiken
// ============================================

function renderLeaderboard(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    // Get all results (local + firebase synced)
    const results = allResults.filter(r => r.duration && r.duration > 0);

    if (results.length === 0) {
        container.innerHTML = `
            <div class="leaderboard">
                <div class="leaderboard-title">🏆 Leaderboard</div>
                <div class="leaderboard-empty">Noch keine Ergebnisse vorhanden. Sei der Erste!</div>
            </div>`;
        return;
    }

    // Sort by time + penalty (20s per error)
    const sorted = [...results].sort((a, b) => {
        const scoreA = a.duration + ((a.errors || 0) * 20);
        const scoreB = b.duration + ((b.errors || 0) * 20);
        return scoreA - scoreB;
    });

    // Build table
    let rows = '';
    sorted.forEach((result, idx) => {
        const rank = idx + 1;
        const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`;
        const time = result.durationFormatted || formatDuration(result.duration);
        const errors = result.errors || 0;
        const penalty = errors * 20;
        let displayTime = time;
        if (errors > 0) {
            displayTime = `<span title="Basiszeit: ${time}">${formatDuration(result.duration + penalty)}</span> <span style="color:var(--accent-red);font-size:0.8em">(+${penalty}s)</span>`;
        }

        // Dice rolls that led to loops
        const diceLoops = countDiceLoops(result);

        // Phase times
        const phaseTimes = computePhaseTimes(result);

        // Highlight current player
        const isCurrent = gameState.lastResult && result.id === gameState.lastResult.id;
        const rowClass = isCurrent ? 'lb-row current' : 'lb-row';

        rows += `
        <div class="${rowClass}" onclick="viewPlayerPath('${result.id}')" title="Klicke für Einzelansicht">
            <div class="lb-rank">${medal}</div>
            <div class="lb-name">${escapeHtml(name)}</div>
            <div class="lb-time">${displayTime}</div>
            <div class="lb-errors" title="${errors > 0 ? '+ ' + penalty + 's Strafe' : ''}">${errors > 0 ? '❌ ' + errors : '✅'}</div>
            <div class="lb-dice-loops">${diceLoops > 0 ? '🎲↩ ' + diceLoops : '—'}</div>
            <div class="lb-phases">${phaseTimes}</div>
        </div>`;
    });

    container.innerHTML = `
        <div class="leaderboard">
            <div class="leaderboard-title">🏆 Leaderboard</div>
            <div class="lb-header">
                <div class="lb-rank">#</div>
                <div class="lb-name">Name</div>
                <div class="lb-time">⏱️</div>
                <div class="lb-errors">Fehler</div>
                <div class="lb-dice-loops">🎲→↩</div>
                <div class="lb-phases">Phasen</div>
            </div>
            <div class="lb-body">${rows}</div>
        </div>`;
}

// Count dice rolls that triggered a loop
function countDiceLoops(result) {
    if (!result.stepResults || !result.loops) return 0;

    let count = 0;
    const diceStepIds = PROCESS_STEPS
        .filter(s => s.type === 'dice' && !s.isExtraPathGate)
        .map(s => s.id);

    result.loops.forEach(loop => {
        if (diceStepIds.includes(loop.from)) {
            count++;
        }
    });
    return count;
}

// Compute time breakdown per phase
function computePhaseTimes(result) {
    if (!result.stepResults || result.stepResults.length === 0) return '—';

    const phaseEntryTimes = {};
    let lastPhase = null;

    result.stepResults.forEach(sr => {
        const step = getStepById(sr.stepId);
        if (!step || step.isPhaseTransition) return;

        const phase = step.phase;
        if (phase !== lastPhase) {
            if (!phaseEntryTimes[phase]) {
                phaseEntryTimes[phase] = { start: sr.timestamp, end: sr.timestamp };
            }
            lastPhase = phase;
        }
        if (phaseEntryTimes[phase]) {
            phaseEntryTimes[phase].end = sr.timestamp;
        }
    });

    const phaseLabels = [];
    PHASES.forEach(phase => {
        const entry = phaseEntryTimes[phase.id];
        if (entry) {
            const durationSec = Math.round((entry.end - entry.start) / 1000);
            if (durationSec >= 0) {
                const m = Math.floor(durationSec / 60);
                const s = durationSec % 60;
                const timeStr = m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
                phaseLabels.push(`<span class="phase-time-chip" style="border-color:${phase.color}40;color:${phase.color}">${phase.icon}${timeStr}</span>`);
            }
        }
    });

    return phaseLabels.join('') || '—';
}

function formatDuration(durationSec) {
    const m = Math.floor(durationSec / 60);
    const s = durationSec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Render the standalone process view (reuses visualizer.js logic)
function renderStandaloneProcessView() {
    // Show stats
    const stats = computeHeatmapData();
    const header = document.querySelector('#process-view-screen .result-header p');
    if (header) {
        header.innerHTML = `Der vollständige Prüfungsprozess im Überblick<br>
        <span style="display:inline-block; margin-top:8px; font-weight:600; color:var(--accent-blue)">
            📊 ${stats.totalPlayers} Durchläufe analysiert
        </span>`;
    }

    renderProcessFlow('standalone', null);
}

// Interactive: View single player path
function viewPlayerPath(resultId) {
    const result = allResults.find(r => r.id === resultId);
    if (!result) return;

    // Render flow
    renderProcessFlow('my-path', result);

    // Update Header
    const header = document.querySelector('#process-view-screen .result-header p');
    if (header) {
        header.innerHTML = `Einzelansicht: <strong style="color:var(--accent-purple)">${result.playerName || 'Anonym'}</strong><br>
        <button onclick="renderStandaloneProcessView()" style="margin-top:8px; padding:4px 12px; border-radius:12px; border:1px solid var(--zhaw-blue-light); background:rgba(59,130,246,0.1); color:var(--zhaw-blue-light); cursor:pointer;">
            ↺ Zurück zur Gesamtübersicht
        </button>`;
    }

    // Highlight row in leaderboard
    document.querySelectorAll('.lb-row').forEach(row => row.classList.remove('selected'));
    // We would need to identify the row, but onclick re-renders? No.
    // We just refreshed the view, but the leaderboard stays.
    // Let's scroll to top
    document.getElementById('process-view-screen').scrollIntoView({ behavior: 'smooth' });
}

// Show the standalone process view
function showProcessView() {
    showScreen('process-view-screen');
    renderStandaloneProcessView();
    renderLeaderboard('process-view-leaderboard');
}
