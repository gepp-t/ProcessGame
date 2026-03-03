// ============================================
// Analytics – Statistik & Firebase Integration
// ============================================

// Firebase config – replace with your own project
const FIREBASE_CONFIG = {
    // TODO: Replace with actual Firebase project config
    databaseURL: 'https://processgame-4f2f0-default-rtdb.europe-west1.firebasedatabase.app'
};

let firebaseAvailable = false;
let allResults = [];

// Initialize Firebase (if available)
function initAnalytics() {
    // Load all local results
    allResults = loadLocalResults();
    updatePlayerCount();

    // Try to load Firebase SDK dynamically
    loadFirebaseSDK().then(() => {
        firebaseAvailable = true;
        console.log('Firebase connected');
        syncFromFirebase();
    }).catch(() => {
        console.log('Firebase not available, using LocalStorage only');
    });
}

function loadFirebaseSDK() {
    return new Promise((resolve, reject) => {
        // Check if already loaded
        if (typeof firebase !== 'undefined') {
            resolve();
            return;
        }

        const script1 = document.createElement('script');
        script1.src = 'https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js';
        script1.onload = () => {
            const script2 = document.createElement('script');
            script2.src = 'https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js';
            script2.onload = () => {
                try {
                    firebase.initializeApp(FIREBASE_CONFIG);
                    resolve();
                } catch (e) {
                    reject(e);
                }
            };
            script2.onerror = reject;
            document.head.appendChild(script2);
        };
        script1.onerror = reject;
        document.head.appendChild(script1);
    });
}

// ─── LocalStorage ───

function loadLocalResults() {
    try {
        return JSON.parse(localStorage.getItem('processMaze_results') || '[]');
    } catch {
        return [];
    }
}

function saveLocalResult(result) {
    allResults.push(result);
    localStorage.setItem('processMaze_results', JSON.stringify(allResults));
}

// ─── Firebase Sync ───

function syncFromFirebase() {
    if (!firebaseAvailable) return;

    try {
        const db = firebase.database();
        db.ref('results').once('value').then(snapshot => {
            const data = snapshot.val();
            if (data) {
                allResults = Object.values(data);
                updatePlayerCount();
            }
        });
    } catch (e) {
        console.warn('Firebase sync failed:', e);
    }
}

function saveToFirebase(result) {
    if (!firebaseAvailable) return;

    try {
        const db = firebase.database();
        db.ref('results').push(result);
    } catch (e) {
        console.warn('Firebase save failed:', e);
    }
}

// ─── Save Game Result ───

function saveGameResult(result) {
    saveLocalResult(result);
    saveToFirebase(result);
    updatePlayerCount();
}

function updatePlayerCount() {
    const el = document.getElementById('player-count');
    if (el) {
        el.textContent = allResults.length;
    }
}

// ─── Analytics Computation ───

function computeHeatmapData() {
    const stepFrequency = {};
    const stepErrors = {};
    const loopFrequency = {};

    // Initialize
    PROCESS_STEPS.forEach(step => {
        stepFrequency[step.id] = 0;
        stepErrors[step.id] = 0;
        loopFrequency[step.id] = 0;
    });

    allResults.forEach(result => {
        // Count visits
        if (result.visitedSteps) {
            result.visitedSteps.forEach(stepId => {
                stepFrequency[stepId] = (stepFrequency[stepId] || 0) + 1;
            });
        }

        // Count errors per step
        if (result.stepResults) {
            result.stepResults.forEach(sr => {
                if (sr.data && sr.data.correct === false) {
                    stepErrors[sr.stepId] = (stepErrors[sr.stepId] || 0) + 1;
                }
            });
        }

        // Count loops
        if (result.loops) {
            result.loops.forEach(loop => {
                loopFrequency[loop.from] = (loopFrequency[loop.from] || 0) + 1;
            });
        }
    });

    const totalPlayers = allResults.length || 1;

    return {
        stepFrequency,
        stepErrors,
        loopFrequency,
        totalPlayers,
        avgErrors: allResults.reduce((sum, r) => sum + (r.errors || 0), 0) / totalPlayers,
        avgLoops: allResults.reduce((sum, r) => sum + (r.loops ? r.loops.length : 0), 0) / totalPlayers
    };
}

function getTopLoopSteps(n = 5) {
    const heatmap = computeHeatmapData();
    return Object.entries(heatmap.loopFrequency)
        .sort((a, b) => b[1] - a[1])
        .slice(0, n)
        .map(([stepId, count]) => {
            const step = getStepById(stepId);
            return {
                stepId,
                title: step ? step.title : stepId,
                count,
                avgPerPlayer: (count / heatmap.totalPlayers).toFixed(1)
            };
        })
        .filter(item => item.count > 0);
}
