// ============================================
// Dice – 3D Würfel-Animation & Zufallslogik
// ============================================

const DICE_ROTATIONS = {
    1: 'rotateX(0deg) rotateY(0deg)',
    2: 'rotateX(-90deg) rotateY(0deg)',
    3: 'rotateX(0deg) rotateY(-90deg)',
    4: 'rotateX(0deg) rotateY(90deg)',
    5: 'rotateX(90deg) rotateY(0deg)',
    6: 'rotateX(180deg) rotateY(0deg)'
};

let diceRolling = false;

function rollDice() {
    if (diceRolling) return;
    diceRolling = true;

    const diceEl = document.getElementById('dice');
    const btnDice = document.getElementById('btn-dice');
    const resultEl = document.getElementById('dice-result');

    btnDice.disabled = true;
    resultEl.textContent = '';

    // Random result 1-6
    const result = Math.floor(Math.random() * 6) + 1;

    // Add spinning animation
    diceEl.classList.add('rolling');

    // Extra random rotations for visual effect
    const extraX = Math.floor(Math.random() * 4) * 360;
    const extraY = Math.floor(Math.random() * 4) * 360;

    setTimeout(() => {
        diceEl.classList.remove('rolling');
        // Set final rotation to show correct face
        const baseRotation = DICE_ROTATIONS[result];
        diceEl.style.transform = baseRotation;

        setTimeout(() => {
            diceRolling = false;
            handleDiceResult(result);
        }, 400);
    }, 1500);
}

function handleDiceResult(result) {
    const step = getStepById(gameState.currentStepId);
    const threshold = step.diceConfig.threshold;
    const isYes = result >= threshold;

    const resultEl = document.getElementById('dice-result');
    const btnDice = document.getElementById('btn-dice');

    // Show result
    if (isYes) {
        resultEl.innerHTML = `<span style="color: var(--accent-red)">🎲 ${result} – ${step.diceConfig.yesLabel}</span>`;
    } else {
        resultEl.innerHTML = `<span style="color: var(--accent-green)">🎲 ${result} – ${step.diceConfig.noLabel}</span>`;
    }

    // Record dice result
    recordStepResult(step.id, 'dice', { result, isYes });

    // Navigate after short delay
    setTimeout(() => {
        if (isYes) {
            // Loop back
            showLoop(step.onYes, `Würfel zeigt ${result}! ${step.diceConfig.yesLabel}`);
        } else {
            // Continue
            gameState.currentStepId = step.onNo;
            renderCurrentStep();
        }
        btnDice.disabled = false;
    }, 1500);
}

function resetDice() {
    const diceEl = document.getElementById('dice');
    const btnDice = document.getElementById('btn-dice');
    const resultEl = document.getElementById('dice-result');

    diceEl.style.transform = DICE_ROTATIONS[1];
    diceEl.classList.remove('rolling');
    btnDice.disabled = false;
    resultEl.textContent = '';
    diceRolling = false;
}
