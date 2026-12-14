// ==================== USER ACCOUNT & PROFILE STORAGE ENGINE ====================
const QU0X_DATA_KEYS = [
  "lockedDays",
  "bestScores",
  "QjuiceLevels",
  "qu0xLockedReverseDays",
  "qu0xLockedEliteDays",
  "qu0xBestEliteScores",
  "qu0xLockedDailyGolfDays",
  "qu0xTimedRecords",
  "qu0xCampaignStars",
  "qu0xSandboxSolved",
  "qu0xGolfStats",
  "qu0xGolfInProgress",
  "qu0xLockedScalesDays",
  "qu0xLockedTwinsDays",
  "qu0xCrossClears"
];

let currentUserProfile = JSON.parse(localStorage.getItem("qu0xCurrentUser") || "null");
let allUserAccounts = JSON.parse(localStorage.getItem("qu0xUserAccounts") || "{}");

function captureCurrentProgressSnapshot() {
  const snapshot = {};
  QU0X_DATA_KEYS.forEach(k => {
    const val = localStorage.getItem(k);
    if (val !== null) snapshot[k] = val;
  });
  return snapshot;
}

function applyProgressSnapshot(snapshot) {
  QU0X_DATA_KEYS.forEach(k => {
    if (snapshot && snapshot[k] !== undefined && snapshot[k] !== null) {
      localStorage.setItem(k, snapshot[k]);
    } else {
      localStorage.removeItem(k);
    }
  });
}

function syncActiveProfileToStorage() {
  if (!currentUserProfile || !currentUserProfile.username) return;
  const unameKey = currentUserProfile.username.toLowerCase();
  if (!allUserAccounts[unameKey]) {
    allUserAccounts[unameKey] = {
      username: currentUserProfile.username,
      pin: currentUserProfile.pin || "",
      updatedAt: Date.now(),
      data: {}
    };
  }
  allUserAccounts[unameKey].data = captureCurrentProgressSnapshot();
  allUserAccounts[unameKey].updatedAt = Date.now();
  localStorage.setItem("qu0xUserAccounts", JSON.stringify(allUserAccounts));
}

// Intercept localStorage.setItem for game progress keys so every save automatically syncs to the logged-in user's account
const _origSetItem = localStorage.setItem.bind(localStorage);
localStorage.setItem = function(key, value) {
  _origSetItem(key, value);
  if (QU0X_DATA_KEYS.includes(key) && currentUserProfile) {
    const unameKey = currentUserProfile.username.toLowerCase();
    if (allUserAccounts[unameKey]) {
      allUserAccounts[unameKey].data[key] = value;
      allUserAccounts[unameKey].updatedAt = Date.now();
      _origSetItem("qu0xUserAccounts", JSON.stringify(allUserAccounts));
    }
  }
};

const expressionBox = document.getElementById("expressionBox");
const evaluationBox = document.getElementById("evaluationBox");
const buttonGrid = document.getElementById("buttonGrid");
const diceContainer = document.getElementById("diceContainer");
const targetBox = document.getElementById("targetBox");
const dropdown = document.getElementById("gameDropdown");
const qu0xAnimation = document.getElementById("qu0xAnimation");

// ==================== GLOBAL STATE ====================
// Modes: 'daily' | 'reverse' | 'elite' | 'campaign' | 'timed' | 'golf' | 'sandbox'
let currentMode = "daily";
let diceRolledOnce = false;
let currentDate = new Date();
let currentDay = getDayIndex(currentDate);
let maxDay = getDayIndex(new Date());
let usedDice = [];
let diceValues = [];
let requiredDiceCount = 5;
let target = null;
let currentStarThreshold = 9;
let activeConstraints = null;

// Daily Qu0x! Storage
let lockedDays = JSON.parse(localStorage.getItem("lockedDays") || "{}");
let bestScores = JSON.parse(localStorage.getItem("bestScores") || "{}");
let juiceLevels = JSON.parse(localStorage.getItem("QjuiceLevels") || "{}");
let lastValidJuiceFill = 0;

// Daily !x0uQ Storage & State
let lockedReverseDays = JSON.parse(localStorage.getItem("qu0xLockedReverseDays") || "{}");
let reverseTokens = [];
let activeSlotIdx = -1;

// Daily Elite (Mutator) Storage
let lockedEliteDays = JSON.parse(
  localStorage.getItem("qu0xLockedEliteDays") || localStorage.getItem("qu0xLockedHardDays") || "{}"
);
let bestEliteScores = JSON.parse(
  localStorage.getItem("qu0xBestEliteScores") || localStorage.getItem("qu0xBestHardScores") || "{}"
);

// Daily Golf Storage & State
let lockedDailyGolfDays = JSON.parse(localStorage.getItem("qu0xLockedDailyGolfDays") || "{}");
let dailyGolfPar = 5;
let dailyGolfReplayingDay = null;
const dailyGolfCache = new Map();

function isSavedDailyGolfValidForBoard(entry, dice, expectedTarget, blockedOps) {
  if (!entry || !entry.expression) return false;
  const cleaned = entry.expression.replace(/\s+/g, "");
  const digits = (cleaned.match(/[1-6]/g) || []).map(Number);
  if (digits.length !== dice.length) return false;
  const avail = dice.slice();
  for (const d of digits) {
    const idx = avail.indexOf(d);
    if (idx === -1) return false;
    avail.splice(idx, 1);
  }
  if (Array.isArray(blockedOps) && blockedOps.some(op => cleaned.includes(op))) {
    return false;
  }
  try {
    const val = evaluateExpressionSafe(cleaned);
    return Number.isFinite(val) && Math.abs(val - expectedTarget) < 1e-6;
  } catch (e) {
    return false;
  }
}

function loadDailyGolfExpressionOntoBoard(exprStr) {
  if (!exprStr) return;
  renderDice();
  expressionBox.innerText = "";
  const cleaned = exprStr.replace(/\s+/g, "");
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (/^[1-6]$/.test(ch)) {
      const digit = Number(ch);
      const availIdx = diceValues.findIndex((v, idx) => v === digit && !usedDice.includes(idx));
      if (availIdx !== -1) {
        usedDice.push(availIdx);
        const dieEl = diceContainer.querySelector(`.die[data-index="${availIdx}"]`);
        if (dieEl) dieEl.classList.add("faded");
      }
      expressionBox.innerText += ch;
    } else {
      expressionBox.innerText += ch;
    }
  }
  evaluateExpression();
  if (typeof updateConstraintButtonStates === "function") {
    updateConstraintButtonStates();
  }
}

function updateDailyGolfSolvedUI(day) {
  const banner = document.getElementById("dailyGolfSolvedBanner");
  const replayBtn = document.getElementById("replayDailyGolfBtn");
  const bestBtn = document.getElementById("showBestDailyGolfBtn");
  if (!banner || !replayBtn || !bestBtn) return;

  if (currentMode !== "dailygolf") {
    banner.classList.add("hidden");
    replayBtn.classList.add("hidden");
    bestBtn.classList.add("hidden");
    return;
  }

  const entry = lockedDailyGolfDays[day];
  if (entry) {
    const tier = getGolfScoreTier(entry.strokes, entry.par);
    const isReplaying = dailyGolfReplayingDay === day;
    const exprPreview = entry.expression ? ` (${entry.expression})` : "";
    banner.innerText = isReplaying
      ? `🏌️ Replaying Game #${day + 1} • Current Best to Beat: ${entry.strokes} strokes — ${tier.label}${exprPreview}`
      : `✅ Solved! Best: ${entry.strokes} strokes — ${tier.label}${exprPreview} • Click 🔁 Replay to beat your score!`;
    banner.classList.remove("hidden");
    replayBtn.classList.remove("hidden");
    bestBtn.classList.toggle("hidden", !entry.expression);
  } else {
    banner.classList.add("hidden");
    replayBtn.classList.add("hidden");
    bestBtn.classList.add("hidden");
  }
}

// Timed Mode State & Storage (5, 10, 15, 25, 50)
let timedRecords = JSON.parse(
  localStorage.getItem("qu0xTimedRecords") || '{"5":null,"10":null,"15":null,"25":null,"50":null}'
);
["5", "10", "15", "25", "50"].forEach(k => {
  if (timedRecords[k] === undefined) timedRecords[k] = null;
});
let timedActive = false;
let timedFormat = "5";
let timedSolvedCount = 0;
let timedStartTime = 0;
let timedPenaltyMs = 0;
let timedInterval = null;

// Campaign Mode (1,000 Levels - 1/2/3 Stars)
const TOTAL_CAMPAIGN_LEVELS = 1000;
const LEVELS_PER_WORLD = 50;
let campaignStars = JSON.parse(localStorage.getItem("qu0xCampaignStars") || "{}");
let currentCampaignIdx = 0;
let browserWorldIdx = 0;

// Sandbox Mode State & Storage
let sandboxSolvedCount = Number(localStorage.getItem("qu0xSandboxSolved") || 0);

// ==================== 20 GOLF COURSES x 18 HOLES (EVERY COURSE HAS AN AFFIX!) ====================
const golfCourses = [
  { id: "meadows", name: "🌿 1. Emerald Meadows", desc: "Two-Club Challenge • Use at most 2 distinct operator types (+, −, *, /, ^, !, ( )) per hole (targets 15–95).", ruleTag: "🏌️ Two-Club (Max 2 Distinct Ops)", seedBase: 10177, diceCount: 5, minTarget: 15, maxTarget: 95, blockedOps: [], requiredOps: [], maxOps: {}, maxDistinctOps: 2, parOffset: 3 },
  { id: "casino", name: "🎰 2. Royal Casino", desc: "High-Stakes Sevens • Every target is a clean multiple of 7 (21–210) AND Addition (+) is blocked — hit sevens without nudging!", ruleTag: "🃏 Multiples of 7 (21–210) • 🚫 No +", seedBase: 20297, diceCount: 5, minTarget: 21, maxTarget: 210, blockedOps: ["+"], requiredOps: [], maxOps: {}, targetMultipleOf: 7, parOffset: 3 },
  { id: "links", name: "🌬️ 3. Pebble Links", desc: "Coastal Winds • Must Use Parentheses ( ) on every hole — grouped shots required!", ruleTag: "⭐ Must Use ( )", seedBase: 20233, diceCount: 5, minTarget: 15, maxTarget: 105, blockedOps: [], requiredOps: ["("], maxOps: {}, parOffset: 3 },
  { id: "highlands", name: "⛰️ 4. Highland Heather", desc: "Upward Moorland • Subtraction (−) is blocked — climb cleanly to target (18–120).", ruleTag: "🚫 No −", seedBase: 70713, diceCount: 5, minTarget: 18, maxTarget: 120, blockedOps: ["-"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "canyon", name: "🏜️ 5. Red Rock Canyon", desc: "Power Shot Mesa • Must Use Exponent (^) on every hole (targets 60–210).", ruleTag: "⭐ Must Use ^", seedBase: 30347, diceCount: 5, minTarget: 60, maxTarget: 210, blockedOps: [], requiredOps: ["^"], maxOps: {}, parOffset: 3 },
  { id: "volcano", name: "🌋 6. Caldera Crest", desc: "Magma Vents • Must Use Factorial (!) on every hole (targets 24–160).", ruleTag: "⭐ Must Use !", seedBase: 80831, diceCount: 5, minTarget: 24, maxTarget: 160, blockedOps: [], requiredOps: ["!"], maxOps: {}, parOffset: 3 },
  { id: "skyline", name: "🏙️ 7. Metro Skyline", desc: "Double-Tap Towers • Must repeat at least one operator 2+ times per hole (targets 20–135).", ruleTag: "🔁 Double-Tap (Repeat an Op)", seedBase: 11131, diceCount: 5, minTarget: 20, maxTarget: 135, blockedOps: [], requiredOps: [], maxOps: {}, mustRepeatOp: true, parOffset: 3 },
  { id: "atoll", name: "🏝️ 8. Four-Die Atoll", desc: "Island Sprint • 4 dice per hole & Max 1 Subtraction (−) for crisp precision (targets 8–72).", ruleTag: "🎲 4 Dice • ⚠️ Max 1 −", seedBase: 50581, diceCount: 4, minTarget: 8, maxTarget: 72, blockedOps: [], requiredOps: [], maxOps: { "-": 1 }, parOffset: 3 },
  { id: "oasis", name: "🌴 9. Mirage Oasis", desc: "Exact Ratios • Must Use Division (/) on every hole (targets 10–95).", ruleTag: "⭐ Must Use /", seedBase: 16579, diceCount: 5, minTarget: 10, maxTarget: 95, blockedOps: [], requiredOps: ["/"], maxOps: {}, parOffset: 3 },
  { id: "glacier", name: "❄️ 10. Frostbite Ridge", desc: "Frozen Bunker • Multiplication (*) is blocked — rely on +, −, /, and ^ (targets 12–95).", ruleTag: "🚫 No *", seedBase: 40459, diceCount: 5, minTarget: 12, maxTarget: 95, blockedOps: ["*"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "zen", name: "🎋 11. Bamboo Gardens", desc: "Pure Arithmetic • No ^, !, or ( ) allowed — just +, −, *, and / (targets 10–85).", ruleTag: "🚫 No ^ ! ( )", seedBase: 90947, diceCount: 5, minTarget: 10, maxTarget: 85, blockedOps: ["^", "!", "(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "graveyard", name: "💀 12. Reaper's Graveyard", desc: "Cursed Catacombs • Requires Nested Parentheses ((...)) with depth ≥ 2 on every hole (targets 18–130)!", ruleTag: "⚰️ Requires Nested ( )", seedBase: 23417, diceCount: 5, minTarget: 18, maxTarget: 130, blockedOps: [], requiredOps: ["("], maxOps: {}, requireNestedParens: true, parOffset: 3 },
  { id: "savanna", name: "🦁 13. Serengeti Plains", desc: "6-Die Safari • Six dice per hole with Max 1 Division (/) & wide targets (40–190).", ruleTag: "🎲 6 Dice • ⚠️ Max 1 /", seedBase: 12163, diceCount: 6, minTarget: 40, maxTarget: 190, blockedOps: [], requiredOps: [], maxOps: { "/": 1 }, parOffset: 3 },
  { id: "fjord", name: "🧲 14. Magnetic Poles", desc: "Polarity Shift • Must alternate Even & Odd dice values in order (Even→Odd→Even… or Odd→Even→Odd…) on targets 15–115!", ruleTag: "🧲 Alternating Even/Odd Dice", seedBase: 13367, diceCount: 5, minTarget: 15, maxTarget: 115, blockedOps: [], requiredOps: [], maxOps: {}, alternateParityDice: true, parOffset: 3 },
  { id: "dunes", name: "🐪 15. Sahara Dunes", desc: "Product Quota • Max 1 Multiplication (*) on giant desert targets (80–240).", ruleTag: "⚠️ Max 1 *", seedBase: 14387, diceCount: 5, minTarget: 80, maxTarget: 240, blockedOps: [], requiredOps: [], maxOps: { "*": 1 }, parOffset: 3 },
  { id: "tundra", name: "🧊 16. Permafrost Peak", desc: "Sub-Zero Grouping • No Exponents (^) & Max 1 Multiplication (*) (targets 20–145).", ruleTag: "🚫 No ^ • ⚠️ Max 1 *", seedBase: 17681, diceCount: 5, minTarget: 20, maxTarget: 145, blockedOps: ["^"], requiredOps: [], maxOps: { "*": 1 }, parOffset: 3 },
  { id: "cosmos", name: "🪐 17. Astral Observatory", desc: "Dual-Op Orbit • 5 dice & Must Use BOTH Multiplication (*) and Division (/) on every hole (targets 20–135).", ruleTag: "⚖️ Must Use Both * & /", seedBase: 19961, diceCount: 5, minTarget: 20, maxTarget: 135, blockedOps: [], requiredOps: ["*", "/"], maxOps: {}, parOffset: 3 },
  { id: "bayou", name: "🐊 18. Cypress Bayou", desc: "Swiss-Army Swamp • Unique Ops Only: use +, −, *, /, ^, and ! at most ONCE each per hole (targets 15–115).", ruleTag: "⚠️ Max 1 of Each Op (+ − * / ^ !)", seedBase: 60779, diceCount: 5, minTarget: 15, maxTarget: 115, blockedOps: [], requiredOps: [], maxOps: { "+": 1, "-": 1, "*": 1, "/": 1, "^": 1, "!": 1 }, parOffset: 3 },
  { id: "harbor", name: "⚓ 19. Ironclad Harbor", desc: "6-Die Gauntlet • 6 dice with No Parentheses ( ) allowed (targets 30–210).", ruleTag: "🎲 6 Dice • 🚫 No ( )", seedBase: 18797, diceCount: 6, minTarget: 30, maxTarget: 210, blockedOps: ["(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "nebula", name: "🌌 20. Nebula Observatory", desc: "Deep-Space Reactor • 6 dice & Must Use BOTH Factorial (!) and Division (/) on every hole (targets 30–180).", ruleTag: "🌠 6 Dice • ⭐ Must Use ! & /", seedBase: 24571, diceCount: 6, minTarget: 30, maxTarget: 180, blockedOps: [], requiredOps: ["!", "/"], maxOps: {}, parOffset: 3 },
  { id: "citadel", name: "🏰 21. Obsidian Citadel", desc: "Strict Rationing • Max 1 Addition (+), Max 1 Multiplication (*) & No ( ) (targets 15–110).", ruleTag: "🚫 No ( ) • ⚠️ Max 1 + & *", seedBase: 20983, diceCount: 5, minTarget: 15, maxTarget: 110, blockedOps: ["(", ")"], requiredOps: [], maxOps: { "+": 1, "*": 1 }, parOffset: 3 },
  { id: "redwood", name: "🌲 22. Sequoia Grove", desc: "Timber Trail • Left-to-Right Dice Order Lock: play all 5 dice in exact left-to-right order (targets 12–110).", ruleTag: "🔒 Left-to-Right Dice Order", seedBase: 15601, diceCount: 5, minTarget: 12, maxTarget: 110, blockedOps: [], requiredOps: [], maxOps: {}, diceOrderLocked: true, parOffset: 3 },
  { id: "alchemist", name: "🧪 23. Alchemist Lab", desc: "Potion Synthesis • Only !, /, and + allowed (No *, −, ^, or ( )) on targets 10–110!", ruleTag: "⚗️ Only !, /, + Allowed", seedBase: 25693, diceCount: 5, minTarget: 10, maxTarget: 110, blockedOps: ["*", "-", "^", "(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "skeleton", name: "🏴‍☠️ 24. Skeleton Cove", desc: "Cursed Waters • No +, *, or ( ) allowed — survive using only −, /, ^, and ! (targets 15–120).", ruleTag: "☠️ No +, *, or ( )", seedBase: 26813, diceCount: 5, minTarget: 15, maxTarget: 120, blockedOps: ["+", "*", "(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "championship", name: "👑 25. Qu0x! National Championship", desc: "Tour Major Finale • 6 dice, No ( ), Must Use BOTH ^ & /, Max 1 +, Max 1 *, Tight Major Par (+1) & targets 150–380!", ruleTag: "👑 6 Dice • 🚫 No ( ) • ⭐ Must ^ & / • ⚠️ Max 1 + & 1 * • Tight Par", seedBase: 22307, diceCount: 6, minTarget: 150, maxTarget: 380, blockedOps: ["(", ")"], requiredOps: ["^", "/"], maxOps: { "+": 1, "*": 1 }, parOffset: 1 }
];

let golfStats = JSON.parse(
  localStorage.getItem("qu0xGolfStats") || '{"rounds":0,"underPar":0,"albatrosses":0,"eagles":0,"birdies":0,"courseBests":{}}'
);
if (!golfStats.courseBests) golfStats.courseBests = {};
if (golfStats.albatrosses === undefined) golfStats.albatrosses = 0;
if (golfStats.eagles === undefined) golfStats.eagles = 0;
if (golfStats.birdies === undefined) golfStats.birdies = 0;
let golfHoleScoredThisRound = Array(18).fill(false);

// Sound FX Toggle (Web Audio API)
let soundEnabled = localStorage.getItem("qu0xSoundEnabled") !== "false";
let audioCtx = null;

function playSoundFX(type) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();

    const now = audioCtx.currentTime;

    if (type === "die") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.065);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === "op") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(390, now + 0.05);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    } else if (type === "back") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.07);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
    } else if (type === "error") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.linearRampToValueAtTime(135, now + 0.14);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === "win_daily" || type === "win") {
      // 🔥 REALISTIC ROARING CAMPFIRE & SHARP WOOD CRACKLES (Daily Qu0x!)
      const dur = 2.2;
      const sr = audioCtx.sampleRate;
      const buf = audioCtx.createBuffer(1, Math.floor(sr * dur), sr);
      const data = buf.getChannelData(0);

      let lastOut = 0;
      let crackleEnv = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        // Warm low-mid fire roar (Brownian-ish filtered noise)
        lastOut = (lastOut + 0.04 * white) / 1.04;
        const roar = lastOut * 3.2;

        // Sharp organic wood pops & crackles
        if (Math.random() < 0.0045) {
          crackleEnv = 0.7 + Math.random() * 0.5;
        }
        const snap = white * crackleEnv;
        crackleEnv *= 0.94;

        // Overall fade-in and natural die-down envelope
        const t = i / sr;
        const env = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / (dur - 0.15));
        data[i] = (roar * 0.55 + snap * 0.85) * env;
      }

      const src = audioCtx.createBufferSource();
      src.buffer = buf;

      const hp = audioCtx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(140, now);

      const masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.42, now);

      src.connect(hp);
      hp.connect(masterGain);
      masterGain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + dur);
    } else if (type === "win_reverse") {
      // ❄️ ICE CRACKING, SHATTERING & FROSTY SHIMMER (!x0uQ)
      const dur = 2.0;
      const sr = audioCtx.sampleRate;
      const buf = audioCtx.createBuffer(1, Math.floor(sr * dur), sr);
      const data = buf.getChannelData(0);

      // Fracture impulse timestamps (glacier stress cracks + ice shard tinkle)
      const crackTimes = [0.02, 0.14, 0.23, 0.41, 0.58, 0.79, 1.05, 1.32];
      let env = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / sr;
        for (let c = 0; c < crackTimes.length; c++) {
          if (Math.abs(t - crackTimes[c]) < 0.0005) {
            env = 1.0 - c * 0.08;
          }
        }
        const white = Math.random() * 2 - 1;
        data[i] = white * env;
        env *= 0.965;
      }

      const noiseSrc = audioCtx.createBufferSource();
      noiseSrc.buffer = buf;

      const bp = audioCtx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(3400, now);
      bp.Q.setValueAtTime(2.8, now);

      const iceGain = audioCtx.createGain();
      iceGain.gain.setValueAtTime(0.48, now);

      noiseSrc.connect(bp);
      bp.connect(iceGain);
      iceGain.connect(audioCtx.destination);
      noiseSrc.start(now);
      noiseSrc.stop(now + dur);

      // High-frequency brittle crystalline stress pings (ice sheet snapping)
      [2850, 3620, 4180, 3190, 4690].forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        const t0 = now + idx * 0.16 + 0.03;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t0 + 0.09);
        g.gain.setValueAtTime(0.11, t0);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.11);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      });
    } else if (type === "win_elite") {
      // ☢️ RADIOACTIVE WARNING: GEIGER COUNTER CLICKS + NUCLEAR HAZARD SIREN (Mutator)
      // 1. Rapid Geiger counter radiation clicks
      const clickTimes = [0.02, 0.06, 0.09, 0.15, 0.18, 0.21, 0.27, 0.31, 0.39, 0.45, 0.54, 0.68, 0.85, 1.08, 1.35, 1.65];
      clickTimes.forEach(offset => {
        const clickOsc = audioCtx.createOscillator();
        const clickGain = audioCtx.createGain();
        clickOsc.type = "square";
        clickOsc.frequency.setValueAtTime(2200, now + offset);
        clickOsc.frequency.exponentialRampToValueAtTime(420, now + offset + 0.012);
        clickGain.gain.setValueAtTime(0.18, now + offset);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.015);
        clickOsc.connect(clickGain);
        clickGain.connect(audioCtx.destination);
        clickOsc.start(now + offset);
        clickOsc.stop(now + offset + 0.018);
      });

      // 2. Two-pulse nuclear containment warning alarm ("WEE-OOH  WEE-OOH")
      [0.12, 0.98].forEach(startOffset => {
        const siren = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const sGain = audioCtx.createGain();

        siren.type = "sawtooth";
        siren.frequency.setValueAtTime(580, now + startOffset);
        siren.frequency.exponentialRampToValueAtTime(940, now + startOffset + 0.32);
        siren.frequency.exponentialRampToValueAtTime(540, now + startOffset + 0.72);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1800, now + startOffset);

        sGain.gain.setValueAtTime(0.001, now + startOffset);
        sGain.gain.linearRampToValueAtTime(0.16, now + startOffset + 0.06);
        sGain.gain.setValueAtTime(0.16, now + startOffset + 0.62);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + 0.76);

        siren.connect(filter);
        filter.connect(sGain);
        sGain.connect(audioCtx.destination);

        siren.start(now + startOffset);
        siren.stop(now + startOffset + 0.78);
      });
    } else if (type === "win_golf" || type === "golfwin") {
      // ⛳ BALL DROPPING INTO CUP + REALISTIC GALLERY HAND CLAPPING (Golf & Daily Golf)
      // 1. Hollow golf cup drop ("plunk-rattle")
      [330, 245].forEach((f, idx) => {
        const cupOsc = audioCtx.createOscillator();
        const cupGain = audioCtx.createGain();
        cupOsc.type = "sine";
        cupOsc.frequency.setValueAtTime(f, now + idx * 0.07);
        cupOsc.frequency.exponentialRampToValueAtTime(f * 0.62, now + idx * 0.07 + 0.075);
        cupGain.gain.setValueAtTime(0.18, now + idx * 0.07);
        cupGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.085);
        cupOsc.connect(cupGain);
        cupGain.connect(audioCtx.destination);
        cupOsc.start(now + idx * 0.07);
        cupOsc.stop(now + idx * 0.07 + 0.09);
      });

      // 2. Realistic multi-person hand clapping (slap transient + palm cavity resonance)
      const sr = audioCtx.sampleRate;
      const clapLen = Math.floor(sr * 0.14);
      const clapBuf = audioCtx.createBuffer(1, clapLen, sr);
      const clapData = clapBuf.getChannelData(0);
      for (let i = 0; i < clapLen; i++) {
        const t = i / sr;
        // Sharp initial palm-slap transient + quick decay + tiny secondary bounce
        const primary = Math.exp(-t * 58);
        const bounce = t > 0.014 ? 0.42 * Math.exp(-(t - 0.014) * 52) : 0;
        clapData[i] = (Math.random() * 2 - 1) * (primary + bounce);
      }

      // 24 overlapping claps from a polite golf gallery fading out naturally
      const clapStart = now + 0.24;
      const totalClaps = 24;
      for (let c = 0; c < totalClaps; c++) {
        // Staggered timing: builds quickly, steady polite rhythm, then trails off
        const progress = c / totalClaps;
        const offset = progress * 1.65 + (Math.sin(c * 19.7) * 0.025);
        const t0 = Math.max(clapStart, clapStart + offset);

        const src = audioCtx.createBufferSource();
        src.buffer = clapBuf;
        // Slight pitch/speed variation per pair of hands
        src.playbackRate.setValueAtTime(0.88 + (c % 5) * 0.06, t0);

        // Palm-cup resonance filter (~950Hz - 1450Hz)
        const palmFilter = audioCtx.createBiquadFilter();
        palmFilter.type = "bandpass";
        palmFilter.frequency.setValueAtTime(980 + (c % 4) * 140, t0);
        palmFilter.Q.setValueAtTime(1.8, t0);

        // High-frequency skin slap presence
        const slapFilter = audioCtx.createBiquadFilter();
        slapFilter.type = "highshelf";
        slapFilter.frequency.setValueAtTime(2400, t0);
        slapFilter.gain.setValueAtTime(4.5, t0);

        const gain = audioCtx.createGain();
        const crowdFade = progress < 0.15
          ? (0.4 + 0.6 * (progress / 0.15))
          : (progress > 0.65 ? Math.max(0.12, 1 - (progress - 0.65) / 0.35) : 1.0);
        gain.gain.setValueAtTime(0.28 * crowdFade, t0);

        src.connect(palmFilter);
        palmFilter.connect(slapFilter);
        slapFilter.connect(gain);
        gain.connect(audioCtx.destination);

        src.start(t0);
        src.stop(t0 + 0.14);
      }
    }
  } catch (e) {}
}

// Heatmap Month Navigation State
let heatmapViewYear = currentDate.getFullYear();
let heatmapViewMonth = currentDate.getMonth();
let activeGolfCourseIdx = 0;
let activeGolfHoleIdx = 0; // 0..17
let golfRoundStrokes = Array(18).fill(null);
let golfRoundPars = Array(18).fill(5);
let golfHolePar = 5;
const golfHoleCache = new Map();

// Mid-Round 18-Hole Golf Persistence
let golfRoundExpressions = Array(18).fill(null);
let savedGolfRounds = { activeCourseIdx: 0, courses: {} };
try {
  const parsedGolf = JSON.parse(localStorage.getItem("qu0xGolfInProgress") || '{"activeCourseIdx":0,"courses":{}}');
  if (parsedGolf && typeof parsedGolf === "object") {
    savedGolfRounds.activeCourseIdx = typeof parsedGolf.activeCourseIdx === "number" ? parsedGolf.activeCourseIdx : 0;
    savedGolfRounds.courses = (parsedGolf.courses && typeof parsedGolf.courses === "object") ? parsedGolf.courses : {};
  }
} catch (e) {
  savedGolfRounds = { activeCourseIdx: 0, courses: {} };
}

function getNextUnplayedGolfHole(fromIdx = activeGolfHoleIdx) {
  const after = golfRoundStrokes.findIndex((s, i) => i > fromIdx && s === null);
  if (after !== -1) return after;
  return golfRoundStrokes.findIndex(s => s === null);
}

function saveGolfRoundProgress() {
  const course = golfCourses[activeGolfCourseIdx];
  if (!course) return;
  const completedHoles = golfRoundStrokes.filter(s => s !== null).length;
  savedGolfRounds.activeCourseIdx = activeGolfCourseIdx;
  if (completedHoles > 0 && completedHoles < 18) {
    const nextUnplayed = getNextUnplayedGolfHole(activeGolfHoleIdx);
    savedGolfRounds.courses[course.id] = {
      activeHoleIdx: nextUnplayed !== -1 ? nextUnplayed : activeGolfHoleIdx,
      strokes: golfRoundStrokes.slice(),
      pars: golfRoundPars.slice(),
      expressions: golfRoundExpressions.slice(),
      scoredFlags: golfHoleScoredThisRound.slice(),
      updatedAt: Date.now()
    };
  } else {
    delete savedGolfRounds.courses[course.id];
  }
  localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
  updateGolfSaveBadge();
}

function clearSavedGolfCourseProgress(courseIdx) {
  const course = golfCourses[courseIdx];
  if (!course) return;
  delete savedGolfRounds.courses[course.id];
  localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
  updateGolfSaveBadge();
}

function updateGolfSaveBadge() {
  const row = document.getElementById("golfSaveStatusRow");
  const txt = document.getElementById("golfSaveStatusText");
  const resumeBtn = document.getElementById("golfResumeSavedBtn");
  if (!row || !txt) return;
  const completedHoles = golfRoundStrokes.filter(s => s !== null).length;
  if (completedHoles > 0 && completedHoles < 18) {
    row.classList.remove("hidden");
    const nextHole = getNextUnplayedGolfHole(-1);
    txt.innerText = `💾 Saved Round: ${completedHoles}/18 holes played`;
    if (resumeBtn) {
      if (nextHole !== -1 && nextHole !== activeGolfHoleIdx) {
        resumeBtn.innerText = `▶ Jump to Hole ${nextHole + 1}`;
        resumeBtn.dataset.targetHole = String(nextHole);
        resumeBtn.classList.remove("hidden");
      } else {
        resumeBtn.classList.add("hidden");
      }
    }
  } else {
    row.classList.add("hidden");
    if (resumeBtn) resumeBtn.classList.add("hidden");
  }
}

const colorBoxes = {
  "1": "🟥",
  "2": "⬜",
  "3": "🟦",
  "4": "🟨",
  "5": "🟩",
  "6": "⬛",
};

function expressionToShareable(expr) {
  return expr.replace(/\d/g, d => colorBoxes[d] || d);
}

function getDayIndex(date) {
  const start = new Date(2026, 11, 1); // Dec 1, 2026 local midnight
  const localMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((localMidnight - start) / 86400000);
  return Math.max(0, diff);
}

function getDateFromDayIndex(index) {
  const d = new Date(2026, 11, 1 + index);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

const celebrationEmojis = [
  '🎉','🎊','💥','✨','🔥','🌟','🎯','🏆','💫','🧨',
  '👏','🙌','👍','🤝','💪','🙏','👐','✌️','🤘','🤩',
  '🥳','😄','😁','😸','😺','😻','😹','😊','😃','😆',
  '💖','💙','💛','💜','🧡','💚','🖤','🤍','❤️‍🔥','❤️',
  '🌈','🌠','🌌','🔮','🕹️','🎮','🎲','🧩','🎼','🎹',
  '🥁','🎸','🚀','🛸','🏎️','🏁','💡','🧠','🎁','🎈'
];

function mulberry32(seed) {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const staticPuzzles = [
  { dice: [3, 2, 5, 1, 1], target: 82 },
  { dice: [6, 3, 2, 4, 3], target: 46 },
  { dice: [2, 6, 2, 5, 4], target: 93 },
  { dice: [1, 6, 6, 3, 3], target: 44 },
  { dice: [1, 5, 4, 3, 2], target: 76 },
  { dice: [4, 2, 6, 3, 5], target: 4 },
  { dice: [1, 6, 4, 4, 3], target: 4 },
  { dice: [6, 3, 1, 6, 1], target: 19 },
  { dice: [3, 1, 1, 3, 5], target: 73 },
  { dice: [3, 1, 3, 2, 6], target: 31 },
  { dice: [4, 5, 5, 3, 2], target: 52 },
];

// ==================== ELITE & CAMPAIGN MUTATOR POOL ====================
const mutatorPool = [
  { label: "🚫 No Multiplication (*)", blockedOps: ["*"], minTarget: 15, maxTarget: 95 },
  { label: "🚫 No Addition (+)", blockedOps: ["+"], minTarget: 15, maxTarget: 100 },
  { label: "🚫 No Subtraction (-)", blockedOps: ["-"], minTarget: 20, maxTarget: 115 },
  { label: "🚫 No Division (/)", blockedOps: ["/"], minTarget: 15, maxTarget: 110 },
  { label: "🚫 No Parentheses ( )", blockedOps: ["(", ")"], minTarget: 15, maxTarget: 105 },
  { label: "🚫 Pure Arithmetic (No ^ or !)", blockedOps: ["^", "!"], minTarget: 15, maxTarget: 100 },
  { label: "⚠️ Max 1 Addition (+)", maxOps: { "+": 1 }, minTarget: 20, maxTarget: 110 },
  { label: "⚠️ Max 1 Multiplication (*)", maxOps: { "*": 1 }, minTarget: 20, maxTarget: 105 },
  { label: "⚠️ Max 1 Subtraction (-)", maxOps: { "-": 1 }, minTarget: 20, maxTarget: 110 },
  { label: "⚠️ Max 1 Parentheses Pair", maxOps: { "(": 1, ")": 1 }, minTarget: 20, maxTarget: 115 },
  { label: "⭐ Must Use Exponent (^)", requiredOps: ["^"], minTarget: 25, maxTarget: 150 },
  { label: "⭐ Must Use Factorial (!)", requiredOps: ["!"], minTarget: 20, maxTarget: 140 },
  { label: "⭐ Must Use Division (/)", requiredOps: ["/"], minTarget: 10, maxTarget: 90 },
  { label: "🔥 Big Target (150–320)", minTarget: 150, maxTarget: 320 },
  { label: "🎲 4-Dice Tightrope", diceCount: 4, minTarget: 10, maxTarget: 75 },
  { label: "🎲 6-Dice Overload", diceCount: 6, minTarget: 60, maxTarget: 260 },
  { label: "⚡ Boss: No * & No Parentheses", blockedOps: ["*", "(", ")"], minTarget: 15, maxTarget: 85 },
  { label: "⚡ Boss: Must Use ^ & Max 1 +", requiredOps: ["^"], maxOps: { "+": 1 }, minTarget: 30, maxTarget: 150 },
  { label: "⚡ Boss: No + and No -", blockedOps: ["+", "-"], minTarget: 12, maxTarget: 120 },
  { label: "⚡ Boss: 4 Dice & Must Use !", diceCount: 4, requiredOps: ["!"], minTarget: 15, maxTarget: 110 }
];

// ==================== GOLF STROKE CALCULATOR & EXACT DP PAR SOLVER ====================
function getOpStrokeCost(op) {
  if (op === "+" || op === "-" || op === "(" || op === ")") return 1;
  if (op === "*" || op === "/") return 2;
  if (op === "^" || op === "!") return 3;
  return 0;
}

function getGolfScoreTier(strokes, par) {
  const diff = strokes - par;
  if (diff <= -3) return { key: "albatross", label: "🦢 Albatross", short: "🦢 Albatross (−3)", cls: "score-albatross" };
  if (diff === -2) return { key: "eagle", label: "🦅 Eagle", short: "🦅 Eagle (−2)", cls: "score-eagle" };
  if (diff === -1) return { key: "birdie", label: "🐦 Birdie", short: "🐦 Birdie (−1)", cls: "score-birdie" };
  if (diff === 0) return { key: "par", label: "⛳ Par", short: "⛳ Par (E)", cls: "score-par" };
  if (diff === 1) return { key: "bogey", label: "Bogey (+1)", short: "Bogey (+1)", cls: "score-bogey" };
  return { key: "over", label: `+${diff} Over Par`, short: `+${diff} Over Par`, cls: "score-bogey" };
}

function renderGolfTierStrip(containerId, par, currentStrokes) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const alb = Math.max(1, par - 3);
  const eag = Math.max(1, par - 2);
  const bir = Math.max(1, par - 1);

  let activeKey = "";
  if (currentStrokes > 0) {
    if (currentStrokes <= alb) activeKey = "albatross";
    else if (currentStrokes === eag) activeKey = "eagle";
    else if (currentStrokes === bir) activeKey = "birdie";
    else if (currentStrokes === par) activeKey = "par";
  }

  el.innerHTML = `
    <span class="tier-pill tier-albatross ${activeKey === "albatross" ? "active-pace" : ""}">🦢 Albatross: ≤${alb}</span>
    <span class="tier-pill tier-eagle ${activeKey === "eagle" ? "active-pace" : ""}">🦅 Eagle: ${eag}</span>
    <span class="tier-pill tier-birdie ${activeKey === "birdie" ? "active-pace" : ""}">🐦 Birdie: ${bir}</span>
    <span class="tier-pill tier-par ${activeKey === "par" ? "active-pace" : ""}">⛳ Par: ${par}</span>
  `;
}

function calculateGolfStrokes(expr) {
  const clean = expr.replace(/\s+/g, "");
  let strokes = 0;
  for (const ch of clean) {
    strokes += getOpStrokeCost(ch);
  }
  return strokes;
}

function computeExactGolfReachableMap(dice, blockedOps = [], minTarget = 1, maxTarget = 300) {
  const n = dice.length;
  const fullMask = (1 << n) - 1;
  const allowAdd = !blockedOps.includes("+");
  const allowSub = !blockedOps.includes("-");
  const allowMul = !blockedOps.includes("*");
  const allowDiv = !blockedOps.includes("/");
  const allowPow = !blockedOps.includes("^");
  const allowFact = !blockedOps.includes("!");
  const allowParens = !blockedOps.includes("(") && !blockedOps.includes(")");

  const dp = Array.from({ length: 1 << n }, () => new Map());

  function recordState(map, val, prec, cost) {
    if (!Number.isFinite(val) || Math.abs(val) > 5000) return;
    const rounded = Math.round(val);
    if (Math.abs(val - rounded) < 1e-9) {
      val = rounded;
    } else {
      // Only retain simple fractional intermediates needed for exact division/multiplication
      const scaled = val * 2520;
      if (Math.abs(scaled - Math.round(scaled)) > 1e-7) return;
      val = Number(val.toFixed(5));
    }

    let arr = map.get(val);
    if (!arr) {
      arr = [Infinity, Infinity, Infinity, Infinity, Infinity];
      map.set(val, arr);
    }
    if (cost < arr[prec]) arr[prec] = cost;

    if (allowParens && prec > 0 && cost + 2 < arr[0]) {
      arr[0] = cost + 2;
    }
    if (allowFact && cost <= 24 && (prec === 0 || prec === 1) && Number.isInteger(val) && val >= 3 && val <= 6) {
      const fVal = val === 3 ? 6 : (val === 4 ? 24 : (val === 5 ? 120 : 720));
      if (fVal !== val) {
        recordState(map, fVal, 1, cost + 3);
      }
      // Double factorial (!!) costs 6 strokes (two '!' at 3 strokes each); skip 3!! = 3 to avoid self-loop
      const dfVal = val === 3 ? 3 : (val === 4 ? 8 : (val === 5 ? 15 : 48));
      if (dfVal !== val) {
        recordState(map, dfVal, 1, cost + 6);
      }
    }
  }

  for (let i = 0; i < n; i++) {
    recordState(dp[1 << i], dice[i], 0, 0);
  }

  for (let mask = 1; mask <= fullMask; mask++) {
    const curMap = dp[mask];
    const isFinalMask = mask === fullMask;

    for (let s1 = (mask - 1) & mask; s1 > 0; s1 = (s1 - 1) & mask) {
      const s2 = mask ^ s1;
      const map1 = dp[s1];
      const map2 = dp[s2];
      if (map1.size === 0 || map2.size === 0) continue;

      for (const [v1, arr1] of map1.entries()) {
        const min1All = Math.min(arr1[0], arr1[1], arr1[2], arr1[3], arr1[4]);
        if (min1All === Infinity) continue;
        const min1Mul = Math.min(arr1[0], arr1[1], arr1[2], arr1[3]);
        const min1Pow = Math.min(arr1[0], arr1[1]);

        for (const [v2, arr2] of map2.entries()) {
          const min2All = Math.min(arr2[0], arr2[1], arr2[2], arr2[3], arr2[4]);
          if (min2All === Infinity) continue;
          const min2Mul = Math.min(arr2[0], arr2[1], arr2[2]);
          const min2Pow = min2Mul;

          if (allowAdd) {
            const res = v1 + v2;
            if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
              recordState(curMap, res, 4, min1All + min2All + 1);
            }
          }
          if (allowSub && min2Mul < Infinity) {
            const res = v1 - v2;
            if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
              recordState(curMap, res, 4, min1All + min2Mul + 1);
            }
          }
          if (allowMul && min1Mul < Infinity && min2Mul < Infinity) {
            const res = v1 * v2;
            if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
              recordState(curMap, res, 3, min1Mul + min2Mul + 2);
            }
          }
          if (allowDiv && Math.abs(v2) > 1e-9 && min1Mul < Infinity && min2Mul < Infinity) {
            const res = v1 / v2;
            if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
              recordState(curMap, res, 3, min1Mul + min2Mul + 2);
            }
          }
          if (allowPow && min1Pow < Infinity && min2Pow < Infinity) {
            if (Number.isInteger(v2) && v2 >= 0 && v2 <= 6 && Math.abs(v1) <= 10) {
              const res = Math.pow(v1, v2);
              if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
                recordState(curMap, res, 2, min1Pow + min2Pow + 3);
              }
            }
          }
        }
      }
    }
  }

  const finalMap = new Map();
  for (const [val, arr] of dp[fullMask].entries()) {
    if (Number.isInteger(val) && val >= minTarget && val <= maxTarget) {
      const best = Math.min(...arr);
      if (best < Infinity) finalMap.set(val, best);
    }
  }
  return finalMap;
}

// ==================== GUARANTEED-SOLVABLE PUZZLE ENGINE ====================
function hasNestedParentheses(expr) {
  let depth = 0;
  let maxDepth = 0;
  for (let i = 0; i < expr.length; i++) {
    if (expr[i] === "(") {
      depth++;
      if (depth > maxDepth) maxDepth = depth;
    } else if (expr[i] === ")") {
      depth--;
    }
  }
  return maxDepth >= 2;
}

function isValidAlternatingParitySequence(digits) {
  for (let i = 1; i < digits.length; i++) {
    if ((digits[i] % 2) === (digits[i - 1] % 2)) return false;
  }
  return true;
}

function canDiceFormAlternatingParity(dice) {
  const evens = dice.filter(d => d % 2 === 0).length;
  const odds = dice.length - evens;
  return Math.abs(evens - odds) <= 1;
}

function generateSolvablePuzzle(options = {}) {
  const {
    seed = null,
    diceCount = 5,
    minTarget = 1,
    maxTarget = 100,
    blockedOps = [],
    requiredOps = [],
    maxOps = {},
    diceOrderLocked = false,
    maxDistinctOps = null,
    mustRepeatOp = false,
    maxTotalOps = null,
    targetMultipleOf = null,
    requireNestedParens = false,
    alternateParityDice = false,
    allowFact = true,
    allowPow = true
  } = options;

  const rand = seed !== null ? mulberry32(seed) : Math.random;
  const binaryOps = ["+", "-", "*", "/"].filter(op => !blockedOps.includes(op));
  if (allowPow && !blockedOps.includes("^")) binaryOps.push("^");
  const canUseFact = allowFact && !blockedOps.includes("!");
  const canUseParens = !blockedOps.includes("(") && !blockedOps.includes(")");

  function findReachableTargets(dice) {
    const targetMap = new Map();
    const isTightRule = binaryOps.length <= 3 || maxTarget <= 15 || requiredOps.length >= 2 || Object.keys(maxOps).length >= 2 || typeof targetMultipleOf === "number";
    const attempts = diceCount >= 6 ? 3400 : (isTightRule ? 3200 : 950);
    const weightedOps = binaryOps.slice();
    if (maxTarget <= 15 && weightedOps.includes("/")) {
      weightedOps.push("/", "/");
    }

    for (let a = 0; a < attempts; a++) {
      let pool = dice.slice();
      if (alternateParityDice) {
        const evens = pool.filter(d => d % 2 === 0);
        const odds = pool.filter(d => d % 2 !== 0);
        for (let i = evens.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [evens[i], evens[j]] = [evens[j], evens[i]];
        }
        for (let i = odds.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [odds[i], odds[j]] = [odds[j], odds[i]];
        }
        const startEven = evens.length > odds.length ? true : (odds.length > evens.length ? false : rand() < 0.5);
        pool = [];
        let ei = 0, oi = 0;
        for (let k = 0; k < dice.length; k++) {
          const wantEven = (k % 2 === 0) ? startEven : !startEven;
          if (wantEven && ei < evens.length) pool.push(evens[ei++]);
          else if (!wantEven && oi < odds.length) pool.push(odds[oi++]);
        }
      } else if (!diceOrderLocked) {
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
      }

      function buildNode(nums) {
        if (nums.length === 1) {
          let val = nums[0];
          let str = String(val);
          if (canUseFact && (val === 3 || val === 4 || val === 5) && rand() < (val === 5 ? 0.14 : 0.24)) {
            str = `${val}!`;
          }
          return str;
        }
        const split = 1 + Math.floor(rand() * (nums.length - 1));
        const leftStr = buildNode(nums.slice(0, split));
        const rightStr = buildNode(nums.slice(split));
        const op = weightedOps[Math.floor(rand() * weightedOps.length)];
        const raw = `${leftStr}${op}${rightStr}`;
        if (canUseParens && nums.length < dice.length && rand() < (requireNestedParens ? 0.78 : 0.48)) {
          return `(${raw})`;
        }
        return raw;
      }

      let expr;
      if (!canUseParens && rand() < 0.65) {
        const parts = [];
        for (let idx = 0; idx < pool.length; idx++) {
          let val = pool[idx];
          let tok = String(val);
          if (canUseFact && (val === 3 || val === 4 || val === 5) && rand() < (val === 5 ? 0.14 : 0.24)) {
            tok = `${val}!`;
          }
          parts.push(tok);
          if (idx < pool.length - 1) {
            parts.push(weightedOps[Math.floor(rand() * weightedOps.length)]);
          }
        }
        expr = parts.join("");
      } else {
        expr = buildNode(pool);
      }

      if (requiredOps.some(req => !expr.includes(req))) continue;
      if (requireNestedParens && !hasNestedParentheses(expr)) continue;

      let violatesMax = false;
      for (const [op, limit] of Object.entries(maxOps)) {
        const count = expr.split(op).length - 1;
        if (count > limit) {
          violatesMax = true;
          break;
        }
      }
      if (violatesMax) continue;

      if (maxDistinctOps !== null || mustRepeatOp || maxTotalOps !== null) {
        const opStats = analyzeExpressionOps(expr);
        if (maxDistinctOps !== null && opStats.distinctOps.length > maxDistinctOps) continue;
        if (mustRepeatOp && !opStats.hasRepeatedOp) continue;
        if (maxTotalOps !== null && opStats.totalOps > maxTotalOps) continue;
      }

      // Reject chained/nested exponents (more than one '^') so generated targets stay human-solvable
      const powCount = (expr.match(/\^/g) || []).length;
      if (powCount > 1) continue;

      try {
        const res = evaluateExpressionSafe(expr);
        if (Number.isInteger(res) && res >= minTarget && res <= maxTarget && (targetMultipleOf === null || res % targetMultipleOf === 0)) {
          const cleanLen = expr.replace(/\s+/g, "").length;
          const prev = targetMap.get(res);
          if (!prev || cleanLen < prev.parLength) {
            targetMap.set(res, { expr, parLength: cleanLen });
          }
        }
      } catch (e) {}
    }
    return targetMap;
  }

  for (let rollAttempt = 0; rollAttempt < 120; rollAttempt++) {
    const rolledDice = Array.from({ length: diceCount }, () => Math.floor(rand() * 6) + 1);
    if (alternateParityDice && !canDiceFormAlternatingParity(rolledDice)) continue;
    const targetMap = findReachableTargets(rolledDice);
    if (targetMap.size > 0) {
      const entries = Array.from(targetMap.entries());
      const [chosenTarget, info] = entries[Math.floor(rand() * entries.length)];
      return {
        dice: rolledDice,
        target: chosenTarget,
        sampleExpr: info.expr,
        parLength: info.parLength
      };
    }
  }

  const safeMid = Math.max(minTarget, Math.min(maxTarget, Math.round((minTarget + maxTarget) / 2)));
  return {
    dice: [2, 3, 4, 5, 6, 1].slice(0, diceCount),
    target: safeMid,
    sampleExpr: "",
    parLength: diceCount + 3,
    isFallback: true
  };
}

// ==================== DAILY !x0uQ GENERATOR (TARGET 1-100) ====================
function buildDailyReversePuzzle(day) {
  const seed = (day + 1) * 73939 + 53;
  const diceCount = day % 3 === 0 ? 5 : 4;
  const puzzle = generateSolvablePuzzle({
    seed,
    diceCount,
    minTarget: 1,
    maxTarget: 100,
    allowFact: false
  });

  const rawChars = puzzle.sampleExpr.replace(/\s+/g, "").split("");
  const tokens = rawChars.map(ch => {
    if (/\d/.test(ch)) {
      return { type: "blank", kind: "die", userVal: null };
    }
    return { type: "fixed", val: ch };
  });

  return {
    target: puzzle.target,
    dicePool: [1, 2, 3, 4, 5, 6],
    tokens
  };
}

// ==================== 1,000-LEVEL PROCEDURAL CAMPAIGN CONFIG ====================
const worldNames = [
  "Foundations", "Operator Locks", "Resource Limits", "Exponent Peaks", "Factorial Forge",
  "Four-Die Valley", "Parentheses Maze", "High Altitude", "Division Canyons", "Six-Die Chaos",
  "Dual Constraints", "Minimalist Citadel", "Power Core", "Zero-Plus Desert", "No-Star Void",
  "Titan Numbers", "Tightrope Ridge", "Combo Crucible", "Grandmaster Ascent", "Qu0x! Infinity"
];

function getCampaignLevelConfig(levelIdx) {
  const worldIdx = Math.floor(levelIdx / LEVELS_PER_WORLD);
  const stageInWorld = (levelIdx % LEVELS_PER_WORLD) + 1;
  const worldName = worldNames[worldIdx] || `World ${worldIdx + 1}`;
  const isBoss = stageInWorld % 5 === 0;
  const difficultyFactor = levelIdx / TOTAL_CAMPAIGN_LEVELS;
  const rand = mulberry32((levelIdx + 1) * 7919);

  let rule;
  if (levelIdx < 5) {
    rule = { label: "🌱 Warmup: Standard Rules", minTarget: 5 + levelIdx * 4, maxTarget: 25 + levelIdx * 6 };
  } else if (levelIdx < 10) {
    rule = { label: "📘 Practice: Parentheses & Powers", minTarget: 30, maxTarget: 85 };
  } else {
    const poolIdx = Math.floor(rand() * mutatorPool.length);
    const base = mutatorPool[poolIdx];
    const scaleBoost = Math.floor(difficultyFactor * 140);
    rule = {
      ...base,
      minTarget: (base.minTarget || 15) + Math.floor(scaleBoost * 0.4),
      maxTarget: (base.maxTarget || 100) + scaleBoost
    };
  }

  return { levelIdx, worldIdx, worldName, stageInWorld, isBoss, rule };
}

function analyzeExpressionOps(expr) {
  const opMatches = (expr || "").match(/[+\-*/^!()]/g) || [];
  const counts = {};
  for (const ch of opMatches) {
    counts[ch] = (counts[ch] || 0) + 1;
  }
  const distinctOps = Object.keys(counts);
  const totalOps = opMatches.length;
  const hasRepeatedOp = Object.values(counts).some(c => c >= 2);
  return { counts, distinctOps, totalOps, hasRepeatedOp };
}

function hasCleanIntegerSolution(dice, targetVal, blockedOps = []) {
  const allowAdd = !blockedOps.includes("+");
  const allowSub = !blockedOps.includes("-");
  const allowMul = !blockedOps.includes("*");
  const allowDiv = !blockedOps.includes("/");
  const allowPow = !blockedOps.includes("^");
  const allowFact = !blockedOps.includes("!");
  const allowParens = !blockedOps.includes("(") && !blockedOps.includes(")");

  const seen = new Set();
  function search(arr) {
    if (arr.length === 1) {
      return arr[0] === targetVal;
    }
    const key = arr.slice().sort((a, b) => a - b).join(",");
    if (seen.has(key)) return false;
    seen.add(key);

    for (let i = 0; i < arr.length; i++) {
      for (let j = 0; j < arr.length; j++) {
        if (i === j) continue;
        const a = arr[i];
        const b = arr[j];
        const rest = [];
        for (let k = 0; k < arr.length; k++) {
          if (k !== i && k !== j) rest.push(arr[k]);
        }

        const nextVals = [];
        if (allowAdd) nextVals.push(a + b);
        if (allowSub) nextVals.push(a - b);
        if (allowMul) nextVals.push(a * b);
        if (allowDiv && b !== 0 && Number.isInteger(a / b)) nextVals.push(a / b);
        if (allowPow && Number.isInteger(b) && b >= 0 && b <= 4 && Math.abs(a) <= 12) {
          nextVals.push(Math.pow(a, b));
        }

        for (const nv of nextVals) {
          if (!Number.isFinite(nv) || Math.abs(nv) > 2000) continue;
          if (search([...rest, nv])) return true;
        }
      }
    }
    return false;
  }

  if (!allowParens) return true;
  if (search(dice)) return true;
  if (allowFact) {
    for (let i = 0; i < dice.length; i++) {
      if (dice[i] === 3 || dice[i] === 4) {
        const copy = dice.slice();
        copy[i] = dice[i] === 3 ? 6 : 24;
        if (search(copy)) return true;
      }
    }
  }
  return false;
}

// ==================== DEDICATED SOLVERS FOR GLACIER GORGE & SKELETON COVE ====================
function buildGlacierGorgeHole(course, holeIdx, usedTargets) {
  const holeSeed = course.seedBase + (holeIdx + 1) * 1999;
  const rand = mulberry32(holeSeed);
  const parOffset = typeof course.parOffset === "number" ? course.parOffset : 3;

  for (let attempt = 0; attempt < 80; attempt++) {
    const dice = Array.from({ length: 5 }, () => Math.floor(rand() * 6) + 1);
    const exactMap = computeExactGolfReachableMap(dice, ["-"], 1, 12);
    if (exactMap.size === 0) continue;

    const allTargets = Array.from(exactMap.keys());
    const freshTargets = allTargets.filter(t => !usedTargets.has(t));
    const pool = freshTargets.length > 0 ? freshTargets : allTargets;
    const chosenTarget = pool[Math.floor(rand() * pool.length)];
    const optimalStrokes = exactMap.get(chosenTarget);

    return {
      course,
      dice,
      target: chosenTarget,
      par: Math.max(course.diceCount, optimalStrokes + parOffset)
    };
  }

  const verifiedBank = [
    { dice: [2, 5, 2, 3, 5], target: 12, par: 9 },
    { dice: [6, 5, 4, 1, 1], target: 7, par: 9 },
    { dice: [3, 3, 4, 3, 2], target: 4, par: 9 },
    { dice: [2, 6, 6, 3, 2], target: 1, par: 9 },
    { dice: [2, 5, 5, 6, 1], target: 11, par: 9 },
    { dice: [3, 6, 4, 6, 5], target: 2, par: 9 },
    { dice: [4, 4, 2, 6, 2], target: 5, par: 9 },
    { dice: [6, 3, 2, 5, 1], target: 8, par: 9 },
    { dice: [6, 6, 3, 2, 1], target: 3, par: 9 },
    { dice: [5, 4, 3, 2, 1], target: 6, par: 9 },
    { dice: [6, 4, 4, 2, 1], target: 9, par: 9 },
    { dice: [6, 5, 4, 3, 2], target: 10, par: 9 }
  ];
  const pick = verifiedBank[holeIdx % verifiedBank.length];
  return {
    course,
    dice: pick.dice.slice(),
    target: pick.target,
    par: pick.par
  };
}

function solveSkeletonCoveReachable(dice, minT, maxT) {
  // Exhaustive permutation + operator-chain PEMDAS solver for { '-', '/', '^' } with optional single-die '!'
  const reachable = new Map(); // target -> minStrokes
  const opsList = ["-", "/", "^"];

  function getPermutations(arr) {
    const results = [];
    const seen = new Set();
    function permute(cur, rem) {
      if (rem.length === 0) {
        const k = cur.join(",");
        if (!seen.has(k)) {
          seen.add(k);
          results.push(cur);
        }
        return;
      }
      for (let i = 0; i < rem.length; i++) {
        permute([...cur, rem[i]], [...rem.slice(0, i), ...rem.slice(i + 1)]);
      }
    }
    permute([], arr);
    return results;
  }

  function evalChain(vals, ops) {
    // Stage 1: '^' (right-to-left or left-to-right; only allow <= 1 exponent per chain for clean solutions)
    const n1 = [vals[0]];
    const o1 = [];
    let powCount = 0;
    for (let i = 0; i < ops.length; i++) {
      if (ops[i] === "^") {
        powCount++;
        if (powCount > 1) return null;
        const base = n1[n1.length - 1];
        const exp = vals[i + 1];
        if (!Number.isInteger(exp) || exp < 0 || exp > 6 || Math.abs(base) > 12) return null;
        n1[n1.length - 1] = Math.pow(base, exp);
      } else {
        n1.push(vals[i + 1]);
        o1.push(ops[i]);
      }
    }
    // Stage 2: '/'
    const n2 = [n1[0]];
    const o2 = [];
    for (let i = 0; i < o1.length; i++) {
      if (o1[i] === "/") {
        if (Math.abs(n1[i + 1]) < 1e-9) return null;
        n2[n2.length - 1] = n2[n2.length - 1] / n1[i + 1];
      } else {
        n2.push(n1[i + 1]);
        o2.push(o1[i]);
      }
    }
    // Stage 3: '-'
    let res = n2[0];
    for (let i = 0; i < o2.length; i++) {
      res = res - n2[i + 1];
    }
    if (!Number.isFinite(res)) return null;
    const rounded = Math.round(res);
    if (Math.abs(res - rounded) < 1e-9 && rounded >= minT && rounded <= maxT) {
      return rounded;
    }
    return null;
  }

  const perms = getPermutations(dice);
  for (const p of perms) {
    const variants = [{ vals: p, extraStrokes: 0 }];
    for (let idx = 0; idx < p.length; idx++) {
      if (p[idx] === 3 || p[idx] === 4 || p[idx] === 5) {
        const copy = p.slice();
        copy[idx] = p[idx] === 3 ? 6 : (p[idx] === 4 ? 24 : 120);
        variants.push({ vals: copy, extraStrokes: 3 });
      }
    }

    for (const v of variants) {
      for (let a = 0; a < 3; a++) {
        for (let b = 0; b < 3; b++) {
          for (let c = 0; c < 3; c++) {
            for (let d = 0; d < 3; d++) {
              const ops = [opsList[a], opsList[b], opsList[c], opsList[d]];
              const val = evalChain(v.vals, ops);
              if (val !== null) {
                const strokes =
                  v.extraStrokes +
                  getOpStrokeCost(ops[0]) +
                  getOpStrokeCost(ops[1]) +
                  getOpStrokeCost(ops[2]) +
                  getOpStrokeCost(ops[3]);
                const prev = reachable.get(val);
                if (prev === undefined || strokes < prev) {
                  reachable.set(val, strokes);
                }
              }
            }
          }
        }
      }
    }
  }
  return reachable;
}

function buildSkeletonCoveHole(course, holeIdx, usedTargets) {
  const holeSeed = course.seedBase + (holeIdx + 1) * 1999;
  const rand = mulberry32(holeSeed);
  const parOffset = typeof course.parOffset === "number" ? course.parOffset : 3;

  for (let attempt = 0; attempt < 45; attempt++) {
    const dice = Array.from({ length: 5 }, () => Math.floor(rand() * 6) + 1);
    const reachable = solveSkeletonCoveReachable(dice, course.minTarget, course.maxTarget);
    if (reachable.size === 0) continue;

    const allTargets = Array.from(reachable.keys());
    const freshTargets = allTargets.filter(t => !usedTargets.has(t));
    const pool = freshTargets.length > 0 ? freshTargets : allTargets;
    const chosenTarget = pool[Math.floor(rand() * pool.length)];
    const optimalStrokes = reachable.get(chosenTarget);

    return {
      course,
      dice,
      target: chosenTarget,
      par: Math.max(course.diceCount, optimalStrokes + parOffset)
    };
  }

  return {
    course,
    dice: [3, 2, 2, 2, 2],
    target: 34,
    par: 10
  };
}

// ==================== GOLF COURSE HOLE GENERATOR (WITH EXACT DP PAR & COURSE RULES) ====================
function getGolfHolePuzzle(courseIdx, holeIdx) {
  const cacheKey = `${courseIdx}-${holeIdx}`;
  if (golfHoleCache.has(cacheKey)) return golfHoleCache.get(cacheKey);

  const course = golfCourses[courseIdx];
  const parOffset = typeof course.parOffset === "number" ? course.parOffset : 3;
  const reqOps = course.requiredOps || [];
  const maxOps = course.maxOps || {};
  const hasExtraConstraints =
    reqOps.length > 0 ||
    Object.keys(maxOps).length > 0 ||
    Boolean(course.diceOrderLocked) ||
    typeof course.maxDistinctOps === "number" ||
    Boolean(course.mustRepeatOp) ||
    typeof course.maxTotalOps === "number" ||
    typeof course.targetMultipleOf === "number" ||
    Boolean(course.requireNestedParens) ||
    Boolean(course.alternateParityDice);

  // Avoid repeating targets already generated on the same 18-hole course
  const usedTargets = new Set();
  for (let h = 0; h < 18; h++) {
    if (h !== holeIdx && golfHoleCache.has(`${courseIdx}-${h}`)) {
      usedTargets.add(golfHoleCache.get(`${courseIdx}-${h}`).target);
    }
  }

  if (course.id === "gorge") {
    const result = buildGlacierGorgeHole(course, holeIdx, usedTargets);
    golfHoleCache.set(cacheKey, result);
    return result;
  }
  if (course.id === "skeleton") {
    const result = buildSkeletonCoveHole(course, holeIdx, usedTargets);
    golfHoleCache.set(cacheKey, result);
    return result;
  }

  const holeSeed = course.seedBase + (holeIdx + 1) * 1999;
  const rand = mulberry32(holeSeed);

  for (let attempt = 0; attempt < 32; attempt++) {
    const puz = generateSolvablePuzzle({
      seed: holeSeed + attempt * 7919,
      diceCount: course.diceCount,
      minTarget: course.minTarget,
      maxTarget: course.maxTarget,
      blockedOps: course.blockedOps || [],
      requiredOps: reqOps,
      maxOps: maxOps,
      diceOrderLocked: Boolean(course.diceOrderLocked),
      maxDistinctOps: typeof course.maxDistinctOps === "number" ? course.maxDistinctOps : null,
      mustRepeatOp: Boolean(course.mustRepeatOp),
      maxTotalOps: typeof course.maxTotalOps === "number" ? course.maxTotalOps : null,
      targetMultipleOf: typeof course.targetMultipleOf === "number" ? course.targetMultipleOf : null,
      requireNestedParens: Boolean(course.requireNestedParens),
      alternateParityDice: Boolean(course.alternateParityDice)
    });
    if (puz && puz.dice && puz.target !== undefined && !puz.isFallback) {
      if (usedTargets.has(puz.target) && attempt < 26) continue;
      const needsCleanCheck = (course.blockedOps || []).length > 0 && !reqOps.includes("!") && course.diceCount <= 5;
      if (needsCleanCheck && attempt < 28 && !hasCleanIntegerSolution(puz.dice, puz.target, course.blockedOps || [])) {
        continue;
      }
      let computedPar = null;
      if (!hasExtraConstraints && course.diceCount <= 5) {
        const exactMap = computeExactGolfReachableMap(
          puz.dice,
          course.blockedOps || [],
          puz.target,
          puz.target
        );
        if (exactMap.has(puz.target)) {
          computedPar = exactMap.get(puz.target) + parOffset;
        }
      }
      if (computedPar === null) {
        const sampleStrokes = puz.sampleExpr ? calculateGolfStrokes(puz.sampleExpr) : (course.diceCount + 2);
        computedPar = Math.max(course.diceCount, sampleStrokes + Math.max(1, parOffset - 1));
      }
      const result = {
        course,
        dice: puz.dice,
        target: puz.target,
        par: computedPar
      };
      golfHoleCache.set(cacheKey, result);
      return result;
    }
  }

  // Verified constraint-safe fallback (respects blockedOps, requiredOps, maxOps, and target range!)
  const emergencyPuz = generateSolvablePuzzle({
    seed: holeSeed + 99991,
    diceCount: course.diceCount,
    minTarget: course.minTarget,
    maxTarget: course.maxTarget,
    blockedOps: course.blockedOps || [],
    requiredOps: reqOps,
    maxOps: maxOps,
    diceOrderLocked: Boolean(course.diceOrderLocked),
    maxDistinctOps: typeof course.maxDistinctOps === "number" ? course.maxDistinctOps : null,
    mustRepeatOp: Boolean(course.mustRepeatOp),
    maxTotalOps: typeof course.maxTotalOps === "number" ? course.maxTotalOps : null,
    targetMultipleOf: typeof course.targetMultipleOf === "number" ? course.targetMultipleOf : null,
    requireNestedParens: Boolean(course.requireNestedParens),
    alternateParityDice: Boolean(course.alternateParityDice)
  });
  const fallback = {
    course,
    dice: emergencyPuz.dice,
    target: emergencyPuz.target,
    par: Math.max(course.diceCount, calculateGolfStrokes(emergencyPuz.sampleExpr || "") + parOffset)
  };
  golfHoleCache.set(cacheKey, fallback);
  return fallback;
}

function initGolfCourseRound(courseIdx, forceReset = false) {
  if (!localStorage.getItem("qu0xGolfSchemaV38")) {
    if (savedGolfRounds && savedGolfRounds.courses) {
      delete savedGolfRounds.courses.gorge;
      delete savedGolfRounds.courses.fjord;
      localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
    }
    localStorage.setItem("qu0xGolfSchemaV38", "1");
  }
  if (typeof courseIdx !== "number" || courseIdx < 0 || courseIdx >= golfCourses.length) {
    courseIdx = 0;
  }
  activeGolfCourseIdx = courseIdx;
  const course = golfCourses[courseIdx];
  const saved = !forceReset && course ? savedGolfRounds.courses[course.id] : null;
  const hasRealProgress = saved && Array.isArray(saved.strokes) && saved.strokes.length === 18 && saved.strokes.some(s => s !== null);

  if (hasRealProgress) {
    activeGolfHoleIdx = (typeof saved.activeHoleIdx === "number" && saved.activeHoleIdx >= 0 && saved.activeHoleIdx < 18)
      ? saved.activeHoleIdx
      : 0;
    golfRoundStrokes = saved.strokes.slice();
    golfRoundPars = Array.isArray(saved.pars) && saved.pars.length === 18 ? saved.pars.slice() : Array(18).fill(null);
    golfRoundExpressions = Array.isArray(saved.expressions) && saved.expressions.length === 18
      ? saved.expressions.slice()
      : Array(18).fill(null);
    golfHoleScoredThisRound = Array.isArray(saved.scoredFlags) && saved.scoredFlags.length === 18
      ? saved.scoredFlags.slice()
      : saved.strokes.map(s => s !== null);
  } else {
    activeGolfHoleIdx = 0;
    golfRoundStrokes = Array(18).fill(null);
    golfRoundPars = Array(18).fill(null);
    golfRoundExpressions = Array(18).fill(null);
    golfHoleScoredThisRound = Array(18).fill(false);
    if (course) delete savedGolfRounds.courses[course.id];
  }

  savedGolfRounds.activeCourseIdx = activeGolfCourseIdx;
  localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
  updateGolfSaveBadge();

  const toast = document.getElementById("golfHoleToast");
  if (toast) toast.classList.add("hidden");
}

// ==================== SANDBOX BOARD GENERATOR ====================
let pendingSharedSandbox = null;

function encodeSandboxShareURL() {
  const params = new URLSearchParams();
  params.set("sb", "1");
  params.set("d", diceValues.join(","));
  params.set("t", String(target));
  const blocked = (activeConstraints && activeConstraints.blockedOps) ? activeConstraints.blockedOps.join("") : "";
  if (blocked) params.set("b", blocked);
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

function parseSharedSandboxFromURL() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("sb") !== "1") return null;
    const rawDice = (params.get("d") || "").split(",").map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 6);
    const rawTarget = Number(params.get("t"));
    if (rawDice.length < 2 || rawDice.length > 8 || !Number.isInteger(rawTarget) || rawTarget < 1) return null;
    const blockedStr = params.get("b") || "";
    const blockedOps = blockedStr.split("").filter(ch => ["+", "-", "*", "/", "^", "!", "(", ")"].includes(ch));
    return { dice: rawDice, target: rawTarget, blockedOps };
  } catch (e) {
    return null;
  }
}

function generateSandboxBoard() {
  if (pendingSharedSandbox) {
    const shared = pendingSharedSandbox;
    pendingSharedSandbox = null;
    requiredDiceCount = shared.dice.length;
    activeConstraints = { blockedOps: shared.blockedOps, requiredOps: [], maxOps: {} };
    diceValues = shared.dice.slice();
    target = shared.target;

    const sbDiceSel = document.getElementById("sbDiceCount");
    if (sbDiceSel && ["3", "4", "5", "6"].includes(String(requiredDiceCount))) {
      sbDiceSel.value = String(requiredDiceCount);
    }
    document.querySelectorAll(".sb-op-chk input").forEach(chk => {
      chk.checked = !shared.blockedOps.includes(chk.value);
    });
    document.getElementById("sbDiceInfo").innerText = `Shared Challenge (${requiredDiceCount} Dice • Target ${target})`;
    return;
  }

  const diceCount = Number(document.getElementById("sbDiceCount").value) || 5;
  let minT = Math.max(1, Number(document.getElementById("sbMinTarget").value) || 1);
  let maxT = Math.max(minT + 1, Number(document.getElementById("sbMaxTarget").value) || 100);

  const allOps = ["+", "-", "*", "/", "^", "!", "("];
  const checkedOps = Array.from(document.querySelectorAll(".sb-op-chk input:checked")).map(el => el.value);
  let blockedOps = allOps.filter(op => !checkedOps.includes(op));
  if (blockedOps.includes("(")) blockedOps.push(")");

  if (!checkedOps.some(op => ["+", "-", "*", "/", "^"].includes(op))) {
    blockedOps = blockedOps.filter(op => op !== "+");
    const plusBox = document.querySelector('.sb-op-chk input[value="+"]');
    if (plusBox) plusBox.checked = true;
  }

  const puzzle = generateSolvablePuzzle({
    diceCount,
    minTarget: minT,
    maxTarget: maxT,
    blockedOps
  });

  requiredDiceCount = diceCount;
  activeConstraints = { blockedOps, requiredOps: [], maxOps: {} };
  diceValues = puzzle.dice;
  target = puzzle.target;
  document.getElementById("sbDiceInfo").innerText = `${diceCount} Dice (Target ${minT}–${maxT})`;
}

// ==================== PUZZLE LOADING BY MODE ====================

// ==================== SCALES OF BALANCE, CHAOS TWINS & CROSS-QU0X! ENGINES ====================
let lockedScalesDays = JSON.parse(localStorage.getItem("qu0xLockedScalesDays") || "{}");
let lockedTwinsDays = JSON.parse(localStorage.getItem("qu0xLockedTwinsDays") || "{}");
let crossClears = JSON.parse(localStorage.getItem("qu0xCrossClears") || "{}");

let twinsTargetA = 0;
let twinsTargetB = 0;

const CROSS_TOTAL_LEVELS = 1000;
const CROSS_LEVELS_PER_WORLD = 50;
let currentCrossIdx = 0;
let crossPuzzleData = null;
let crossGridSlots = Array(9).fill(null);
let crossSelectedDieIdx = -1;

function getHighestUnlockedCrossIdx() {
  for (let i = 0; i < CROSS_TOTAL_LEVELS; i++) {
    if (!crossClears[i]) return i;
  }
  return 0;
}

function buildDailyScalesPuzzle(day) {
  const rand = mulberry32((day + 1) * 8191 + 777);
  for (let attempt = 0; attempt < 80; attempt++) {
    const dice = Array.from({ length: 6 }, () => Math.floor(rand() * 6) + 1);
    const left3 = dice.slice(0, 3);
    const right3 = dice.slice(3, 6);
    const ops = ["+", "-", "*"];
    let found = false;
    for (const op1 of ops) {
      for (const op2 of ops) {
        const lVal = evaluateExpressionSafe(`${left3[0]}${op1}${left3[1]}${op2}${left3[2]}`);
        if (!Number.isInteger(lVal) || lVal < 1) continue;
        for (const op3 of ops) {
          for (const op4 of ops) {
            const rVal = evaluateExpressionSafe(`${right3[0]}${op3}${right3[1]}${op4}${right3[2]}`);
            if (lVal === rVal) {
              found = true;
              break;
            }
          }
          if (found) break;
        }
        if (found) break;
      }
      if (found) break;
    }
    if (found) {
      for (let i = dice.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [dice[i], dice[j]] = [dice[j], dice[i]];
      }
      return { dice };
    }
  }
  return { dice: [2, 3, 4, 1, 5, 6] };
}

function evaluateScalesExpression(rawExpr) {
  const parts = rawExpr.split("=");
  if (parts.length !== 2) return null;
  const leftStr = parts[0].trim();
  const rightStr = parts[1].trim();
  if (!leftStr || !rightStr) return null;
  try {
    const lVal = evaluateExpressionSafe(leftStr);
    const rVal = evaluateExpressionSafe(rightStr);
    if (!Number.isInteger(lVal) || !Number.isInteger(rVal)) return null;
    return { left: lVal, right: rVal, balanced: lVal === rVal };
  } catch (e) {
    return null;
  }
}

function buildDailyTwinsPuzzle(day) {
  const rand = mulberry32((day + 1) * 9973 + 555);
  const swapOps = ["+", "-", "*", "/"];
  for (let attempt = 0; attempt < 120; attempt++) {
    const dice = Array.from({ length: 4 }, () => Math.floor(rand() * 6) + 1);
    const opList = [
      swapOps[Math.floor(rand() * swapOps.length)],
      swapOps[Math.floor(rand() * swapOps.length)],
      swapOps[Math.floor(rand() * swapOps.length)]
    ];
    const useParens = rand() < 0.5;
    const makeExpr = (opsArr) => useParens
      ? `(${dice[0]}${opsArr[0]}${dice[1]})${opsArr[1]}${dice[2]}${opsArr[2]}${dice[3]}`
      : `${dice[0]}${opsArr[0]}${dice[1]}${opsArr[1]}${dice[2]}${opsArr[2]}${dice[3]}`;
    try {
      const valA = evaluateExpressionSafe(makeExpr(opList));
      if (!Number.isInteger(valA) || valA < 1 || valA > 180) continue;
      const swapPos = Math.floor(rand() * 3);
      for (const altOp of swapOps) {
        if (altOp === opList[swapPos]) continue;
        const altList = opList.slice();
        altList[swapPos] = altOp;
        const valB = evaluateExpressionSafe(makeExpr(altList));
        if (Number.isInteger(valB) && valB >= 1 && valB <= 180 && valB !== valA) {
          const shuffled = dice.slice();
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          return { dice: shuffled, targetA: valA, targetB: valB };
        }
      }
    } catch (e) {}
  }
  return { dice: [2, 3, 4, 5], targetA: 14, targetB: 26 };
}

function getTwinsOpPositions(expr) {
  const positions = [];
  for (let i = 0; i < expr.length; i++) {
    if (["+", "-", "*", "/", "^"].includes(expr[i])) {
      positions.push({ idx: i, char: expr[i] });
    }
  }
  return positions;
}

function updateTwinsPreview() {
  if (currentMode !== "twins") return;
  const rawExpr = expressionBox.innerText;
  const opPositions = getTwinsOpPositions(rawExpr);
  const idxSel = document.getElementById("twinsSwapIdxSelect");
  const opSel = document.getElementById("twinsSwapOpSelect");
  const previewEl = document.getElementById("twinsEvalPreview");
  if (!idxSel || !opSel || !previewEl) return;

  const prevVal = idxSel.value;
  idxSel.innerHTML = "";
  if (opPositions.length === 0) {
    const opt = document.createElement("option");
    opt.value = "-1";
    opt.text = "No ops yet";
    idxSel.appendChild(opt);
  } else {
    opPositions.forEach((p, k) => {
      const opt = document.createElement("option");
      opt.value = String(p.idx);
      opt.text = `#${k + 1} (${p.char})`;
      idxSel.appendChild(opt);
    });
    if ([...idxSel.options].some(o => o.value === prevVal)) {
      idxSel.value = prevVal;
    }
  }

  let valA = null;
  let valB = null;
  try {
    const a = evaluateExpressionSafe(rawExpr);
    if (Number.isFinite(a)) valA = Number.isInteger(a) ? a : Number(a.toFixed(3));
  } catch (e) {}

  const chosenPos = Number(idxSel.value);
  const newOp = opSel.value;
  if (chosenPos >= 0 && chosenPos < rawExpr.length) {
    const mutatedExpr = rawExpr.slice(0, chosenPos) + newOp + rawExpr.slice(chosenPos + 1);
    try {
      const b = evaluateExpressionSafe(mutatedExpr);
      if (Number.isFinite(b)) valB = Number.isInteger(b) ? b : Number(b.toFixed(3));
    } catch (e) {}
  }

  const aTxt = valA !== null ? `${valA}${valA === twinsTargetA ? "✅" : ""}` : "?";
  const bTxt = valB !== null ? `${valB}${valB === twinsTargetB ? "✅" : ""}` : "?";
  previewEl.innerText = `A: ${aTxt} | B: ${bTxt}`;
}

function buildCrossLevelPuzzle(levelIdx) {
  const rand = mulberry32((levelIdx + 1) * 14983 + 9001);
  const worldIdx = Math.floor(levelIdx / CROSS_LEVELS_PER_WORLD);
  const allowMul = worldIdx >= 2;
  const opPool = allowMul ? ["+", "-", "*"] : ["+", "-"];

  const grid = Array.from({ length: 9 }, () => Math.floor(rand() * 6) + 1);
  const rowOps = Array.from({ length: 3 }, () => [
    opPool[Math.floor(rand() * opPool.length)],
    opPool[Math.floor(rand() * opPool.length)]
  ]);
  const colOps = Array.from({ length: 3 }, () => [
    opPool[Math.floor(rand() * opPool.length)],
    opPool[Math.floor(rand() * opPool.length)]
  ]);

  const rowTargets = [0, 1, 2].map(r =>
    evaluateExpressionSafe(`${grid[r * 3]}${rowOps[r][0]}${grid[r * 3 + 1]}${rowOps[r][1]}${grid[r * 3 + 2]}`)
  );
  const colTargets = [0, 1, 2].map(c =>
    evaluateExpressionSafe(`${grid[c]}${colOps[c][0]}${grid[c + 3]}${colOps[c][1]}${grid[c + 6]}`)
  );

  const poolDice = grid.slice();
  for (let i = poolDice.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [poolDice[i], poolDice[j]] = [poolDice[j], poolDice[i]];
  }

  return { poolDice, rowOps, colOps, rowTargets, colTargets };
}

function evalCrossLine(vals, ops) {
  if (vals.some(v => v === null || v === undefined)) return null;
  try {
    return evaluateExpressionSafe(`${vals[0]}${ops[0]}${vals[1]}${ops[1]}${vals[2]}`);
  } catch (e) {
    return null;
  }
}

function renderCrossGridUI() {
  if (currentMode !== "cross" || !crossPuzzleData) return;
  const worldIdx = Math.floor(currentCrossIdx / CROSS_LEVELS_PER_WORLD);
  document.getElementById("crossWorldBadge").innerText = `Grid World ${worldIdx + 1} • ${worldIdx >= 2 ? "Add, Sub & Multiply" : "Add & Subtract"}`;
  document.getElementById("crossStageTitle").innerText = `Cross-Qu0x! Level ${currentCrossIdx + 1} / ${CROSS_TOTAL_LEVELS}`;
  document.getElementById("crossSolvedStatusBadge").innerText = crossClears[currentCrossIdx] ? "⭐ Cleared" : "Unsolved";

  const clearedCount = Object.keys(crossClears).length;
  document.getElementById("crossCompletionRatio").innerText = `${clearedCount} / ${CROSS_TOTAL_LEVELS}`;
  document.getElementById("crossCurrentLevelStatus").innerText = crossClears[currentCrossIdx] ? "⭐ Cleared" : "Unsolved";

  const board = document.getElementById("crossGridBoard");
  if (!board) return;
  board.innerHTML = "";

  const rowCurrents = [0, 1, 2].map(r =>
    evalCrossLine(
      [crossGridSlots[r * 3], crossGridSlots[r * 3 + 1], crossGridSlots[r * 3 + 2]].map(di => di !== null ? diceValues[di] : null),
      crossPuzzleData.rowOps[r]
    )
  );
  const colCurrents = [0, 1, 2].map(c =>
    evalCrossLine(
      [crossGridSlots[c], crossGridSlots[c + 3], crossGridSlots[c + 6]].map(di => di !== null ? diceValues[di] : null),
      crossPuzzleData.colOps[c]
    )
  );

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const slotIdx = r * 3 + c;
      const cell = document.createElement("div");
      const placedDieIdx = crossGridSlots[slotIdx];
      cell.className = "cross-cell" + (placedDieIdx !== null ? " filled" : "");
      cell.innerText = placedDieIdx !== null ? diceValues[placedDieIdx] : "";
      cell.title = placedDieIdx !== null ? "Click to remove die from cell" : "Click to place selected die";
      cell.onclick = () => {
        if (placedDieIdx !== null) {
          playSoundFX("back");
          crossGridSlots[slotIdx] = null;
          usedDice = crossGridSlots.filter(x => x !== null);
          renderDice();
          usedDice.forEach(di => {
            const el = diceContainer.querySelector(`.die[data-index="${di}"]`);
            if (el) el.classList.add("faded");
          });
          renderCrossGridUI();
          return;
        }
        let dieToPlace = crossSelectedDieIdx;
        if (dieToPlace === -1 || usedDice.includes(dieToPlace)) {
          dieToPlace = diceValues.findIndex((_, i) => !usedDice.includes(i));
        }
        if (dieToPlace === -1) return;
        playSoundFX("die");
        crossGridSlots[slotIdx] = dieToPlace;
        crossSelectedDieIdx = -1;
        usedDice = crossGridSlots.filter(x => x !== null);
        renderDice();
        usedDice.forEach(di => {
          const el = diceContainer.querySelector(`.die[data-index="${di}"]`);
          if (el) el.classList.add("faded");
        });
        renderCrossGridUI();
        checkCrossGridWin();
      };
      board.appendChild(cell);

      if (c < 2) {
        const opSpan = document.createElement("div");
        opSpan.className = "cross-op-badge";
        opSpan.innerText = crossPuzzleData.rowOps[r][c];
        board.appendChild(opSpan);
      }
    }

    const eqSpan = document.createElement("div");
    eqSpan.className = "cross-eq-badge";
    eqSpan.innerText = "=";
    board.appendChild(eqSpan);

    const rTarget = crossPuzzleData.rowTargets[r];
    const rCur = rowCurrents[r];
    const rSolved = rCur !== null && rCur === rTarget;
    const rPill = document.createElement("div");
    rPill.className = "cross-target-pill" + (rSolved ? " solved" : "");
    rPill.innerText = rCur !== null ? `${rCur} / ${rTarget}` : `🎯 ${rTarget}`;
    board.appendChild(rPill);

    if (r < 2) {
      for (let c = 0; c < 3; c++) {
        const colOp = document.createElement("div");
        colOp.className = "cross-op-badge";
        colOp.innerText = crossPuzzleData.colOps[c][r];
        board.appendChild(colOp);
        if (c < 2) board.appendChild(document.createElement("div"));
      }
      board.appendChild(document.createElement("div"));
      board.appendChild(document.createElement("div"));
    }
  }

  for (let c = 0; c < 3; c++) {
    const eqDown = document.createElement("div");
    eqDown.className = "cross-eq-badge";
    eqDown.innerText = "‖";
    board.appendChild(eqDown);
    if (c < 2) board.appendChild(document.createElement("div"));
  }
  board.appendChild(document.createElement("div"));
  board.appendChild(document.createElement("div"));

  for (let c = 0; c < 3; c++) {
    const cTarget = crossPuzzleData.colTargets[c];
    const cCur = colCurrents[c];
    const cSolved = cCur !== null && cCur === cTarget;
    const cPill = document.createElement("div");
    cPill.className = "cross-target-pill" + (cSolved ? " solved" : "");
    cPill.innerText = cCur !== null ? `${cCur} / ${cTarget}` : `🎯 ${cTarget}`;
    board.appendChild(cPill);
    if (c < 2) board.appendChild(document.createElement("div"));
  }
  board.appendChild(document.createElement("div"));
  board.appendChild(document.createElement("div"));
}

function checkCrossGridWin() {
  if (!crossPuzzleData || crossGridSlots.some(x => x === null)) return;
  for (let r = 0; r < 3; r++) {
    const val = evalCrossLine(
      [crossGridSlots[r * 3], crossGridSlots[r * 3 + 1], crossGridSlots[r * 3 + 2]].map(di => diceValues[di]),
      crossPuzzleData.rowOps[r]
    );
    if (val !== crossPuzzleData.rowTargets[r]) return;
  }
  for (let c = 0; c < 3; c++) {
    const val = evalCrossLine(
      [crossGridSlots[c], crossGridSlots[c + 3], crossGridSlots[c + 6]].map(di => diceValues[di]),
      crossPuzzleData.colOps[c]
    );
    if (val !== crossPuzzleData.colTargets[c]) return;
  }
  crossClears[currentCrossIdx] = true;
  localStorage.setItem("qu0xCrossClears", JSON.stringify(crossClears));
  animateQu0x(currentCrossIdx + 5555);
  renderCrossGridUI();
  if (currentCrossIdx < CROSS_TOTAL_LEVELS - 1) {
    setTimeout(() => {
      currentCrossIdx++;
      renderGame(0);
    }, 1200);
  } else {
    alert("🏆 LEGENDARY! You cleared all 1,000 Cross-Qu0x! levels!");
  }
}

function generatePuzzle(day) {
  activeConstraints = null;
  requiredDiceCount = 5;
  currentStarThreshold = 9;
  reverseTokens = [];
  activeSlotIdx = -1;

  if (currentMode === "daily") {
    if (day < 11) {
      diceValues = staticPuzzles[day].dice.slice();
      target = staticPuzzles[day].target;
    } else {
      const rand = mulberry32(day + 1);
      diceValues = Array.from({ length: 5 }, () => Math.floor(rand() * 6) + 1);
      target = Math.floor(rand() * 100) + 1;
    }
  } else if (currentMode === "reverse") {
    const rev = buildDailyReversePuzzle(day);
    target = rev.target;
    diceValues = rev.dicePool;
    reverseTokens = rev.tokens;
    activeSlotIdx = reverseTokens.findIndex(t => t.type === "blank");
  } else if (currentMode === "elite") {
    const eliteSeed = (day + 1) * 104729 + 31337;
    const rand = mulberry32(eliteSeed);

    const eliteRestrictionPool = [
      { label: "🚫 No *", blockedOps: ["*"], minTarget: 35, maxTarget: 180 },
      { label: "🚫 No +", blockedOps: ["+"], minTarget: 35, maxTarget: 190 },
      { label: "🚫 No −", blockedOps: ["-"], minTarget: 40, maxTarget: 210 },
      { label: "🚫 No /", blockedOps: ["/"], minTarget: 40, maxTarget: 200 },
      { label: "🚫 No ( )", blockedOps: ["(", ")"], minTarget: 35, maxTarget: 185 },
      { label: "🚫 No ^ or !", blockedOps: ["^", "!"], minTarget: 30, maxTarget: 160 },
      { label: "⚠️ Max 1 +", maxOps: { "+": 1 }, minTarget: 45, maxTarget: 210 },
      { label: "⚠️ Max 1 *", maxOps: { "*": 1 }, minTarget: 45, maxTarget: 195 },
      { label: "⚠️ Max 1 −", maxOps: { "-": 1 }, minTarget: 45, maxTarget: 205 },
      { label: "⚠️ Max 1 ( )", maxOps: { "(": 1, ")": 1 }, minTarget: 45, maxTarget: 210 },
      { label: "⭐ Must Use ^", requiredOps: ["^"], minTarget: 60, maxTarget: 260 },
      { label: "⭐ Must Use !", requiredOps: ["!"], minTarget: 50, maxTarget: 240 },
      { label: "⭐ Must Use /", requiredOps: ["/"], minTarget: 25, maxTarget: 160 },
      { label: "🔥 High Target", minTarget: 160, maxTarget: 360 }
    ];

    function areMutatorsCompatible(m1, m2) {
      const b1 = m1.blockedOps || [];
      const b2 = m2.blockedOps || [];
      const r1 = m1.requiredOps || [];
      const r2 = m2.requiredOps || [];
      const x1 = Object.keys(m1.maxOps || {});
      const x2 = Object.keys(m2.maxOps || {});
      if (r1.some(op => b2.includes(op)) || r2.some(op => b1.includes(op))) return false;
      if (x1.some(op => b2.includes(op)) || x2.some(op => b1.includes(op))) return false;
      const allBlocked = new Set([...b1, ...b2]);
      if (allBlocked.has("+") && allBlocked.has("-") && allBlocked.has("*")) return false;
      return true;
    }

    const idx1 = Math.floor(rand() * eliteRestrictionPool.length);
    let idx2 = Math.floor(rand() * eliteRestrictionPool.length);
    let attempts = 0;
    while ((idx2 === idx1 || !areMutatorsCompatible(eliteRestrictionPool[idx1], eliteRestrictionPool[idx2])) && attempts < 25) {
      idx2 = Math.floor(rand() * eliteRestrictionPool.length);
      attempts++;
    }

    const m1 = eliteRestrictionPool[idx1];
    const m2 = eliteRestrictionPool[idx2];
    const chosenMutators = idx1 !== idx2 && areMutatorsCompatible(m1, m2) ? [m1, m2] : [m1];

    // 35% chance for a 3rd restriction (e.g., 4-dice or 6-dice pressure or a 3rd compatible rule)
    if (rand() < 0.35) {
      const idx3 = Math.floor(rand() * eliteRestrictionPool.length);
      const m3 = eliteRestrictionPool[idx3];
      if (!chosenMutators.includes(m3) && chosenMutators.every(cm => areMutatorsCompatible(cm, m3))) {
        chosenMutators.push(m3);
      }
    }

    const mergedBlocked = Array.from(new Set(chosenMutators.flatMap(m => m.blockedOps || [])));
    const mergedRequired = Array.from(new Set(chosenMutators.flatMap(m => m.requiredOps || [])));
    const mergedMax = {};
    chosenMutators.forEach(m => {
      if (m.maxOps) {
        for (const [op, lim] of Object.entries(m.maxOps)) {
          mergedMax[op] = mergedMax[op] !== undefined ? Math.min(mergedMax[op], lim) : lim;
        }
      }
    });

    requiredDiceCount = day % 4 === 0 ? 4 : 5;
    let minT = Math.max(...chosenMutators.map(m => m.minTarget || 35));
    let maxT = Math.max(minT + 40, ...chosenMutators.map(m => m.maxTarget || 180));
    if (requiredDiceCount === 4) {
      minT = Math.min(minT, 65);
      maxT = Math.min(maxT, 120);
    }

    activeConstraints = {
      blockedOps: mergedBlocked,
      requiredOps: mergedRequired,
      maxOps: mergedMax
    };

    let puzzle = generateSolvablePuzzle({
      seed: eliteSeed + 7,
      diceCount: requiredDiceCount,
      minTarget: minT,
      maxTarget: maxT,
      blockedOps: activeConstraints.blockedOps,
      requiredOps: activeConstraints.requiredOps,
      maxOps: activeConstraints.maxOps
    });
    if (puzzle.isFallback && requiredDiceCount === 4) {
      // Relax target range so 4-die Mutator always finds a genuinely solvable 4-die board
      puzzle = generateSolvablePuzzle({
        seed: eliteSeed + 991,
        diceCount: 4,
        minTarget: 12,
        maxTarget: 95,
        blockedOps: activeConstraints.blockedOps,
        requiredOps: activeConstraints.requiredOps,
        maxOps: activeConstraints.maxOps
      });
    }
    diceValues = puzzle.dice.slice(0, requiredDiceCount);
    requiredDiceCount = diceValues.length;
    target = puzzle.target;
    const diceTag = requiredDiceCount === 4 ? " • 🎲 4-Dice" : "";
    document.getElementById("eliteRuleBadge").innerText =
      chosenMutators.map(m => m.label).join("  +  ") + diceTag;
  } else if (currentMode === "dailygolf") {
    let cached = dailyGolfCache.get(day);
    if (!cached) {
      const dgSeed = (day + 1) * 58921 + 17;
      const rand = mulberry32(dgSeed);

      const dgSchedule = [
        { diceCount: 5, ops: [], label: "All Ops Unlocked", minT: 15, maxT: 110 },
        { diceCount: 5, ops: ["(", ")"], label: "🚫 No ( )", minT: 15, maxT: 100 },
        { diceCount: 5, ops: ["^"], label: "🚫 No ^", minT: 15, maxT: 95 },
        { diceCount: 5, ops: ["!"], label: "🚫 No !", minT: 15, maxT: 105 },
        { diceCount: 4, ops: [], label: "4-Die Sprint • All Ops", minT: 10, maxT: 72 },
        { diceCount: 5, ops: ["*"], label: "🚫 No *", minT: 12, maxT: 85 },
        { diceCount: 5, ops: ["/"], label: "🚫 No /", minT: 15, maxT: 110 }
      ];
      const pickedRule = dgSchedule[day % dgSchedule.length];
      const dgDiceCount = pickedRule.diceCount;
      const blockedOps = pickedRule.ops.slice();

      // Scratch-built, zero-recursion solvable board builder for Daily Golf
      const puz = generateSolvablePuzzle({
        seed: dgSeed + 313,
        diceCount: dgDiceCount,
        minTarget: pickedRule.minT,
        maxTarget: pickedRule.maxT,
        blockedOps
      });

      let chosenDice = puz.dice.slice();
      let chosenTarget = puz.target;
      let sampleStrokes = puz.sampleExpr ? calculateGolfStrokes(puz.sampleExpr) : (dgDiceCount + 3);

      // Compute exact optimal strokes safely (now guarded against 3!! recursion)
      let optStrokes = sampleStrokes;
      try {
        const exactMap = computeExactGolfReachableMap(chosenDice, blockedOps, chosenTarget, chosenTarget);
        if (exactMap.has(chosenTarget)) {
          optStrokes = exactMap.get(chosenTarget);
        }
      } catch (e) {
        optStrokes = sampleStrokes;
      }

      cached = {
        diceCount: chosenDice.length,
        blockedOps,
        ruleLabel: pickedRule.label,
        dice: chosenDice,
        target: chosenTarget,
        par: Math.max(chosenDice.length, optStrokes + 3)
      };
      dailyGolfCache.set(day, cached);
    }

    requiredDiceCount = cached.dice.length;
    activeConstraints = { blockedOps: cached.blockedOps.slice(), requiredOps: [], maxOps: {} };
    diceValues = cached.dice.slice();
    target = cached.target;
    dailyGolfPar = cached.par;
    document.getElementById("dailyGolfParBadge").innerText = `⛳ Par: ${dailyGolfPar}`;
    document.getElementById("dailyGolfStrokeBadge").innerText = `Current: 0 strokes`;
    const dgRuleEl = document.getElementById("dailyGolfRuleBadge");
    if (dgRuleEl) {
      dgRuleEl.innerText = `🎲 ${diceValues.length} Dice • ${cached.ruleLabel}`;
    }
    renderGolfTierStrip("dailyGolfTierStrip", dailyGolfPar, 0);
  } else if (currentMode === "timed") {
    const puzzle = generateSolvablePuzzle({ minTarget: 1, maxTarget: 100 });
    diceValues = puzzle.dice;
    target = puzzle.target;
  } else if (currentMode === "campaign") {
    const cfg = getCampaignLevelConfig(currentCampaignIdx);
    const rule = cfg.rule;
    requiredDiceCount = rule.diceCount || 5;
    activeConstraints = {
      blockedOps: rule.blockedOps || [],
      requiredOps: rule.requiredOps || [],
      maxOps: rule.maxOps || {}
    };
    const puzzle = generateSolvablePuzzle({
      seed: (currentCampaignIdx + 1) * 48611,
      diceCount: requiredDiceCount,
      minTarget: rule.minTarget,
      maxTarget: rule.maxTarget,
      blockedOps: activeConstraints.blockedOps,
      requiredOps: activeConstraints.requiredOps,
      maxOps: activeConstraints.maxOps
    });
    diceValues = puzzle.dice.slice(0, requiredDiceCount);
    requiredDiceCount = diceValues.length;
    target = puzzle.target;
    currentStarThreshold = puzzle.parLength;
  } else if (currentMode === "golf") {
    const holeData = getGolfHolePuzzle(activeGolfCourseIdx, activeGolfHoleIdx);
    requiredDiceCount = holeData.course.diceCount;
    activeConstraints = {
      blockedOps: holeData.course.blockedOps || [],
      requiredOps: holeData.course.requiredOps || [],
      maxOps: holeData.course.maxOps || {},
      diceOrderLocked: Boolean(holeData.course.diceOrderLocked),
      maxDistinctOps: typeof holeData.course.maxDistinctOps === "number" ? holeData.course.maxDistinctOps : null,
      mustRepeatOp: Boolean(holeData.course.mustRepeatOp),
      maxTotalOps: typeof holeData.course.maxTotalOps === "number" ? holeData.course.maxTotalOps : null,
      requireNestedParens: Boolean(holeData.course.requireNestedParens),
      alternateParityDice: Boolean(holeData.course.alternateParityDice)
    };
    diceValues = holeData.dice;
    target = holeData.target;
    golfHolePar = holeData.par;
    golfRoundPars[activeGolfHoleIdx] = golfHolePar;
  } else if (currentMode === "scales") {
    const sc = buildDailyScalesPuzzle(day);
    diceValues = sc.dice;
    target = 0;
    requiredDiceCount = 6;
  } else if (currentMode === "twins") {
    const tw = buildDailyTwinsPuzzle(day);
    diceValues = tw.dice;
    twinsTargetA = tw.targetA;
    twinsTargetB = tw.targetB;
    target = tw.targetA;
    requiredDiceCount = 4;
  } else if (currentMode === "cross") {
    crossPuzzleData = buildCrossLevelPuzzle(currentCrossIdx);
    diceValues = crossPuzzleData.poolDice.slice();
    crossGridSlots = Array(9).fill(null);
    crossSelectedDieIdx = -1;
    target = 0;
    requiredDiceCount = 9;
  } else if (currentMode === "sandbox") {
    generateSandboxBoard();
  }
}

// ==================== DICE RENDERING ====================
function isCurrentPuzzleLocked() {
  if (currentMode === "daily") return lockedDays[currentDay]?.score === 0;
  if (currentMode === "reverse") return lockedReverseDays[currentDay]?.score === 0;
  if (currentMode === "elite") return lockedEliteDays[currentDay]?.score === 0;
  if (currentMode === "scales") return lockedScalesDays[currentDay]?.score === 0;
  if (currentMode === "twins") return lockedTwinsDays[currentDay]?.score === 0;
  // Daily Golf remains unlocked so players can retry for a better stroke tier!
  return false;
}

function renderDice() {
  diceContainer.innerHTML = "";
  usedDice = [];
  const locked = isCurrentPuzzleLocked();

  if (locked) {
    diceValues.forEach((val, idx) => {
      const die = document.createElement("div");
      die.className = "die faded";
      die.dataset.index = idx;
      die.innerText = val;
      styleDie(die, val);
      diceContainer.appendChild(die);
    });
    return;
  }

  if ((currentMode === "daily" || currentMode === "elite") && !diceRolledOnce) {
    const dieFaces = [1, 2, 3, 4, 5, 6];
    const flickerMax = 10;
    let flickerCount = 0;

    diceValues.forEach((val, idx) => {
      const die = document.createElement("div");
      die.className = "die";
      die.dataset.index = idx;
      diceContainer.appendChild(die);
      die.addEventListener("click", () => handleDieClick(idx, die));
    });

    const flickerInterval = setInterval(() => {
      flickerCount++;
      const diceDivs = diceContainer.querySelectorAll(".die");
      diceDivs.forEach((die) => {
        if (flickerCount < flickerMax) {
          const randomVal = dieFaces[Math.floor(Math.random() * dieFaces.length)];
          die.innerText = randomVal;
          styleDie(die, randomVal);
        } else {
          die.innerText = diceValues[die.dataset.index];
          styleDie(die, diceValues[die.dataset.index]);
        }
      });

      if (flickerCount >= flickerMax) {
        clearInterval(flickerInterval);
        diceRolledOnce = true;
      }
    }, 85);
  } else {
    diceValues.forEach((val, idx) => {
      const die = document.createElement("div");
      die.className = "die";
      die.dataset.index = idx;
      die.innerText = val;
      styleDie(die, val);
      die.addEventListener("click", () => handleDieClick(idx, die));
      diceContainer.appendChild(die);
    });
  }
}

function updateDiceOrderLockUI() {
  const diceEls = diceContainer.querySelectorAll(".die");
  const isOrderLocked = Boolean(activeConstraints && activeConstraints.diceOrderLocked && !isCurrentPuzzleLocked());
  const isParityLocked = Boolean(activeConstraints && activeConstraints.alternateParityDice && !isCurrentPuzzleLocked());
  const hasPrev = usedDice.length > 0;
  const lastParity = hasPrev ? (diceValues[usedDice[usedDice.length - 1]] % 2) : null;

  diceEls.forEach((die, idx) => {
    die.classList.remove("die-order-next", "die-order-wait");
    if (usedDice.includes(idx)) return;
    if (isOrderLocked) {
      if (idx === usedDice.length) {
        die.classList.add("die-order-next");
      } else {
        die.classList.add("die-order-wait");
      }
    } else if (isParityLocked) {
      if (!hasPrev || (diceValues[idx] % 2) !== lastParity) {
        die.classList.add("die-order-next");
      } else {
        die.classList.add("die-order-wait");
      }
    }
  });
}

function styleDie(die, val) {
  const styles = {
    1: { bg: "red", fg: "white" },
    2: { bg: "white", fg: "black" },
    3: { bg: "blue", fg: "white" },
    4: { bg: "yellow", fg: "black" },
    5: { bg: "green", fg: "white" },
    6: { bg: "black", fg: "yellow" }
  };
  const style = styles[val];
  die.style.backgroundColor = style.bg;
  die.style.color = style.fg;
}

// ==================== SLOT-BASED EXPRESSION RENDERING (!x0uQ) ====================
function isSlotMode() {
  return currentMode === "reverse";
}

function formatPrettyOperator(op) {
  if (op === "*") return "×";
  if (op === "/") return "÷";
  if (op === "-") return "−";
  return op;
}

function renderSlotExpressionBox() {
  expressionBox.innerHTML = "";
  expressionBox.classList.add("reverse-formula-flow");

  reverseTokens.forEach((tok, idx) => {
    if (tok.type === "fixed") {
      const span = document.createElement("span");
      const isParen = tok.val === "(" || tok.val === ")";
      span.className = isParen ? "fixed-token paren-token" : "fixed-token op-token";
      span.innerText = formatPrettyOperator(tok.val);
      expressionBox.appendChild(span);
    } else {
      const slot = document.createElement("span");
      slot.className = "blank-slot";
      if (idx === activeSlotIdx) slot.classList.add("active-slot");
      if (tok.userVal !== null) {
        slot.classList.add("filled-slot");
        slot.innerText = tok.userVal;
        styleDie(slot, Number(tok.userVal));
      } else {
        slot.innerText = "?";
        slot.title = "Click to select this slot, then click a die (1–6)";
      }
      slot.onclick = () => {
        if (isCurrentPuzzleLocked()) return;
        activeSlotIdx = idx;
        renderSlotExpressionBox();
      };
      expressionBox.appendChild(slot);
    }
  });
}

function buildStringFromSlotTokens() {
  return reverseTokens.map(t => (t.type === "fixed" ? t.val : (t.userVal !== null ? t.userVal : "?"))).join("");
}

function advanceToNextBlankSlot() {
  for (let i = activeSlotIdx + 1; i < reverseTokens.length; i++) {
    if (reverseTokens[i].type === "blank" && reverseTokens[i].userVal === null) {
      activeSlotIdx = i;
      return;
    }
  }
  for (let i = 0; i < reverseTokens.length; i++) {
    if (reverseTokens[i].type === "blank" && reverseTokens[i].userVal === null) {
      activeSlotIdx = i;
      return;
    }
  }
  for (let i = activeSlotIdx + 1; i < reverseTokens.length; i++) {
    if (reverseTokens[i].type === "blank") {
      activeSlotIdx = i;
      return;
    }
  }
}

function fillActiveSlot(val) {
  if (activeSlotIdx < 0 || activeSlotIdx >= reverseTokens.length || reverseTokens[activeSlotIdx].type !== "blank") {
    activeSlotIdx = reverseTokens.findIndex(t => t.type === "blank");
  }
  if (activeSlotIdx === -1) return;

  reverseTokens[activeSlotIdx].userVal = String(val);
  advanceToNextBlankSlot();
  renderSlotExpressionBox();
  evaluateExpression();
}

// ==================== DIE & OPERATOR INPUT HANDLERS ====================
function handleDieClick(idx, dieElement) {
  if (isCurrentPuzzleLocked()) return;
  if (currentMode === "timed" && !timedActive) {
    startTimedRun();
  }

  if (currentMode === "cross") {
    if (usedDice.includes(idx)) return;
    playSoundFX("die");
    crossSelectedDieIdx = (crossSelectedDieIdx === idx) ? -1 : idx;
    document.querySelectorAll("#diceContainer .die").forEach((el, i) => {
      el.classList.toggle("cross-selected", i === crossSelectedDieIdx);
    });
    return;
  }

  if (currentMode === "reverse") {
    playSoundFX("die");
    fillActiveSlot(diceValues[idx]);
    return;
  }

  // Fix #5: Clicking an already-used (faded) die removes its last occurrence from the expression!
  if (usedDice.includes(idx)) {
    if (activeConstraints && activeConstraints.diceOrderLocked) return;
    const digitChar = diceValues[idx].toString();
    const expr = expressionBox.innerText;
    const lastPos = expr.lastIndexOf(digitChar);
    if (lastPos !== -1) {
      playSoundFX("back");
      const updated = (expr.slice(0, lastPos) + expr.slice(lastPos + 1)).replace(/\s{2,}/g, " ").trim();
      expressionBox.innerText = updated;
      usedDice = usedDice.filter(i => i !== idx);
      dieElement.classList.remove("faded");
      evaluateExpression();
      updateConstraintButtonStates();
      updateDiceOrderLockUI();
    }
    return;
  }

  if (!usedDice.includes(idx)) {
    if (activeConstraints && activeConstraints.diceOrderLocked) {
      const expectedIdx = usedDice.length;
      if (idx !== expectedIdx) {
        return;
      }
    }
    if (activeConstraints && activeConstraints.alternateParityDice && usedDice.length > 0) {
      const lastVal = diceValues[usedDice[usedDice.length - 1]];
      if ((diceValues[idx] % 2) === (lastVal % 2)) {
        return;
      }
    }
    playSoundFX("die");
    usedDice.push(idx);
    dieElement.classList.add("faded");
    addToExpression(diceValues[idx].toString());
    updateDiceOrderLockUI();
  }
}

function addToExpression(char) {
  if (isCurrentPuzzleLocked()) return;
  if (currentMode === "timed" && !timedActive) {
    startTimedRun();
  }

  if (isSlotMode()) return;

  if (activeConstraints) {
    if (activeConstraints.blockedOps && activeConstraints.blockedOps.includes(char)) return;
    if (activeConstraints.maxOps && char in activeConstraints.maxOps) {
      const currentCount = expressionBox.innerText.split(char).length - 1;
      if (currentCount >= activeConstraints.maxOps[char]) return;
    }
    const isOpChar = ["+", "-", "*", "/", "^", "!", "(", ")"].includes(char);
    if (isOpChar) {
      const opStats = analyzeExpressionOps(expressionBox.innerText);
      if (typeof activeConstraints.maxTotalOps === "number" && opStats.totalOps >= activeConstraints.maxTotalOps) {
        return;
      }
      if (
        typeof activeConstraints.maxDistinctOps === "number" &&
        !opStats.distinctOps.includes(char) &&
        opStats.distinctOps.length >= activeConstraints.maxDistinctOps
      ) {
        return;
      }
    }
  }

  const expr = expressionBox.innerText;
  const lastChar = expr.slice(-1);
  const isDigit = c => /\d/.test(c);

  if (isDigit(char)) {
    if (isDigit(lastChar)) {
      expressionBox.innerText += " " + char;
    } else {
      expressionBox.innerText += char;
    }
  } else {
    playSoundFX("op");
    expressionBox.innerText += char;
  }

  evaluateExpression();
  updateConstraintButtonStates();
  updateDiceOrderLockUI();
}

// ==================== MATH FACTORIALS & SAFE EVALUATOR ====================
function multiFactorial(n, step) {
  if (n < 0 || !Number.isInteger(n) || step < 1) throw "Invalid factorial";
  if (n > 12) throw "Factorial too large";
  if (n === 0 || n === 1) return 1;
  let product = 1;
  for (let i = n; i > 1; i -= step) {
    product *= i;
    if (!Number.isFinite(product)) throw "Factorial overflow";
  }
  return product;
}

function evaluateExpressionSafe(expr) {
  expr = expr.replace(/\s+/g, '');
  const tokenPattern = /(\d+|\^|\+|\-|\*|\/|\(|\)|!+)/g;
  const rawTokens = expr.match(tokenPattern);
  if (!rawTokens) throw "Invalid expression";
  if (rawTokens.some(t => /^\d{2,}$/.test(t))) throw "Cannot concatenate dice digits";

  // Insert implicit multiplication tokens for e.g. `2(3+4)`, `(2+3)(4+5)`, `(2+3)4`, `3!2`, `3!(2+1)`
  const tokens = [];
  for (let i = 0; i < rawTokens.length; i++) {
    const cur = rawTokens[i];
    tokens.push(cur);
    const next = rawTokens[i + 1];
    if (!next) continue;
    const curEndsValue = /^\d$/.test(cur) || cur === ')' || /^!+$/.test(cur);
    const nextStartsValue = /^\d$/.test(next) || next === '(';
    if (curEndsValue && nextStartsValue) {
      tokens.push('*');
    }
  }

  let pos = 0;
  function peek() { return tokens[pos]; }
  function expect(t) {
    if (tokens[pos] === t) pos++;
    else throw `Expected ${t} but found ${tokens[pos]}`;
  }

  function parseExpression() {
    let value = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = tokens[pos++];
      let right = parseTerm();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }

  function parseTerm() {
    let value = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const op = tokens[pos++];
      let right = parseUnary();
      if (op === '*') value *= right;
      else {
        if (right === 0) throw "Division by zero";
        value /= right;
      }
    }
    return value;
  }

  function parseUnary() {
    if (peek() === '+') {
      pos++;
      return parseUnary();
    }
    if (peek() === '-') {
      pos++;
      return -parseUnary();
    }
    return parsePower();
  }

  function parsePower() {
    let base = parsePostfix();
    if (peek() === '^') {
      pos++;
      // Right-associative exponentiation: 2^3^2 === 2^(3^2) === 512
      const exponent = parseUnary();
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parsePostfix() {
    let value = parsePrimary();
    while (peek() && /^!+$/.test(peek())) {
      const factToken = tokens[pos++];
      const n = value;
      if (!Number.isInteger(n) || n < 0) throw "Invalid factorial argument";
      value = multiFactorial(n, factToken.length);
    }
    return value;
  }

  function parsePrimary() {
    const current = peek();
    if (!current) throw "Unexpected end of expression";
    if (current === '(') {
      pos++;
      const val = parseExpression();
      expect(')');
      return val;
    }
    if (/^\d$/.test(current)) {
      pos++;
      return Number(current);
    }
    throw `Unexpected token: ${current}`;
  }

  const result = parseExpression();
  if (pos !== tokens.length) throw "Unexpected input after expression end";
  return result;
}

function evaluateExpression() {
  const expr = isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText.trim();
  const juiceBar = document.getElementById("juiceMeter");

  if (currentMode === "golf") {
    const strokes = calculateGolfStrokes(expr);
    const pace = strokes > 0 ? ` (${getGolfScoreTier(strokes, golfHolePar).label} pace)` : "";
    document.getElementById("golfStrokeBadge").innerText = `Current: ${strokes} strokes${pace}`;
    renderGolfTierStrip("golfTierStrip", golfHolePar, strokes);
  } else if (currentMode === "dailygolf") {
    const strokes = calculateGolfStrokes(expr);
    const pace = strokes > 0 ? ` (${getGolfScoreTier(strokes, dailyGolfPar).label} pace)` : "";
    document.getElementById("dailyGolfStrokeBadge").innerText = `Current: ${strokes} strokes${pace}`;
    renderGolfTierStrip("dailyGolfTierStrip", dailyGolfPar, strokes);
  }

  if (currentMode === "twins") {
    updateTwinsPreview();
  }

  if (currentMode === "scales") {
    const scEval = evaluateScalesExpression(expr);
    if (!scEval) {
      evaluationBox.innerText = "? = ?";
    } else {
      evaluationBox.innerText = `${scEval.left} = ${scEval.right}${scEval.balanced ? " ✅" : ""}`;
    }
    return;
  }

  if (expr.length === 0 || expr.includes("?")) {
    evaluationBox.innerText = "?";
    return;
  }

  try {
    const result = evaluateExpressionSafe(expr);
    evaluationBox.innerText = Number.isFinite(result)
      ? (Number.isInteger(result) ? result : Number(result.toFixed(4)))
      : "?";

    if (!isNaN(result) && typeof target === "number") {
      const score = Math.abs(Number(result) - target);
      const proximity = 1 - (score / Math.max(target, 1));
      const fill = Math.round(100 * Math.max(0, proximity));
      juiceBar.style.width = fill + "%";
      lastValidJuiceFill = fill;

      if (currentMode === "daily") {
        juiceLevels[currentDay] = fill;
        localStorage.setItem("QjuiceLevels", JSON.stringify(juiceLevels));
      }
    } else {
      juiceBar.style.width = lastValidJuiceFill + "%";
    }
  } catch (e) {
    evaluationBox.innerText = "?";
    juiceBar.style.width = lastValidJuiceFill + "%";
  }
}

// ==================== BUTTON GRID & KEYBOARD SUPPORT ====================
function handleBackspace() {
  if (isCurrentPuzzleLocked()) return;
  playSoundFX("back");

  if (isSlotMode()) {
    if (activeSlotIdx >= 0 && reverseTokens[activeSlotIdx]?.type === "blank" && reverseTokens[activeSlotIdx].userVal !== null) {
      reverseTokens[activeSlotIdx].userVal = null;
    } else {
      for (let i = reverseTokens.length - 1; i >= 0; i--) {
        if (reverseTokens[i].type === "blank" && reverseTokens[i].userVal !== null) {
          reverseTokens[i].userVal = null;
          activeSlotIdx = i;
          break;
        }
      }
    }
    renderSlotExpressionBox();
    evaluateExpression();
    return;
  }

  let expr = expressionBox.innerText.trimEnd();
  if (expr.length === 0) return;
  const removed = expr[expr.length - 1];
  if (/\d/.test(removed)) {
    const idx = usedDice.findLast(i => diceValues[i].toString() === removed);
    if (idx !== undefined) {
      usedDice = usedDice.filter(i => i !== idx);
      const dieEl = document.querySelector(`.die[data-index="${idx}"]`);
      if (dieEl) dieEl.classList.remove("faded");
    }
  }
  expressionBox.innerText = expr.slice(0, -1).trimEnd();
  evaluateExpression();
  updateConstraintButtonStates();
  updateDiceOrderLockUI();
}

function handleClear() {
  if (isCurrentPuzzleLocked()) return;
  playSoundFX("back");

  if (isSlotMode()) {
    reverseTokens.forEach(t => {
      if (t.type === "blank") t.userVal = null;
    });
    activeSlotIdx = reverseTokens.findIndex(t => t.type === "blank");
    renderSlotExpressionBox();
    evaluateExpression();
    return;
  }

  expressionBox.innerText = "";
  usedDice = [];
  renderDice();
  document.getElementById("juiceMeter").style.width = "0%";
  lastValidJuiceFill = 0;
  evaluateExpression();
  updateConstraintButtonStates();
  updateDiceOrderLockUI();
}

function buildButtons() {
  const ops = ["+", "-", "*", "/", "^", "!", "(", ")", "=", "Back", "Clear"];
  buttonGrid.innerHTML = "";

  ops.forEach(op => {
    const btn = document.createElement("button");
    btn.dataset.op = op;
    btn.innerText = op;
    btn.onclick = () => {
      if (isCurrentPuzzleLocked()) return;
      if (op === "Back") handleBackspace();
      else if (op === "Clear") handleClear();
      else addToExpression(op);
    };
    buttonGrid.appendChild(btn);
  });

  const submitBtn = document.createElement("button");
  submitBtn.id = "submitBtn";
  submitBtn.classList.add("submit", "grid-span-2");
  submitBtn.innerText = "Submit";
  submitBtn.onclick = submit;
  buttonGrid.appendChild(submitBtn);

  updateConstraintButtonStates();
}

document.addEventListener("keydown", (e) => {
  if (!document.getElementById("statsModal").classList.contains("hidden")) {
    if (e.key === "Escape") toggleStatsModal(false);
    return;
  }
  if (e.target.tagName === "SELECT" || e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

  if (["daily", "reverse", "elite", "dailygolf"].includes(currentMode)) {
    if (e.key === "[" || (e.altKey && e.key === "ArrowLeft")) {
      e.preventDefault();
      document.getElementById("prevDay").click();
      return;
    }
    if (e.key === "]" || (e.altKey && e.key === "ArrowRight")) {
      e.preventDefault();
      document.getElementById("nextDay").click();
      return;
    }
  }

  if (isCurrentPuzzleLocked()) return;

  if (/^[1-6]$/.test(e.key)) {
    const digit = Number(e.key);
    let availableIdx = -1;
    if (activeConstraints && activeConstraints.diceOrderLocked) {
      const nextIdx = usedDice.length;
      if (nextIdx < diceValues.length && diceValues[nextIdx] === digit) {
        availableIdx = nextIdx;
      }
    } else if (activeConstraints && activeConstraints.alternateParityDice && usedDice.length > 0) {
      const lastVal = diceValues[usedDice[usedDice.length - 1]];
      availableIdx = diceValues.findIndex(
        (val, idx) => val === digit && !usedDice.includes(idx) && (val % 2) !== (lastVal % 2)
      );
    } else {
      availableIdx = diceValues.findIndex((val, idx) => val === digit && !usedDice.includes(idx));
    }
    if (availableIdx !== -1) {
      const dieEl = document.querySelector(`.die[data-index="${availableIdx}"]`);
      if (dieEl) handleDieClick(availableIdx, dieEl);
    }
  } else if (["+", "-", "*", "/", "^", "!", "(", ")"].includes(e.key)) {
    e.preventDefault();
    addToExpression(e.key);
  } else if (e.key === "Backspace") {
    e.preventDefault();
    handleBackspace();
  } else if (e.key === "Escape") {
    e.preventDefault();
    handleClear();
  } else if (e.key === "Enter") {
    e.preventDefault();
    submit();
  }
});

function updateConstraintButtonStates() {
  const locked = isCurrentPuzzleLocked();
  const expr = isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText;

  buttonGrid.querySelectorAll("button").forEach(btn => {
    const op = btn.dataset.op;
    if (!op) {
      btn.disabled = locked;
      return;
    }

    btn.classList.remove("op-blocked", "op-required");
    const oldBadge = btn.querySelector(".op-badge");
    if (oldBadge) oldBadge.remove();
    const oldGolf = btn.querySelector(".golf-cost-tag");
    if (oldGolf) oldGolf.remove();

    if (locked) {
      btn.disabled = true;
      return;
    }

    if (currentMode === "reverse") {
      btn.disabled = !["Back", "Clear"].includes(op);
      return;
    }
    if (op === "=" && currentMode !== "scales") {
      btn.disabled = true;
      btn.classList.add("op-blocked");
      return;
    }

    btn.disabled = false;

    if ((currentMode === "golf" || currentMode === "dailygolf") && op !== "Back" && op !== "Clear") {
      const cost = getOpStrokeCost(op);
      const tag = document.createElement("span");
      tag.className = "golf-cost-tag";
      tag.innerText = `+${cost}`;
      btn.appendChild(tag);
    }

    if (activeConstraints) {
      const isOpBtn = ["+", "-", "*", "/", "^", "!", "(", ")"].includes(op);
      const opStats = isOpBtn ? analyzeExpressionOps(expr) : null;

      if (activeConstraints.blockedOps && activeConstraints.blockedOps.includes(op)) {
        btn.disabled = true;
        btn.classList.add("op-blocked");
        return;
      }
      if (activeConstraints.requiredOps) {
        const isReq = activeConstraints.requiredOps.includes(op) || (op === ")" && activeConstraints.requiredOps.includes("("));
        if (isReq && !expr.includes(op)) {
          btn.classList.add("op-required");
        }
      }
      if (activeConstraints.maxOps && op in activeConstraints.maxOps) {
        const limit = activeConstraints.maxOps[op];
        const used = expr.split(op).length - 1;
        const remaining = Math.max(0, limit - used);
        const badge = document.createElement("span");
        badge.className = "op-badge";
        badge.innerText = remaining;
        btn.appendChild(badge);
        if (remaining === 0) btn.disabled = true;
      }
      if (isOpBtn && typeof activeConstraints.maxTotalOps === "number") {
        const remTotal = Math.max(0, activeConstraints.maxTotalOps - opStats.totalOps);
        if (remTotal === 0) {
          btn.disabled = true;
        }
      }
      if (isOpBtn && typeof activeConstraints.maxDistinctOps === "number") {
        if (!opStats.distinctOps.includes(op) && opStats.distinctOps.length >= activeConstraints.maxDistinctOps) {
          btn.disabled = true;
        }
      }
      if (isOpBtn && activeConstraints.mustRepeatOp && !opStats.hasRepeatedOp && (opStats.counts[op] || 0) === 1) {
        btn.classList.add("op-required");
      }
    }
  });
  updateDiceOrderLockUI();
}

// ==================== SUBMIT LOGIC (ALL 7 MODES) ====================
function submit() {
  if (isCurrentPuzzleLocked()) return;

  if (currentMode === "scales") {
    if (usedDice.length !== 6) {
      alert("Use all 6 dice across Left = Right!");
      return;
    }
    const scEval = evaluateScalesExpression(expressionBox.innerText);
    if (!scEval) {
      alert("Enter two valid expressions separated by '=' (e.g. 6 + 2 = 5 + 3).");
      return;
    }
    if (!scEval.balanced) {
      alert(`Not balanced yet: ${scEval.left} ≠ ${scEval.right}. Make both sides equal!`);
      return;
    }
    lockedScalesDays[currentDay] = { score: 0, expression: expressionBox.innerText };
    localStorage.setItem("qu0xLockedScalesDays", JSON.stringify(lockedScalesDays));
    animateQu0x(currentDay + 6666);
    document.getElementById("shareBtn").classList.remove("hidden");
    populateDropdown();
    renderGame(currentDay);
    return;
  }

  if (currentMode === "twins") {
    if (usedDice.length !== 4) {
      alert("Use all 4 dice in your expression!");
      return;
    }
    const rawExpr = expressionBox.innerText;
    let valA = null;
    try { valA = evaluateExpressionSafe(rawExpr); } catch (e) {}
    if (valA !== twinsTargetA) {
      alert(`Your base expression must equal Target A (${twinsTargetA}) first!`);
      return;
    }
    const idxSel = document.getElementById("twinsSwapIdxSelect");
    const opSel = document.getElementById("twinsSwapOpSelect");
    const chosenPos = idxSel ? Number(idxSel.value) : -1;
    const newOp = opSel ? opSel.value : "+";
    if (chosenPos < 0 || chosenPos >= rawExpr.length) {
      alert("Select an operator to swap for Target B!");
      return;
    }
    const mutatedExpr = rawExpr.slice(0, chosenPos) + newOp + rawExpr.slice(chosenPos + 1);
    let valB = null;
    try { valB = evaluateExpressionSafe(mutatedExpr); } catch (e) {}
    if (valB !== twinsTargetB) {
      alert(`Swapping that operator gives ${valB ?? "?"}, but Target B is ${twinsTargetB}!`);
      return;
    }
    lockedTwinsDays[currentDay] = {
      score: 0,
      expression: rawExpr,
      mutatedExpression: mutatedExpr
    };
    localStorage.setItem("qu0xLockedTwinsDays", JSON.stringify(lockedTwinsDays));
    animateQu0x(currentDay + 8888);
    document.getElementById("shareBtn").classList.remove("hidden");
    populateDropdown();
    renderGame(currentDay);
    return;
  }

  const result = evaluationBox.innerText;
  if (result === "?") {
    alert(isSlotMode() ? "Fill in every 🎲 slot with a die value (1–6)!" : "Invalid expression! Check parentheses and operators.");
    return;
  }
  if (!Number.isInteger(Number(result))) {
    alert("Submission must evaluate to a whole integer.");
    return;
  }

  if (!isSlotMode() && usedDice.length !== requiredDiceCount) {
    alert(`You must use all ${requiredDiceCount} dice.`);
    return;
  }

  if (activeConstraints) {
    const rawExpr = expressionBox.innerText;
    if (activeConstraints.blockedOps) {
      for (const blk of activeConstraints.blockedOps) {
        if (rawExpr.includes(blk)) {
          alert(`Rule Violation: '${blk}' is blocked on this course/level!`);
          return;
        }
      }
    }
    if (activeConstraints.maxOps) {
      for (const [op, limit] of Object.entries(activeConstraints.maxOps)) {
        const used = rawExpr.split(op).length - 1;
        if (used > limit) {
          alert(`Rule Violation: You may use '${op}' at most ${limit} time(s)!`);
          return;
        }
      }
    }
    if (activeConstraints.diceOrderLocked) {
      const exprDigits = rawExpr.replace(/[^1-6]/g, "");
      const expectedDigits = diceValues.join("");
      if (exprDigits !== expectedDigits) {
        alert(`Rule Violation: Left-to-Right Dice Order Lock — use the dice in order (${diceValues.join(" → ")})!`);
        return;
      }
    }
    if (activeConstraints.requiredOps) {
      for (const req of activeConstraints.requiredOps) {
        if (!rawExpr.includes(req)) {
          const reqLabel = req === "(" ? "parentheses ( )" : `'${req}'`;
          alert(`Rule Violation: Your expression must include ${reqLabel}!`);
          return;
        }
      }
    }
    if (activeConstraints.requireNestedParens && !hasNestedParentheses(rawExpr)) {
      alert("Rule Violation: Reaper's Graveyard requires nested parentheses ((...))!");
      return;
    }
    if (activeConstraints.alternateParityDice) {
      const playedDigits = usedDice.map(i => diceValues[i]);
      if (!isValidAlternatingParitySequence(playedDigits)) {
        alert("Rule Violation: Polarity Shift requires alternating Even and Odd dice!");
        return;
      }
    }
    if (
      typeof activeConstraints.maxDistinctOps === "number" ||
      activeConstraints.mustRepeatOp ||
      typeof activeConstraints.maxTotalOps === "number"
    ) {
      const opStats = analyzeExpressionOps(rawExpr);
      if (typeof activeConstraints.maxDistinctOps === "number" && opStats.distinctOps.length > activeConstraints.maxDistinctOps) {
        alert(`Rule Violation: Two-Club Challenge — use at most ${activeConstraints.maxDistinctOps} distinct operator types!`);
        return;
      }
      if (activeConstraints.mustRepeatOp && !opStats.hasRepeatedOp) {
        alert("Rule Violation: Double-Tap — you must repeat at least one operator 2+ times!");
        return;
      }
      if (typeof activeConstraints.maxTotalOps === "number" && opStats.totalOps > activeConstraints.maxTotalOps) {
        alert(`Rule Violation: You may use at most ${activeConstraints.maxTotalOps} total operator tokens!`);
        return;
      }
    }
  }

  const score = Math.abs(Number(result) - target);

  if (currentMode === "daily") {
    if (!(currentDay in bestScores) || score < bestScores[currentDay]) {
      bestScores[currentDay] = score;
      localStorage.setItem("bestScores", JSON.stringify(bestScores));
    }
    if (score === 0) {
      lockedDays[currentDay] = { score, expression: expressionBox.innerText };
      localStorage.setItem("lockedDays", JSON.stringify(lockedDays));
      animateQu0x(currentDay);
      document.getElementById("shareBtn").classList.remove("hidden");
      populateDropdown();
    }
    renderGame(currentDay);
    return;
  }

  if (currentMode === "reverse") {
    if (score !== 0) {
      alert(`Not quite! That evaluates to ${result}, target is ${target}.`);
      return;
    }
    const solvedStr = buildStringFromSlotTokens();
    lockedReverseDays[currentDay] = { score: 0, expression: solvedStr, tokens: reverseTokens };
    localStorage.setItem("qu0xLockedReverseDays", JSON.stringify(lockedReverseDays));
    animateQu0x(currentDay + 4444);
    document.getElementById("shareBtn").classList.remove("hidden");
    populateDropdown();
    renderGame(currentDay);
    return;
  }

  if (currentMode === "elite") {
    if (!(currentDay in bestEliteScores) || score < bestEliteScores[currentDay]) {
      bestEliteScores[currentDay] = score;
      localStorage.setItem("qu0xBestEliteScores", JSON.stringify(bestEliteScores));
    }
    if (score === 0) {
      lockedEliteDays[currentDay] = { score, expression: expressionBox.innerText };
      localStorage.setItem("qu0xLockedEliteDays", JSON.stringify(lockedEliteDays));
      animateQu0x(currentDay + 9999);
      document.getElementById("shareBtn").classList.remove("hidden");
      populateDropdown();
    }
    renderGame(currentDay);
    return;
  }

  if (currentMode === "dailygolf") {
    if (score !== 0) {
      alert(`Off target by ${score}. Aim for ${target} in as few strokes as possible!`);
      return;
    }
    const solvedExpr = expressionBox.innerText;
    const strokes = calculateGolfStrokes(solvedExpr);
    const diff = strokes - dailyGolfPar;
    const prev = lockedDailyGolfDays[currentDay];
    const isNewBest = !prev || strokes < prev.strokes;
    if (isNewBest) {
      lockedDailyGolfDays[currentDay] = {
        score: 0,
        expression: solvedExpr,
        strokes,
        par: dailyGolfPar,
        diff
      };
      localStorage.setItem("qu0xLockedDailyGolfDays", JSON.stringify(lockedDailyGolfDays));
    }
    dailyGolfReplayingDay = null;
    animateQu0x(currentDay + 7777);
    document.getElementById("shareBtn").classList.remove("hidden");
    populateDropdown();
    renderGame(currentDay);
    return;
  }

  if (score !== 0) {
    alert(`Close! Off by ${score}. Keep tweaking to hit ${target}!`);
    return;
  }

  if (currentMode === "timed") {
    timedSolvedCount++;
    const goalNum = Number(timedFormat);
    document.getElementById("timedProgress").innerText = `${timedSolvedCount} / ${goalNum}`;
    if (timedSolvedCount >= goalNum) finishTimedRun();
    else loadNextTimedBoard();
    return;
  }

  if (currentMode === "campaign") {
    const cleanExprLen = expressionBox.innerText.replace(/\s+/g, "").length;
    const hasParens = expressionBox.innerText.includes("(");
    let earnedStars = 1;
    if (cleanExprLen <= currentStarThreshold + 2) earnedStars = 2;
    if (cleanExprLen <= currentStarThreshold || !hasParens) earnedStars = 3;

    const prevStars = campaignStars[currentCampaignIdx] || 0;
    if (earnedStars > prevStars) {
      campaignStars[currentCampaignIdx] = earnedStars;
      localStorage.setItem("qu0xCampaignStars", JSON.stringify(campaignStars));
    }

    animateQu0x(currentCampaignIdx + 100);
    renderCampaignUI();

    if (currentCampaignIdx < TOTAL_CAMPAIGN_LEVELS - 1) {
      setTimeout(() => {
        currentCampaignIdx++;
        browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
        renderGame(0);
      }, 1400);
    } else {
      alert("🏆 LEGENDARY! You cleared all 1,000 Campaign Levels!");
    }
    return;
  }

  if (currentMode === "golf") {
    if (score !== 0) {
      alert(`Off target by ${score}. Aim for ${target} in as few strokes as possible!`);
      return;
    }
    const solvedExpr = expressionBox.innerText;
    const strokes = calculateGolfStrokes(solvedExpr);
    const diff = strokes - golfHolePar;
    const prevHoleStrokes = golfRoundStrokes[activeGolfHoleIdx];
    const isImprovement = prevHoleStrokes === null || strokes < prevHoleStrokes;

    if (isImprovement) {
      golfRoundStrokes[activeGolfHoleIdx] = strokes;
      golfRoundExpressions[activeGolfHoleIdx] = solvedExpr;
    }

    const tier = getGolfScoreTier(strokes, golfHolePar);
    if (!golfHoleScoredThisRound[activeGolfHoleIdx]) {
      golfHoleScoredThisRound[activeGolfHoleIdx] = true;
      if (diff < 0) golfStats.underPar++;
      if (tier.key === "albatross") golfStats.albatrosses++;
      else if (tier.key === "eagle") golfStats.eagles++;
      else if (tier.key === "birdie") golfStats.birdies++;
      localStorage.setItem("qu0xGolfStats", JSON.stringify(golfStats));
    }

    animateQu0x((activeGolfCourseIdx + 1) * 100 + activeGolfHoleIdx);
    renderGolfUI();

    const all18Done = golfRoundStrokes.every(s => s !== null);
    if (!all18Done) {
      saveGolfRoundProgress();
      const nextHole = getNextUnplayedGolfHole(activeGolfHoleIdx);

      const toast = document.getElementById("golfHoleToast");
      const toastText = document.getElementById("golfHoleToastText");
      const toastNextBtn = document.getElementById("toastNextHoleBtn");
      const bestNote = !isImprovement ? ` (Kept best: ${prevHoleStrokes})` : "";
      toastText.innerText = `⛳ Hole ${activeGolfHoleIdx + 1}: ${tier.label.toUpperCase()}! ${strokes} strokes (Par ${golfHolePar})${bestNote}`;
      if (toastNextBtn && nextHole !== -1) {
        toastNextBtn.innerText = nextHole === activeGolfHoleIdx + 1
          ? `Next Hole (${nextHole + 1}) ➔`
          : `Next Unplayed (Hole ${nextHole + 1}) ➔`;
      }
      toast.classList.remove("hidden");
    } else {
      const totalStrokes = golfRoundStrokes.reduce((a, b) => a + b, 0);
      const totalPar = golfRoundPars.reduce((a, b) => a + b, 0);
      const roundRel = totalStrokes - totalPar;
      const course = golfCourses[activeGolfCourseIdx];

      golfStats.rounds++;
      const prevBest = golfStats.courseBests[course.id];
      let newBestFlag = false;
      if (prevBest === undefined || totalStrokes < prevBest) {
        golfStats.courseBests[course.id] = totalStrokes;
        newBestFlag = true;
      }
      localStorage.setItem("qu0xGolfStats", JSON.stringify(golfStats));
      clearSavedGolfCourseProgress(activeGolfCourseIdx);
      renderGolfUI();

      const relText = roundRel === 0 ? "E" : (roundRel > 0 ? `+${roundRel}` : `${roundRel}`);
      setTimeout(() => {
        alert(
          `🏆 18-HOLE ROUND COMPLETE!\n` +
          `Course: ${course.name}\n` +
          `Final Score: ${relText} (Par ${totalPar}) — ${totalStrokes} strokes` +
          (newBestFlag ? `\n🌟 NEW PERMANENT COURSE RECORD!` : "")
        );
        initGolfCourseRound(activeGolfCourseIdx, true);
        renderActiveGolfHole();
      }, 600);
    }
    return;
  }

  if (currentMode === "sandbox") {
    sandboxSolvedCount++;
    localStorage.setItem("qu0xSandboxSolved", String(sandboxSolvedCount));
    document.getElementById("sbSolvedCount").innerText = sandboxSolvedCount;
    document.getElementById("shareBtn").classList.remove("hidden");
    animateQu0x(sandboxSolvedCount * 37);
  }
}

// ==================== TIMED MODE ENGINE (5, 10, 15, 25, 50) ====================
function formatTimeMs(ms) {
  const clamped = Math.max(0, ms);
  const totalSec = clamped / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((clamped % 1000) / 100);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

function loadNextTimedBoard() {
  expressionBox.innerText = "";
  evaluationBox.innerText = "?";
  generatePuzzle(0);
  renderDice();
  if (currentMode === "scales") {
    targetBox.innerText = "⚖️ Balance: Left = Right (Any Equal Total Wins!)";
  } else if (currentMode === "twins") {
    targetBox.innerText = `🎯 Target A: ${twinsTargetA}  •  🔀 Target B: ${twinsTargetB}`;
    document.getElementById("twinsTargetABadge").innerText = `🎯 Target A: ${twinsTargetA}`;
    document.getElementById("twinsTargetBBadge").innerText = `🔀 Target B: ${twinsTargetB}`;
    updateTwinsPreview();
  } else if (currentMode === "cross") {
    targetBox.innerText = `🧩 Cross-Qu0x! Level ${currentCrossIdx + 1} — Match All 6 Rows & Columns`;
  } else {
    targetBox.innerText = `🎯 Target: ${target}`;
  }

  const scalesDoneCount = getValidDailyCount(lockedScalesDays, false);
  const scalesStreak = computeStreakForPredicate(d => lockedScalesDays[d]?.score === 0).currentStreak;
  document.getElementById("scalesStatusText").innerText = lockedScalesDays[currentDay] ? "⚖️ Balanced" : "Unsolved";
  document.getElementById("scalesCompletionRatio").innerText = `${scalesDoneCount}/${maxDay + 1}`;
  document.getElementById("scalesStreakText").innerText = `🔥 ${scalesStreak} Day${scalesStreak === 1 ? "" : "s"}`;

  const twinsDoneCount = getValidDailyCount(lockedTwinsDays, false);
  const twinsStreak = computeStreakForPredicate(d => lockedTwinsDays[d]?.score === 0).currentStreak;
  document.getElementById("twinsStatusText").innerText = lockedTwinsDays[currentDay] ? "🔀 Solved" : "Unsolved";
  document.getElementById("twinsCompletionRatio").innerText = `${twinsDoneCount}/${maxDay + 1}`;
  document.getElementById("twinsStreakText").innerText = `🔥 ${twinsStreak} Day${twinsStreak === 1 ? "" : "s"}`;
  updateConstraintButtonStates();
}

function startTimedRun() {
  if (timedInterval) clearInterval(timedInterval);
  timedFormat = document.getElementById("timedGoalSelect").value;
  timedSolvedCount = 0;
  timedPenaltyMs = 0;
  timedStartTime = Date.now();
  timedActive = true;

  document.getElementById("startTimedBtn").innerText = "🔄 Restart";
  document.getElementById("skipTimedBtn").classList.remove("hidden");
  document.getElementById("timedProgress").innerText = `0 / ${timedFormat}`;

  timedInterval = setInterval(() => {
    const elapsed = (Date.now() - timedStartTime) + timedPenaltyMs;
    document.getElementById("timedClock").innerText = formatTimeMs(elapsed);
  }, 100);
}

function finishTimedRun() {
  clearInterval(timedInterval);
  timedInterval = null;
  timedActive = false;

  const finalMs = (Date.now() - timedStartTime) + timedPenaltyMs;
  document.getElementById("timedClock").innerText = formatTimeMs(finalMs);
  document.getElementById("skipTimedBtn").classList.add("hidden");
  document.getElementById("startTimedBtn").innerText = "▶ Start";

  const prevBest = timedRecords[timedFormat];
  let isNewRecord = false;
  if (prevBest === null || finalMs < prevBest) {
    timedRecords[timedFormat] = finalMs;
    localStorage.setItem("qu0xTimedRecords", JSON.stringify(timedRecords));
    isNewRecord = true;
  }

  updateTimedScoreboard();
  animateQu0x(Number(timedFormat) * 77);

  setTimeout(() => {
    alert(`${isNewRecord ? "🏆 NEW SPRINT RECORD! " : "🎉 Sprint Complete! "}\nSolved ${timedFormat} Qu0x!s in ${formatTimeMs(finalMs)}`);
  }, 150);
}

function updateTimedScoreboard() {
  const fmt = document.getElementById("timedGoalSelect").value;
  const best = timedRecords[fmt];
  document.getElementById("timedBestRecord").innerText = best ? formatTimeMs(best) : "--:--.-";

  ["5", "10", "15", "25", "50"].forEach(k => {
    const el = document.getElementById(`rec${k}`);
    if (el) el.innerText = timedRecords[k] ? formatTimeMs(timedRecords[k]) : "N/A";
  });
}

document.getElementById("timedGoalSelect").addEventListener("change", () => {
  if (timedInterval) clearInterval(timedInterval);
  timedActive = false;
  timedSolvedCount = 0;
  timedPenaltyMs = 0;
  const fmt = document.getElementById("timedGoalSelect").value;
  document.getElementById("timedProgress").innerText = `0 / ${fmt}`;
  document.getElementById("timedClock").innerText = "00:00.0";
  document.getElementById("startTimedBtn").innerText = "▶ Start";
  document.getElementById("skipTimedBtn").classList.add("hidden");
  updateTimedScoreboard();
});

document.getElementById("startTimedBtn").addEventListener("click", () => {
  renderGame(0);
  startTimedRun();
});

document.getElementById("skipTimedBtn").addEventListener("click", () => {
  if (!timedActive) return;
  timedPenaltyMs += 5000;
  loadNextTimedBoard();
});

// ==================== CAMPAIGN UI (1 / 2 / 3 STARS) ====================
function isCampaignLevelUnlocked(idx) {
  if (idx < 0 || idx >= TOTAL_CAMPAIGN_LEVELS) return false;
  if (idx === 0 || idx % LEVELS_PER_WORLD === 0) return true;
  if (campaignStars[idx]) return true;
  return Boolean(campaignStars[idx - 1]);
}

function getHighestUnlockedCampaignIdx() {
  for (let i = 0; i < TOTAL_CAMPAIGN_LEVELS; i++) {
    if (isCampaignLevelUnlocked(i) && !campaignStars[i]) return i;
  }
  return TOTAL_CAMPAIGN_LEVELS - 1;
}

function getTotalCampaignStars() {
  return Object.values(campaignStars).reduce((sum, s) => sum + Number(s || 0), 0);
}

function populateWorldSelector() {
  const select = document.getElementById("campaignWorldSelect");
  select.innerHTML = "";
  for (let w = 0; w < 20; w++) {
    const startLvl = w * LEVELS_PER_WORLD + 1;
    const endLvl = (w + 1) * LEVELS_PER_WORLD;
    const opt = document.createElement("option");
    opt.value = w;
    opt.text = `World ${w + 1}: ${worldNames[w]} (${startLvl}–${endLvl})`;
    select.appendChild(opt);
  }
  select.value = browserWorldIdx;
}

function renderCampaignUI() {
  const cfg = getCampaignLevelConfig(currentCampaignIdx);
  document.getElementById("campaignWorldBadge").innerText =
    `World ${cfg.worldIdx + 1} • ${cfg.worldName}${cfg.isBoss ? " • 👑 BOSS" : ""}`;
  document.getElementById("campaignStageTitle").innerText =
    `Level ${currentCampaignIdx + 1} / ${TOTAL_CAMPAIGN_LEVELS}`;
  document.getElementById("campaignMutatorBadge").innerText = cfg.rule.label;
  document.getElementById("campaignStarGoalBadge").innerText = `⭐⭐⭐ Target: ≤ ${currentStarThreshold} chars`;

  const clearedCount = Object.keys(campaignStars).length;
  const totalStars = getTotalCampaignStars();
  const thisStars = campaignStars[currentCampaignIdx] || 0;

  document.getElementById("campaignCompletion").innerText = `${clearedCount} / ${TOTAL_CAMPAIGN_LEVELS}`;
  document.getElementById("campaignTotalStars").innerText = `${totalStars} / ${TOTAL_CAMPAIGN_LEVELS * 3} ⭐`;
  document.getElementById("campaignCurrentStars").innerText =
    thisStars > 0 ? "⭐".repeat(thisStars) : "Unsolved";

  document.getElementById("prevLevelBtn").disabled = currentCampaignIdx === 0;
  document.getElementById("nextLevelBtn").disabled = !isCampaignLevelUnlocked(currentCampaignIdx + 1);

  const worldSelect = document.getElementById("campaignWorldSelect");
  if (worldSelect.options.length === 0) populateWorldSelector();
  worldSelect.value = browserWorldIdx;

  const grid = document.getElementById("campaignLevelGrid");
  grid.innerHTML = "";
  const startIdx = browserWorldIdx * LEVELS_PER_WORLD;
  const endIdx = startIdx + LEVELS_PER_WORLD;

  for (let idx = startIdx; idx < endIdx; idx++) {
    const cell = document.createElement("button");
    cell.className = "level-cell";
    const unlocked = isCampaignLevelUnlocked(idx);
    const stars = campaignStars[idx] || 0;
    if (stars > 0) cell.classList.add("solved");
    if (idx === currentCampaignIdx) cell.classList.add("current");
    if (!unlocked) cell.classList.add("locked");

    cell.innerHTML = stars > 0
      ? `${idx + 1}<br>${"⭐".repeat(stars)}`
      : (unlocked ? `${idx + 1}` : `🔒`);
    cell.disabled = !unlocked;
    cell.onclick = () => {
      currentCampaignIdx = idx;
      document.getElementById("campaignBrowser").classList.add("hidden");
      renderGame(0);
    };
    grid.appendChild(cell);
  }
}

document.getElementById("prevLevelBtn").onclick = () => {
  if (currentCampaignIdx > 0) {
    currentCampaignIdx--;
    browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
    renderGame(0);
  }
};

document.getElementById("nextLevelBtn").onclick = () => {
  if (isCampaignLevelUnlocked(currentCampaignIdx + 1)) {
    currentCampaignIdx++;
    browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
    renderGame(0);
  }
};

document.getElementById("toggleLevelBrowserBtn").onclick = () => {
  browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
  renderCampaignUI();
  document.getElementById("campaignBrowser").classList.toggle("hidden");
};

document.getElementById("campaignWorldSelect").onchange = (e) => {
  browserWorldIdx = Number(e.target.value);
  renderCampaignUI();
};

document.getElementById("jumpLatestBtn").onclick = () => {
  currentCampaignIdx = getHighestUnlockedCampaignIdx();
  browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
  document.getElementById("campaignBrowser").classList.add("hidden");
  renderGame(0);
};


function renderActiveGolfHole() {
  renderGame(currentDay);
}

// ==================== GOLF HOLE JUMP / RETRY & TOAST CONTROLS ====================
window.jumpToGolfHole = function(holeIdx) {
  if (holeIdx < 0 || holeIdx > 17) return;
  activeGolfHoleIdx = holeIdx;
  saveGolfRoundProgress();
  const toast = document.getElementById("golfHoleToast");
  if (toast) toast.classList.add("hidden");
  renderActiveGolfHole();
};

document.getElementById("retryHoleBtn").addEventListener("click", () => {
  const toast = document.getElementById("golfHoleToast");
  if (toast) toast.classList.add("hidden");
  renderActiveGolfHole();
});

document.getElementById("toastRetryHoleBtn").addEventListener("click", () => {
  document.getElementById("golfHoleToast").classList.add("hidden");
  renderActiveGolfHole();
});

const replayDailyGolfBtn = document.getElementById("replayDailyGolfBtn");
if (replayDailyGolfBtn) {
  replayDailyGolfBtn.addEventListener("click", () => {
    dailyGolfReplayingDay = currentDay;
    renderGame(currentDay);
  });
}

const showBestDailyGolfBtn = document.getElementById("showBestDailyGolfBtn");
if (showBestDailyGolfBtn) {
  showBestDailyGolfBtn.addEventListener("click", () => {
    dailyGolfReplayingDay = null;
    const entry = lockedDailyGolfDays[currentDay];
    if (entry && entry.expression) {
      updateDailyGolfSolvedUI(currentDay);
      loadDailyGolfExpressionOntoBoard(entry.expression);
    }
  });
}

document.getElementById("toastNextHoleBtn").addEventListener("click", () => {
  document.getElementById("golfHoleToast").classList.add("hidden");
  const nextHole = getNextUnplayedGolfHole(activeGolfHoleIdx);
  if (nextHole !== -1) {
    activeGolfHoleIdx = nextHole;
  } else if (activeGolfHoleIdx < 17) {
    activeGolfHoleIdx++;
  }
  saveGolfRoundProgress();
  renderActiveGolfHole();
});

const golfPrevHoleBtn = document.getElementById("golfPrevHoleBtn");
if (golfPrevHoleBtn) {
  golfPrevHoleBtn.addEventListener("click", () => {
    window.jumpToGolfHole((activeGolfHoleIdx + 17) % 18);
  });
}

const golfNextHoleBtn = document.getElementById("golfNextHoleBtn");
if (golfNextHoleBtn) {
  golfNextHoleBtn.addEventListener("click", () => {
    window.jumpToGolfHole((activeGolfHoleIdx + 1) % 18);
  });
}

const golfResumeSavedBtn = document.getElementById("golfResumeSavedBtn");
if (golfResumeSavedBtn) {
  golfResumeSavedBtn.addEventListener("click", () => {
    const targetHole = Number(golfResumeSavedBtn.dataset.targetHole);
    if (!Number.isNaN(targetHole) && targetHole >= 0 && targetHole < 18) {
      window.jumpToGolfHole(targetHole);
    }
  });
}

// ==================== DAILY STREAK & CALENDAR HEATMAP ENGINE ====================
function getValidDailyCount(mapObj, checkZeroScore = false) {
  let count = 0;
  for (let d = 0; d <= maxDay; d++) {
    if (checkZeroScore) {
      if (mapObj[d] === 0) count++;
    } else {
      if (mapObj[d] && mapObj[d].score === 0) count++;
    }
  }
  return count;
}

function getDailyModesCompletedForDay(d) {
  if (d < 0 || d > maxDay) return 0;
  let count = 0;
  if (bestScores[d] === 0) count++;
  if (lockedReverseDays[d]?.score === 0) count++;
  if (bestEliteScores[d] === 0) count++;
  if (lockedDailyGolfDays[d]?.score === 0) count++;
  if (lockedScalesDays[d]?.score === 0) count++;
  if (lockedTwinsDays[d]?.score === 0) count++;
  return Math.min(4, count);
}

function computeStreakForPredicate(predicateFn) {
  const todayIdx = getDayIndex(new Date());
  maxDay = todayIdx;

  let currentStreak = 0;
  let atRiskToday = false;

  if (predicateFn(todayIdx)) {
    let cursor = todayIdx;
    while (cursor >= 0 && predicateFn(cursor)) {
      currentStreak++;
      cursor--;
    }
  } else if (todayIdx > 0 && predicateFn(todayIdx - 1)) {
    atRiskToday = true;
    let cursor = todayIdx - 1;
    while (cursor >= 0 && predicateFn(cursor)) {
      currentStreak++;
      cursor--;
    }
  } else {
    currentStreak = 0;
  }

  let bestStreak = 0;
  let run = 0;
  for (let d = 0; d <= todayIdx; d++) {
    if (predicateFn(d)) {
      run++;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 0;
    }
  }
  return { currentStreak, bestStreak, atRiskToday };
}

function computeDailyStreaks() {
  return computeStreakForPredicate(d => getDailyModesCompletedForDay(d) > 0);
}

function getGlobalTotalQu0xSolved() {
  const dailyCleared = getValidDailyCount(bestScores, true);
  const reverseCleared = getValidDailyCount(lockedReverseDays, false);
  const eliteCleared = getValidDailyCount(bestEliteScores, true);
  const dailyGolfCleared = getValidDailyCount(lockedDailyGolfDays, false);
  const scalesCleared = getValidDailyCount(lockedScalesDays, false);
  const twinsCleared = getValidDailyCount(lockedTwinsDays, false);
  const campCleared = Object.keys(campaignStars).length;
  const crossCleared = Object.keys(crossClears).length;
  return dailyCleared + reverseCleared + eliteCleared + dailyGolfCleared + scalesCleared + twinsCleared + campCleared + crossCleared + sandboxSolvedCount;
}

function renderDailyHeatmap() {
  const grid = document.getElementById("dailyHeatmapGrid");
  const label = document.getElementById("heatmapMonthLabel");
  if (!grid || !label) return;

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  label.innerText = `${monthNames[heatmapViewMonth]} ${heatmapViewYear}`;
  grid.innerHTML = "";

  const firstDayOfWeek = new Date(heatmapViewYear, heatmapViewMonth, 1).getDay();
  const daysInMonth = new Date(heatmapViewYear, heatmapViewMonth + 1, 0).getDate();

  for (let pad = 0; pad < firstDayOfWeek; pad++) {
    const empty = document.createElement("div");
    empty.className = "hm-cell hm-empty-pad";
    grid.appendChild(empty);
  }

  const startEpoch = new Date(2026, 11, 1);
  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const cellDate = new Date(heatmapViewYear, heatmapViewMonth, dayNum);
    const diffDays = Math.round((cellDate - startEpoch) / 86400000);
    const cell = document.createElement("div");

    if (diffDays < 0 || diffDays > maxDay) {
      cell.className = "hm-cell hm-disabled";
      cell.innerText = dayNum;
    } else {
      const doneCount = getDailyModesCompletedForDay(diffDays);
      cell.className = `hm-cell hm-${doneCount}`;
      cell.innerText = dayNum;
      cell.title = `Game #${diffDays + 1} (${monthNames[heatmapViewMonth]} ${dayNum}): ${doneCount}/4 Daily Modes Solved`;
      cell.onclick = () => {
        toggleStatsModal(false);
        if (!["daily", "reverse", "elite", "dailygolf"].includes(currentMode)) {
          switchMode("daily");
        }
        renderGame(diffDays);
        populateDropdown();
      };
    }
    grid.appendChild(cell);
  }
}

document.getElementById("heatmapPrevMonth").addEventListener("click", () => {
  heatmapViewMonth--;
  if (heatmapViewMonth < 0) {
    heatmapViewMonth = 11;
    heatmapViewYear--;
  }
  renderDailyHeatmap();
});

document.getElementById("heatmapNextMonth").addEventListener("click", () => {
  heatmapViewMonth++;
  if (heatmapViewMonth > 11) {
    heatmapViewMonth = 0;
    heatmapViewYear++;
  }
  renderDailyHeatmap();
});

// Sound Toggle Button
const soundBtn = document.getElementById("soundToggleBtn");
if (soundBtn) {
  soundBtn.innerText = soundEnabled ? "🔊" : "🔇";
  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem("qu0xSoundEnabled", String(soundEnabled));
    soundBtn.innerText = soundEnabled ? "🔊" : "🔇";
    if (soundEnabled) playSoundFX("die");
  });
}

// ==================== GOLF 25-COURSE UI & SCORECARD ====================
const golfCourseTotalParCache = {};

function getCourseTotalPar(courseIdx) {
  const c = golfCourses[courseIdx];
  if (!c) return 0;
  if (golfCourseTotalParCache[c.id] !== undefined) return golfCourseTotalParCache[c.id];
  if (courseIdx === activeGolfCourseIdx && golfRoundPars.every(p => p !== null)) {
    const sum = golfRoundPars.reduce((a, b) => a + b, 0);
    golfCourseTotalParCache[c.id] = sum;
    return sum;
  }
  let sum = 0;
  for (let h = 0; h < 18; h++) {
    sum += getGolfHolePuzzle(courseIdx, h).par;
  }
  golfCourseTotalParCache[c.id] = sum;
  return sum;
}

function populateGolfCourseSelector() {
  const select = document.getElementById("golfCourseSelect");
  select.innerHTML = "";
  golfCourses.forEach((c, idx) => {
    const opt = document.createElement("option");
    opt.value = idx;
    const best = golfStats.courseBests[c.id];
    const inProg = savedGolfRounds.courses[c.id];
    const playedCount = inProg && Array.isArray(inProg.strokes) ? inProg.strokes.filter(s => s !== null).length : 0;
    let label = c.name;
    if (playedCount > 0 && playedCount < 18) label += ` [💾 ${playedCount}/18]`;
    if (best !== undefined) {
      const cPar = getCourseTotalPar(idx);
      const rel = best - cPar;
      const relStr = rel === 0 ? "E" : (rel > 0 ? `+${rel}` : `${rel}`);
      label += ` ★ Best: ${relStr} (Par ${cPar})`;
    }
    opt.text = label;
    select.appendChild(opt);
  });
  select.value = activeGolfCourseIdx;
}

function ensureAllCourseParsLoaded(courseIdx) {
  for (let h = 0; h < 18; h++) {
    if (golfRoundPars[h] === null) {
      golfRoundPars[h] = getGolfHolePuzzle(courseIdx, h).par;
    }
  }
}

function buildNineHoleTableHTML(startHole, endHole, label) {
  let headerRow = `<tr><th>Hole</th>`;
  let parRow = `<tr><td><strong>Par</strong></td>`;
  let scoreRow = `<tr><td><strong>Score</strong></td>`;

  let parSum = 0;
  let allParsKnown = true;
  let scoreSum = 0;
  let anyScored = false;

  for (let h = startHole; h <= endHole; h++) {
    const par = golfRoundPars[h];
    const st = golfRoundStrokes[h];
    if (par !== null) {
      parSum += par;
    } else {
      allParsKnown = false;
    }
    if (st !== null) {
      scoreSum += st;
      anyScored = true;
    }

    const isCurrent = h === activeGolfHoleIdx;
    let cls = isCurrent ? "current-hole-cell" : "";
    if (st !== null && par !== null) {
      const tier = getGolfScoreTier(st, par);
      cls += ` ${tier.cls}`;
    }

    headerRow += `<th class="clickable-hole" onclick="jumpToGolfHole(${h})" title="Play / Retry Hole ${h + 1}">${h + 1}</th>`;
    parRow += `<td>${par !== null ? par : "-"}</td>`;
    scoreRow += `<td class="${cls.trim()}">${st !== null ? st : "-"}</td>`;
  }

  headerRow += `<th>${label}</th></tr>`;
  parRow += `<td><strong>${allParsKnown ? parSum : "-"}</strong></td></tr>`;
  scoreRow += `<td><strong>${anyScored ? scoreSum : "-"}</strong></td></tr>`;

  return headerRow + parRow + scoreRow;
}

function renderGolfUI() {
  const course = golfCourses[activeGolfCourseIdx];
  if (currentMode === "golf" && course) {
    requiredDiceCount = course.diceCount;
    activeConstraints = {
      blockedOps: (course.blockedOps || []).slice(),
      requiredOps: (course.requiredOps || []).slice(),
      maxOps: Object.assign({}, course.maxOps || {}),
      diceOrderLocked: Boolean(course.diceOrderLocked),
      maxDistinctOps: typeof course.maxDistinctOps === "number" ? course.maxDistinctOps : null,
      mustRepeatOp: Boolean(course.mustRepeatOp),
      maxTotalOps: typeof course.maxTotalOps === "number" ? course.maxTotalOps : null,
      requireNestedParens: Boolean(course.requireNestedParens),
      alternateParityDice: Boolean(course.alternateParityDice)
    };
  }
  const affixBadge = document.getElementById("golfCourseAffixBadge");
  if (affixBadge) {
    affixBadge.innerText = `Course Affix: ${course.ruleTag}`;
  }
  document.getElementById("golfCourseDesc").innerText = course.desc;
  document.getElementById("golfHoleTitle").innerText = `⛳ Hole ${activeGolfHoleIdx + 1} / 18`;
  document.getElementById("golfParBadge").innerText = `⛳ Par: ${golfHolePar}`;
  document.getElementById("golfStrokeBadge").innerText = `Current: 0 strokes`;
  renderGolfTierStrip("golfTierStrip", golfHolePar, 0);

  const solvedBanner = document.getElementById("golfHoleSolvedBanner");
  if (solvedBanner) {
    const bestHoleStrokes = golfRoundStrokes[activeGolfHoleIdx];
    if (bestHoleStrokes !== null) {
      const bestTier = getGolfScoreTier(bestHoleStrokes, golfHolePar);
      const savedExpr = golfRoundExpressions[activeGolfHoleIdx];
      const exprText = savedExpr ? ` (${savedExpr})` : "";
      solvedBanner.innerText = `✅ Hole ${activeGolfHoleIdx + 1} Best: ${bestHoleStrokes} strokes — ${bestTier.label}${exprText} • Replay anytime to improve!`;
      solvedBanner.classList.remove("hidden");
    } else {
      solvedBanner.classList.add("hidden");
    }
  }
  updateGolfSaveBadge();

  let playedStrokes = 0;
  let playedPar = 0;
  for (let h = 0; h < 18; h++) {
    if (golfRoundStrokes[h] !== null) {
      playedStrokes += golfRoundStrokes[h];
      playedPar += golfRoundPars[h] || 0;
    }
  }
  const rel = playedStrokes - playedPar;
  const relStr = playedPar === 0 ? "E (0)" : (rel === 0 ? `E (${playedStrokes})` : (rel > 0 ? `+${rel} (${playedStrokes})` : `${rel} (${playedStrokes})`));
  document.getElementById("golfRoundScoreBadge").innerText = `Round: ${relStr}`;

  if (!document.getElementById("golfScorecardDrawer").classList.contains("hidden")) {
    ensureAllCourseParsLoaded(activeGolfCourseIdx);
  }
  document.getElementById("golfFrontNineTable").innerHTML = buildNineHoleTableHTML(0, 8, "OUT");
  document.getElementById("golfBackNineTable").innerHTML = buildNineHoleTableHTML(9, 17, "IN");

  const courseBest = golfStats.courseBests[course.id];
  if (courseBest !== undefined) {
    ensureAllCourseParsLoaded(activeGolfCourseIdx);
    const totalCoursePar = golfRoundPars.reduce((a, b) => a + b, 0);
    const bestRel = courseBest - totalCoursePar;
    const bestRelStr = bestRel === 0 ? "E" : (bestRel > 0 ? `+${bestRel}` : `${bestRel}`);
    document.getElementById("golfCourseBest").innerText = `${bestRelStr} (Par ${totalCoursePar}) • ${courseBest} strokes`;
  } else {
    document.getElementById("golfCourseBest").innerText = "Unplayed";
  }
  const clearedCoursesCount = Object.keys(golfStats.courseBests).length;
  document.getElementById("golfCoursesCleared").innerText = `${clearedCoursesCount} / ${golfCourses.length}`;
  document.getElementById("golfRoundsCompleted").innerText = golfStats.rounds;
  populateGolfCourseSelector();
}

document.getElementById("golfCourseSelect").addEventListener("change", (e) => {
  const newCourseIdx = Number(e.target.value);
  const chosenCourse = golfCourses[newCourseIdx];
  if (chosenCourse) {
    requiredDiceCount = chosenCourse.diceCount;
    activeConstraints = {
      blockedOps: (chosenCourse.blockedOps || []).slice(),
      requiredOps: (chosenCourse.requiredOps || []).slice(),
      maxOps: Object.assign({}, chosenCourse.maxOps || {}),
      diceOrderLocked: Boolean(chosenCourse.diceOrderLocked),
      maxDistinctOps: typeof chosenCourse.maxDistinctOps === "number" ? chosenCourse.maxDistinctOps : null,
      mustRepeatOp: Boolean(chosenCourse.mustRepeatOp),
      maxTotalOps: typeof chosenCourse.maxTotalOps === "number" ? chosenCourse.maxTotalOps : null,
      requireNestedParens: Boolean(chosenCourse.requireNestedParens),
      alternateParityDice: Boolean(chosenCourse.alternateParityDice)
    };
  }
  initGolfCourseRound(newCourseIdx);
  renderActiveGolfHole();
  updateConstraintButtonStates();
});

document.getElementById("toggleScorecardBtn").addEventListener("click", () => {
  const drawer = document.getElementById("golfScorecardDrawer");
  drawer.classList.toggle("hidden");
  if (!drawer.classList.contains("hidden")) {
    renderGolfUI();
  }
});

document.getElementById("restartRoundBtn").addEventListener("click", () => {
  if (confirm("Restart this 18-hole round from Hole 1? (Your saved mid-round progress for this course will be cleared)")) {
    initGolfCourseRound(activeGolfCourseIdx, true);
    renderActiveGolfHole();
  }
});

// ==================== SANDBOX LISTENERS ====================
document.getElementById("sbGenerateBtn").addEventListener("click", () => {
  if (window.history && window.history.replaceState) {
    window.history.replaceState({}, "", window.location.pathname);
  }
  renderGame(0);
});

document.getElementById("sbShareBoardBtn").addEventListener("click", () => {
  const shareUrl = encodeSandboxShareURL();
  const shareMsg = `Can you solve my custom Qu0x! Sandbox board?\n🎲 Dice: [${diceValues.join(", ")}] → 🎯 Target: ${target}\nPlay here: ${shareUrl}`;
  navigator.clipboard.writeText(shareMsg).then(() => {
    alert("Copied shareable Sandbox challenge link & board details to clipboard!");
  }).catch(() => {
    prompt("Copy this link to share your Sandbox board:", shareUrl);
  });
});

// ==================== 150+ ACHIEVEMENTS SYSTEM ====================
function buildAllAchievements() {
  const dailyCleared = getValidDailyCount(bestScores, true);
  const reverseCleared = getValidDailyCount(lockedReverseDays, false);
  const eliteCleared = getValidDailyCount(bestEliteScores, true);
  const dailyGolfCleared = getValidDailyCount(lockedDailyGolfDays, false);
  const campCleared = Object.keys(campaignStars).length;
  const totalStars = getTotalCampaignStars();
  const threeStarLevels = Object.values(campaignStars).filter(s => s === 3).length;
  const golfCoursesCleared = Object.keys(golfStats.courseBests).length;
  const totalQu0x = getGlobalTotalQu0xSolved();

  let trifectaDays = 0;
  for (let d = 0; d <= maxDay; d++) {
    if (bestScores[d] === 0 && lockedReverseDays[d]?.score === 0 && bestEliteScores[d] === 0) {
      trifectaDays++;
    }
  }

  const list = [];

  [1, 5, 10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 650, 800, 1000, 1250, 1500, 2000, 2500, 3000].forEach(n => {
    list.push({
      cat: "general",
      title: `🌟 Solver Rank: ${n} Qu0x!s`,
      desc: `Accumulate ${n} total solved puzzles across all modes.`,
      unlocked: totalQu0x >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 35, 50, 75, 100, 150, 200, 250, 300, 365].forEach(n => {
    list.push({
      cat: "daily",
      title: `🎲 Daily Qu0x! (${n})`,
      desc: `Solve ${n} Daily Qu0x! puzzles.`,
      unlocked: dailyCleared >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 35, 50, 75, 100, 150, 200, 250, 300, 365].forEach(n => {
    list.push({
      cat: "daily",
      title: `🔄 !x0uQ Reverse Master (${n})`,
      desc: `Solve ${n} Daily !x0uQ puzzles.`,
      unlocked: reverseCleared >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 35, 50, 75, 100, 150, 200, 250, 300, 365].forEach(n => {
    list.push({
      cat: "daily",
      title: `☣️ Mutator Challenger (${n})`,
      desc: `Solve ${n} Daily Mutator puzzles.`,
      unlocked: eliteCleared >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 35, 50, 75, 100, 150, 200, 250, 300, 365].forEach(n => {
    list.push({
      cat: "daily",
      title: `⛳ Daily Golf Pro (${n})`,
      desc: `Solve ${n} Daily Golf holes.`,
      unlocked: dailyGolfCleared >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 40, 60, 80, 100].forEach(n => {
    list.push({
      cat: "daily",
      title: `👑 Daily Trifecta x${n}`,
      desc: `Clear Qu0x!, !x0uQ, and Mutator on the same day (${n} days).`,
      unlocked: trifectaDays >= n
    });
  });

  for (let w = 0; w < 20; w++) {
    const startIdx = w * LEVELS_PER_WORLD;
    let clearedInWorld = 0;
    for (let i = startIdx; i < startIdx + LEVELS_PER_WORLD; i++) {
      if (campaignStars[i]) clearedInWorld++;
    }
    list.push({
      cat: "campaign",
      title: `🗺️ World ${w + 1} Conqueror: ${worldNames[w]}`,
      desc: `Clear all 50 levels in World ${w + 1} (${clearedInWorld}/50).`,
      unlocked: clearedInWorld >= 50
    });
  }

  [10, 25, 50, 100, 200, 350, 500, 750, 1000, 1300, 1600, 2000, 2400, 2750, 3000].forEach(s => {
    list.push({
      cat: "campaign",
      title: `⭐ Star Collector (${s} Stars)`,
      desc: `Earn ${s} total stars in Campaign Mode.`,
      unlocked: totalStars >= s
    });
  });

  [1, 10, 25, 50, 100, 200, 350, 500, 750, 1000].forEach(p => {
    list.push({
      cat: "campaign",
      title: `✨ 3-Star Perfectionist (${p})`,
      desc: `Earn a 3-Star rating on ${p} Campaign levels.`,
      unlocked: threeStarLevels >= p
    });
  });

  golfCourses.forEach((c, cIdx) => {
    const best = golfStats.courseBests[c.id];
    let bestDesc = `Complete an 18-hole round on ${c.name}.`;
    if (best !== undefined) {
      const cPar = getCourseTotalPar(cIdx);
      const rel = best - cPar;
      const relStr = rel === 0 ? "E" : (rel > 0 ? `+${rel}` : `${rel}`);
      bestDesc = `Completed! Saved Best: ${relStr} (Par ${cPar}) — ${best} strokes.`;
    }
    list.push({
      cat: "golf",
      title: `⛳ Course Finisher: ${c.name}`,
      desc: bestDesc,
      unlocked: best !== undefined
    });
  });

  [1, 5, 10, 15, 20, 25].forEach(cCount => {
    list.push({
      cat: "golf",
      title: `🏌️ Tour Explorer (${cCount}/${golfCourses.length} Courses)`,
      desc: `Record a saved 18-hole score on ${cCount} different courses.`,
      unlocked: golfCoursesCleared >= cCount
    });
  });
  [1, 5, 10, 25, 50].forEach(rCount => {
    list.push({
      cat: "golf",
      title: `🏆 Club Regular (${rCount} Rounds)`,
      desc: `Finish ${rCount} full 18-hole rounds of Golf.`,
      unlocked: golfStats.rounds >= rCount
    });
  });
  [1, 10, 25, 50, 100].forEach(bCount => {
    list.push({
      cat: "golf",
      title: `🦅 Birdie Hunter (${bCount})`,
      desc: `Score ${bCount} career Birdies or Eagles (under Par).`,
      unlocked: golfStats.underPar >= bCount
    });
  });

  const sprintThresholds = [
    { key: "5", fastMs: 120000, proMs: 75000 },
    { key: "10", fastMs: 270000, proMs: 165000 },
    { key: "15", fastMs: 420000, proMs: 270000 },
    { key: "25", fastMs: 750000, proMs: 480000 },
    { key: "50", fastMs: 1620000, proMs: 1080000 }
  ];
  sprintThresholds.forEach(sp => {
    const rec = timedRecords[sp.key];
    list.push({
      cat: "timed",
      title: `⏱️ ${sp.key}-Sprint Finisher`,
      desc: `Complete a ${sp.key}-Qu0x! Timed Sprint.`,
      unlocked: rec !== null
    });
    list.push({
      cat: "timed",
      title: `⚡ ${sp.key}-Sprint Speedster`,
      desc: `Finish ${sp.key} Qu0x!s under ${formatTimeMs(sp.fastMs)}.`,
      unlocked: rec !== null && rec <= sp.fastMs
    });
    list.push({
      cat: "timed",
      title: `🚀 ${sp.key}-Sprint World Class`,
      desc: `Finish ${sp.key} Qu0x!s under ${formatTimeMs(sp.proMs)}.`,
      unlocked: rec !== null && rec <= sp.proMs
    });
  });

  [1, 5, 15, 30, 60, 100].forEach(sb => {
    list.push({
      cat: "sandbox",
      title: `🧪 Mad Scientist (${sb})`,
      desc: `Solve ${sb} custom boards in Sandbox Mode.`,
      unlocked: sandboxSolvedCount >= sb
    });
  });

  return list;
}

function updateStatsModal() {
  const dailyCleared = getValidDailyCount(bestScores, true);
  const reverseCleared = getValidDailyCount(lockedReverseDays, false);
  const eliteCleared = getValidDailyCount(bestEliteScores, true);
  const dailyGolfCleared = getValidDailyCount(lockedDailyGolfDays, false);
  const campCleared = Object.keys(campaignStars).length;
  const totalStars = getTotalCampaignStars();
  const golfCoursesCleared = Object.keys(golfStats.courseBests).length;
  const totalQu0x = getGlobalTotalQu0xSolved();
  const { currentStreak, bestStreak } = computeDailyStreaks();

  document.getElementById("statTotalQu0x").innerText = totalQu0x;
  document.getElementById("statDailyStreak").innerText = `🔥 ${currentStreak}`;
  document.getElementById("statBestStreak").innerText = `🏆 ${bestStreak}`;
  document.getElementById("statDailySolved").innerText = dailyCleared;
  document.getElementById("statReverseSolved").innerText = reverseCleared;
  document.getElementById("statEliteSolved").innerText = eliteCleared;
  document.getElementById("statDailyGolfSolved").innerText = dailyGolfCleared;
  document.getElementById("statCampaignLvl").innerText = `${campCleared} / 1000`;
  document.getElementById("statCampaignStars").innerText = `${totalStars} ⭐`;
  document.getElementById("statGolfCourses").innerText = `${golfCoursesCleared} / ${golfCourses.length}`;
  renderDailyHeatmap();

  const allAchs = buildAllAchievements();
  const unlockedCount = allAchs.filter(a => a.unlocked).length;
  document.getElementById("achUnlockedCounter").innerText = `${unlockedCount} / ${allAchs.length}`;

  const filter = document.getElementById("achFilterSelect").value;
  const filtered = filter === "all" ? allAchs : allAchs.filter(a => a.cat === filter);

  const list = document.getElementById("achievementsList");
  list.innerHTML = "";
  filtered.forEach(a => {
    const div = document.createElement("div");
    div.className = `ach-item ${a.unlocked ? "unlocked" : ""}`;
    div.innerHTML = `
      <div>
        <div class="ach-title">${a.title}</div>
        <div class="ach-desc">${a.desc}</div>
      </div>
      <div>${a.unlocked ? "✅" : "🔒"}</div>
    `;
    list.appendChild(div);
  });
}

document.getElementById("achFilterSelect").addEventListener("change", () => {
  updateStatsModal();
});

function toggleStatsModal(show) {
  const modal = document.getElementById("statsModal");
  if (show) {
    updateStatsModal();
    modal.classList.remove("hidden");
  } else {
    modal.classList.add("hidden");
  }
}

document.getElementById("openStatsBtn").onclick = () => toggleStatsModal(true);
document.getElementById("closeStatsBtn").onclick = () => toggleStatsModal(false);
document.getElementById("statsModal").onclick = (e) => {
  if (e.target.id === "statsModal") toggleStatsModal(false);
};

document.getElementById("openHelpBtn").onclick = () => {
  const details = document.getElementById("instructionsBox");
  details.open = !details.open;
  details.scrollIntoView({ behavior: "smooth", block: "nearest" });
};

document.getElementById("resetProgressBtn").onclick = () => {
  if (confirm("Are you sure you want to wipe ALL saved scores, stars, golf course bests, and records?")) {
    localStorage.clear();
    location.reload();
  }
};

// ==================== CELEBRATIONS (FIRE / ICE / TOXIC SLUDGE) ====================
let celebrationTimeoutId = null;

function launchCelebrationFX(modeType) {
  const overlay = document.getElementById("celebrationOverlay");
  const container = document.getElementById("celebrationParticles");
  const floor = document.getElementById("celebrationFloor");
  if (!overlay || !container) return;

  if (celebrationTimeoutId) {
    clearTimeout(celebrationTimeoutId);
    celebrationTimeoutId = null;
  }

  container.innerHTML = "";
  overlay.classList.remove("hidden");

  document.body.classList.remove("screen-flash-blaze", "screen-flash-ice", "screen-flash-toxic", "screen-flash-golf");
  if (floor) floor.classList.remove("floor-ice", "floor-toxic", "floor-golf");
  void document.body.offsetWidth;

  if (modeType === "reverse") {
    // ===== ICE & BLIZZARD CELEBRATION (!x0uQ) =====
    document.body.classList.add("screen-flash-ice");
    if (floor) floor.classList.add("floor-ice");

    const iceIcons = ["❄️", "❄️", "🧊", "🌨️", "💠", "✨", "🌬️"];
    for (let i = 0; i < 42; i++) {
      const el = document.createElement("span");
      el.className = "falling-ice";
      el.innerText = iceIcons[i % iceIcons.length];
      el.style.left = `${Math.random() * 98}%`;
      el.style.fontSize = `${1.4 + Math.random() * 2.0}rem`;
      el.style.setProperty("--dur", `${2.0 + Math.random() * 1.5}s`);
      el.style.setProperty("--drift", `${(Math.random() - 0.5) * 110}px`);
      el.style.animationDelay = `${Math.random() * 0.7}s`;
      container.appendChild(el);
    }

    if (typeof confetti === "function") {
      const iceColors = ["#e0fbfc", "#90e0ef", "#00b4d8", "#0077b6", "#caf0f8", "#ffffff"];
      // Gentle falling snow / frost crystals from the top across the screen
      confetti({
        particleCount: 110,
        angle: 270,
        spread: 150,
        startVelocity: 24,
        gravity: 0.55,
        scalar: 1.05,
        colors: iceColors,
        origin: { x: 0.5, y: 0.05 }
      });
      setTimeout(() => {
        confetti({
          particleCount: 80,
          angle: 260,
          spread: 130,
          startVelocity: 22,
          gravity: 0.5,
          colors: iceColors,
          origin: { x: 0.25, y: 0.05 }
        });
        confetti({
          particleCount: 80,
          angle: 280,
          spread: 130,
          startVelocity: 22,
          gravity: 0.5,
          colors: iceColors,
          origin: { x: 0.75, y: 0.05 }
        });
      }, 320);
    }
  } else if (modeType === "elite") {
    // ===== TOXIC SLUDGE & RADIOACTIVE BUBBLES CELEBRATION (Mutator) =====
    document.body.classList.add("screen-flash-toxic");
    if (floor) floor.classList.add("floor-toxic");

    // Top ceiling neon sludge drips
    for (let d = 0; d < 16; d++) {
      const drip = document.createElement("div");
      drip.className = "toxic-drip-top";
      drip.style.left = `${3 + d * 6.2 + (Math.random() * 2 - 1)}%`;
      drip.style.height = `${55 + Math.random() * 65}px`;
      drip.style.setProperty("--dur", `${2.1 + Math.random() * 0.9}s`);
      drip.style.animationDelay = `${Math.random() * 0.35}s`;
      container.appendChild(drip);
    }

    // Rising glowing neon green sludge bubbles
    for (let b = 0; b < 28; b++) {
      const bubble = document.createElement("div");
      bubble.className = "toxic-bubble";
      const size = 14 + Math.random() * 28;
      bubble.style.width = `${size}px`;
      bubble.style.height = `${size}px`;
      bubble.style.left = `${Math.random() * 98}%`;
      bubble.style.setProperty("--dur", `${1.7 + Math.random() * 1.4}s`);
      bubble.style.setProperty("--drift", `${(Math.random() - 0.5) * 85}px`);
      bubble.style.animationDelay = `${Math.random() * 0.7}s`;
      container.appendChild(bubble);
    }

    // Toxic symbols & radioactive icons
    const toxicIcons = ["☣️", "🧪", "🟢", "💚", "⚡", "☢️"];
    for (let i = 0; i < 22; i++) {
      const el = document.createElement("span");
      el.className = "toxic-emoji";
      el.innerText = toxicIcons[i % toxicIcons.length];
      el.style.left = `${Math.random() * 96}%`;
      el.style.fontSize = `${1.6 + Math.random() * 1.8}rem`;
      el.style.setProperty("--dur", `${1.8 + Math.random() * 1.3}s`);
      el.style.setProperty("--drift", `${(Math.random() - 0.5) * 95}px`);
      el.style.animationDelay = `${Math.random() * 0.6}s`;
      container.appendChild(el);
    }

    if (typeof confetti === "function") {
      const toxicColors = ["#39ff14", "#70e000", "#ccff33", "#38b000", "#008000", "#adff2f"];
      confetti({
        particleCount: 120,
        spread: 100,
        startVelocity: 44,
        shapes: ["circle"],
        scalar: 1.25,
        colors: toxicColors,
        origin: { x: 0.5, y: 0.68 }
      });
      setTimeout(() => {
        confetti({
          particleCount: 70,
          angle: 75,
          spread: 70,
          startVelocity: 46,
          shapes: ["circle"],
          colors: toxicColors,
          origin: { x: 0.2, y: 0.85 }
        });
        confetti({
          particleCount: 70,
          angle: 105,
          spread: 70,
          startVelocity: 46,
          shapes: ["circle"],
          colors: toxicColors,
          origin: { x: 0.8, y: 0.85 }
        });
      }, 260);
    }
  } else if (modeType === "dailygolf" || modeType === "golf") {
    // ===== GOLF & FAIRWAY GRASS CELEBRATION (Daily Golf & Golf 18 holes) =====
    document.body.classList.add("screen-flash-golf");
    if (floor) floor.classList.add("floor-golf");

    // Sprouting swaying fairway grass blades along the bottom
    for (let g = 0; g < 65; g++) {
      const blade = document.createElement("div");
      blade.className = "grass-blade";
      blade.style.left = `${(g / 65) * 100 + (Math.random() * 1.4 - 0.7)}%`;
      blade.style.height = `${48 + Math.random() * 82}px`;
      blade.style.width = `${6 + Math.random() * 7}px`;
      blade.style.setProperty("--dur", `${2.1 + Math.random() * 0.9}s`);
      blade.style.setProperty("--sway", `${(Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 12)}deg`);
      blade.style.animationDelay = `${Math.random() * 0.3}s`;
      container.appendChild(blade);
    }

    // Arcing golf balls, flags, clovers, and trophies
    const golfIcons = ["⛳", "🏌️", "⚪", "🍀", "🌿", "🏆", "🌱"];
    for (let i = 0; i < 28; i++) {
      const el = document.createElement("span");
      el.className = "golf-particle";
      el.innerText = golfIcons[i % golfIcons.length];
      el.style.left = `${10 + Math.random() * 80}%`;
      el.style.fontSize = `${1.5 + Math.random() * 1.8}rem`;
      el.style.setProperty("--dur", `${1.8 + Math.random() * 1.1}s`);
      el.style.setProperty("--drift", `${(Math.random() - 0.5) * 180}px`);
      el.style.animationDelay = `${Math.random() * 0.55}s`;
      container.appendChild(el);
    }

    if (typeof confetti === "function") {
      const golfColors = ["#2d6a4f", "#40916c", "#52b788", "#95d5b2", "#ffd166", "#ffffff"];
      confetti({
        particleCount: 115,
        spread: 85,
        startVelocity: 46,
        colors: golfColors,
        origin: { x: 0.5, y: 0.65 }
      });
      setTimeout(() => {
        confetti({
          particleCount: 65,
          angle: 65,
          spread: 55,
          startVelocity: 48,
          colors: golfColors,
          origin: { x: 0.15, y: 0.78 }
        });
        confetti({
          particleCount: 65,
          angle: 115,
          spread: 55,
          startVelocity: 48,
          colors: golfColors,
          origin: { x: 0.85, y: 0.78 }
        });
      }, 240);
    }
  } else {
    // ===== CLASSIC FIRE, CONFETTI & FIREWORKS CELEBRATION (Daily Qu0x! & Arcade) =====
    document.body.classList.add("screen-flash-blaze");

    const flameIcons = ["🔥", "🔥", "🔥", "💥", "✨", "⚡", "🧨", "🌟"];
    for (let i = 0; i < 34; i++) {
      const el = document.createElement("span");
      el.className = "rising-flame";
      el.innerText = flameIcons[i % flameIcons.length];
      el.style.left = `${Math.random() * 98}%`;
      el.style.fontSize = `${1.6 + Math.random() * 2.1}rem`;
      el.style.setProperty("--dur", `${1.6 + Math.random() * 1.5}s`);
      el.style.setProperty("--drift", `${(Math.random() - 0.5) * 90}px`);
      el.style.animationDelay = `${Math.random() * 0.65}s`;
      container.appendChild(el);
    }

    if (typeof confetti === "function") {
      const fireColors = ["#ff4500", "#ff8c00", "#ffd700", "#ff007f", "#00e5ff", "#a200ff", "#2ecc71"];

      confetti({
        particleCount: 130,
        spread: 95,
        startVelocity: 48,
        colors: fireColors,
        origin: { x: 0.5, y: 0.58 }
      });

      setTimeout(() => {
        confetti({
          particleCount: 75,
          angle: 60,
          spread: 65,
          startVelocity: 52,
          colors: fireColors,
          origin: { x: 0.05, y: 0.72 }
        });
        confetti({
          particleCount: 75,
          angle: 120,
          spread: 65,
          startVelocity: 52,
          colors: fireColors,
          origin: { x: 0.95, y: 0.72 }
        });
      }, 220);

      setTimeout(() => {
        confetti({
          particleCount: 85,
          spread: 360,
          ticks: 90,
          gravity: 0.75,
          scalar: 1.15,
          colors: fireColors,
          origin: { x: 0.28, y: 0.28 }
        });
        confetti({
          particleCount: 85,
          spread: 360,
          ticks: 90,
          gravity: 0.75,
          scalar: 1.15,
          colors: fireColors,
          origin: { x: 0.72, y: 0.28 }
        });
      }, 520);
    }
  }

  celebrationTimeoutId = setTimeout(() => {
    overlay.classList.add("hidden");
    container.innerHTML = "";
  }, 3100);
}

function applyQu0xBannerStyle(seedVal) {
  const rand = mulberry32(seedVal + 1);
  const emoji1 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];
  const emoji2 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];

  qu0xAnimation.classList.remove("celeb-theme-ice", "celeb-theme-toxic", "celeb-theme-golf");

  if (currentMode === "daily") {
    qu0xAnimation.innerHTML = `
      <span class="emoji">🔥${emoji1}</span>
      <img src="qu0x-logo2.png" alt="Qu0x!" class="celeb-logo-hero" />
      <span class="emoji">${emoji2}🔥</span>
    `;
  } else if (currentMode === "reverse") {
    qu0xAnimation.classList.add("celeb-theme-ice");
    qu0xAnimation.innerHTML = `
      <span class="emoji">❄️🧊</span>
      <img src="qu0x-logo2.png" alt="!x0uQ" class="celeb-logo-hero logo-reversed" />
      <span class="emoji">🧊❄️</span>
    `;
  } else if (currentMode === "elite") {
    qu0xAnimation.classList.add("celeb-theme-toxic");
    qu0xAnimation.innerHTML = `
      <span class="emoji">☣️🧪</span>
      <img src="qu0x-logo2.png" alt="Mutator Qu0x!" class="celeb-logo-hero logo-toxic" />
      <span class="emoji">🧪☣️</span>
    `;
  } else if (currentMode === "dailygolf" || currentMode === "golf") {
    qu0xAnimation.classList.add("celeb-theme-golf");
    qu0xAnimation.innerHTML = `
      <span class="emoji">⛳🌿</span>
      <img src="qu0x-logo2.png" alt="Daily Golf Qu0x!" class="celeb-logo-hero logo-golf" />
      <span class="emoji">🏌️🏆</span>
    `;
  } else {
    qu0xAnimation.innerHTML = `
      <span class="emoji">🔥${emoji1}</span>
      <span style="font-weight:900; letter-spacing:2px;">Qu0x!</span>
      <span class="emoji">${emoji2}🔥</span>
    `;
  }
}

function animateQu0x(seedVal) {
  applyQu0xBannerStyle(seedVal);
  qu0xAnimation.classList.remove("hidden");
  const modeSoundMap = {
    daily: "win_daily",
    reverse: "win_reverse",
    elite: "win_elite",
    dailygolf: "win_golf",
    golf: "win_golf"
  };
  playSoundFX(modeSoundMap[currentMode] || "win_daily");

  launchCelebrationFX(currentMode);

  setTimeout(() => {
    if (!isCurrentPuzzleLocked()) {
      qu0xAnimation.classList.add("hidden");
    }
  }, 3100);
}

function showQu0xBanner(seedVal) {
  applyQu0xBannerStyle(seedVal);
  qu0xAnimation.classList.remove("hidden");
}

// ==================== MASTER GAME RENDERER ====================
function renderGame(day) {
  maxDay = getDayIndex(new Date());
  currentDay = Math.max(0, Math.min(day, maxDay));
  generatePuzzle(currentDay);
  updateDayNavControls();
  if (typeof updateConstraintButtonStates === "function") {
    updateConstraintButtonStates();
  }

  const locked = isCurrentPuzzleLocked();
  if (locked && currentMode === "reverse" && lockedReverseDays[currentDay]?.tokens) {
    reverseTokens = JSON.parse(JSON.stringify(lockedReverseDays[currentDay].tokens));
    activeSlotIdx = -1;
  }

  renderDice();

  if (isSlotMode()) {
    renderSlotExpressionBox();
    evaluateExpression();
  } else {
    expressionBox.classList.remove("reverse-formula-flow");
    if (locked) {
      const savedExpr = currentMode === "daily"
        ? lockedDays[currentDay]?.expression
        : (currentMode === "scales"
          ? lockedScalesDays[currentDay]?.expression
          : (currentMode === "twins"
            ? lockedTwinsDays[currentDay]?.expression
            : lockedEliteDays[currentDay]?.expression));
      expressionBox.innerText = savedExpr || "";
      evaluateExpression();
    } else if (currentMode === "dailygolf" && lockedDailyGolfDays[currentDay]) {
      const dgSaved = lockedDailyGolfDays[currentDay];
      if (!isSavedDailyGolfValidForBoard(dgSaved, diceValues, target, activeConstraints?.blockedOps || [])) {
        delete lockedDailyGolfDays[currentDay];
        localStorage.setItem("qu0xLockedDailyGolfDays", JSON.stringify(lockedDailyGolfDays));
        populateDropdown();
        expressionBox.innerText = "";
        evaluationBox.innerText = "?";
      } else if (dailyGolfReplayingDay !== currentDay) {
        loadDailyGolfExpressionOntoBoard(dgSaved.expression);
      } else {
        expressionBox.innerText = "";
        evaluationBox.innerText = "?";
      }
    } else {
      expressionBox.innerText = "";
      evaluationBox.innerText = "?";
    }
    updateDailyGolfSolvedUI(currentDay);
  }

  targetBox.innerText = `🎯 Target: ${target}`;

  document.getElementById("dailyBestScore").innerText =
    bestScores[currentDay] !== undefined ? `${bestScores[currentDay]}` : "N/A";
  const dailyDone = getValidDailyCount(bestScores, true);
  document.getElementById("completionRatio").innerText = `${dailyDone}/${maxDay + 1}`;

  const reverseDoneCount = getValidDailyCount(lockedReverseDays, false);
  document.getElementById("reverseStatusText").innerText = lockedReverseDays[currentDay] ? "⭐ Solved" : "Unsolved";
  document.getElementById("reverseCompletionRatio").innerText = `${reverseDoneCount}/${maxDay + 1}`;

  document.getElementById("eliteBestScore").innerText =
    bestEliteScores[currentDay] !== undefined ? `${bestEliteScores[currentDay]}` : "N/A";
  const eliteDone = getValidDailyCount(bestEliteScores, true);
  document.getElementById("eliteCompletionRatio").innerText = `${eliteDone}/${maxDay + 1}`;

  const dgEntry = lockedDailyGolfDays[currentDay];
  if (dgEntry) {
    const tier = getGolfScoreTier(dgEntry.strokes, dgEntry.par);
    document.getElementById("dailyGolfTodayBest").innerText = `${dgEntry.strokes} strokes — ${tier.short}`;
  } else {
    document.getElementById("dailyGolfTodayBest").innerText = "Unsolved";
  }
  const dgDone = getValidDailyCount(lockedDailyGolfDays, false);
  let dgParOrBetter = 0;
  for (let d = 0; d <= maxDay; d++) {
    if (lockedDailyGolfDays[d] && lockedDailyGolfDays[d].strokes <= lockedDailyGolfDays[d].par) {
      dgParOrBetter++;
    }
  }
  document.getElementById("dailyGolfCompletionRatio").innerText = `${dgDone}/${maxDay + 1}`;
  document.getElementById("dailyGolfParClears").innerText = `${dgParOrBetter}`;

  const { currentStreak, atRiskToday } = computeDailyStreaks();
  const qu0xStreak = computeStreakForPredicate(d => bestScores[d] === 0).currentStreak;
  const reverseStreak = computeStreakForPredicate(d => lockedReverseDays[d]?.score === 0).currentStreak;
  const eliteStreak = computeStreakForPredicate(d => bestEliteScores[d] === 0).currentStreak;
  const golfDailyStreak = computeStreakForPredicate(d => lockedDailyGolfDays[d]?.score === 0).currentStreak;

  const streakBadgeEl = document.getElementById("headerStreakBadge");
  if (streakBadgeEl) {
    if (currentStreak > 0 && atRiskToday) {
      streakBadgeEl.innerText = `⏳ ${currentStreak}`;
      streakBadgeEl.title = `Streak at risk (${currentStreak} day${currentStreak === 1 ? "" : "s"}) — solve any Daily mode today to keep it alive!`;
    } else {
      streakBadgeEl.innerText = `🔥 ${currentStreak}`;
      streakBadgeEl.title = currentStreak > 0
        ? `Active Daily Streak: ${currentStreak} day${currentStreak === 1 ? "" : "s"}!`
        : "Solve any Daily puzzle today to start a streak!";
    }
  }
  document.getElementById("dailyStreakText").innerText = `🔥 ${qu0xStreak} Day${qu0xStreak === 1 ? "" : "s"}`;
  document.getElementById("reverseStreakText").innerText = `🔥 ${reverseStreak} Day${reverseStreak === 1 ? "" : "s"}`;
  document.getElementById("eliteStreakText").innerText = `🔥 ${eliteStreak} Day${eliteStreak === 1 ? "" : "s"}`;
  const dgStreakEl = document.getElementById("dailyGolfStreakText");
  if (dgStreakEl) {
    dgStreakEl.innerText = `🔥 ${golfDailyStreak} Day${golfDailyStreak === 1 ? "" : "s"}`;
  }

  const globalTotal = getGlobalTotalQu0xSolved();
  document.querySelectorAll(".global-total-qu0x").forEach(el => {
    el.innerText = globalTotal;
  });

  document.getElementById("sbSolvedCount").innerText = sandboxSolvedCount;

  expressionBox.style.pointerEvents = locked ? "none" : "auto";

  if (locked) {
    const seedOffset = currentMode === "elite" ? 9999 : (currentMode === "reverse" ? 4444 : 0);
    showQu0xBanner(day + seedOffset);
    document.getElementById("shareBtn").classList.remove("hidden");
  } else if (currentMode === "dailygolf" && lockedDailyGolfDays[day]) {
    qu0xAnimation.classList.add("hidden");
    document.getElementById("shareBtn").classList.remove("hidden");
  } else {
    qu0xAnimation.classList.add("hidden");
    document.getElementById("shareBtn").classList.add("hidden");
  }

  if (currentMode === "campaign") renderCampaignUI();
  if (currentMode === "timed") updateTimedScoreboard();
  if (currentMode === "golf") renderGolfUI();
  if (currentMode === "cross") renderCrossGridUI();

  updateConstraintButtonStates();
}

// ==================== MODE SWITCHING ====================
function switchMode(newMode) {
  if (timedInterval) {
    clearInterval(timedInterval);
    timedInterval = null;
    timedActive = false;
  }

  currentMode = newMode;
  dailyGolfReplayingDay = null;

  document.querySelectorAll(".mode-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.mode === newMode);
  });

  const isDayMode = ["daily", "reverse", "elite", "dailygolf", "scales", "twins"].includes(newMode);
  document.getElementById("dayNavPanel").classList.toggle("hidden", !isDayMode);
  document.getElementById("eliteRuleRow").classList.toggle("hidden", newMode !== "elite");
  document.getElementById("reverseHintRow").classList.toggle("hidden", newMode !== "reverse");
  document.getElementById("dailyGolfRow").classList.toggle("hidden", newMode !== "dailygolf");
  document.getElementById("dailyGolfTierStrip").classList.toggle("hidden", newMode !== "dailygolf");
  document.getElementById("scalesHintRow").classList.toggle("hidden", newMode !== "scales");
  document.getElementById("chaosTwinsRow").classList.toggle("hidden", newMode !== "twins");
  document.querySelector(".expression-section").classList.toggle("hidden", newMode === "cross");
  buttonGrid.classList.toggle("hidden", newMode === "cross");
  const dgBanner = document.getElementById("dailyGolfSolvedBanner");
  if (dgBanner && newMode !== "dailygolf") dgBanner.classList.add("hidden");

  const toast = document.getElementById("golfHoleToast");
  if (toast) toast.classList.add("hidden");

  const titles = {
    daily: "🎲 Daily Qu0x! Puzzle (Target 1–100)",
    reverse: "🔄 Daily !x0uQ Puzzle (Target 1–100)",
    elite: "☣️ Daily Mutator Challenge",
    dailygolf: "⛳ Daily Golf Hole (Replay to Beat Par!)",
    scales: "⚖️ Daily Scales of Balance (Left = Right)",
    twins: "🔀 Daily Chaos Twins (Swap 1 Op for Target B)"
  };
  if (titles[newMode]) {
    document.getElementById("modeBannerTitle").innerText = titles[newMode];
  }

  document.getElementById("timedPanel").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("campaignPanel").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("golfPanel").classList.toggle("hidden", newMode !== "golf");
  document.getElementById("crossPanel").classList.toggle("hidden", newMode !== "cross");
  document.getElementById("sandboxPanel").classList.toggle("hidden", newMode !== "sandbox");

  document.getElementById("dailyScoreboard").classList.toggle("hidden", newMode !== "daily");
  document.getElementById("reverseScoreboard").classList.toggle("hidden", newMode !== "reverse");
  document.getElementById("eliteScoreboard").classList.toggle("hidden", newMode !== "elite");
  document.getElementById("dailyGolfScoreboard").classList.toggle("hidden", newMode !== "dailygolf");
  document.getElementById("timedScoreboard").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("campaignScoreboard").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("golfScoreboard").classList.toggle("hidden", newMode !== "golf");
  document.getElementById("scalesScoreboard").classList.toggle("hidden", newMode !== "scales");
  document.getElementById("twinsScoreboard").classList.toggle("hidden", newMode !== "twins");
  document.getElementById("crossScoreboard").classList.toggle("hidden", newMode !== "cross");
  document.getElementById("sandboxScoreboard").classList.toggle("hidden", newMode !== "sandbox");

  if (isDayMode) {
    maxDay = getDayIndex(new Date());
    if (currentDay > maxDay) currentDay = maxDay;
    if (currentDay < 0) currentDay = 0;
    populateDropdown();
  }

  if (newMode === "campaign") {
    currentCampaignIdx = getHighestUnlockedCampaignIdx();
    browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
  }
  if (newMode === "cross") {
    currentCrossIdx = getHighestUnlockedCrossIdx();
  }

  if (newMode === "golf") {
    initGolfCourseRound(activeGolfCourseIdx, false);
  }

  if (newMode === "timed") {
    const fmt = document.getElementById("timedGoalSelect").value;
    document.getElementById("timedProgress").innerText = `0 / ${fmt}`;
    document.getElementById("timedClock").innerText = "00:00.0";
    document.getElementById("startTimedBtn").innerText = "▶ Start";
    document.getElementById("skipTimedBtn").classList.add("hidden");
  }

  renderGame(currentDay);
}

document.querySelectorAll(".mode-tab").forEach(tab => {
  tab.addEventListener("click", () => switchMode(tab.dataset.mode));
});

// ==================== DAILY SUITE NAVIGATION & SHARE ====================
function updateDayNavControls() {
  maxDay = getDayIndex(new Date());
  if (currentDay > maxDay) currentDay = maxDay;
  if (currentDay < 0) currentDay = 0;

  const prevBtn = document.getElementById("prevDay");
  const nextBtn = document.getElementById("nextDay");
  if (prevBtn) prevBtn.disabled = currentDay <= 0;
  if (nextBtn) nextBtn.disabled = currentDay >= maxDay;
  if (dropdown && dropdown.options.length > 0) {
    dropdown.value = String(currentDay);
  }
}

document.getElementById("prevDay").onclick = () => {
  maxDay = getDayIndex(new Date());
  if (currentDay > 0) {
    dailyGolfReplayingDay = null;
    currentDay = currentDay - 1;
    populateDropdown();
    renderGame(currentDay);
  }
};

document.getElementById("nextDay").onclick = () => {
  maxDay = getDayIndex(new Date());
  if (currentDay < maxDay) {
    dailyGolfReplayingDay = null;
    currentDay = currentDay + 1;
    populateDropdown();
    renderGame(currentDay);
  }
};

function populateDropdown() {
  dropdown.innerHTML = "";
  for (let i = 0; i <= maxDay; i++) {
    const option = document.createElement("option");
    option.value = i;
    let isSolved = false;
    let icon = "⭐ ";
    if (currentMode === "elite") {
      isSolved = lockedEliteDays[i] && lockedEliteDays[i].score === 0;
      icon = "☣️ ";
    } else if (currentMode === "reverse") {
      isSolved = lockedReverseDays[i] && lockedReverseDays[i].score === 0;
      icon = "🔄 ";
    } else if (currentMode === "dailygolf") {
      isSolved = lockedDailyGolfDays[i] && lockedDailyGolfDays[i].score === 0;
      icon = "⛳ ";
    } else if (currentMode === "scales") {
      isSolved = lockedScalesDays[i] && lockedScalesDays[i].score === 0;
      icon = "⚖️ ";
    } else if (currentMode === "twins") {
      isSolved = lockedTwinsDays[i] && lockedTwinsDays[i].score === 0;
      icon = "🔀 ";
    } else {
      isSolved = lockedDays[i] && lockedDays[i].score === 0;
    }
    const prefix = isSolved ? icon : "";
    option.text = `${prefix}Game #${i + 1} (${getDateFromDayIndex(i)})`;
    dropdown.appendChild(option);
  }
  dropdown.value = String(currentDay);
  updateDayNavControls();
}

dropdown.addEventListener("change", (e) => {
  const selectedDay = Number(e.target.value);
  if (selectedDay >= 0 && selectedDay <= maxDay) {
    dailyGolfReplayingDay = null;
    renderGame(selectedDay);
  }
});

document.getElementById("shareBtn").addEventListener("click", () => {
  const rawExpr = isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText;
  const shareableExpr = expressionToShareable(rawExpr);
  if (currentMode === "sandbox") {
    const shareUrl = encodeSandboxShareURL();
    const shareText = `Qu0x! 🧪 Sandbox Solved!\n🎲 Dice: [${diceValues.join(", ")}] → 🎯 Target: ${target}\nMy Solution: ${shareableExpr}\nTry this board: ${shareUrl}`;
    navigator.clipboard.writeText(shareText).then(() => {
      alert("Copied your Sandbox solution & challenge link to clipboard!");
    });
    return;
  }
  const gameNumber = currentDay + 1;
  let tag = "";
  if (currentMode === "elite") tag = " ☣️ MUTATOR";
  else if (currentMode === "reverse") tag = " 🔄 !x0uQ";
  else if (currentMode === "dailygolf") {
    const dg = lockedDailyGolfDays[currentDay];
    const tier = dg ? getGolfScoreTier(dg.strokes, dg.par) : null;
    const scoreInfo = dg ? ` — ${tier.short} (${dg.strokes}/${dg.par} strokes)` : "";
    tag = ` ⛳ GOLF${scoreInfo}`;
  }
  const shareText = `Qu0x! #${gameNumber}${tag}: ${shareableExpr}`;
  navigator.clipboard.writeText(shareText).then(() => {
    alert("Copied your Qu0x! result to clipboard!");
  });
});

// ==================== THEME INITIALIZATION ====================
document.addEventListener("DOMContentLoaded", () => {
  const themeSelector = document.getElementById('themeSelector');
  if (!themeSelector) return;

  function applyTheme(theme) {
    document.body.className = '';
    if (theme !== 'default') {
      document.body.classList.add(`theme-${theme}`);
    }
    localStorage.setItem('qu0xTheme', theme);
  }

  themeSelector.addEventListener('change', (e) => applyTheme(e.target.value));

  const savedTheme = localStorage.getItem('qu0xTheme') || 'default';
  themeSelector.value = savedTheme;
  applyTheme(savedTheme);
});

// ==================== SCALES, TWINS & CROSS-QU0X! EVENT LISTENERS ====================
const twinsSwapIdxEl = document.getElementById("twinsSwapIdxSelect");
if (twinsSwapIdxEl) twinsSwapIdxEl.addEventListener("change", updateTwinsPreview);
const twinsSwapOpEl = document.getElementById("twinsSwapOpSelect");
if (twinsSwapOpEl) twinsSwapOpEl.addEventListener("change", updateTwinsPreview);

const crossWorldSel = document.getElementById("crossWorldSelect");
if (crossWorldSel) {
  for (let w = 0; w < CROSS_TOTAL_LEVELS / CROSS_LEVELS_PER_WORLD; w++) {
    const opt = document.createElement("option");
    opt.value = String(w);
    opt.text = `World ${w + 1} (Lv ${w * CROSS_LEVELS_PER_WORLD + 1}–${(w + 1) * CROSS_LEVELS_PER_WORLD})`;
    crossWorldSel.appendChild(opt);
  }
  crossWorldSel.addEventListener("change", (e) => {
    currentCrossIdx = Number(e.target.value) * CROSS_LEVELS_PER_WORLD;
    renderGame(0);
  });
}

const crossPrevBtn = document.getElementById("crossPrevBtn");
if (crossPrevBtn) crossPrevBtn.addEventListener("click", () => {
  if (currentCrossIdx > 0) {
    currentCrossIdx--;
    renderGame(0);
  }
});

const crossNextBtn = document.getElementById("crossNextBtn");
if (crossNextBtn) crossNextBtn.addEventListener("click", () => {
  if (currentCrossIdx < CROSS_TOTAL_LEVELS - 1) {
    currentCrossIdx++;
    renderGame(0);
  }
});

const crossClearGridBtn = document.getElementById("crossClearGridBtn");
if (crossClearGridBtn) crossClearGridBtn.addEventListener("click", () => {
  crossGridSlots = Array(9).fill(null);
  crossSelectedDieIdx = -1;
  usedDice = [];
  renderDice();
  renderCrossGridUI();
});

// ==================== BOOTSTRAP ====================
const initialGolfCourse = typeof savedGolfRounds.activeCourseIdx === "number" ? savedGolfRounds.activeCourseIdx : 0;
initGolfCourseRound(initialGolfCourse);
buildButtons();
populateWorldSelector();
populateGolfCourseSelector();
populateDropdown();

pendingSharedSandbox = parseSharedSandboxFromURL();
if (pendingSharedSandbox) {
  switchMode("sandbox");
} else {
  renderGame(currentDay);
}


// ==================== USER LOGIN, ACCOUNT SWITCHER & SYNC CODE ====================
function buildCompactSyncPayload() {
  const raw = captureCurrentProgressSnapshot();
  const compact = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v && v !== "{}" && v !== "0" && v !== '{"5":null,"10":null,"15":null,"25":null,"50":null}') {
      compact[k] = v;
    }
  }
  return {
    v: 1,
    u: currentUserProfile ? currentUserProfile.username : "Player",
    p: currentUserProfile ? (currentUserProfile.pin || "") : "",
    d: compact
  };
}

function encodeProfileSyncCode() {
  const payload = buildCompactSyncPayload();
  const jsonStr = JSON.stringify(payload);
  const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
  return `QU0X-SYNC-${b64}`;
}

function decodeProfileSyncCode(inputStr) {
  const trimmed = (inputStr || "").trim();
  if (!trimmed.startsWith("QU0X-SYNC-")) throw new Error("Invalid Sync Code format.");
  const b64 = trimmed.slice("QU0X-SYNC-".length);
  const jsonStr = decodeURIComponent(escape(atob(b64)));
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed.d !== "object") throw new Error("Corrupted Sync Code data.");
  return parsed;
}

function updateHeaderAuthButton() {
  const btn = document.getElementById("openAuthBtn");
  if (!btn) return;
  if (currentUserProfile && currentUserProfile.username) {
    btn.innerText = `👤 ${currentUserProfile.username}`;
    btn.classList.add("logged-in");
    btn.title = `Signed in as ${currentUserProfile.username} (Click for Account & Sync)`;
  } else {
    btn.innerText = "👤 Sign In";
    btn.classList.remove("logged-in");
    btn.title = "Sign In or Transfer Progress";
  }
}

function renderSavedProfilesChips() {
  const section = document.getElementById("savedProfilesSection");
  const list = document.getElementById("savedProfilesList");
  if (!section || !list) return;

  const accounts = Object.values(allUserAccounts);
  if (accounts.length === 0) {
    section.classList.add("hidden");
    return;
  }

  section.classList.remove("hidden");
  list.innerHTML = "";
  accounts.forEach(acc => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "profile-chip-btn";
    chip.innerText = `${acc.pin ? "🔒 " : "👤 "}${acc.username}`;
    chip.onclick = () => {
      document.getElementById("authUsernameInput").value = acc.username;
      document.getElementById("authPinInput").focus();
    };
    list.appendChild(chip);
  });
}

function openAuthModal(forceSwitchView = false) {
  const modal = document.getElementById("authModal");
  const outView = document.getElementById("authLoggedOutView");
  const inView = document.getElementById("authLoggedInView");
  const errBox = document.getElementById("authErrorMsg");
  if (errBox) errBox.classList.add("hidden");

  if (currentUserProfile && !forceSwitchView) {
    outView.classList.add("hidden");
    inView.classList.remove("hidden");
    document.getElementById("loggedInUsername").innerText = currentUserProfile.username;
    document.getElementById("profileAvatarLetter").innerText = currentUserProfile.username.charAt(0).toUpperCase();
    document.getElementById("loggedInMeta").innerText = currentUserProfile.pin
      ? "PIN-Protected Profile • Auto-saving all modes & Golf rounds"
      : "Local Profile • Auto-saving all modes & Golf rounds";
    document.getElementById("exportSyncTextarea").value = encodeProfileSyncCode();
  } else {
    inView.classList.add("hidden");
    outView.classList.remove("hidden");
    renderSavedProfilesChips();
  }

  modal.classList.remove("hidden");
}

function closeAuthModal() {
  document.getElementById("authModal").classList.add("hidden");
}

document.getElementById("openAuthBtn").addEventListener("click", () => openAuthModal(false));
document.getElementById("closeAuthBtn").addEventListener("click", closeAuthModal);
document.getElementById("authModal").addEventListener("click", (e) => {
  if (e.target.id === "authModal") closeAuthModal();
});

document.getElementById("tabSignInBtn").addEventListener("click", () => {
  document.getElementById("tabSignInBtn").classList.add("active");
  document.getElementById("tabSyncCodeBtn").classList.remove("active");
  document.getElementById("localAuthForm").classList.remove("hidden");
  document.getElementById("syncCodeImportView").classList.add("hidden");
});

document.getElementById("tabSyncCodeBtn").addEventListener("click", () => {
  document.getElementById("tabSyncCodeBtn").classList.add("active");
  document.getElementById("tabSignInBtn").classList.remove("active");
  document.getElementById("syncCodeImportView").classList.remove("hidden");
  document.getElementById("localAuthForm").classList.add("hidden");
});

document.getElementById("localAuthForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const rawName = document.getElementById("authUsernameInput").value.trim();
  const pin = document.getElementById("authPinInput").value.trim();
  const errBox = document.getElementById("authErrorMsg");

  if (!rawName) {
    errBox.innerText = "Please enter a username.";
    errBox.classList.remove("hidden");
    return;
  }

  if (currentUserProfile) {
    syncActiveProfileToStorage();
  }

  const key = rawName.toLowerCase();
  const existing = allUserAccounts[key];

  if (existing) {
    if (existing.pin && existing.pin !== pin) {
      errBox.innerText = "Incorrect PIN for this profile.";
      errBox.classList.remove("hidden");
      return;
    }
    currentUserProfile = { username: existing.username, pin: existing.pin || "" };
    _origSetItem("qu0xCurrentUser", JSON.stringify(currentUserProfile));
    applyProgressSnapshot(existing.data || {});
    location.reload();
  } else {
    const snapshot = currentUserProfile ? {} : captureCurrentProgressSnapshot();
    allUserAccounts[key] = {
      username: rawName,
      pin,
      updatedAt: Date.now(),
      data: snapshot
    };
    currentUserProfile = { username: rawName, pin };
    _origSetItem("qu0xUserAccounts", JSON.stringify(allUserAccounts));
    _origSetItem("qu0xCurrentUser", JSON.stringify(currentUserProfile));
    applyProgressSnapshot(snapshot);
    location.reload();
  }
});

document.getElementById("applySyncCodeBtn").addEventListener("click", () => {
  const code = document.getElementById("importSyncTextarea").value;
  try {
    if (currentUserProfile) {
      syncActiveProfileToStorage();
    }
    const decoded = decodeProfileSyncCode(code);
    const uname = (decoded.u && decoded.u !== "Guest") ? decoded.u : "SyncedPlayer";
    const key = uname.toLowerCase();
    allUserAccounts[key] = {
      username: uname,
      pin: decoded.p || "",
      updatedAt: Date.now(),
      data: decoded.d
    };
    currentUserProfile = { username: uname, pin: decoded.p || "" };
    _origSetItem("qu0xUserAccounts", JSON.stringify(allUserAccounts));
    _origSetItem("qu0xCurrentUser", JSON.stringify(currentUserProfile));
    applyProgressSnapshot(decoded.d);
    alert(`✅ Loaded profile "${uname}"! Reloading your stats and saved rounds...`);
    location.reload();
  } catch (err) {
    alert("❌ Invalid Sync Code. Make sure you copied the entire QU0X-SYNC-... string.");
  }
});

document.getElementById("copySyncCodeBtn").addEventListener("click", () => {
  const box = document.getElementById("exportSyncTextarea");
  box.select();
  navigator.clipboard.writeText(box.value).then(() => {
    alert("📋 Sync Code copied to clipboard!");
  }).catch(() => {
    document.execCommand("copy");
    alert("📋 Sync Code copied!");
  });
});

document.getElementById("refreshSyncCodeBtn").addEventListener("click", () => {
  document.getElementById("exportSyncTextarea").value = encodeProfileSyncCode();
});

document.getElementById("switchAccountBtn").addEventListener("click", () => {
  syncActiveProfileToStorage();
  openAuthModal(true);
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  syncActiveProfileToStorage();
  currentUserProfile = null;
  localStorage.removeItem("qu0xCurrentUser");
  applyProgressSnapshot({});
  location.reload();
});

updateHeaderAuthButton();
