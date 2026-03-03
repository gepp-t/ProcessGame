// ============================================
// Generate 10 fake game results for demo
// Run this in the browser console or as a script
// ============================================

(function generateFakeResults() {
    const names = [
        'Anna M.', 'Ben K.', 'Carla S.', 'David R.', 'Elena W.',
        'Felix L.', 'Gina P.', 'Hans T.', 'Iris B.', 'Jonas F.'
    ];

    // All step IDs in order
    const allStepIds = [
        'step_setup_01', 'step_setup_02', 'transition_1_2',
        'step_08', 'step_08b', 'step_arrival', 'step_09',
        'step_10', 'step_late', 'step_11', 'step_instructions',
        'step_12', 'step_cheating', 'step_13', 'step_14',
        'step_15', 'step_16', 'step_end_announce', 'step_17',
        'step_sort', 'step_18', 'step_finish'
    ];

    // Steps that can have errors
    const answerableSteps = [
        'step_arrival', 'step_10', 'step_late', 'step_instructions',
        'step_cheating', 'step_13', 'step_14', 'step_15',
        'step_end_announce', 'step_17', 'step_sort', 'step_08b'
    ];

    const results = [];
    const baseTime = Date.now() - 86400000 * 7; // Start from 7 days ago

    names.forEach((name, idx) => {
        const durationSec = 120 + Math.floor(Math.random() * 240); // 2-6 minutes
        const minutes = Math.floor(durationSec / 60);
        const seconds = durationSec % 60;
        const errorCount = Math.floor(Math.random() * 5); // 0-4 errors
        const timestamp = new Date(baseTime + idx * 3600000 * 8).toISOString();

        // Generate step results with some randomized errors
        const stepResults = [];
        const loops = [];
        const visitedSteps = [...allStepIds];

        // Decisions
        const decisions = {
            notenskala: Math.random() > 0.5 ? '60p' : '90p',
            pruefungszeit: null,
            hilfsmittel: Math.random() > 0.5 ? 'ja' : 'nein',
            pruefungstermin: Math.random() > 0.5 ? '15jan' : '22jan',
        };
        decisions.pruefungszeit = decisions.notenskala === '60p' ? '60min' : '90min';

        // Record decision steps
        stepResults.push({ stepId: 'step_setup_01', type: 'decision', data: { chosen: decisions.notenskala }, timestamp: baseTime + idx * 3600000 * 8 });
        stepResults.push({ stepId: 'step_setup_02', type: 'decision', data: { chosen: decisions.hilfsmittel }, timestamp: baseTime + idx * 3600000 * 8 + 5000 });
        stepResults.push({ stepId: 'step_08', type: 'decision', data: { chosen: decisions.pruefungstermin }, timestamp: baseTime + idx * 3600000 * 8 + 15000 });

        // Recall step_08b
        const recallCorrect08b = Math.random() > 0.3;
        stepResults.push({ stepId: 'step_08b', type: 'recall', data: { correct: recallCorrect08b }, timestamp: baseTime + idx * 3600000 * 8 + 20000 });
        if (!recallCorrect08b) {
            loops.push({ from: 'step_08b', to: 'step_08', timestamp: baseTime + idx * 3600000 * 8 + 21000 });
        }

        // Knowledge/recall steps with randomized errors
        let errorsLeft = errorCount;
        let timeOffset = 30000;

        answerableSteps.forEach(stepId => {
            if (stepId === 'step_08b') return; // Already handled
            const isCorrect = errorsLeft <= 0 || Math.random() > 0.4;
            const type = stepId === 'step_13' ? 'recall' :
                stepId === 'step_17' ? 'dynamic_recall' :
                    stepId === 'step_14' ? 'conditional_knowledge' : 'knowledge';
            stepResults.push({
                stepId,
                type,
                data: { correct: isCorrect },
                timestamp: baseTime + idx * 3600000 * 8 + timeOffset
            });

            if (!isCorrect) {
                errorsLeft--;
                // Some steps have consequences, some have loops
                const consequenceSteps = ['step_arrival', 'step_10', 'step_late', 'step_instructions',
                    'step_cheating', 'step_13', 'step_end_announce', 'step_17', 'step_sort'];
                if (consequenceSteps.includes(stepId)) {
                    loops.push({
                        from: stepId,
                        to: stepId, // consequence goes forward
                        timestamp: baseTime + idx * 3600000 * 8 + timeOffset + 1000,
                        isConsequence: true,
                        timePenalty: stepId === 'step_17' ? 15 : stepId === 'step_cheating' ? 10 : 5
                    });
                } else {
                    loops.push({
                        from: stepId,
                        to: stepId,
                        timestamp: baseTime + idx * 3600000 * 8 + timeOffset + 1000
                    });
                }
            }
            timeOffset += 8000 + Math.floor(Math.random() * 5000);
        });

        // Dynamic decision
        const dynCorrect = Math.random() > 0.3;
        stepResults.push({
            stepId: 'step_11',
            type: 'dynamic_decision',
            data: { chosen: 50, correct: dynCorrect },
            timestamp: baseTime + idx * 3600000 * 8 + timeOffset
        });
        if (!dynCorrect) {
            loops.push({ from: 'step_11', to: 'step_11', timestamp: baseTime + idx * 3600000 * 8 + timeOffset + 1000 });
        }

        // Info steps
        ['transition_1_2', 'step_09', 'step_12', 'step_16', 'step_18'].forEach(sid => {
            stepResults.push({ stepId: sid, type: 'info', data: {}, timestamp: baseTime + idx * 3600000 * 8 + timeOffset });
            timeOffset += 3000;
        });

        const correctAnswers = stepResults.filter(sr => sr.data && sr.data.correct === true).length;
        const totalAnswerable = stepResults.filter(sr =>
            ['knowledge', 'recall', 'conditional_knowledge', 'dynamic_recall', 'dynamic_decision'].includes(sr.type)
        ).length;

        results.push({
            id: 'game_fake_' + (idx + 1),
            playerName: name,
            timestamp,
            duration: durationSec,
            durationFormatted: `${minutes}:${String(seconds).padStart(2, '0')}`,
            errors: errorCount,
            loops,
            stepResults,
            visitedSteps,
            decisions,
            correctAnswers,
            totalQuestions: totalAnswerable,
            diceRolls: 0
        });
    });

    // Save to localStorage
    const existing = JSON.parse(localStorage.getItem('processMaze_results') || '[]');
    // Don't add duplicates
    const existingIds = new Set(existing.map(r => r.id));
    const newResults = results.filter(r => !existingIds.has(r.id));
    const merged = [...existing, ...newResults];
    localStorage.setItem('processMaze_results', JSON.stringify(merged));

    console.log(`✅ Added ${newResults.length} fake game results (total: ${merged.length})`);
    return merged;
})();
