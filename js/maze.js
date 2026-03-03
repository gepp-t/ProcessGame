// ============================================
// Maze – Navigation & Fragelogik
// v4 – conditional_route, auto-derive Zeit,
//       improved handling of all step types
// ============================================

function renderCurrentStep() {
    const step = getStepById(gameState.currentStepId);
    if (!step) return;

    // Handle conditional_route: skip if condition not met
    if (step.type === 'conditional_route') {
        const condVal = gameState.decisions[step.conditionKey];
        if (condVal !== step.showWhen) {
            // Skip this step
            gameState.currentStepId = step.skipTo;
            renderCurrentStep();
            return;
        }
        // If condition met, show as info step
        step._renderAsInfo = true;
    }

    const card = document.getElementById('step-card');
    const phase = getPhaseById(step.phase);

    // Update step counter (skip transition steps in count)
    const realSteps = PROCESS_STEPS.filter(s => !s.isPhaseTransition);
    const realIndex = realSteps.findIndex(s => s.id === step.id);
    document.getElementById('step-current').textContent = step.isPhaseTransition ? '—' : (realIndex + 1);
    document.getElementById('step-total').textContent = realSteps.length;

    // Update phase bar
    updatePhaseBar(step.phase);

    // Flip animation
    card.classList.add('flip-out');

    setTimeout(() => {
        // Phase badge
        const phaseEl = document.getElementById('card-phase');
        if (step.isPhaseTransition) {
            phaseEl.textContent = `${phase.icon} ${phase.name}`;
        } else {
            phaseEl.textContent = `${phase.icon} Phase ${phase.id}: ${phase.name}`;
        }
        phaseEl.style.color = phase.color;
        phaseEl.style.borderColor = phase.color + '40';

        // Icon & text
        document.getElementById('card-icon').textContent = step.icon;
        document.getElementById('card-title').textContent = step.title;

        // Dynamic description
        let desc = step.description;
        if (step.type === 'conditional_knowledge' && step.conditionKey) {
            const storedVal = gameState.decisions[step.conditionKey];
            if (storedVal) {
                desc += ` (Deine Prüfung dauert ${storedVal}.)`;
            }
        }
        document.getElementById('card-description').textContent = desc;

        // Clear containers
        const optionsContainer = document.getElementById('options-container');
        const diceContainer = document.getElementById('dice-container');
        const btnContinue = document.getElementById('btn-continue');

        optionsContainer.innerHTML = '';
        optionsContainer.style.display = 'none';
        diceContainer.style.display = 'none';
        btnContinue.style.display = 'none';

        // Determine effective type
        const effectiveType = (step.type === 'conditional_route' && step._renderAsInfo) ? 'info' : step.type;

        // Render based on type
        switch (effectiveType) {
            case 'info':
                btnContinue.style.display = 'inline-flex';
                recordStepResult(step.id, 'info', {});
                break;

            case 'decision':
                renderOptions(step, 'decision');
                break;

            case 'knowledge':
                renderOptions(step, 'knowledge');
                break;

            case 'recall':
                renderOptions(step, 'recall');
                break;

            case 'conditional_knowledge':
                renderOptions(step, 'conditional_knowledge');
                break;

            case 'dynamic_decision':
                renderDynamicDecision(step);
                break;

            case 'dynamic_recall':
                renderDynamicRecall(step);
                break;

            case 'dice':
                diceContainer.style.display = 'flex';
                resetDice();
                break;

            case 'finish':
                btnContinue.style.display = 'none';
                setTimeout(() => finishGame(), 500);
                break;
        }

        // Flip in
        card.classList.remove('flip-out');
        card.classList.add('flip-in');
        setTimeout(() => card.classList.remove('flip-in'), 500);
    }, 300);
}

// ─── Dynamic Decision (random number) ───

function renderDynamicDecision(step) {
    const cfg = step.dynamicConfig;

    if (!gameState.dynamicNumbers[cfg.storesAs]) {
        const correctNum = Math.floor(Math.random() * (cfg.max - cfg.min + 1)) + cfg.min;
        let d1, d2;
        do { d1 = correctNum + Math.floor(Math.random() * 20) + 5; } while (d1 === correctNum);
        do { d2 = correctNum - Math.floor(Math.random() * 15) - 3; } while (d2 === correctNum || d2 === d1 || d2 < 10);

        const options = [correctNum, d1, d2].sort(() => Math.random() - 0.5);

        gameState.dynamicNumbers[cfg.storesAs] = {
            correct: correctNum,
            options: options
        };
    }

    const dynData = gameState.dynamicNumbers[cfg.storesAs];

    document.getElementById('card-description').textContent =
        cfg.descriptionTemplate.replace('{n}', dynData.correct);

    const container = document.getElementById('options-container');
    container.style.display = 'flex';
    container.innerHTML = '';

    dynData.options.forEach(num => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.innerHTML = `${num} Prüfungen`;
        btn.onclick = () => {
            const allBtns = document.querySelectorAll('.option-btn');
            allBtns.forEach(b => { b.style.pointerEvents = 'none'; });

            if (num === dynData.correct) {
                btn.classList.add('correct');
                gameState.decisions[cfg.storesAs] = String(dynData.correct);
                recordStepResult(step.id, 'dynamic_decision', { chosen: num, correct: true });
                setTimeout(() => {
                    gameState.currentStepId = step.nextStep;
                    renderCurrentStep();
                }, 600);
            } else {
                btn.classList.add('wrong');
                gameState.errors++;
                recordStepResult(step.id, 'dynamic_decision', { chosen: num, correct: false });
                showFeedback(false, 'Falsche Anzahl! 🔢', `Du hast ${dynData.correct} Prüfungen übernommen, nicht ${num}!`, () => {
                    showLoop(step.loopTarget || step.id, 'Nochmal zählen!');
                });
            }
        };
        container.appendChild(btn);
    });
}

// ─── Dynamic Recall ───

function renderDynamicRecall(step) {
    const recallKey = step.dynamicRecallOf;
    const dynData = gameState.dynamicNumbers[recallKey];

    if (!dynData) {
        gameState.currentStepId = step.nextStep;
        renderCurrentStep();
        return;
    }

    const shuffledOptions = [...dynData.options].sort(() => Math.random() - 0.5);

    const container = document.getElementById('options-container');
    container.style.display = 'flex';
    container.innerHTML = '';

    shuffledOptions.forEach(num => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.innerHTML = `${num} Prüfungen`;
        btn.onclick = () => {
            const allBtns = document.querySelectorAll('.option-btn');
            allBtns.forEach(b => { b.style.pointerEvents = 'none'; });

            if (num === dynData.correct) {
                btn.classList.add('correct');
                recordStepResult(step.id, 'dynamic_recall', { correct: true });
                showFeedback(true, 'Richtig erinnert! 🧠', step.explanation || 'Die Anzahl stimmt!', () => {
                    gameState.currentStepId = step.nextStep;
                    renderCurrentStep();
                });
            } else {
                btn.classList.add('wrong');
                gameState.errors++;
                recordStepResult(step.id, 'dynamic_recall', { correct: false, chosen: num, expected: dynData.correct });
                if (step.consequence) {
                    showFeedback(false, 'Falsch erinnert! 🤔', `Es waren ${dynData.correct} Prüfungen, nicht ${num}!`, () => {
                        showConsequence(step.consequence, step.nextStep);
                    });
                } else {
                    showFeedback(false, 'Falsch erinnert! 🤔', `Es waren ${dynData.correct} Prüfungen, nicht ${num}!`, () => {
                        showLoop(step.loopTarget, 'Nochmal zählen!');
                    });
                }
            }
        };
        container.appendChild(btn);
    });
}

// ─── Standard Options ───

function renderOptions(step, type) {
    const container = document.getElementById('options-container');
    container.style.display = 'flex';
    container.innerHTML = '';

    step.options.forEach(option => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.innerHTML = option.label;
        btn.onclick = () => handleOptionSelect(step, option, type, btn);
        container.appendChild(btn);
    });
}

function handleOptionSelect(step, selectedOption, type, btnEl) {
    const allBtns = document.querySelectorAll('.option-btn');
    allBtns.forEach(b => { b.style.pointerEvents = 'none'; });

    switch (type) {
        case 'decision':
            gameState.decisions[step.storesAs] = selectedOption.value;

            // Auto-derive pruefungszeit from notenskala (1pt ≈ 1min)
            if (step.storesAs === 'notenskala') {
                if (selectedOption.value === '60p') {
                    gameState.decisions['pruefungszeit'] = '60min';
                } else if (selectedOption.value === '90p') {
                    gameState.decisions['pruefungszeit'] = '90min';
                }
            }

            btnEl.classList.add('correct');
            recordStepResult(step.id, 'decision', { chosen: selectedOption.value });
            setTimeout(() => {
                gameState.currentStepId = step.nextStep;
                renderCurrentStep();
            }, 600);
            break;

        case 'knowledge':
            if (selectedOption.value === step.correctAnswer) {
                btnEl.classList.add('correct');
                recordStepResult(step.id, 'knowledge', { correct: true });
                showFeedback(true, 'Richtig! ✅', step.explanation || 'Gut gemacht!', () => {
                    gameState.currentStepId = step.nextStep;
                    renderCurrentStep();
                });
            } else {
                btnEl.classList.add('wrong');
                gameState.errors++;
                recordStepResult(step.id, 'knowledge', { correct: false, chosen: selectedOption.value });
                if (step.consequence) {
                    showFeedback(false, 'Nicht ganz! ❌', step.explanation || 'Versuch es nochmal.', () => {
                        showConsequence(step.consequence, step.nextStep);
                    });
                } else {
                    showFeedback(false, 'Nicht ganz! ❌', step.explanation || 'Versuch es nochmal.', () => {
                        showLoop(step.loopTarget, step.explanation);
                    });
                }
            }
            break;

        case 'recall':
            const storedValue = gameState.decisions[step.recallOf];
            if (selectedOption.value === storedValue) {
                btnEl.classList.add('correct');
                recordStepResult(step.id, 'recall', { correct: true });
                showFeedback(true, 'Richtig erinnert! 🧠', step.explanation || 'Dein Gedächtnis funktioniert!', () => {
                    gameState.currentStepId = step.nextStep;
                    renderCurrentStep();
                });
            } else {
                btnEl.classList.add('wrong');
                gameState.errors++;
                recordStepResult(step.id, 'recall', { correct: false, chosen: selectedOption.value, expected: storedValue });
                if (step.consequence) {
                    showFeedback(false, 'Falsch erinnert! 🤔', step.explanation || 'Erinnere dich an deine früheren Entscheidungen!', () => {
                        showConsequence(step.consequence, step.nextStep);
                    });
                } else {
                    showFeedback(false, 'Falsch erinnert! 🤔', step.explanation || 'Erinnere dich an deine früheren Entscheidungen!', () => {
                        showLoop(step.loopTarget, 'Erinnerungsfehler – zurück zum relevanten Schritt!');
                    });
                }
            }
            break;

        case 'conditional_knowledge':
            const conditionVal = gameState.decisions[step.conditionKey];
            const conditionConfig = step.conditionMap[conditionVal];
            const condCorrect = conditionConfig ? conditionConfig.correctAnswer : step.options[0].value;
            const condExplanation = conditionConfig ? conditionConfig.explanation : 'Richtig!';

            if (selectedOption.value === condCorrect) {
                btnEl.classList.add('correct');
                recordStepResult(step.id, 'conditional_knowledge', { correct: true });
                showFeedback(true, 'Richtig! ✅', condExplanation, () => {
                    gameState.currentStepId = step.nextStep;
                    renderCurrentStep();
                });
            } else {
                btnEl.classList.add('wrong');
                gameState.errors++;
                recordStepResult(step.id, 'conditional_knowledge', { correct: false, chosen: selectedOption.value });
                if (step.consequence) {
                    showFeedback(false, 'Nicht ganz! ❌', condExplanation, () => {
                        showConsequence(step.consequence, step.nextStep);
                    });
                } else {
                    showFeedback(false, 'Nicht ganz! ❌', condExplanation, () => {
                        showLoop(step.loopTarget, condExplanation);
                    });
                }
            }
            break;
    }
}

// ─── Feedback & Loop ───

function showFeedback(isCorrect, title, text, onContinue) {
    const overlay = document.getElementById('feedback-overlay');
    const card = document.getElementById('feedback-card');
    const icon = document.getElementById('feedback-icon');
    const titleEl = document.getElementById('feedback-title');
    const textEl = document.getElementById('feedback-text');

    card.className = 'feedback-card ' + (isCorrect ? 'correct' : 'wrong');
    icon.textContent = isCorrect ? '✅' : '❌';
    titleEl.textContent = title;
    textEl.textContent = text;

    gameState._feedbackCallback = onContinue;
    overlay.classList.add('active');
}

function handleFeedbackContinue() {
    const overlay = document.getElementById('feedback-overlay');
    overlay.classList.remove('active');

    if (gameState._feedbackCallback) {
        gameState._feedbackCallback();
        gameState._feedbackCallback = null;
    }
}

function showLoop(targetStepId, message) {
    const overlay = document.getElementById('loop-overlay');
    document.getElementById('loop-text').textContent = message || 'Zurück zum relevanten Schritt...';

    gameState.loops.push({
        from: gameState.currentStepId,
        to: targetStepId,
        timestamp: Date.now()
    });

    overlay.classList.add('active');

    setTimeout(() => {
        overlay.classList.remove('active');
        gameState.currentStepId = targetStepId;
        renderCurrentStep();
    }, 1800);
}

// ─── Consequence (forward with penalty, no loop-back) ───
function showConsequence(consequence, nextStepId) {
    const overlay = document.getElementById('loop-overlay');
    const penalty = consequence.timePenalty || 0;
    const msg = consequence.message || 'Das hat Konsequenzen...';

    document.getElementById('loop-text').textContent =
        `⏱️ ${msg}\n(+${penalty} Minuten Zeitverlust)`;

    gameState.loops.push({
        from: gameState.currentStepId,
        to: nextStepId,
        timestamp: Date.now(),
        isConsequence: true,
        timePenalty: penalty
    });

    // Track cumulative penalty
    gameState.totalPenalty = (gameState.totalPenalty || 0) + penalty;

    overlay.classList.add('active');

    setTimeout(() => {
        overlay.classList.remove('active');
        gameState.currentStepId = nextStepId;
        renderCurrentStep();
    }, 2500);
}

function nextStep() {
    const step = getStepById(gameState.currentStepId);
    if (step && step.nextStep) {
        gameState.currentStepId = step.nextStep;
        renderCurrentStep();
    }
}

function updatePhaseBar(currentPhase) {
    const container = document.getElementById('phase-segments');
    container.innerHTML = '';

    PHASES.forEach(phase => {
        const segment = document.createElement('div');
        segment.className = 'phase-segment';
        segment.style.setProperty('--segment-color', phase.color);

        if (phase.id < currentPhase) {
            segment.classList.add('completed');
        } else if (phase.id === currentPhase) {
            segment.classList.add('active');
        }

        container.appendChild(segment);
    });
}

function recordStepResult(stepId, type, data) {
    gameState.stepResults.push({
        stepId,
        type,
        data,
        timestamp: Date.now()
    });
    gameState.visitedSteps.add(stepId);
}
