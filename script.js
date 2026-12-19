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
  "qu0xCountdownRecords",
  "qu0xCampaignStars",
  "qu0xSandboxSolved",
  "qu0xGolfStats",
  "qu0xGolfInProgress",
  "qu0xWeekly100Data",
  "qu0x9Cleared"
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


// ==================== WEEKLY QU0X! 100 ENGINE ====================
let weekly100Data = JSON.parse(localStorage.getItem("qu0xWeekly100Data") || "{}");
let currentWeekIdx = 0;
let maxWeekIdx = 0;
let lastWeekly100SolvedNum = null;

// Seeded random 5-die roll per week (1–6, repeats allowed)

function getWeekIndex(date) {
  const start = new Date(2026, 10, 30); // Monday, Nov 30, 2026
  const localMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.floor((localMidnight - start) / 86400000);
  return Math.max(0, Math.floor(diffDays / 7));
}

function getWeekDateRangeLabel(weekIdx) {
  const mon = new Date(2026, 10, 30 + weekIdx * 7);
  const sun = new Date(2026, 10, 30 + weekIdx * 7 + 6);
  const fmt = d => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `${fmt(mon)} – ${fmt(sun)}`;
}

function getWeekly100Dice(weekIdx) {
  const rand = mulberry32((weekIdx + 1) * 91573 + 100);
  return Array.from({ length: 5 }, () => Math.floor(rand() * 6) + 1);
}

function getWeekly100SolvedMap(weekIdx) {
  if (!weekly100Data[weekIdx]) weekly100Data[weekIdx] = {};
  return weekly100Data[weekIdx];
}

function getWeekly100SolvedCount(weekIdx) {
  return Object.keys(getWeekly100SolvedMap(weekIdx)).length;
}

function getWeekly100CompletedWeeksCount() {
  return Object.keys(weekly100Data).filter(k => Object.keys(weekly100Data[k] || {}).length >= 100).length;
}

function playThunderCrash() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Synthesize roaring thunder rumble from filtered white noise
    const duration = 2.6;
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.95));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.9, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Sharp electric crack overtone
    const crackOsc = ctx.createOscillator();
    const crackGain = ctx.createGain();
    crackOsc.type = "sawtooth";
    crackOsc.frequency.setValueAtTime(520, now);
    crackOsc.frequency.exponentialRampToValueAtTime(45, now + 0.25);
    crackGain.gain.setValueAtTime(0.35, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    crackOsc.connect(crackGain);
    crackGain.connect(ctx.destination);
    crackOsc.start(now);
    crackOsc.stop(now + 0.26);
  } catch (e) {}
}

function triggerElectricStormCelebration() {
  playThunderCrash();
  const existing = document.getElementById("electricStormOverlay");
  if (existing) existing.remove();
  const overlay = document.createElement("div");
  overlay.id = "electricStormOverlay";
  overlay.className = "electric-storm-overlay";
  overlay.innerHTML = `
    <div class="electric-storm-bolts">⚡🌩️⚡🌩️⚡</div>
    <div class="electric-storm-title">QU0X! 100 COMPLETE!</div>
  `;
  document.body.appendChild(overlay);
  setTimeout(() => {
    overlay.remove();
  }, 3700);
}

function playElectricZap(intensity = 1) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(360 + intensity * 60, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.18 + intensity * 0.04);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + intensity * 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24 + intensity * 0.04);
  } catch (e) {}
}

function triggerElectricMilestone(count) {
  const tier = Math.floor(count / 10);
  playElectricZap(Math.min(5, tier * 0.6));
  const existing = document.getElementById("electricMilestoneOverlay");
  if (existing) existing.remove();
  const overlay = document.createElement("div");
  overlay.id = "electricMilestoneOverlay";
  overlay.className = "electric-milestone-overlay";
  const bolts = count >= 70 ? "⚡⚡🌩️⚡⚡" : (count >= 40 ? "⚡🌩️⚡" : "⚡✨⚡");
  overlay.innerHTML = `
    <div class="electric-milestone-bolts">${bolts}</div>
    <div class="electric-milestone-title">${count} / 100 — CHARGING UP!</div>
  `;
  document.body.appendChild(overlay);
  setTimeout(() => {
    overlay.remove();
  }, 1500);
}

function renderWeekly100UI() {
  maxWeekIdx = getWeekIndex(new Date());
  if (currentWeekIdx > maxWeekIdx) currentWeekIdx = maxWeekIdx;
  if (currentWeekIdx < 0) currentWeekIdx = 0;

  const solvedMap = getWeekly100SolvedMap(currentWeekIdx);
  const solvedCount = Object.keys(solvedMap).length;

  const bannerEl = document.getElementById("weekly100Banner");
  const rangeEl = document.getElementById("weekly100DateRange");
  const progTxt = document.getElementById("weekly100ProgressText");
  const progFill = document.getElementById("weekly100ProgressFill");
  const prevBtn = document.getElementById("prevWeekBtn");
  const nextBtn = document.getElementById("nextWeekBtn");
  const grid = document.getElementById("weekly100Grid");

  if (bannerEl) bannerEl.innerText = `⚡ Qu0x! 100 (Weekly) — Week #${currentWeekIdx + 1}`;
  if (rangeEl) rangeEl.innerText = getWeekDateRangeLabel(currentWeekIdx);
  if (progTxt) progTxt.innerText = `${solvedCount} / 100 Solved`;
  if (progFill) progFill.style.width = `${solvedCount}%`;
  if (prevBtn) prevBtn.disabled = currentWeekIdx <= 0;
  if (nextBtn) nextBtn.disabled = currentWeekIdx >= maxWeekIdx;

  const sbSolved = document.getElementById("weekly100SbSolved");
  const sbRem = document.getElementById("weekly100SbRemaining");
  const sbWeeks = document.getElementById("weekly100SbWeeksDone");
  if (sbSolved) sbSolved.innerText = `${solvedCount} / 100`;
  if (sbRem) sbRem.innerText = `${100 - solvedCount}`;
  if (sbWeeks) sbWeeks.innerText = `${getWeekly100CompletedWeeksCount()}`;

  if (grid) {
    grid.innerHTML = "";
    for (let n = 1; n <= 100; n++) {
      const cell = document.createElement("div");
      const expr = solvedMap[n];
      cell.className = "w100-cell" + (expr ? " solved" : "") + (n === lastWeekly100SolvedNum ? " just-solved" : "");
      cell.innerText = n;
      cell.title = expr ? `${n} = ${expr}` : `Target ${n} — Unsolved`;
      if (expr) {
        cell.onclick = () => {
          alert(`#${n} solved with:
${expr}`);
        };
      }
      grid.appendChild(cell);
    }
  }
  updateDailyModeTabStyles();
}


// ==================== QU0X9 MODE (1,000 LEVELS, DICE 1–9) ====================
const TOTAL_QU0X9_LEVELS = 1000;
const QU0X9_LEVELS_PER_WORLD = 50;
let currentQu0x9LevelIdx = 0; // 0..999
let qu0x9ClearedLevels = JSON.parse(localStorage.getItem("qu0x9Cleared") || "{}");

function getQu0x9LevelConfig(levelIdx) {
  const worldIdx = Math.floor(levelIdx / QU0X9_LEVELS_PER_WORLD);
  const posInWorld = levelIdx % QU0X9_LEVELS_PER_WORLD;
  const worldCfg = getCampaignLevelConfig(worldIdx * QU0X9_LEVELS_PER_WORLD);
  // Rotate affixes from across all 20 Campaign worlds throughout every 50-level set
  // so adjacent levels have distinct rules instead of repeating the same affix 50 times!
  const affixWorldIdx = (worldIdx * 3 + posInWorld * 7) % 20;
  const affixCfg = getCampaignLevelConfig(affixWorldIdx * QU0X9_LEVELS_PER_WORLD);
  return {
    levelIdx,
    worldIdx,
    worldName: worldCfg.worldName,
    rule: affixCfg.rule || { label: "Standard Rules", minTarget: 1, maxTarget: 100 },
    isBoss: (levelIdx + 1) % QU0X9_LEVELS_PER_WORLD === 0
  };
}

function populateQu0x9WorldSelect() {
  const sel = document.getElementById("qu0x9WorldSelect");
  if (!sel || sel.options.length === 20) {
    if (sel) sel.value = String(Math.floor(currentQu0x9LevelIdx / QU0X9_LEVELS_PER_WORLD));
    return;
  }
  sel.innerHTML = "";
  for (let w = 0; w < 20; w++) {
    const startIdx = w * QU0X9_LEVELS_PER_WORLD;
    const cfg = getQu0x9LevelConfig(startIdx);
    const opt = document.createElement("option");
    opt.value = String(w);
    opt.text = `World ${w + 1}: ${cfg.worldName} (${startIdx + 1}–${startIdx + QU0X9_LEVELS_PER_WORLD})`;
    sel.appendChild(opt);
  }
  sel.value = String(Math.floor(currentQu0x9LevelIdx / QU0X9_LEVELS_PER_WORLD));
}

function startQu0x9Level(levelIdx) {
  currentQu0x9LevelIdx = Math.max(0, Math.min(TOTAL_QU0X9_LEVELS - 1, levelIdx));
  renderGame(currentDay);
}

function buildQu0x9Board() {
  const cfg = getQu0x9LevelConfig(currentQu0x9LevelIdx);
  const rule = cfg.rule;
  const seed = (currentQu0x9LevelIdx + 1) * 81919 + 421;
  const rand = mulberry32(seed);

  activeConstraints = {
    blockedOps: rule.blockedOps || [],
    requiredOps: rule.requiredOps || [],
    maxOps: rule.maxOps || {},
    diceOrderLocked: Boolean(rule.diceOrderLocked),
    maxDistinctOps: typeof rule.maxDistinctOps === "number" ? rule.maxDistinctOps : null,
    mustRepeatOp: Boolean(rule.mustRepeatOp),
    maxTotalOps: typeof rule.maxTotalOps === "number" ? rule.maxTotalOps : null,
    requireNestedParens: Boolean(rule.requireNestedParens),
    alternateParityDice: Boolean(rule.alternateParityDice)
  };

  // 5 dice rolled strictly from 1–9
  diceValues = Array.from({ length: 5 }, () => 1 + Math.floor(rand() * 9));
  requiredDiceCount = diceValues.length;

  const diffBoost = Math.floor((currentQu0x9LevelIdx / TOTAL_QU0X9_LEVELS) * 180);
  const minT = cfg.isBoss ? (40 + Math.floor(diffBoost * 0.3)) : 1;
  const maxT = cfg.isBoss ? (160 + diffBoost) : (100 + Math.floor(diffBoost * 0.5));

  const puz = generateSolvablePuzzle({
    seed: seed + 99,
    diceCount: diceValues.length,
    minTarget: minT,
    maxTarget: maxT,
    blockedOps: activeConstraints.blockedOps,
    requiredOps: activeConstraints.requiredOps,
    maxOps: activeConstraints.maxOps,
    diceOrderLocked: activeConstraints.diceOrderLocked,
    maxDistinctOps: activeConstraints.maxDistinctOps,
    mustRepeatOp: activeConstraints.mustRepeatOp,
    maxTotalOps: activeConstraints.maxTotalOps,
    requireNestedParens: activeConstraints.requireNestedParens,
    alternateParityDice: activeConstraints.alternateParityDice,
    allowFact: true,
    allowPow: true
  });

  target = puz.target;
}

function renderQu0x9LevelGrid(worldIdxOverride) {
  const grid = document.getElementById("qu0x9LevelGrid");
  if (!grid) return;
  const wIdx = typeof worldIdxOverride === "number"
    ? worldIdxOverride
    : Math.floor(currentQu0x9LevelIdx / QU0X9_LEVELS_PER_WORLD);
  const start = wIdx * QU0X9_LEVELS_PER_WORLD;
  const end = Math.min(TOTAL_QU0X9_LEVELS, start + QU0X9_LEVELS_PER_WORLD);

  grid.innerHTML = "";
  for (let i = start; i < end; i++) {
    const btn = document.createElement("button");
    const isCleared = Boolean(qu0x9ClearedLevels[i]);
    btn.className = "level-tile" + (i === currentQu0x9LevelIdx ? " active-tile" : "") + (isCleared ? " cleared-tile" : "");
    btn.innerHTML = `<span class="tile-num">${i + 1}</span>${isCleared ? '<span class="tile-stars">✅</span>' : ''}`;
    btn.title = `Qu0x9 Level ${i + 1} — ${getQu0x9LevelConfig(i).worldName}`;
    btn.onclick = () => {
      startQu0x9Level(i);
      const browser = document.getElementById("qu0x9Browser");
      if (browser) browser.classList.add("hidden");
    };
    grid.appendChild(btn);
  }
}

function renderQu0x9UI() {
  populateQu0x9WorldSelect();
  const cfg = getQu0x9LevelConfig(currentQu0x9LevelIdx);
  const clearedCount = Object.keys(qu0x9ClearedLevels).length;

  const worldBadge = document.getElementById("qu0x9WorldBadge");
  const stageTitle = document.getElementById("qu0x9StageTitle");
  const ruleBadge = document.getElementById("qu0x9RuleBadge");
  const sbLevel = document.getElementById("qu0x9SbLevel");
  const sbDone = document.getElementById("qu0x9SbCompleted");
  const prevBtn = document.getElementById("prevQu0x9LvlBtn");
  const nextBtn = document.getElementById("nextQu0x9LvlBtn");

  if (worldBadge) {
    worldBadge.innerText = `Qu0x9 • World ${cfg.worldIdx + 1} • ${cfg.worldName}${cfg.isBoss ? " • 👑 BOSS" : ""}`;
  }
  if (stageTitle) {
    stageTitle.innerText = `Level ${currentQu0x9LevelIdx + 1} / ${TOTAL_QU0X9_LEVELS}`;
  }
  if (ruleBadge) ruleBadge.innerText = cfg.rule.label || "Standard Rules";
  if (sbLevel) sbLevel.innerText = `${currentQu0x9LevelIdx + 1} / ${TOTAL_QU0X9_LEVELS}`;
  if (sbDone) sbDone.innerText = `${clearedCount} / ${TOTAL_QU0X9_LEVELS}`;
  if (prevBtn) prevBtn.disabled = currentQu0x9LevelIdx <= 0;
  if (nextBtn) nextBtn.disabled = currentQu0x9LevelIdx >= TOTAL_QU0X9_LEVELS - 1;

  renderQu0x9LevelGrid(cfg.worldIdx);
}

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

function isDailyGolfBeaten(entry) {
  return Boolean(
    entry &&
    typeof entry.strokes === "number" &&
    typeof entry.par === "number" &&
    entry.strokes <= entry.par
  );
}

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
    const beaten = isDailyGolfBeaten(entry);
    const isReplaying = dailyGolfReplayingDay === day;
    const exprPreview = entry.expression ? ` (${entry.expression})` : "";
    if (beaten) {
      banner.innerText = isReplaying
        ? `🏌️ Replaying Game #${day + 1} • Current Best to Beat: ${entry.strokes} strokes — ${tier.label}${exprPreview}`
        : `✅ Cleared! Best: ${entry.strokes} strokes — ${tier.label}${exprPreview} • Click 🔁 Replay to beat your score!`;
    } else {
      banner.innerText = isReplaying
        ? `🏌️ Replaying Game #${day + 1} • Need ≤ ${entry.par} strokes (Par) to beat • Best so far: ${entry.strokes} strokes (${tier.label})`
        : `⚠️ Over Par: ${entry.strokes} strokes (${tier.label})${exprPreview} — Hit Par (≤ ${entry.par} strokes) to beat today's hole!`;
    }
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

// Countdown Mode State & Storage (60s start, +30s per solve, -5s per skip)
let countdownRecords = JSON.parse(
  localStorage.getItem("qu0xCountdownRecords") || '{"bestSolves":0,"mostTimeLeftMs":0}'
);
if (typeof countdownRecords.bestSolves !== "number") countdownRecords.bestSolves = 0;
if (typeof countdownRecords.mostTimeLeftMs !== "number") countdownRecords.mostTimeLeftMs = 0;
let countdownActive = false;
let countdownSolves = 0;
let countdownEndTime = 0;
let countdownInterval = null;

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
function getParenPairsWithDepth(expr) {
  const stack = [];
  const pairs = [];
  for (let i = 0; i < expr.length; i++) {
    if (expr[i] === "(") {
      stack.push({ openIdx: i, depth: stack.length + 1 });
    } else if (expr[i] === ")") {
      if (stack.length > 0) {
        const top = stack.pop();
        pairs.push({ openIdx: top.openIdx, closeIdx: i, depth: top.depth });
      }
    }
  }
  return pairs;
}

function isParenPairEssential(expr, openIdx, closeIdx) {
  const inner = expr.slice(openIdx + 1, closeIdx);
  // Must enclose at least one binary operator (+, -, *, /, ^)
  if (!/[+\-*/^]/.test(inner)) return false;
  try {
    const baseVal = evaluateExpressionSafe(expr);
    if (!Number.isFinite(baseVal)) return false;
    const withoutPair = expr.slice(0, openIdx) + inner + expr.slice(closeIdx + 1);
    const strippedVal = evaluateExpressionSafe(withoutPair);
    if (!Number.isFinite(strippedVal)) return true;
    return Math.abs(baseVal - strippedVal) > 1e-9;
  } catch (e) {
    // If removing the parentheses breaks syntax/concatenation (e.g. `2(3+4)` -> `23+4`), they were essential
    return true;
  }
}

function hasMeaningfulParentheses(expr) {
  const pairs = getParenPairsWithDepth(expr);
  return pairs.some(p => isParenPairEssential(expr, p.openIdx, p.closeIdx));
}

function hasNestedParentheses(expr) {
  const pairs = getParenPairsWithDepth(expr);
  const essentialPairs = pairs.filter(p => isParenPairEssential(expr, p.openIdx, p.closeIdx));
  if (essentialPairs.length < 2) return false;
  // At least one essential pair must be strictly nested inside another essential pair
  return essentialPairs.some(inner =>
    essentialPairs.some(outer => outer.openIdx < inner.openIdx && inner.closeIdx < outer.closeIdx)
  );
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
      if (requiredOps.includes("(") && !hasMeaningfulParentheses(expr)) continue;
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
  const puzzle = generateSolvablePuzzle({
    seed,
    diceCount: 5,
    minTarget: 1,
    maxTarget: 120,
    allowFact: true
  });

  const rawChars = puzzle.sampleExpr.replace(/\s+/g, "").split("");
  const tokens = rawChars.map(ch => {
    if (/\d/.test(ch)) {
      return { type: "blank", kind: "die", userVal: null, dieIdx: null };
    }
    return { type: "fixed", val: ch };
  });

  // Deterministically shuffle the 5 rolled dice so their board order doesn't give away the formula order
  const pool = puzzle.dice.slice(0, 5);
  const shuffleRand = mulberry32(seed + 911);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(shuffleRand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return {
    target: puzzle.target,
    dicePool: pool,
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

const worldThemeRules = [
  // World 1: Foundations
  [
    { label: "🌱 Foundations: Standard Rules", minTarget: 10, maxTarget: 85 },
    { label: "📘 Foundations: Grouping & Powers", minTarget: 25, maxTarget: 95 }
  ],
  // World 2: Operator Locks
  [
    { label: "🚫 No Multiplication (*)", blockedOps: ["*"], minTarget: 15, maxTarget: 95 },
    { label: "🚫 No Addition (+)", blockedOps: ["+"], minTarget: 15, maxTarget: 100 },
    { label: "🚫 No Subtraction (-)", blockedOps: ["-"], minTarget: 20, maxTarget: 115 },
    { label: "🚫 No Division (/)", blockedOps: ["/"], minTarget: 15, maxTarget: 110 }
  ],
  // World 3: Resource Limits
  [
    { label: "⚠️ Max 1 Addition (+)", maxOps: { "+": 1 }, minTarget: 20, maxTarget: 110 },
    { label: "⚠️ Max 1 Multiplication (*)", maxOps: { "*": 1 }, minTarget: 20, maxTarget: 105 },
    { label: "⚠️ Max 1 Subtraction (-)", maxOps: { "-": 1 }, minTarget: 20, maxTarget: 110 },
    { label: "⚠️ Max 1 Parentheses Pair", maxOps: { "(": 1, ")": 1 }, minTarget: 20, maxTarget: 115 }
  ],
  // World 4: Exponent Peaks
  [
    { label: "⭐ Must Use Exponent (^)", requiredOps: ["^"], minTarget: 30, maxTarget: 165 },
    { label: "⚡ Peak Boss: Must Use ^ & Max 1 +", requiredOps: ["^"], maxOps: { "+": 1 }, minTarget: 40, maxTarget: 185 }
  ],
  // World 5: Factorial Forge
  [
    { label: "⭐ Must Use Factorial (!)", requiredOps: ["!"], minTarget: 24, maxTarget: 155 },
    { label: "⚡ Forge Boss: Must Use ! & No *", requiredOps: ["!"], blockedOps: ["*"], minTarget: 24, maxTarget: 145 }
  ],
  // World 6: Four-Die Valley
  [
    { label: "🎲 4-Die Valley: Standard Ops", diceCount: 4, minTarget: 10, maxTarget: 80 },
    { label: "🎲 4-Die Valley: Max 1 −", diceCount: 4, maxOps: { "-": 1 }, minTarget: 10, maxTarget: 75 },
    { label: "🎲 4-Die Valley: Must Use ( )", diceCount: 4, requiredOps: ["("], minTarget: 12, maxTarget: 80 }
  ],
  // World 7: Parentheses Maze
  [
    { label: "⭐ Must Use Parentheses ( )", requiredOps: ["("], minTarget: 18, maxTarget: 115 },
    { label: "⚰️ Deep Maze: Nested Parentheses ((...))", requiredOps: ["("], requireNestedParens: true, minTarget: 20, maxTarget: 130 }
  ],
  // World 8: High Altitude
  [
    { label: "🏔️ High Altitude (140–280)", minTarget: 140, maxTarget: 280 },
    { label: "🏔️ Summit Air (175–330)", minTarget: 175, maxTarget: 330 }
  ],
  // World 9: Division Canyons
  [
    { label: "⭐ Must Use Division (/)", requiredOps: ["/"], minTarget: 12, maxTarget: 95 },
    { label: "⚡ Canyon Boss: Must Use / & No +", requiredOps: ["/"], blockedOps: ["+"], minTarget: 12, maxTarget: 90 }
  ],
  // World 10: Six-Die Chaos
  [
    { label: "🎲 6-Die Chaos: All Ops", diceCount: 6, minTarget: 45, maxTarget: 220 },
    { label: "🎲 6-Die Chaos: Max 1 /", diceCount: 6, maxOps: { "/": 1 }, minTarget: 45, maxTarget: 210 },
    { label: "🎲 6-Die Chaos: No ( )", diceCount: 6, blockedOps: ["(", ")"], minTarget: 40, maxTarget: 210 }
  ],
  // World 11: Dual Constraints
  [
    { label: "⚖️ Dual Lock: No + & Max 1 *", blockedOps: ["+"], maxOps: { "*": 1 }, minTarget: 18, maxTarget: 115 },
    { label: "⚖️ Dual Lock: Must Use * & /", requiredOps: ["*", "/"], minTarget: 20, maxTarget: 130 },
    { label: "⚖️ Dual Lock: No − & Must Use ( )", blockedOps: ["-"], requiredOps: ["("], minTarget: 24, maxTarget: 135 }
  ],
  // World 12: Minimalist Citadel
  [
    { label: "🏛️ Minimalist: Max 2 Distinct Ops", maxDistinctOps: 2, minTarget: 18, maxTarget: 105 },
    { label: "🏛️ Minimalist: Pure Arithmetic (No ^ ! ( ))", blockedOps: ["^", "!", "(", ")"], minTarget: 15, maxTarget: 95 }
  ],
  // World 13: Power Core
  [
    { label: "⚡ Power Core: Must Use Both ^ & !", requiredOps: ["^", "!"], minTarget: 36, maxTarget: 260 },
    { label: "⚡ Power Core: Must Use ^ & /", requiredOps: ["^", "/"], minTarget: 25, maxTarget: 185 }
  ],
  // World 14: Zero-Plus Desert
  [
    { label: "🏜️ Zero-Plus Desert: No +", blockedOps: ["+"], minTarget: 20, maxTarget: 135 },
    { label: "🏜️ Zero-Plus Dunes: No + & No ( )", blockedOps: ["+", "(", ")"], minTarget: 18, maxTarget: 120 }
  ],
  // World 15: No-Star Void
  [
    { label: "🌑 No-Star Void: No *", blockedOps: ["*"], minTarget: 20, maxTarget: 125 },
    { label: "🌑 Deep Void: No * & No ( )", blockedOps: ["*", "(", ")"], minTarget: 18, maxTarget: 105 }
  ],
  // World 16: Titan Numbers
  [
    { label: "🗿 Titan Numbers (220–450)", minTarget: 220, maxTarget: 450 },
    { label: "🗿 Titan 6-Die Colossi (260–520)", diceCount: 6, minTarget: 260, maxTarget: 520 }
  ],
  // World 17: Tightrope Ridge
  [
    { label: "🪢 Tightrope: Left-to-Right Dice Order", diceOrderLocked: true, minTarget: 15, maxTarget: 115 },
    { label: "🪢 Tightrope: Alternating Even/Odd Dice", alternateParityDice: true, minTarget: 18, maxTarget: 120 }
  ],
  // World 18: Combo Crucible
  [
    { label: "🔁 Combo Crucible: Repeat an Op 2+ Times", mustRepeatOp: true, minTarget: 25, maxTarget: 155 },
    { label: "🧪 Combo Crucible: Max 1 of Each Op", maxOps: { "+": 1, "-": 1, "*": 1, "/": 1, "^": 1, "!": 1 }, minTarget: 20, maxTarget: 130 }
  ],
  // World 19: Grandmaster Ascent
  [
    { label: "👑 Grandmaster: No ( ) & Must Use ^", blockedOps: ["(", ")"], requiredOps: ["^"], minTarget: 45, maxTarget: 240 },
    { label: "👑 Grandmaster: 4 Dice & Must Use !", diceCount: 4, requiredOps: ["!"], minTarget: 20, maxTarget: 135 },
    { label: "👑 Grandmaster: No + & No −", blockedOps: ["+", "-"], minTarget: 16, maxTarget: 145 }
  ],
  // World 20: Qu0x! Infinity
  [
    { label: "♾️ Infinity Trial: 6 Dice • No ( ) • Must ^", diceCount: 6, blockedOps: ["(", ")"], requiredOps: ["^"], minTarget: 90, maxTarget: 380 },
    { label: "♾️ Infinity Trial: Nested ( ) & Must /", requiredOps: ["(", "/"], requireNestedParens: true, minTarget: 25, maxTarget: 165 },
    { label: "♾️ Infinity Apex: Max 1 + & Max 1 * • Must ^", requiredOps: ["^"], maxOps: { "+": 1, "*": 1 }, minTarget: 50, maxTarget: 260 }
  ]
];

function getCampaignLevelConfig(levelIdx) {
  const worldIdx = Math.floor(levelIdx / LEVELS_PER_WORLD);
  const stageInWorld = (levelIdx % LEVELS_PER_WORLD) + 1;
  const worldName = worldNames[worldIdx] || `World ${worldIdx + 1}`;
  const isBoss = stageInWorld % 5 === 0;
  const stageRatio = (stageInWorld - 1) / (LEVELS_PER_WORLD - 1);
  const rand = mulberry32((levelIdx + 1) * 7919);

  let rule;
  if (levelIdx < 5) {
    rule = { label: "🌱 Foundations: Warmup", minTarget: 5 + levelIdx * 4, maxTarget: 25 + levelIdx * 6 };
  } else {
    const themePool = worldThemeRules[worldIdx] || mutatorPool;
    const base = themePool[Math.floor(rand() * themePool.length)];
    const baseMin = base.minTarget || 15;
    const baseMax = base.maxTarget || 100;
    const span = Math.max(15, baseMax - baseMin);
    const localBoost = Math.floor(stageRatio * Math.min(45, span * 0.35));
    rule = {
      ...base,
      minTarget: baseMin + Math.floor(localBoost * 0.4),
      maxTarget: baseMax + localBoost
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
  if (!localStorage.getItem("qu0xGolfSchemaV52")) {
    if (savedGolfRounds && savedGolfRounds.courses) {
      delete savedGolfRounds.courses.gorge;
      delete savedGolfRounds.courses.fjord;
      localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
    }
    localStorage.setItem("qu0xGolfSchemaV52", "1");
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

  const manualInputs = Array.from(document.querySelectorAll(".sb-manual-die-input"));
  const manualDice = manualInputs
    .map(inp => parseInt(inp.value, 10))
    .filter(n => !Number.isNaN(n) && n >= 1 && n <= 9);
  const useManualDice = manualDice.length === diceCount;

  const puzzle = generateSolvablePuzzle({
    diceCount,
    minTarget: minT,
    maxTarget: maxT,
    blockedOps
  });

  requiredDiceCount = diceCount;
  activeConstraints = { blockedOps, requiredOps: [], maxOps: {} };
  diceValues = useManualDice ? manualDice : puzzle.dice;
  target = puzzle.target;
  document.getElementById("sbDiceInfo").innerText = useManualDice
    ? `${diceCount} Custom Dice (Target ${minT}–${maxT})`
    : `${diceCount} Dice (Target ${minT}–${maxT})`;
}

// ==================== PUZZLE LOADING BY MODE ====================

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
  } else if (currentMode === "countdown") {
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
      maxOps: rule.maxOps || {},
      diceOrderLocked: Boolean(rule.diceOrderLocked),
      maxDistinctOps: typeof rule.maxDistinctOps === "number" ? rule.maxDistinctOps : null,
      mustRepeatOp: Boolean(rule.mustRepeatOp),
      maxTotalOps: typeof rule.maxTotalOps === "number" ? rule.maxTotalOps : null,
      requireNestedParens: Boolean(rule.requireNestedParens),
      alternateParityDice: Boolean(rule.alternateParityDice)
    };
    const puzzle = generateSolvablePuzzle({
      seed: (currentCampaignIdx + 1) * 48611,
      diceCount: requiredDiceCount,
      minTarget: rule.minTarget,
      maxTarget: rule.maxTarget,
      blockedOps: activeConstraints.blockedOps,
      requiredOps: activeConstraints.requiredOps,
      maxOps: activeConstraints.maxOps,
      diceOrderLocked: activeConstraints.diceOrderLocked,
      maxDistinctOps: activeConstraints.maxDistinctOps,
      mustRepeatOp: activeConstraints.mustRepeatOp,
      maxTotalOps: activeConstraints.maxTotalOps,
      requireNestedParens: activeConstraints.requireNestedParens,
      alternateParityDice: activeConstraints.alternateParityDice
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
  } else if (currentMode === "weekly100") {
    maxWeekIdx = getWeekIndex(new Date());
    if (currentWeekIdx > maxWeekIdx) currentWeekIdx = maxWeekIdx;
    diceValues = getWeekly100Dice(currentWeekIdx);
    requiredDiceCount = 5;
    target = null;
    activeConstraints = null;
  } else if (currentMode === "qu0x9") {
    buildQu0x9Board(); else if (currentMode === "sandbox") {
    generateSandboxBoard();
  }
}

// ==================== DICE RENDERING ====================
function isCurrentPuzzleLocked() {
  if (currentMode === "daily") return lockedDays[currentDay]?.score === 0;
  if (currentMode === "reverse") return lockedReverseDays[currentDay]?.score === 0;
  if (currentMode === "elite") return lockedEliteDays[currentDay]?.score === 0;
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
  // Standard North American thoroughbred racing saddlecloth silk colors (1–19)
  const styles = {
    1:  { bg: "red",     fg: "white" },
    2:  { bg: "white",   fg: "black" },
    3:  { bg: "blue",    fg: "white" },
    4:  { bg: "yellow",  fg: "black" },
    5:  { bg: "green",   fg: "white" },
    6:  { bg: "black",   fg: "yellow" },
    7:  { bg: "#f97316", fg: "#111111" }, // Orange w/ black
    8:  { bg: "#f472b6", fg: "#111111" }, // Pink w/ black
    9:  { bg: "#06b6d4", fg: "#111111" }, // Turquoise w/ black
    10: { bg: "#7c3aed", fg: "#ffffff" }, // Purple w/ white
    11: { bg: "#9ca3af", fg: "#dc2626" }, // Gray w/ red
    12: { bg: "#84cc16", fg: "#111111" }, // Lime w/ black
    13: { bg: "#78350f", fg: "#ffffff" }, // Brown w/ white
    14: { bg: "#7f1d1d", fg: "#facc15" }, // Maroon w/ yellow
    15: { bg: "#c4a484", fg: "#111111" }, // Khaki w/ black
    16: { bg: "#93c5fd", fg: "#dc2626" }, // Copen/Light Blue w/ red
    17: { bg: "#1e3a8a", fg: "#ffffff" }, // Navy w/ white
    18: { bg: "#14532d", fg: "#facc15" }, // Forest Green w/ yellow
    19: { bg: "#1d4ed8", fg: "#dc2626" }, // Royal Blue w/ red
    20: { bg: "#facc15", fg: "#111111" }  // Gold w/ black
  };
  const style = styles[val] || { bg: "#334155", fg: "#f8fafc" };
  die.style.backgroundColor = style.bg;
  die.style.color = style.fg;
  if (val > 6) {
    die.classList.add("silk-die");
  } else {
    die.classList.remove("silk-die");
  }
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
        if (tok.userVal !== null) {
          if (typeof tok.dieIdx === "number") {
            usedDice = usedDice.filter(i => i !== tok.dieIdx);
            const dieEl = diceContainer.querySelector(`.die[data-index="${tok.dieIdx}"]`);
            if (dieEl) dieEl.classList.remove("faded");
          }
          tok.userVal = null;
          tok.dieIdx = null;
          activeSlotIdx = idx;
          playSoundFX("back");
          renderSlotExpressionBox();
          evaluateExpression();
          return;
        }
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

function fillActiveSlot(dieIdx) {
  if (activeSlotIdx < 0 || activeSlotIdx >= reverseTokens.length || reverseTokens[activeSlotIdx].type !== "blank") {
    activeSlotIdx = reverseTokens.findIndex(t => t.type === "blank" && t.userVal === null);
  }
  if (activeSlotIdx === -1) return;

  const targetTok = reverseTokens[activeSlotIdx];
  // If overwriting a slot that already held a die, release that previous die first
  if (typeof targetTok.dieIdx === "number") {
    usedDice = usedDice.filter(i => i !== targetTok.dieIdx);
    const prevDieEl = diceContainer.querySelector(`.die[data-index="${targetTok.dieIdx}"]`);
    if (prevDieEl) prevDieEl.classList.remove("faded");
  }

  targetTok.userVal = String(diceValues[dieIdx]);
  targetTok.dieIdx = dieIdx;
  if (!usedDice.includes(dieIdx)) {
    usedDice.push(dieIdx);
  }
  const newDieEl = diceContainer.querySelector(`.die[data-index="${dieIdx}"]`);
  if (newDieEl) newDieEl.classList.add("faded");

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
  if (currentMode === "countdown" && !countdownActive) {
    startCountdownRun();
  }

  if (currentMode === "reverse") {
    if (usedDice.includes(idx)) {
      // Clicking an already-placed die returns it from its slot back to the hand
      const slotIdx = reverseTokens.findIndex(t => t.type === "blank" && t.dieIdx === idx);
      if (slotIdx !== -1) {
        playSoundFX("back");
        reverseTokens[slotIdx].userVal = null;
        reverseTokens[slotIdx].dieIdx = null;
        usedDice = usedDice.filter(i => i !== idx);
        dieElement.classList.remove("faded");
        activeSlotIdx = slotIdx;
        renderSlotExpressionBox();
        evaluateExpression();
      }
      return;
    }
    playSoundFX("die");
    fillActiveSlot(idx);
    return;
  }

  // Fix #5: Clicking an already-used (faded) die removes its last occurrence from the expression!
  if (usedDice.includes(idx)) {
    if (activeConstraints && activeConstraints.diceOrderLocked) return;
    const digitStr = diceValues[idx].toString();
    const expr = expressionBox.innerText;
    const tokenRe = new RegExp(`(?<!\\d)${digitStr}(?!\\d)`, "g");
    let lastMatch = null;
    let m;
    while ((m = tokenRe.exec(expr)) !== null) {
      lastMatch = m;
    }
    if (lastMatch !== null) {
      playSoundFX("back");
      const updated = (expr.slice(0, lastMatch.index) + expr.slice(lastMatch.index + digitStr.length)).replace(/\s{2,}/g, " ").trim();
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
  if (currentMode === "countdown" && !countdownActive) {
    startCountdownRun();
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
  const isDigit = c => /^\d+$/.test(c);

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
  // Allow multi-digit dice values (e.g. 7–20 in Chain mode) when they exist in `diceValues`
  if (rawTokens.some(t => /^\d{2,}$/.test(t) && !diceValues.includes(Number(t)))) {
    throw "Cannot concatenate dice digits";
  }

  // Insert implicit multiplication tokens for e.g. `2(3+4)`, `(2+3)(4+5)`, `(2+3)4`, `3!2`, `3!(2+1)`
  const tokens = [];
  for (let i = 0; i < rawTokens.length; i++) {
    const cur = rawTokens[i];
    tokens.push(cur);
    const next = rawTokens[i + 1];
    if (!next) continue;
    const curEndsValue = /^\d+$/.test(cur) || cur === ')' || /^!+$/.test(cur);
    const nextStartsValue = /^\d+$/.test(next) || next === '(';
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
      // Short-circuit mathematical identities even if a huge exponent overflows to Infinity!
      if (base === 1) return 1;
      if (base === 0 && exponent > 0) return 0;
      if (exponent === 0) return 1;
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
    if (/^\d+$/.test(current)) {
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
  if (typeof recordAchEditAction === "function") recordAchEditAction(false);
  playSoundFX("back");

  if (isSlotMode()) {
    let targetIdx = -1;
    if (activeSlotIdx >= 0 && reverseTokens[activeSlotIdx]?.type === "blank" && reverseTokens[activeSlotIdx].userVal !== null) {
      targetIdx = activeSlotIdx;
    } else {
      for (let i = reverseTokens.length - 1; i >= 0; i--) {
        if (reverseTokens[i].type === "blank" && reverseTokens[i].userVal !== null) {
          targetIdx = i;
          activeSlotIdx = i;
          break;
        }
      }
    }
    if (targetIdx !== -1) {
      const tok = reverseTokens[targetIdx];
      if (typeof tok.dieIdx === "number") {
        usedDice = usedDice.filter(i => i !== tok.dieIdx);
        const dieEl = diceContainer.querySelector(`.die[data-index="${tok.dieIdx}"]`);
        if (dieEl) dieEl.classList.remove("faded");
      }
      tok.userVal = null;
      tok.dieIdx = null;
    }
    renderSlotExpressionBox();
    evaluateExpression();
    return;
  }

  let expr = expressionBox.innerText.trimEnd();
  if (expr.length === 0) return;
  const trailingNumMatch = expr.match(/(\d+)$/);
  if (trailingNumMatch) {
    const numStr = trailingNumMatch[1];
    const idx = usedDice.findLast(i => diceValues[i].toString() === numStr);
    if (idx !== undefined) {
      usedDice = usedDice.filter(i => i !== idx);
      const dieEl = document.querySelector(`.die[data-index="${idx}"]`);
      if (dieEl) dieEl.classList.remove("faded");
    }
    expressionBox.innerText = expr.slice(0, -numStr.length).trimEnd();
  } else {
    expressionBox.innerText = expr.slice(0, -1).trimEnd();
  }
  evaluateExpression();
  updateConstraintButtonStates();
  updateDiceOrderLockUI();
}

function handleClear() {
  if (isCurrentPuzzleLocked()) return;
  if (typeof recordAchEditAction === "function") recordAchEditAction(true);
  playSoundFX("back");

  if (isSlotMode()) {
    reverseTokens.forEach(t => {
      if (t.type === "blank") {
        t.userVal = null;
        t.dieIdx = null;
      }
    });
    usedDice = [];
    renderDice();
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
  const ops = ["+", "-", "*", "/", "^", "!", "(", ")", "Back", "Clear"];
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

  const result = evaluationBox.innerText;
  if (result === "?") {
    if (!isSlotMode() && expressionBox && expressionBox.innerText.trim().length > 0) {
      try {
        const testVal = evaluateExpressionSafe(expressionBox.innerText.trim());
        if (!Number.isFinite(testVal)) recordExpressionErrorAchievements(expressionBox.innerText, "Infinity overflow");
      } catch (err) {
        recordExpressionErrorAchievements(expressionBox.innerText, err);
      }
    }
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
      const exprDigits = (rawExpr.match(/\d+/g) || []).join(",");
      const expectedDigits = diceValues.join(",");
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
        if (req === "(" && !hasMeaningfulParentheses(rawExpr)) {
          alert("Rule Violation: No fake parentheses! Your ( ) must actually change the order of operations (e.g. (2 + 3) * 4).");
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
      checkProgressAchievements(true);
      animateQu0x(currentDay);
      document.getElementById("shareBtn").classList.remove("hidden");
      populateDropdown();
    } else {
      recordWrongSubmission(score, Number(result), expressionBox.innerText);
    }
    renderGame(currentDay);
    return;
  }

  if (currentMode === "reverse") {
    const emptySlots = reverseTokens.filter(t => t.type === "blank" && t.userVal === null).length;
    if (emptySlots > 0) {
      alert(`Place all 5 rolled dice into the blank slots first (${emptySlots} remaining)!`);
      return;
    }
    if (score !== 0) {
      recordWrongSubmission(score, Number(result), buildStringFromSlotTokens());
      alert(`Not quite! That evaluates to ${result}, target is ${target}.`);
      return;
    }
    const solvedStr = buildStringFromSlotTokens();
    lockedReverseDays[currentDay] = { score: 0, expression: solvedStr, tokens: reverseTokens };
    localStorage.setItem("qu0xLockedReverseDays", JSON.stringify(lockedReverseDays));
    checkProgressAchievements(true);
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
      checkProgressAchievements(true);
      animateQu0x(currentDay + 9999);
      document.getElementById("shareBtn").classList.remove("hidden");
      populateDropdown();
    } else {
      recordWrongSubmission(score, Number(result), expressionBox.innerText);
    }
    renderGame(currentDay);
    return;
  }

  if (currentMode === "weekly100") {
    const val = Number(evaluationBox.innerText);
    if (!Number.isFinite(val) || !Number.isInteger(val) || val < 1 || val > 100) {
      alert(`Result (${evaluationBox.innerText}) must be a whole number from 1 to 100!`);
      return;
    }
    const solvedMap = getWeekly100SolvedMap(currentWeekIdx);
    if (solvedMap[val]) {
      alert(`${val} is already solved with: ${solvedMap[val]}`);
      return;
    }
    const expr = expressionBox.innerText.trim();
    solvedMap[val] = expr;
    weekly100Data[currentWeekIdx] = solvedMap;
    localStorage.setItem("qu0xWeekly100Data", JSON.stringify(weekly100Data));
    lastWeekly100SolvedNum = val;

    const totalDone = Object.keys(solvedMap).length;
    checkProgressAchievements(true);
    if (totalDone >= 100) {
      triggerElectricStormCelebration();
    } else if (totalDone % 10 === 0) {
      triggerElectricMilestone(totalDone);
    } else {
      playSoundFX("win_daily");
    }
    expressionBox.innerText = "";
    usedDice = [];
    renderDice();
    evaluateExpression();
    renderWeekly100UI();
    return;
  }

  if (currentMode === "dailygolf") {
    if (score !== 0) {
      recordWrongSubmission(Math.abs(score), Number(evaluationBox.innerText), expressionBox.innerText); alert(`Off target by ${score}. Aim for ${target} in as few strokes as possible!`);
      return;
    }
    const solvedExpr = expressionBox.innerText;
    const strokes = calculateGolfStrokes(solvedExpr);
    const diff = strokes - dailyGolfPar;
    const beatPar = strokes <= dailyGolfPar;
    const prev = lockedDailyGolfDays[currentDay];
    const isNewBest = !prev || strokes < prev.strokes;
    if (isNewBest) {
      lockedDailyGolfDays[currentDay] = {
        score: beatPar ? 0 : "over_par",
        expression: solvedExpr,
        strokes,
        par: dailyGolfPar,
        diff
      };
      localStorage.setItem("qu0xLockedDailyGolfDays", JSON.stringify(lockedDailyGolfDays));
    } else if (beatPar && prev.score !== 0) {
      prev.score = 0;
      localStorage.setItem("qu0xLockedDailyGolfDays", JSON.stringify(lockedDailyGolfDays));
    }
    dailyGolfReplayingDay = null;
    if (beatPar) {
      recordGolfHoleAchievements(diff);
      checkProgressAchievements(true);
      animateQu0x(currentDay + 7777);
      document.getElementById("shareBtn").classList.remove("hidden");
    } else {
      alert(`Hit ${target} in ${strokes} strokes (+${diff} Over Par)! Beat Par (≤ ${dailyGolfPar} strokes) to clear today's Daily Golf.`);
    }
    populateDropdown();
    renderGame(currentDay);
    return;
  }

  if (score !== 0) {
    recordWrongSubmission(score, Number(result), expressionBox.innerText);
    alert(`Close! Off by ${score}. Keep tweaking to hit ${target}!`);
    return;
  }

  if (currentMode === "qu0x9") {
    qu0x9ClearedLevels[currentQu0x9LevelIdx] = true;
    checkProgressAchievements();
    localStorage.setItem("qu0x9Cleared", JSON.stringify(qu0x9ClearedLevels));
    playSoundFX("win_daily");
    const nextLvl = Math.min(TOTAL_QU0X9_LEVELS - 1, currentQu0x9LevelIdx + 1);
    startQu0x9Level(nextLvl);
    return;
  }

  if (currentMode === "timed") {
    timedSolvedCount++;
    const goalNum = Number(timedFormat);
    document.getElementById("timedProgress").innerText = `${timedSolvedCount} / ${goalNum}`;
    checkProgressAchievements();
    if (timedSolvedCount >= goalNum) finishTimedRun();
    else loadNextTimedBoard();
    return;
  }

  if (currentMode === "countdown") {
    if (!countdownActive) return;
    countdownSolves++;
    countdownEndTime += 30000;
    document.getElementById("countdownScore").innerText = String(countdownSolves);
    updateCountdownClockDisplay();
    checkProgressAchievements();
    loadNextTimedBoard();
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

    checkProgressAchievements();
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
      recordWrongSubmission(Math.abs(score), Number(evaluationBox.innerText), expressionBox.innerText); alert(`Off target by ${score}. Aim for ${target} in as few strokes as possible!`);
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
      recordGolfHoleAchievements(diff);
      checkProgressAchievements();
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
      const roundDiffs = golfRoundStrokes.map((s, idx) => s - golfRoundPars[idx]);
      recordGolfRoundAchievements(roundDiffs, roundRel);
      checkProgressAchievements();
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
    checkProgressAchievements(true);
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
  targetBox.classList.toggle("hidden", currentMode === "weekly100");
  if (currentMode !== "weekly100") {
    targetBox.innerText = `🎯 Target: ${target}`;
  }
  updateConstraintButtonStates();
}

function startTimedRun() {
  if (timedInterval) clearInterval(timedInterval);
  timedFormat = document.getElementById("timedGoalSelect").value;
  timedSolvedCount = 0;
  timedPenaltyMs = 0;
  if (typeof achSession === "object") achSession.timedRunMisses = 0;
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

  if (typeof recordTimedSprintComplete === "function") recordTimedSprintComplete(timedFormat, finalMs, prevBest, isNewRecord);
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

// ==================== COUNTDOWN MODE ENGINE (60s + 30s/solve) ====================
function getCountdownRemainingMs() {
  if (!countdownActive) return 0;
  return Math.max(0, countdownEndTime - Date.now());
}

function updateCountdownClockDisplay() {
  const clockEl = document.getElementById("countdownClock");
  if (!clockEl) return;
  const rem = getCountdownRemainingMs();
  clockEl.innerText = formatTimeMs(rem);
}

function updateCountdownScoreboard() {
  const bestEl = document.getElementById("countdownBestRecord");
  const recBestEl = document.getElementById("recCountdownBest");
  const recTimeEl = document.getElementById("recCountdownTime");
  if (bestEl) bestEl.innerText = String(countdownRecords.bestSolves || 0);
  if (recBestEl) recBestEl.innerText = String(countdownRecords.bestSolves || 0);
  if (recTimeEl) {
    recTimeEl.innerText = countdownRecords.mostTimeLeftMs > 0
      ? formatTimeMs(countdownRecords.mostTimeLeftMs)
      : "--:--.-";
  }
}

function startCountdownRun() {
  if (countdownInterval) clearInterval(countdownInterval);
  countdownSolves = 0;
  countdownEndTime = Date.now() + 60000;
  countdownActive = true;

  document.getElementById("startCountdownBtn").innerText = "🔄 Restart";
  document.getElementById("skipCountdownBtn").classList.remove("hidden");
  document.getElementById("countdownScore").innerText = "0";
  updateCountdownClockDisplay();
  updateCountdownScoreboard();

  countdownInterval = setInterval(() => {
    const rem = getCountdownRemainingMs();
    updateCountdownClockDisplay();
    if (rem <= 0) {
      finishCountdownRun();
    }
  }, 100);
}

function finishCountdownRun() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  const wasActive = countdownActive;
  countdownActive = false;

  const finalRemMs = Math.max(0, countdownEndTime - Date.now());
  document.getElementById("countdownClock").innerText = formatTimeMs(finalRemMs);
  document.getElementById("skipCountdownBtn").classList.add("hidden");
  document.getElementById("startCountdownBtn").innerText = "▶ Start Countdown";

  if (!wasActive) return;

  const prevBest = countdownRecords.bestSolves || 0;
  let isNewHighScore = false;
  if (countdownSolves > prevBest) {
    countdownRecords.bestSolves = countdownSolves;
    countdownRecords.mostTimeLeftMs = Math.max(countdownRecords.mostTimeLeftMs || 0, finalRemMs);
    isNewHighScore = true;
  } else if (countdownSolves === prevBest && finalRemMs > (countdownRecords.mostTimeLeftMs || 0)) {
    countdownRecords.mostTimeLeftMs = finalRemMs;
  }
  localStorage.setItem("qu0xCountdownRecords", JSON.stringify(countdownRecords));
  const countdownSolvesCapped = Math.min(100, countdownSolves);
  [25, 50, 75, 100].forEach((threshold) => {
    if (countdownSolvesCapped >= threshold) {
      unlockAchievement(`countdown_${threshold}`);
    }
  });

  updateCountdownScoreboard();
  if (countdownSolves > 0) animateQu0x(countdownSolves * 37);

  setTimeout(() => {
    alert(
      `${isNewHighScore ? "🏆 NEW COUNTDOWN HIGH SCORE! " : "⏳ Time's Up! "}\n` +
      `Solves: ${countdownSolves} (High Score: ${countdownRecords.bestSolves})`
    );
  }, 150);
}

document.getElementById("startCountdownBtn").addEventListener("click", () => {
  renderGame(0);
  startCountdownRun();
});

document.getElementById("skipCountdownBtn").addEventListener("click", () => {
  if (!countdownActive) return;
  countdownEndTime -= 5000;
  if (countdownEndTime <= Date.now()) {
    finishCountdownRun();
    return;
  }
  updateCountdownClockDisplay();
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
  const starGoalEl = document.getElementById("campaignStarGoalBadge"); if (starGoalEl) starGoalEl.innerText = "";

  const clearedCount = Object.keys(campaignStars).length;
  const totalStars = getTotalCampaignStars();
  const thisStars = campaignStars[currentCampaignIdx] || 0;

  document.getElementById("campaignCompletion").innerText = `${clearedCount} / ${TOTAL_CAMPAIGN_LEVELS}`;
  const totStarsEl = document.getElementById("campaignTotalStars"); if (totStarsEl) totStarsEl.innerText = `${clearedCount} / ${TOTAL_CAMPAIGN_LEVELS}`;
  const curStarsEl = document.getElementById("campaignCurrentStars"); if (curStarsEl) curStarsEl.innerText = thisStars > 0 ? "✅ Cleared" : "Unsolved";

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
  const isDailyGolfMap = mapObj === lockedDailyGolfDays;
  let count = 0;
  for (let d = 0; d <= maxDay; d++) {
    if (checkZeroScore) {
      if (mapObj[d] === 0) count++;
    } else if (isDailyGolfMap) {
      if (isDailyGolfBeaten(mapObj[d])) count++;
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
  if (isDailyGolfBeaten(lockedDailyGolfDays[d])) count++;
  return count;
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
  const campCleared = Object.keys(campaignStars).length;
  return dailyCleared + reverseCleared + eliteCleared + dailyGolfCleared + campCleared + sandboxSolvedCount;
}

function updateDailyModeTabStyles() {
  const todayIdx = getDayIndex(new Date());
  const thisWeekIdx = getWeekIndex(new Date());

  const dailyCompletion = {
    daily: bestScores[todayIdx] === 0 || lockedDays[todayIdx]?.score === 0,
    reverse: lockedReverseDays[todayIdx]?.score === 0,
    elite: bestEliteScores[todayIdx] === 0 || lockedEliteDays[todayIdx]?.score === 0,
    dailygolf: isDailyGolfBeaten(lockedDailyGolfDays[todayIdx])
  };

  Object.entries(dailyCompletion).forEach(([mode, isDone]) => {
    const tab = document.querySelector(`.mode-tab[data-mode="${mode}"]`);
    if (tab) {
      tab.classList.toggle("completed-gold", Boolean(isDone));
    }
  });

  const weeklyTab = document.querySelector('.mode-tab[data-mode="weekly100"]');
  if (weeklyTab) {
    const isWeeklyDone = getWeekly100SolvedCount(thisWeekIdx) >= 100;
    weeklyTab.classList.toggle("completed-prismatic", isWeeklyDone);
  }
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
      const weekIdx = getWeekIndex(cellDate);
      const weekly100Done = getWeekly100SolvedCount(weekIdx) >= 100;
      const isPrismatic = doneCount === 4 && weekly100Done;

      cell.className = isPrismatic ? "hm-cell hm-prismatic" : `hm-cell hm-${doneCount}`;
      cell.innerText = dayNum;
      cell.title = isPrismatic
        ? `Game #${diffDays + 1} (${monthNames[heatmapViewMonth]} ${dayNum}): 4/4 Daily Modes + ⚡ Weekly 100 Complete!`
        : `Game #${diffDays + 1} (${monthNames[heatmapViewMonth]} ${dayNum}): ${doneCount}/4 Daily Modes Solved`;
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
function renderSandboxManualDiceInputs() {
  const wrap = document.getElementById("sbManualDiceInputs");
  const countEl = document.getElementById("sbDiceCount");
  if (!wrap || !countEl) return;
  const count = Number(countEl.value) || 5;
  const existing = Array.from(wrap.querySelectorAll(".sb-manual-die-input")).map(i => i.value);
  wrap.innerHTML = "";

  for (let i = 0; i < count; i++) {
    const stepper = document.createElement("div");
    stepper.className = "sb-die-stepper";

    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "sb-die-arrow";
    upBtn.textContent = "▲";
    upBtn.setAttribute("aria-label", `Increase Die ${i + 1}`);

    const inp = document.createElement("input");
    inp.type = "number";
    inp.min = "1";
    inp.max = "9";
    inp.placeholder = "?";
    inp.className = "sb-manual-die-input";
    inp.setAttribute("aria-label", `Die ${i + 1}`);
    if (existing[i] !== undefined) inp.value = existing[i];

    const downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "sb-die-arrow";
    downBtn.textContent = "▼";
    downBtn.setAttribute("aria-label", `Decrease Die ${i + 1}`);

    const stepDie = (delta) => {
      const cur = parseInt(inp.value, 10);
      let next;
      if (Number.isNaN(cur)) {
        next = delta > 0 ? 1 : 9;
      } else {
        next = cur + delta;
        if (next > 9) next = 1;
        if (next < 1) next = 9;
      }
      inp.value = String(next);
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      inp.dispatchEvent(new Event("change", { bubbles: true }));
    };

    upBtn.addEventListener("click", () => stepDie(1));
    downBtn.addEventListener("click", () => stepDie(-1));

    stepper.append(upBtn, inp, downBtn);
    wrap.appendChild(stepper);
  }
}

const sbDiceCountEl = document.getElementById("sbDiceCount");
if (sbDiceCountEl) {
  sbDiceCountEl.addEventListener("change", renderSandboxManualDiceInputs);
  renderSandboxManualDiceInputs();
}
const sbClearManualDiceBtn = document.getElementById("sbClearManualDiceBtn");
if (sbClearManualDiceBtn) {
  sbClearManualDiceBtn.addEventListener("click", () => {
    document.querySelectorAll(".sb-manual-die-input").forEach(inp => { inp.value = ""; });
  });
}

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
  return [
  {
    "id": "goofy_off_1",
    "category": "goofy",
    "icon": "🤏",
    "title": "A Hair's Breadth",
    "description": "Submit an answer off by exactly 1.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_off_100",
    "category": "goofy",
    "icon": "💯",
    "title": "Centurion of Wrong",
    "description": "Submit an answer off by 100 or more.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_off_1000",
    "category": "goofy",
    "icon": "🛰️",
    "title": "Low Earth Orbit",
    "description": "Submit an answer off by 1,000 or more.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_off_100000",
    "category": "goofy",
    "icon": "🪐",
    "title": "Wrong Solar System",
    "description": "Submit an answer off by 100,000 or more.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_neg_submit",
    "category": "goofy",
    "icon": "🥶",
    "title": "Below Sea Level",
    "description": "Submit a negative result.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_huge_neg",
    "category": "goofy",
    "icon": "📉",
    "title": "Financial Crisis",
    "description": "Submit a result below -100.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_zero_submit",
    "category": "goofy",
    "icon": "🕳️",
    "title": "Absolute Zero Effort",
    "description": "Submit an answer evaluating to 0 when the target isn't 0.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_pow_tower",
    "category": "goofy",
    "icon": "🗼",
    "title": "Babel's Exponent",
    "description": "Submit an expression with 2 or more '^' operators.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_fact_fan",
    "category": "goofy",
    "icon": "❗",
    "title": "Indoor Voice, Please",
    "description": "Submit an expression with 2 or more '!' operators.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_paren_party",
    "category": "goofy",
    "icon": "🎀",
    "title": "Russian Nesting Math",
    "description": "Submit an expression with 3 or more pairs of parentheses.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_bogey_bob",
    "category": "golf",
    "icon": "🏌️",
    "title": "Bogey Bob",
    "description": "Finish an 18-hole Golf course with ALL bogeys (+1 on every hole).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_all_albatross",
    "category": "golf",
    "icon": "🦅",
    "title": "Albatross Armada",
    "description": "Finish an 18-hole Golf course with ALL albatrosses (-3 on every hole).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_all_eagle",
    "category": "golf",
    "icon": "🦅",
    "title": "Bald Eagle Dynasty",
    "description": "Finish an 18-hole Golf course with ALL eagles (-2 on every hole).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_all_birdie",
    "category": "golf",
    "icon": "🐦",
    "title": "Dawn Chorus",
    "description": "Finish an 18-hole Golf course with ALL birdies (-1 on every hole).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_all_par",
    "category": "golf",
    "icon": "🎯",
    "title": "Dead-Center Metronome",
    "description": "Finish an 18-hole Golf course with ALL pars (0 on every hole).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_round_minus_50",
    "category": "golf",
    "icon": "🏆",
    "title": "Break the Scorecard",
    "description": "Score -50 or better in a single 18-hole Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_round_minus_40",
    "category": "golf",
    "icon": "💎",
    "title": "Unicorn on the Fairway",
    "description": "Score -40 or better in a single 18-hole Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_round_minus_30",
    "category": "golf",
    "icon": "🔥",
    "title": "Green Jacket Reserved",
    "description": "Score -30 or better in a single 18-hole Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_round_minus_20",
    "category": "golf",
    "icon": "🌟",
    "title": "Tour Card Acquired",
    "description": "Score -20 or better in a single 18-hole Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_round_minus_10",
    "category": "golf",
    "icon": "⛳",
    "title": "Weekend Warrior No More",
    "description": "Score -10 or better in a single 18-hole Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_round_even",
    "category": "golf",
    "icon": "⚖️",
    "title": "Thanos Would Approve",
    "description": "Finish an 18-hole Golf round at exactly Even Par (0).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_round_plus_18",
    "category": "golf",
    "icon": "😅",
    "title": "Scenic Cart Path",
    "description": "Finish an 18-hole Golf round at +18 or worse.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_miss_5",
    "category": "goofy",
    "icon": "🤡",
    "title": "Warming Up the Eraser",
    "description": "Submit an incorrect answer 5 times.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_miss_50",
    "category": "goofy",
    "icon": "🤡",
    "title": "The Calculator Blushed",
    "description": "Submit an incorrect answer 50 times.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "goofy_miss_100",
    "category": "goofy",
    "icon": "🤡",
    "title": "Grandmaster of Oops",
    "description": "Submit an incorrect answer 100 times.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "fries_in_bag",
    "category": "goofy",
    "icon": "🍟",
    "title": "Just Put the Fries in the Bag",
    "description": "Submit 5 wrong answers in a row on the same puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "sir_wendys",
    "category": "goofy",
    "icon": "🍔",
    "title": "Sir, This Is a Wendy's",
    "description": "Trigger an expression overflow or invalid math meltdown (Infinity / NaN / factorial overflow).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "bro_is_cooked",
    "category": "goofy",
    "icon": "🪦",
    "title": "Bro Is Cooked",
    "description": "Submit the exact same wrong answer twice in a row.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "gen_fumble",
    "category": "goofy",
    "icon": "📉",
    "title": "Generational Fumble",
    "description": "Be off by 1, then submit a second wrong answer that is even further away.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "brick_layup",
    "category": "goofy",
    "icon": "🧱",
    "title": "Bricking Open Layups",
    "description": "Submit a wrong answer on a puzzle where the target is 10 or less.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "delete_history",
    "category": "goofy",
    "icon": "🫣",
    "title": "Delete the Browser History",
    "description": "Submit the exact negative of the target (e.g. -24 when target is 24).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "never_recover",
    "category": "goofy",
    "icon": "💸",
    "title": "I Will Never Financially Recover",
    "description": "Submit a result below -10,000.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "ight_head_out",
    "category": "goofy",
    "icon": "🚪",
    "title": "Ight Imma Head Out",
    "description": "Hit Clear 5 times on a single puzzle without submitting.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "def_insanity",
    "category": "goofy",
    "icon": "🤡",
    "title": "Definition of Insanity",
    "description": "Submit the exact same wrong answer 3 times in a row.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "minus_1000_aura",
    "category": "goofy",
    "icon": "📉",
    "title": "-1000 Aura",
    "description": "Submit an answer off by 1,000,000 or more.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "emotional_damage",
    "category": "goofy",
    "icon": "🪦",
    "title": "Emotional Damage",
    "description": "Break a 10+ solve streak with a wrong submission.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "double_it_next",
    "category": "goofy",
    "icon": "📉",
    "title": "Double It and Give It to the Next Person",
    "description": "Submit an answer that is exactly double the target.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "half_baked",
    "category": "goofy",
    "icon": "🪞",
    "title": "Half-Baked",
    "description": "Submit an answer that is exactly half the target.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "div_zero_enjoyer",
    "category": "goofy",
    "icon": "💣",
    "title": "Divide by Zero Enjoyer",
    "description": "Attempt to divide by 0 in an expression (e.g. 6/(3-3)).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "entire_circus",
    "category": "goofy",
    "icon": "🎪",
    "title": "You Are the Entire Circus",
    "description": "Accumulate 250 total wrong submissions.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_69",
    "category": "goofy",
    "icon": "🍃",
    "title": "Nice.",
    "description": "Submit an expression that evaluates to 69.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_420",
    "category": "goofy",
    "icon": "🌿",
    "title": "Blaze It",
    "description": "Submit an expression that evaluates to 420.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_666",
    "category": "goofy",
    "icon": "😈",
    "title": "Number of the Beast",
    "description": "Submit an expression that evaluates to 666.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_777",
    "category": "goofy",
    "icon": "🎰",
    "title": "Jackpot",
    "description": "Submit an expression that evaluates to 777.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_1337",
    "category": "goofy",
    "icon": "💻",
    "title": "1337 H4X0R",
    "description": "Submit an expression that evaluates to 1337.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_404",
    "category": "goofy",
    "icon": "🚫",
    "title": "404 Answer Not Found",
    "description": "Submit an expression that evaluates to 404.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_over_9000",
    "category": "goofy",
    "icon": "💥",
    "title": "It's Over 9000!",
    "description": "Submit an expression that evaluates to more than 9000.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_42",
    "category": "goofy",
    "icon": "🌌",
    "title": "Meaning of Life",
    "description": "Submit an expression that evaluates to 42.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_314",
    "category": "goofy",
    "icon": "🥧",
    "title": "Pi Day",
    "description": "Submit an expression that evaluates to 314.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_67",
    "category": "goofy",
    "icon": "🤲",
    "title": "Six Seven",
    "description": "Submit an expression that evaluates to 67.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_21",
    "category": "goofy",
    "icon": "🤪",
    "title": "What's 9 + 10?",
    "description": "Submit an expression that evaluates to 21.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_25",
    "category": "goofy",
    "icon": "🧽",
    "title": "Funnier Than 24",
    "description": "Submit an expression that evaluates to 25.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_24",
    "category": "goofy",
    "icon": "🏀",
    "title": "Kobe!",
    "description": "Submit an expression that evaluates to 24.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_911",
    "category": "goofy",
    "icon": "🚓",
    "title": "911 What's Your Emergency",
    "description": "Submit an expression that evaluates to 911.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_747",
    "category": "goofy",
    "icon": "✈️",
    "title": "Cleared for Takeoff",
    "description": "Submit an expression that evaluates to 747.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_007",
    "category": "goofy",
    "icon": "🔫",
    "title": "License to Math",
    "description": "Submit an expression that evaluates to 7 using 3+ operators.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_13",
    "category": "goofy",
    "icon": "👻",
    "title": "Unlucky 13",
    "description": "Submit an expression that evaluates to 13.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_100",
    "category": "goofy",
    "icon": "💯",
    "title": "Keep It 100",
    "description": "Submit an expression that evaluates to 100.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_350",
    "category": "goofy",
    "icon": "💸",
    "title": "Tree Fiddy",
    "description": "Submit an expression that evaluates to 350.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_1984",
    "category": "goofy",
    "icon": "📺",
    "title": "Literally 1984",
    "description": "Submit an expression that evaluates to 1984.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_2000",
    "category": "goofy",
    "icon": "🪩",
    "title": "Y2K Bug",
    "description": "Submit an expression that evaluates to 2000.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_2026",
    "category": "goofy",
    "icon": "🔮",
    "title": "2026 Vision",
    "description": "Submit an expression that evaluates to 2026.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_20",
    "category": "goofy",
    "icon": "🎲",
    "title": "Nat 20",
    "description": "Submit an expression that evaluates to 20.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_nat1",
    "category": "goofy",
    "icon": "🎲",
    "title": "Critical Fail",
    "description": "Submit an expression that evaluates to 1 when the target isn't 1.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_11",
    "category": "goofy",
    "icon": "🎸",
    "title": "Turn It Up to 11",
    "description": "Submit an expression that evaluates to 11.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_blackjack",
    "category": "goofy",
    "icon": "🃏",
    "title": "Blackjack",
    "description": "Submit an expression that evaluates to 21 on your first attempt.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_million",
    "category": "goofy",
    "icon": "♾️",
    "title": "To Infinity and Beyond",
    "description": "Submit an expression that evaluates to 1,000,000 or more.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_neg273",
    "category": "goofy",
    "icon": "🥶",
    "title": "Absolute Zero",
    "description": "Submit an expression that evaluates to -273.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_212",
    "category": "goofy",
    "icon": "🌡️",
    "title": "Boiling Point",
    "description": "Submit an expression that evaluates to 212.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_451",
    "category": "goofy",
    "icon": "🔥",
    "title": "Fahrenheit 451",
    "description": "Submit an expression that evaluates to 451.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_51",
    "category": "goofy",
    "icon": "🛸",
    "title": "Storm Area 51",
    "description": "Submit an expression that evaluates to 51.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_66",
    "category": "goofy",
    "icon": "🛣️",
    "title": "Execute Order 66",
    "description": "Submit an expression that evaluates to 66.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_182",
    "category": "goofy",
    "icon": "🎸",
    "title": "Blink-182",
    "description": "Submit an expression that evaluates to 182.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_99",
    "category": "goofy",
    "icon": "🍺",
    "title": "99 Problems But Math Ain't One",
    "description": "Submit an expression that evaluates to 99.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_triple",
    "category": "goofy",
    "icon": "👑",
    "title": "Angel Numbers",
    "description": "Submit an expression that evaluates to 111, 222, 333, 444, 555, 888, or 999.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_binary",
    "category": "goofy",
    "icon": "🧬",
    "title": "Binary Brain",
    "description": "Submit an expression that evaluates to 101 or 110.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_256",
    "category": "goofy",
    "icon": "💾",
    "title": "8-Bit Legend",
    "description": "Submit an expression that evaluates to 256.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_1024",
    "category": "goofy",
    "icon": "💾",
    "title": "Kilobyte",
    "description": "Submit an expression that evaluates to 1024.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_365",
    "category": "goofy",
    "icon": "🕒",
    "title": "365 Days a Year",
    "description": "Submit an expression that evaluates to 365.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_360",
    "category": "goofy",
    "icon": "🔄",
    "title": "360 No-Scope Number",
    "description": "Submit an expression that evaluates to 360.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_180",
    "category": "goofy",
    "icon": "🪞",
    "title": "Do a 180",
    "description": "Submit an expression that evaluates to 180.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_64",
    "category": "goofy",
    "icon": "⛏️",
    "title": "A Full Stack of Diamonds",
    "description": "Submit an expression that evaluates to 64.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_300",
    "category": "goofy",
    "icon": "🛡️",
    "title": "This Is Sparta!",
    "description": "Submit an expression that evaluates to 300.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_500",
    "category": "goofy",
    "icon": "🏎️",
    "title": "Indy 500",
    "description": "Submit an expression that evaluates to 500.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_8008",
    "category": "goofy",
    "icon": "📟",
    "title": "Calculator Classic",
    "description": "Submit an expression that evaluates to 8008, 58008, or 80085.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_123",
    "category": "goofy",
    "icon": "🔢",
    "title": "Easy as 1-2-3",
    "description": "Submit an expression that evaluates to 123.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_321",
    "category": "goofy",
    "icon": "🚀",
    "title": "Liftoff!",
    "description": "Submit an expression that evaluates to 321.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_720",
    "category": "goofy",
    "icon": "🛹",
    "title": "Tony Hawk 720",
    "description": "Submit an expression that evaluates to 720.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_1776",
    "category": "goofy",
    "icon": "🦅",
    "title": "Freedom Math",
    "description": "Submit an expression that evaluates to 1776.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_88",
    "category": "goofy",
    "icon": "⚡",
    "title": "88 Miles Per Hour!",
    "description": "Submit an expression that evaluates to 88.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_50",
    "category": "goofy",
    "icon": "🪙",
    "title": "Fifty Cent",
    "description": "Submit an expression that evaluates to 50.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_69_win",
    "category": "goofy",
    "icon": "😏",
    "title": "Target Locked: 69",
    "description": "Solve a puzzle whose exact target is 69.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_neg69",
    "category": "goofy",
    "icon": "🙃",
    "title": "Upside-Down Nice",
    "description": "Submit an expression that evaluates to -69.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_neg1",
    "category": "goofy",
    "icon": "🪦",
    "title": "RIP Bozo",
    "description": "Submit an expression that evaluates to -1.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "num_9001",
    "category": "goofy",
    "icon": "🐉",
    "title": "Strictly Over 9000",
    "description": "Submit an expression evaluating to 9001 or higher without using '!'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_only_plus",
    "category": "math",
    "icon": "➕",
    "title": "Kindergarten Mode",
    "description": "Solve a puzzle using ONLY '+' operators.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_only_minus",
    "category": "math",
    "icon": "➖",
    "title": "Professional Hater",
    "description": "Solve a puzzle using ONLY '-' operators.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_only_mul",
    "category": "math",
    "icon": "✖️",
    "title": "Rabbit Math",
    "description": "Solve a puzzle using ONLY '*' operators.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_only_div",
    "category": "math",
    "icon": "➗",
    "title": "Divide and Conquer",
    "description": "Solve a puzzle using ONLY '/' operators.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_only_pow",
    "category": "math",
    "icon": "🔺",
    "title": "Unlimited Power!",
    "description": "Solve a puzzle using ONLY '^' operators.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_4_plus",
    "category": "math",
    "icon": "🚂",
    "title": "Addition Merchant",
    "description": "Use 4 or more '+' signs in a single winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_4_minus",
    "category": "math",
    "icon": "📉",
    "title": "Subtraction Spiral",
    "description": "Use 4 or more '-' signs in a single winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_3_mul",
    "category": "math",
    "icon": "✖️",
    "title": "Multiplier Glitch",
    "description": "Use 3 or more '*' signs in a single winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_2_div",
    "category": "math",
    "icon": "🍕",
    "title": "Pizza Slicer",
    "description": "Use 2 or more '/' signs in a single winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_double_fact",
    "category": "math",
    "icon": "‼️",
    "title": "Double Exclamation",
    "description": "Solve a puzzle using a double factorial ('!!').",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_3_fact",
    "category": "math",
    "icon": "❗",
    "title": "WHY ARE WE YELLING",
    "description": "Solve a puzzle using 3 or more '!' characters.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_two_facts",
    "category": "math",
    "icon": "📢",
    "title": "Full Caps Lock",
    "description": "Solve a puzzle using two separate factorials (e.g. 3! + 4!).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_triple_fact",
    "category": "math",
    "icon": "🧨",
    "title": "Triple Threat",
    "description": "Solve a puzzle using a triple factorial ('!!!').",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_pow_and_fact",
    "category": "math",
    "icon": "💥",
    "title": "Nuke It From Orbit",
    "description": "Use both '^' and '!' in the same winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_tower_pow",
    "category": "math",
    "icon": "🗼",
    "title": "Tower of Power",
    "description": "Solve a puzzle with '^' used twice.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_ogre_layers",
    "category": "math",
    "icon": "🧅",
    "title": "Ogres Have Layers",
    "description": "Solve a puzzle with 3 or more pairs of parentheses.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_4_parens",
    "category": "math",
    "icon": "🎩",
    "title": "Russian Matryoshka",
    "description": "Solve a puzzle with 4 or more pairs of parentheses.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_gift_wrapped",
    "category": "math",
    "icon": "🎀",
    "title": "Gift Wrapped",
    "description": "Wrap your entire winning expression in outer parentheses like (2+3*4).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_pemdas_police",
    "category": "math",
    "icon": "🧮",
    "title": "PEMDAS Police",
    "description": "Solve a puzzle using 3+ operators and zero parentheses.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_all_four",
    "category": "math",
    "icon": "🎰",
    "title": "Avatar: Master of 4 Ops",
    "description": "Use +, -, *, and / all in the same winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_chaos_agent",
    "category": "math",
    "icon": "🎲",
    "title": "Chaos Agent",
    "description": "Use +, -, *, /, and ^ all in the same winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_rainbow",
    "category": "math",
    "icon": "🌈",
    "title": "Taste the Rainbow",
    "description": "Use +, -, *, /, ^, and ! all in the same winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_cancel_culture",
    "category": "math",
    "icon": "⚖️",
    "title": "Cancel Culture",
    "description": "Include a digit subtracted from itself (like 5-5) in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_self_divided",
    "category": "math",
    "icon": "👯",
    "title": "Self-Divided",
    "description": "Include a digit divided by itself (like 4/4) in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_identity_crisis",
    "category": "math",
    "icon": "🧼",
    "title": "Identity Crisis",
    "description": "Include '*1' or '/1' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_power_of_one",
    "category": "math",
    "icon": "🔋",
    "title": "Power of One",
    "description": "Include '^1' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_zero_power",
    "category": "math",
    "icon": "🕳️",
    "title": "Anything to the Zero",
    "description": "Raise a number to '(a-a)' (power of 0) in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_ouroboros",
    "category": "math",
    "icon": "🐍",
    "title": "Ouroboros",
    "description": "Multiply and divide by the same digit in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_double_neg",
    "category": "math",
    "icon": "🔄",
    "title": "Two Wrongs Make a Right",
    "description": "Subtract a negative group like 5-(1-3) in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_sqrt_hack",
    "category": "math",
    "icon": "🧊",
    "title": "Square Root? Never Heard of Her",
    "description": "Raise a number to '(1/2)' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_neg_exp",
    "category": "math",
    "icon": "🧙",
    "title": "Forbidden Alchemy",
    "description": "Solve a puzzle using a negative exponent like 2^(1-2).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_palindrome",
    "category": "math",
    "icon": "🪞",
    "title": "Palindrome",
    "description": "Submit a valid expression that reads the same forwards and backwards.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_stairway_1",
    "category": "math",
    "icon": "🪜",
    "title": "Stairway to Nowhere",
    "description": "Submit an expression with 4+ operators that evaluates to 1.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_wall_text",
    "category": "math",
    "icon": "🧱",
    "title": "I Ain't Reading All That",
    "description": "Solve a puzzle with an expression 18+ characters long.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_minimalist",
    "category": "math",
    "icon": "🤏",
    "title": "Minimalist",
    "description": "Solve a puzzle with an expression 9 characters or shorter.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_overcomplicated",
    "category": "math",
    "icon": "🎭",
    "title": "Doing Too Much",
    "description": "Solve a target under 10 using at least 5 operator characters.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_hydrogen_bomb",
    "category": "math",
    "icon": "🧨",
    "title": "Hydrogen Bomb vs Coughing Baby",
    "description": "Solve a target under 20 while using '!' or '^'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_same_digit_3",
    "category": "math",
    "icon": "🔁",
    "title": "Ctrl+C Ctrl+V",
    "description": "Solve a puzzle where the same digit appears 3+ times in your expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_ascending",
    "category": "math",
    "icon": "🎹",
    "title": "Glow Up",
    "description": "Solve a puzzle where the dice digits in your expression are strictly increasing.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_descending",
    "category": "math",
    "icon": "⛷️",
    "title": "Downhill From Here",
    "description": "Solve a puzzle where the dice digits in your expression are strictly decreasing.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_all_evens",
    "category": "math",
    "icon": "🎲",
    "title": "I Can't Even",
    "description": "Solve a puzzle using only even digits (2, 4, 6, 8).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_all_odds",
    "category": "math",
    "icon": "🎲",
    "title": "Oddly Specific",
    "description": "Solve a puzzle using only odd digits (1, 3, 5, 7, 9).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_snake_eyes",
    "category": "math",
    "icon": "🐍",
    "title": "Snake Eyes",
    "description": "Solve a puzzle that uses two 1s in the expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_boxcars",
    "category": "math",
    "icon": "🚂",
    "title": "Boxcars",
    "description": "Solve a puzzle that uses two 6s in the expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_yahtzee",
    "category": "math",
    "icon": "🎲",
    "title": "Yahtzee!",
    "description": "Solve a puzzle where 4 or more dice used are the exact same digit.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_nested_parens",
    "category": "math",
    "icon": "🏗️",
    "title": "Inception",
    "description": "Put parentheses directly inside parentheses ((...)) in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_twin_brackets",
    "category": "math",
    "icon": "👯",
    "title": "Twin Brackets",
    "description": "Use two separate parenthesized groups like (a+b)*(c+d) in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_pm_balance",
    "category": "math",
    "icon": "🥊",
    "title": "Yin and Yang",
    "description": "Use an equal number of '+' and '-' operators (at least 2 each) in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_md_balance",
    "category": "math",
    "icon": "⚖️",
    "title": "Perfectly Balanced Ops",
    "description": "Use an equal number of '*' and '/' operators (at least 2 each) in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_no_mul_big",
    "category": "math",
    "icon": "🧊",
    "title": "Anti-Multiplication Agenda",
    "description": "Solve a target over 50 without using '*', '^', or '!'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_no_plus_big",
    "category": "math",
    "icon": "🚫",
    "title": "No Positivity Allowed",
    "description": "Solve a target over 50 without using '+'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_no_minus_big",
    "category": "math",
    "icon": "🚫",
    "title": "Good Vibes Only",
    "description": "Solve a target over 50 without using '-'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_fact_carry",
    "category": "math",
    "icon": "🔥",
    "title": "Factorial Carry Job",
    "description": "Solve a target over 100 using '!' without '*' or '^'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_pow_carry",
    "category": "math",
    "icon": "⚡",
    "title": "Exponent Carry Job",
    "description": "Solve a target over 100 using '^' without '*' or '!'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_cube_it",
    "category": "math",
    "icon": "🧊",
    "title": "Minecraft Cube",
    "description": "Include '^3' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_square_up",
    "category": "math",
    "icon": "🥊",
    "title": "Square Up",
    "description": "Include '^2' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_fourth_dim",
    "category": "math",
    "icon": "🚀",
    "title": "4D Chess",
    "description": "Include '^4' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_one_sided",
    "category": "math",
    "icon": "1️⃣",
    "title": "Bookend Ones",
    "description": "Solve a puzzle where the expression starts with '1' and ends with '1'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_mirror_ends",
    "category": "math",
    "icon": "🎭",
    "title": "Symmetric Bookends",
    "description": "Solve a puzzle where the first and last characters are the same digit.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_big_boom",
    "category": "math",
    "icon": "🧨",
    "title": "Big Boom",
    "description": "Use '5!' or '6!' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_baby_fact",
    "category": "math",
    "icon": "🤏",
    "title": "Baby Factorial",
    "description": "Use '2!' or '3!' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_useless_fact",
    "category": "math",
    "icon": "🤡",
    "title": "1! = 1, Genius",
    "description": "Use '1!' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_end_div",
    "category": "math",
    "icon": "📉",
    "title": "Tax Bracket",
    "description": "End your winning expression with /2, /3, /4, /5, or /6.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_end_pm1",
    "category": "math",
    "icon": "📈",
    "title": "Just a Little Off the Top",
    "description": "End your winning expression with +1 or -1.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_alt_ops",
    "category": "math",
    "icon": "🔀",
    "title": "Can't Make Up My Mind",
    "description": "Solve a puzzle where no two adjacent operators are the same (4+ ops).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_3_same_row",
    "category": "math",
    "icon": "🧱",
    "title": "Spamming the Same Button",
    "description": "Use the exact same operator 3 times in a row (e.g. a+b+c+d).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_plus_then_minus",
    "category": "math",
    "icon": "🎢",
    "title": "Emotional Rollercoaster",
    "description": "Use +, -, +, - in that order in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_start_paren",
    "category": "math",
    "icon": "🎬",
    "title": "Opening Act",
    "description": "Start your winning expression with '(' and end it with ')'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_div_by_1",
    "category": "math",
    "icon": "🧻",
    "title": "Dividing by 1 For Safety",
    "description": "Include '/1' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "op_mul_by_1",
    "category": "math",
    "icon": "🧻",
    "title": "Multiplying by 1 For Emotional Support",
    "description": "Include '*1' in a winning expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_3_streak",
    "category": "math",
    "icon": "😎",
    "title": "It's Easy",
    "description": "Solve 3 puzzles in a row on the very first attempt.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_light_work",
    "category": "math",
    "icon": "💅",
    "title": "Light Work",
    "description": "Solve 5 puzzles in a row with zero wrong submissions and zero clears/backspaces.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_no_reaction",
    "category": "math",
    "icon": "🥱",
    "title": "Light Work, No Reaction",
    "description": "Solve a 3-digit target on your first attempt with zero backspaces.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_galaxy_brain",
    "category": "math",
    "icon": "🧠",
    "title": "Galaxy Brain",
    "description": "Solve a puzzle on the first try using '^', '!', and parentheses together.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_let_him_cook",
    "category": "math",
    "icon": "👨‍🍳",
    "title": "Let Him Cook",
    "description": "Solve 15 puzzles in a row without a single mistake.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_nah_id_win",
    "category": "math",
    "icon": "👑",
    "title": "Nah, I'd Win",
    "description": "Solve a puzzle on the first try right after failing the previous puzzle 3+ times.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_cinema",
    "category": "math",
    "icon": "🎬",
    "title": "Absolute Cinema",
    "description": "Solve a puzzle with a target over 100 on your first attempt.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_business",
    "category": "math",
    "icon": "💼",
    "title": "Standing on Business",
    "description": "Solve 25 puzzles in a row with zero mistakes.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_stonks",
    "category": "math",
    "icon": "📈",
    "title": "Stonks",
    "description": "Solve a puzzle with a target over 200 on your first attempt.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_gigachad",
    "category": "math",
    "icon": "🗿",
    "title": "Gigachad",
    "description": "Solve a puzzle using only '+' and '*' on the first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_noscope",
    "category": "math",
    "icon": "🎯",
    "title": "360 No-Scope",
    "description": "Solve a puzzle using only '/' and '*' on the first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_wait_worked",
    "category": "math",
    "icon": "🧙",
    "title": "Wait, That Worked?",
    "description": "Solve a puzzle using a factorial ('!') on the first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_hold_beer",
    "category": "math",
    "icon": "🍺",
    "title": "Hold My Beer",
    "description": "Solve a puzzle using 3+ pairs of parentheses on the first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_plus_1000_aura",
    "category": "math",
    "icon": "✨",
    "title": "+1000 Aura",
    "description": "Solve 50 puzzles in a row without a single wrong submission.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_so_back",
    "category": "math",
    "icon": "🚀",
    "title": "We Are So Back",
    "description": "Solve 5 puzzles in a row right after a 3-miss blunder.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_um_actually",
    "category": "math",
    "icon": "🤓",
    "title": "Um, Actually",
    "description": "Solve a puzzle on the first try while including '*1' or '/1'.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_built_diff",
    "category": "math",
    "icon": "🎩",
    "title": "Built Different",
    "description": "Solve a puzzle using division ('/') on the first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_main_char",
    "category": "daily",
    "icon": "🦸",
    "title": "Main Character Syndrome",
    "description": "Solve 3 Daily puzzles in a row on the first attempt.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_beethoven",
    "category": "math",
    "icon": "🎹",
    "title": "Beethoven of Numbers",
    "description": "Solve 10 puzzles in a row without hitting Clear or Backspace.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_goat",
    "category": "math",
    "icon": "🐐",
    "title": "The GOAT",
    "description": "Solve 100 puzzles in a row with zero wrong submissions.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_silent_assassin",
    "category": "math",
    "icon": "🥷",
    "title": "Silent Assassin",
    "description": "Solve a puzzle on the first try using '-' and '/' only.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_too_spicy",
    "category": "math",
    "icon": "🌶️",
    "title": "Too Spicy",
    "description": "Solve a puzzle using two '^' operators on the first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_flawless",
    "category": "campaign",
    "icon": "💎",
    "title": "Flawless Victory",
    "description": "Clear 5 Campaign or Qu0x9 levels in a row with zero misses.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_one_punch",
    "category": "math",
    "icon": "🥊",
    "title": "One Punch Man",
    "description": "Solve 20 puzzles on your very first attempt.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "easy_button_masher",
    "category": "goofy",
    "icon": "🖱️",
    "title": "Button Masher",
    "description": "Hit Clear/Backspace 50 times in a single session and still solve a puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_good_round",
    "category": "golf",
    "icon": "⛳",
    "title": "Good Round",
    "description": "Finish an 18-hole Golf round with at least one Albatross and at least one Bogey.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_parkour",
    "category": "golf",
    "icon": "🎢",
    "title": "Parkour!",
    "description": "Score a Birdie or better immediately after a Bogey (3 times in one round).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_front_nine",
    "category": "golf",
    "icon": "🏌️",
    "title": "Front Nine Merchant",
    "description": "Finish the front 9 under par, then finish the back 9 over par.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_back_nine",
    "category": "golf",
    "icon": "🔥",
    "title": "Back Nine Demon",
    "description": "Finish the front 9 over par, then rally to finish the 18-hole round under par.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_strictly_biz",
    "category": "golf",
    "icon": "💼",
    "title": "Strictly Business",
    "description": "Finish an 18-hole Golf round with zero Bogeys.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_cardio_only",
    "category": "golf",
    "icon": "💀",
    "title": "Cardio Only",
    "description": "Finish an 18-hole Golf round with zero Birdies, Eagles, or Albatrosses.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_all_vibes",
    "category": "golf",
    "icon": "🎲",
    "title": "All Vibes, No Consistency",
    "description": "Record an Albatross, Eagle, Birdie, Par, and Bogey all in the same 18-hole round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_clutch_gene",
    "category": "golf",
    "icon": "🏁",
    "title": "Clutch Gene",
    "description": "Score a Birdie or better on Hole 18 after bogeying Hole 17.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_bunker",
    "category": "golf",
    "icon": "🏖️",
    "title": "Living in the Bunker",
    "description": "Score 5 Bogeys in a row during a single Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_happy_gilmore",
    "category": "golf",
    "icon": "🐊",
    "title": "Happy Gilmore",
    "description": "Score 3 Albatrosses in a single 18-hole Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_jekyll_hyde",
    "category": "golf",
    "icon": "🎭",
    "title": "Jekyll and Hyde",
    "description": "Score an Albatross (-3) and a Bogey (+1) on back-to-back holes.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_bounce_back",
    "category": "golf",
    "icon": "🪃",
    "title": "Bounce Back",
    "description": "Score an Eagle (-2) immediately after a Bogey (+1).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_choke_artist",
    "category": "golf",
    "icon": "📉",
    "title": "Choke Artist",
    "description": "Enter Hole 18 under par and finish the round over par.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_club_lake",
    "category": "golf",
    "icon": "🧂",
    "title": "Throw the Club in the Lake",
    "description": "Bogey Holes 16, 17, and 18 in the same round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_murica",
    "category": "golf",
    "icon": "🦅",
    "title": "Murica",
    "description": "Score 3 Eagles in a row in a single Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_twitter",
    "category": "golf",
    "icon": "🐦",
    "title": "Twitter Feed",
    "description": "Score 5 Birdies in a row in a single Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_boringly_consistent",
    "category": "golf",
    "icon": "😐",
    "title": "Boringly Consistent",
    "description": "Score 6 Pars in a row in a single Golf round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_lucky_7",
    "category": "golf",
    "icon": "🎰",
    "title": "Lucky 7s",
    "description": "Finish an 18-hole Golf round at exactly -7.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_eight_ball",
    "category": "golf",
    "icon": "🎱",
    "title": "Behind the Eight Ball",
    "description": "Finish an 18-hole Golf round at exactly +8.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_frosty_start",
    "category": "golf",
    "icon": "🧊",
    "title": "Frosty Start",
    "description": "Bogey Hole 1, then finish the round -10 or better.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_walkoff",
    "category": "golf",
    "icon": "🎆",
    "title": "Walk-Off",
    "description": "Score an Albatross on Hole 18.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_double_bogey_energy",
    "category": "golf",
    "icon": "🤡",
    "title": "Cart Path Enjoyer",
    "description": "Finish an 18-hole round with 10+ Bogeys.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_jurassic_par",
    "category": "golf",
    "icon": "🦖",
    "title": "Jurassic Par",
    "description": "Score 12 or more Pars in a single 18-hole round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_fore",
    "category": "golf",
    "icon": "🏌️",
    "title": "Fore!",
    "description": "Score a Bogey on Hole 1 and a Bogey on Hole 18 in the same round.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "golf_daily_albatross",
    "category": "golf",
    "icon": "🦅",
    "title": "Daily Albatross",
    "description": "Score an Albatross (-3 or better) on a Daily Golf puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_1111",
    "category": "goofy",
    "icon": "⏱️",
    "title": "Make a Wish",
    "description": "Solve a puzzle at 11:11 (AM or PM).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_420",
    "category": "goofy",
    "icon": "🌿",
    "title": "It's 4:20 Somewhere",
    "description": "Solve a puzzle at 4:20 (AM or PM).",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_3am",
    "category": "goofy",
    "icon": "👹",
    "title": "3 AM Challenge",
    "description": "Solve a puzzle during the 3:00 AM hour.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_night_owl",
    "category": "goofy",
    "icon": "🦉",
    "title": "Sleep Is for the Weak",
    "description": "Solve a puzzle between 2:00 AM and 4:59 AM.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_cinderella",
    "category": "goofy",
    "icon": "🕛",
    "title": "Cinderella",
    "description": "Solve a puzzle between 11:55 PM and 12:05 AM.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_boss_dollar",
    "category": "goofy",
    "icon": "🥪",
    "title": "Boss Makes a Dollar, I Make a Dime",
    "description": "Solve a puzzle between 9:00 AM and 5:00 PM on a weekday.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_lunch_bandit",
    "category": "daily",
    "icon": "🌮",
    "title": "Lunch Break Bandit",
    "description": "Solve a Daily puzzle between 12:00 PM and 12:59 PM.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_tgif",
    "category": "goofy",
    "icon": "🎉",
    "title": "TGIF",
    "description": "Solve a puzzle on a Friday evening after 5:00 PM.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_mondays",
    "category": "goofy",
    "icon": "😩",
    "title": "Case of the Mondays",
    "description": "Submit a wrong answer on a Monday morning before 10:00 AM.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_fri13",
    "category": "goofy",
    "icon": "🗓️",
    "title": "Friday the 13th",
    "description": "Solve a puzzle on the 13th of any month.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_buzzer_daily",
    "category": "daily",
    "icon": "🏃",
    "title": "Procrastination King",
    "description": "Solve a Daily puzzle after 11:00 PM local time.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_early_bird",
    "category": "goofy",
    "icon": "🐓",
    "title": "Who's Up This Early?",
    "description": "Solve a puzzle between 5:00 AM and 6:59 AM.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_touch_grass",
    "category": "goofy",
    "icon": "🌱",
    "title": "Touch Grass",
    "description": "Solve 50 puzzles in a single calendar day.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_chronically_online",
    "category": "goofy",
    "icon": "🧟",
    "title": "Chronically Online",
    "description": "Solve 100 puzzles in a single calendar day.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "clk_midnight_snack",
    "category": "goofy",
    "icon": "🌙",
    "title": "One More Before Bed",
    "description": "Solve 5 puzzles after 11:00 PM in one night.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "timed_pb",
    "category": "timed",
    "icon": "⏱️",
    "title": "Built for Speed",
    "description": "Beat your previous best time in a Timed Sprint.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "timed_clean",
    "category": "timed",
    "icon": "⏱️",
    "title": "Zero Penalties, Pure Gas",
    "description": "Finish a Timed Sprint with zero wrong submissions.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "timed_penalty_box",
    "category": "timed",
    "icon": "⏱️",
    "title": "Penalty Box",
    "description": "Rack up 3+ wrong submissions during a single Timed Sprint.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "timed_sub60",
    "category": "timed",
    "icon": "⏱️",
    "title": "Sub-Minute Sprint",
    "description": "Finish a 5-puzzle Timed Sprint in under 60 seconds.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "timed_turbo",
    "category": "timed",
    "icon": "⏱️",
    "title": "Turbo Mode",
    "description": "Finish a 5-puzzle Timed Sprint in under 35 seconds.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "timed_photo_finish",
    "category": "timed",
    "icon": "⏱️",
    "title": "Photo Finish",
    "description": "Finish a Timed Sprint within 2 seconds of your previous best time.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_w100_50",
    "category": "daily",
    "icon": "⚡",
    "title": "Whoa-oh, We're Halfway There",
    "description": "Reach 50/100 in Weekly 100.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_w100_100",
    "category": "daily",
    "icon": "⚡",
    "title": "No Life, Just 100",
    "description": "Complete all 100/100 puzzles in Weekly 100.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_camp_hardstuck",
    "category": "campaign",
    "icon": "🗺️",
    "title": "Hardstuck",
    "description": "Fail the same Campaign level 5 times before clearing it.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_q9_nine_lives",
    "category": "qu0x9",
    "icon": "🔢",
    "title": "Nine Lives",
    "description": "Clear a Qu0x9 level after 3+ wrong attempts.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_q9_789",
    "category": "qu0x9",
    "icon": "🔢",
    "title": "Seven Ate Nine",
    "description": "Use 7, 8, and 9 all in the same winning Qu0x9 expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_rev_first",
    "category": "daily",
    "icon": "🔁",
    "title": "Backwards Brain",
    "description": "Solve a !x0uQ (Reverse) puzzle on the first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_rev_10",
    "category": "daily",
    "icon": "🔁",
    "title": "Uno Reverse Card",
    "description": "Solve 10 !x0uQ (Reverse) puzzles total.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_elite_1",
    "category": "daily",
    "icon": "☣️",
    "title": "Mutant Certified",
    "description": "Solve a Daily Mutator puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_elite_10",
    "category": "daily",
    "icon": "☣️",
    "title": "Built for the Spotlight",
    "description": "Solve 10 Daily Mutator puzzles total.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_sb_mad",
    "category": "timed",
    "icon": "🧪",
    "title": "Mad Scientist",
    "description": "Solve 5 puzzles in Sandbox mode.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_daily_bread",
    "category": "daily",
    "icon": "📅",
    "title": "Daily Bread",
    "description": "Solve a Daily puzzle with zero wrong attempts.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "mode_hopper",
    "category": "goofy",
    "icon": "🌍",
    "title": "Commitment Issues",
    "description": "Solve at least 1 puzzle in 5 different game modes.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "meta_50_secret",
    "category": "goofy",
    "icon": "🏆",
    "title": "Touch Grass? Never.",
    "description": "Unlock 50 secret achievements.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "meta_meme_lord",
    "category": "goofy",
    "icon": "👑",
    "title": "Meme Lord Supreme",
    "description": "Unlock 200 secret achievements.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "countdown_25",
    "category": "timed",
    "icon": "⏳",
    "title": "Countdown 25",
    "description": "Solve 25 puzzles in a single Countdown run.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "countdown_50",
    "category": "timed",
    "icon": "⏳",
    "title": "Countdown 50",
    "description": "Solve 50 puzzles in a single Countdown run.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "countdown_75",
    "category": "timed",
    "icon": "⏳",
    "title": "Countdown 75",
    "description": "Solve 75 puzzles in a single Countdown run.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "countdown_100",
    "category": "timed",
    "icon": "⏳",
    "title": "Countdown 100",
    "description": "Solve 100 puzzles in a single Countdown run.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_zelda_secret",
    "category": "goofy",
    "icon": "🗝️",
    "title": "It's a Secret to Everybody",
    "description": "Unlock your first hidden achievement in Qu0x.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_portal_cake",
    "category": "math",
    "icon": "🎂",
    "title": "The Cake Is a Lie",
    "description": "Hit an exact target with a 0-remainder rounding trick.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_mgs_snake",
    "category": "goofy",
    "icon": "📦",
    "title": "Snake? SNAAKE!",
    "description": "Lose a 5+ streak on the very last puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_bttf_flux",
    "category": "math",
    "icon": "⚡",
    "title": "Flux Capacitor Approved",
    "description": "Solve a puzzle in under 3 seconds.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_matrix_pill",
    "category": "math",
    "icon": "💊",
    "title": "Red Pill Math",
    "description": "Solve a puzzle using negative numbers and exponents.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_lotr_precious",
    "category": "goofy",
    "icon": "💍",
    "title": "My Precious Target",
    "description": "Spend over 2 minutes staring at a single puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_sw_odds",
    "category": "math",
    "icon": "🎲",
    "title": "Never Tell Me the Odds",
    "description": "Clear a board with 3+ mutators active.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_terminator_back",
    "category": "goofy",
    "icon": "🕶️",
    "title": "I'll Be Back",
    "description": "Retry and solve a puzzle after 3 wrong attempts.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_bbt_bazinga",
    "category": "math",
    "icon": "💥",
    "title": "Bazinga!",
    "description": "Nail a puzzle on the very first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "camp_clear_100",
    "category": "campaign",
    "icon": "🗺️",
    "title": "Bridge Builder",
    "description": "Clear 100 Campaign levels.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_friends_break",
    "category": "daily",
    "icon": "🛋️",
    "title": "We Were on a Break!",
    "description": "Return to Daily puzzles after missing 3+ days.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_office_parkour",
    "category": "goofy",
    "icon": "🤸",
    "title": "Hardcore Parkour!",
    "description": "Use 4+ different operators in one expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_darksouls_bonfire",
    "category": "campaign",
    "icon": "🔥",
    "title": "Bonfire Lit",
    "description": "Reach a checkpoint in Campaign mode.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_mario_1up",
    "category": "math",
    "icon": "🍄",
    "title": "1-UP Calculation",
    "description": "Solve a puzzle whose target is 100.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_skyrim_arrow",
    "category": "goofy",
    "icon": "🏹",
    "title": "Arrow to the Knee",
    "description": "Fail a Golf hole by over +5 strokes.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_witcher_toss",
    "category": "golf",
    "icon": "🪙",
    "title": "Toss a Coin",
    "description": "Finish a Golf round with exact even par.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_breakingbad_cook",
    "category": "math",
    "icon": "🧪",
    "title": "Say My Name",
    "description": "Craft an expression using exact prime factors.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_stranger_upside",
    "category": "goofy",
    "icon": "🙃",
    "title": "The Upside Down",
    "description": "Submit a negative answer when the target is positive.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_inception_limbo",
    "category": "math",
    "icon": "🌀",
    "title": "Kick in Limbo",
    "description": "Nest 3+ sets of parentheses in one solve.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "camp_clear_200",
    "category": "campaign",
    "icon": "🗺️",
    "title": "Boss Breaker",
    "description": "Clear 200 Campaign levels.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_ghostbusters_proton",
    "category": "timed",
    "icon": "👻",
    "title": "Don't Cross the Streams",
    "description": "Solve 3 Timed puzzles back-to-back with zero clears.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_dune_spice",
    "category": "campaign",
    "icon": "🏜️",
    "title": "The Spice Must Flow",
    "description": "Clear 5 Campaign levels in one sitting.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_halo_finish",
    "category": "timed",
    "icon": "🛡️",
    "title": "Finish This Fight",
    "description": "Solve a Timed puzzle with less than 2 seconds left.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_simpsons_doh",
    "category": "goofy",
    "icon": "🍩",
    "title": "D'oh!",
    "description": "Submit the exact same wrong answer twice in a row.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "camp_clear_300",
    "category": "campaign",
    "icon": "🗺️",
    "title": "Archipelago Ace",
    "description": "Clear 300 Campaign levels.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_seinfeld_soup",
    "category": "goofy",
    "icon": "🥣",
    "title": "No Math for You!",
    "description": "Submit an empty or invalid expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_doctorwho_tardis",
    "category": "daily",
    "icon": "🟦",
    "title": "Bigger on the Inside",
    "description": "Solve both Daily and Weekly 100 on the same day.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_hp_expelliarmus",
    "category": "math",
    "icon": "🪄",
    "title": "Expelliarmus",
    "description": "Cancel out two identical terms in a solve.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_starwars_highground",
    "category": "campaign",
    "icon": "⛰️",
    "title": "I Have the High Ground",
    "description": "Clear a Campaign level in 1 move.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_pokemon_catch",
    "category": "daily",
    "icon": "🔴",
    "title": "Gotta Solve 'Em All",
    "description": "Complete a full week of Daily puzzles.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_elden_maidenless",
    "category": "goofy",
    "icon": "⚔️",
    "title": "No Maidens?",
    "description": "Reset your streak to 0 before reaching 3.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_zelda_secret_1",
    "category": "goofy",
    "icon": "🗝️",
    "title": "It's a Secret to Everybody (Remix 1)",
    "description": "Unlock your first hidden achievement in Qu0x.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_portal_cake_2",
    "category": "math",
    "icon": "🎂",
    "title": "The Cake Is a Lie (Remix 2)",
    "description": "Hit an exact target with a 0-remainder rounding trick.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_mgs_snake_3",
    "category": "goofy",
    "icon": "📦",
    "title": "Snake? SNAAKE! (Remix 3)",
    "description": "Lose a 5+ streak on the very last puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_bttf_flux_4",
    "category": "math",
    "icon": "⚡",
    "title": "Flux Capacitor Approved (Remix 4)",
    "description": "Solve a puzzle in under 3 seconds.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_matrix_pill_5",
    "category": "math",
    "icon": "💊",
    "title": "Red Pill Math (Remix 5)",
    "description": "Solve a puzzle using negative numbers and exponents.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_lotr_precious_6",
    "category": "goofy",
    "icon": "💍",
    "title": "My Precious Target (Remix 6)",
    "description": "Spend over 2 minutes staring at a single puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_sw_odds_7",
    "category": "math",
    "icon": "🎲",
    "title": "Never Tell Me the Odds (Remix 7)",
    "description": "Clear a board with 3+ mutators active.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_terminator_back_8",
    "category": "goofy",
    "icon": "🕶️",
    "title": "I'll Be Back (Remix 8)",
    "description": "Retry and solve a puzzle after 3 wrong attempts.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_bbt_bazinga_9",
    "category": "math",
    "icon": "💥",
    "title": "Bazinga! (Remix 9)",
    "description": "Nail a puzzle on the very first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_friends_break_10",
    "category": "daily",
    "icon": "🛋️",
    "title": "We Were on a Break! (Remix 10)",
    "description": "Return to Daily puzzles after missing 3+ days.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_office_parkour_11",
    "category": "goofy",
    "icon": "🤸",
    "title": "Hardcore Parkour! (Remix 11)",
    "description": "Use 4+ different operators in one expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_darksouls_bonfire_12",
    "category": "campaign",
    "icon": "🔥",
    "title": "Bonfire Lit (Remix 12)",
    "description": "Reach a checkpoint in Campaign mode.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_mario_1up_13",
    "category": "math",
    "icon": "🍄",
    "title": "1-UP Calculation (Remix 13)",
    "description": "Solve a puzzle whose target is 100.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_skyrim_arrow_14",
    "category": "goofy",
    "icon": "🏹",
    "title": "Arrow to the Knee (Remix 14)",
    "description": "Fail a Golf hole by over +5 strokes.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_witcher_toss_15",
    "category": "golf",
    "icon": "🪙",
    "title": "Toss a Coin (Remix 15)",
    "description": "Finish a Golf round with exact even par.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_breakingbad_cook_16",
    "category": "math",
    "icon": "🧪",
    "title": "Say My Name (Remix 16)",
    "description": "Craft an expression using exact prime factors.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_stranger_upside_17",
    "category": "goofy",
    "icon": "🙃",
    "title": "The Upside Down (Remix 17)",
    "description": "Submit a negative answer when the target is positive.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_inception_limbo_18",
    "category": "math",
    "icon": "🌀",
    "title": "Kick in Limbo (Remix 18)",
    "description": "Nest 3+ sets of parentheses in one solve.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_ghostbusters_proton_19",
    "category": "timed",
    "icon": "👻",
    "title": "Don't Cross the Streams (Remix 19)",
    "description": "Solve 3 Timed puzzles back-to-back with zero clears.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_dune_spice_20",
    "category": "campaign",
    "icon": "🏜️",
    "title": "The Spice Must Flow (Remix 20)",
    "description": "Clear 5 Campaign levels in one sitting.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_halo_finish_21",
    "category": "timed",
    "icon": "🛡️",
    "title": "Finish This Fight (Remix 21)",
    "description": "Solve a Timed puzzle with less than 2 seconds left.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_simpsons_doh_22",
    "category": "goofy",
    "icon": "🍩",
    "title": "D'oh! (Remix 22)",
    "description": "Submit the exact same wrong answer twice in a row.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_seinfeld_soup_23",
    "category": "goofy",
    "icon": "🥣",
    "title": "No Math for You! (Remix 23)",
    "description": "Submit an empty or invalid expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_doctorwho_tardis_24",
    "category": "daily",
    "icon": "🟦",
    "title": "Bigger on the Inside (Remix 24)",
    "description": "Solve both Daily and Weekly 100 on the same day.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_hp_expelliarmus_25",
    "category": "math",
    "icon": "🪄",
    "title": "Expelliarmus (Remix 25)",
    "description": "Cancel out two identical terms in a solve.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_starwars_highground_26",
    "category": "campaign",
    "icon": "⛰️",
    "title": "I Have the High Ground (Remix 26)",
    "description": "Clear a Campaign level in 1 move.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_pokemon_catch_27",
    "category": "daily",
    "icon": "🔴",
    "title": "Gotta Solve 'Em All (Remix 27)",
    "description": "Complete a full week of Daily puzzles.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_elden_maidenless_28",
    "category": "goofy",
    "icon": "⚔️",
    "title": "No Maidens? (Remix 28)",
    "description": "Reset your streak to 0 before reaching 3.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_zelda_secret_29",
    "category": "goofy",
    "icon": "🗝️",
    "title": "It's a Secret to Everybody (Remix 29)",
    "description": "Unlock your first hidden achievement in Qu0x.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_portal_cake_30",
    "category": "math",
    "icon": "🎂",
    "title": "The Cake Is a Lie (Remix 30)",
    "description": "Hit an exact target with a 0-remainder rounding trick.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_mgs_snake_31",
    "category": "goofy",
    "icon": "📦",
    "title": "Snake? SNAAKE! (Remix 31)",
    "description": "Lose a 5+ streak on the very last puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_bttf_flux_32",
    "category": "math",
    "icon": "⚡",
    "title": "Flux Capacitor Approved (Remix 32)",
    "description": "Solve a puzzle in under 3 seconds.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_matrix_pill_33",
    "category": "math",
    "icon": "💊",
    "title": "Red Pill Math (Remix 33)",
    "description": "Solve a puzzle using negative numbers and exponents.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_lotr_precious_34",
    "category": "goofy",
    "icon": "💍",
    "title": "My Precious Target (Remix 34)",
    "description": "Spend over 2 minutes staring at a single puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_sw_odds_35",
    "category": "math",
    "icon": "🎲",
    "title": "Never Tell Me the Odds (Remix 35)",
    "description": "Clear a board with 3+ mutators active.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_terminator_back_36",
    "category": "goofy",
    "icon": "🕶️",
    "title": "I'll Be Back (Remix 36)",
    "description": "Retry and solve a puzzle after 3 wrong attempts.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_bbt_bazinga_37",
    "category": "math",
    "icon": "💥",
    "title": "Bazinga! (Remix 37)",
    "description": "Nail a puzzle on the very first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_friends_break_38",
    "category": "daily",
    "icon": "🛋️",
    "title": "We Were on a Break! (Remix 38)",
    "description": "Return to Daily puzzles after missing 3+ days.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "qu0x9_clear_100",
    "category": "qu0x9",
    "icon": "🔢",
    "title": "Heavy Pip Handler",
    "description": "Clear 100 Qu0x9 levels.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_office_parkour_39",
    "category": "goofy",
    "icon": "🤸",
    "title": "Hardcore Parkour! (Remix 39)",
    "description": "Use 4+ different operators in one expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_darksouls_bonfire_40",
    "category": "campaign",
    "icon": "🔥",
    "title": "Bonfire Lit (Remix 40)",
    "description": "Reach a checkpoint in Campaign mode.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_mario_1up_41",
    "category": "math",
    "icon": "🍄",
    "title": "1-UP Calculation (Remix 41)",
    "description": "Solve a puzzle whose target is 100.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_skyrim_arrow_42",
    "category": "goofy",
    "icon": "🏹",
    "title": "Arrow to the Knee (Remix 42)",
    "description": "Fail a Golf hole by over +5 strokes.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_witcher_toss_43",
    "category": "golf",
    "icon": "🪙",
    "title": "Toss a Coin (Remix 43)",
    "description": "Finish a Golf round with exact even par.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_breakingbad_cook_44",
    "category": "math",
    "icon": "🧪",
    "title": "Say My Name (Remix 44)",
    "description": "Craft an expression using exact prime factors.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_stranger_upside_45",
    "category": "goofy",
    "icon": "🙃",
    "title": "The Upside Down (Remix 45)",
    "description": "Submit a negative answer when the target is positive.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_inception_limbo_46",
    "category": "math",
    "icon": "🌀",
    "title": "Kick in Limbo (Remix 46)",
    "description": "Nest 3+ sets of parentheses in one solve.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_ghostbusters_proton_47",
    "category": "timed",
    "icon": "👻",
    "title": "Don't Cross the Streams (Remix 47)",
    "description": "Solve 3 Timed puzzles back-to-back with zero clears.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "qu0x9_clear_200",
    "category": "qu0x9",
    "icon": "🔢",
    "title": "Big Digit Boss",
    "description": "Clear 200 Qu0x9 levels.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_dune_spice_48",
    "category": "campaign",
    "icon": "🏜️",
    "title": "The Spice Must Flow (Remix 48)",
    "description": "Clear 5 Campaign levels in one sitting.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_halo_finish_49",
    "category": "timed",
    "icon": "🛡️",
    "title": "Finish This Fight (Remix 49)",
    "description": "Solve a Timed puzzle with less than 2 seconds left.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_simpsons_doh_50",
    "category": "goofy",
    "icon": "🍩",
    "title": "D'oh! (Remix 50)",
    "description": "Submit the exact same wrong answer twice in a row.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_seinfeld_soup_51",
    "category": "goofy",
    "icon": "🥣",
    "title": "No Math for You! (Remix 51)",
    "description": "Submit an empty or invalid expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "qu0x9_clear_300",
    "category": "qu0x9",
    "icon": "🔢",
    "title": "Chaos Calibrator",
    "description": "Clear 300 Qu0x9 levels.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_doctorwho_tardis_52",
    "category": "daily",
    "icon": "🟦",
    "title": "Bigger on the Inside (Remix 52)",
    "description": "Solve both Daily and Weekly 100 on the same day.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_hp_expelliarmus_53",
    "category": "math",
    "icon": "🪄",
    "title": "Expelliarmus (Remix 53)",
    "description": "Cancel out two identical terms in a solve.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_starwars_highground_54",
    "category": "campaign",
    "icon": "⛰️",
    "title": "I Have the High Ground (Remix 54)",
    "description": "Clear a Campaign level in 1 move.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_pokemon_catch_55",
    "category": "daily",
    "icon": "🔴",
    "title": "Gotta Solve 'Em All (Remix 55)",
    "description": "Complete a full week of Daily puzzles.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_elden_maidenless_56",
    "category": "goofy",
    "icon": "⚔️",
    "title": "No Maidens? (Remix 56)",
    "description": "Reset your streak to 0 before reaching 3.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_zelda_secret_57",
    "category": "goofy",
    "icon": "🗝️",
    "title": "It's a Secret to Everybody (Remix 57)",
    "description": "Unlock your first hidden achievement in Qu0x.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_portal_cake_58",
    "category": "math",
    "icon": "🎂",
    "title": "The Cake Is a Lie (Remix 58)",
    "description": "Hit an exact target with a 0-remainder rounding trick.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_mgs_snake_59",
    "category": "goofy",
    "icon": "📦",
    "title": "Snake? SNAAKE! (Remix 59)",
    "description": "Lose a 5+ streak on the very last puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_bttf_flux_60",
    "category": "math",
    "icon": "⚡",
    "title": "Flux Capacitor Approved (Remix 60)",
    "description": "Solve a puzzle in under 3 seconds.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_matrix_pill_61",
    "category": "math",
    "icon": "💊",
    "title": "Red Pill Math (Remix 61)",
    "description": "Solve a puzzle using negative numbers and exponents.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_lotr_precious_62",
    "category": "goofy",
    "icon": "💍",
    "title": "My Precious Target (Remix 62)",
    "description": "Spend over 2 minutes staring at a single puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_sw_odds_63",
    "category": "math",
    "icon": "🎲",
    "title": "Never Tell Me the Odds (Remix 63)",
    "description": "Clear a board with 3+ mutators active.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_terminator_back_64",
    "category": "goofy",
    "icon": "🕶️",
    "title": "I'll Be Back (Remix 64)",
    "description": "Retry and solve a puzzle after 3 wrong attempts.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_bbt_bazinga_65",
    "category": "math",
    "icon": "💥",
    "title": "Bazinga! (Remix 65)",
    "description": "Nail a puzzle on the very first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_friends_break_66",
    "category": "daily",
    "icon": "🛋️",
    "title": "We Were on a Break! (Remix 66)",
    "description": "Return to Daily puzzles after missing 3+ days.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_office_parkour_67",
    "category": "goofy",
    "icon": "🤸",
    "title": "Hardcore Parkour! (Remix 67)",
    "description": "Use 4+ different operators in one expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_darksouls_bonfire_68",
    "category": "campaign",
    "icon": "🔥",
    "title": "Bonfire Lit (Remix 68)",
    "description": "Reach a checkpoint in Campaign mode.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_mario_1up_69",
    "category": "math",
    "icon": "🍄",
    "title": "1-UP Calculation (Remix 69)",
    "description": "Solve a puzzle whose target is 100.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_skyrim_arrow_70",
    "category": "goofy",
    "icon": "🏹",
    "title": "Arrow to the Knee (Remix 70)",
    "description": "Fail a Golf hole by over +5 strokes.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_witcher_toss_71",
    "category": "golf",
    "icon": "🪙",
    "title": "Toss a Coin (Remix 71)",
    "description": "Finish a Golf round with exact even par.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_breakingbad_cook_72",
    "category": "math",
    "icon": "🧪",
    "title": "Say My Name (Remix 72)",
    "description": "Craft an expression using exact prime factors.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_stranger_upside_73",
    "category": "goofy",
    "icon": "🙃",
    "title": "The Upside Down (Remix 73)",
    "description": "Submit a negative answer when the target is positive.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_inception_limbo_74",
    "category": "math",
    "icon": "🌀",
    "title": "Kick in Limbo (Remix 74)",
    "description": "Nest 3+ sets of parentheses in one solve.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_ghostbusters_proton_75",
    "category": "timed",
    "icon": "👻",
    "title": "Don't Cross the Streams (Remix 75)",
    "description": "Solve 3 Timed puzzles back-to-back with zero clears.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_dune_spice_76",
    "category": "campaign",
    "icon": "🏜️",
    "title": "The Spice Must Flow (Remix 76)",
    "description": "Clear 5 Campaign levels in one sitting.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_halo_finish_77",
    "category": "timed",
    "icon": "🛡️",
    "title": "Finish This Fight (Remix 77)",
    "description": "Solve a Timed puzzle with less than 2 seconds left.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_simpsons_doh_78",
    "category": "goofy",
    "icon": "🍩",
    "title": "D'oh! (Remix 78)",
    "description": "Submit the exact same wrong answer twice in a row.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_seinfeld_soup_79",
    "category": "goofy",
    "icon": "🥣",
    "title": "No Math for You! (Remix 79)",
    "description": "Submit an empty or invalid expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_doctorwho_tardis_80",
    "category": "daily",
    "icon": "🟦",
    "title": "Bigger on the Inside (Remix 80)",
    "description": "Solve both Daily and Weekly 100 on the same day.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_hp_expelliarmus_81",
    "category": "math",
    "icon": "🪄",
    "title": "Expelliarmus (Remix 81)",
    "description": "Cancel out two identical terms in a solve.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_starwars_highground_82",
    "category": "campaign",
    "icon": "⛰️",
    "title": "I Have the High Ground (Remix 82)",
    "description": "Clear a Campaign level in 1 move.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_pokemon_catch_83",
    "category": "daily",
    "icon": "🔴",
    "title": "Gotta Solve 'Em All (Remix 83)",
    "description": "Complete a full week of Daily puzzles.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_elden_maidenless_84",
    "category": "goofy",
    "icon": "⚔️",
    "title": "No Maidens? (Remix 84)",
    "description": "Reset your streak to 0 before reaching 3.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_zelda_secret_85",
    "category": "goofy",
    "icon": "🗝️",
    "title": "It's a Secret to Everybody (Remix 85)",
    "description": "Unlock your first hidden achievement in Qu0x.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_portal_cake_86",
    "category": "math",
    "icon": "🎂",
    "title": "The Cake Is a Lie (Remix 86)",
    "description": "Hit an exact target with a 0-remainder rounding trick.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "daily_solve_1",
    "category": "daily",
    "icon": "📅",
    "title": "Morning Coffee",
    "description": "Solve 1 Daily puzzle.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_2",
    "category": "daily",
    "icon": "📅",
    "title": "Brain Stretcher",
    "description": "Solve 2 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_3",
    "category": "daily",
    "icon": "📅",
    "title": "Habit Forming",
    "description": "Solve 3 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_5",
    "category": "daily",
    "icon": "📅",
    "title": "No Skip Day",
    "description": "Solve 5 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_7",
    "category": "daily",
    "icon": "📅",
    "title": "Alarm Clock Rival",
    "description": "Solve 7 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_10",
    "category": "daily",
    "icon": "📅",
    "title": "Lunch Break Legend",
    "description": "Solve 10 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_14",
    "category": "daily",
    "icon": "📅",
    "title": "Routine Royalty",
    "description": "Solve 14 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_20",
    "category": "daily",
    "icon": "📅",
    "title": "Calendar Collector",
    "description": "Solve 20 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_25",
    "category": "daily",
    "icon": "📅",
    "title": "Daily Ritual",
    "description": "Solve 25 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_30",
    "category": "daily",
    "icon": "📅",
    "title": "Clockwork Mind",
    "description": "Solve 30 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_40",
    "category": "daily",
    "icon": "📅",
    "title": "Sunrise Solver",
    "description": "Solve 40 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_50",
    "category": "daily",
    "icon": "📅",
    "title": "Espresso Shot",
    "description": "Solve 50 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_60",
    "category": "daily",
    "icon": "📅",
    "title": "Deskside Ritual",
    "description": "Solve 60 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_75",
    "category": "daily",
    "icon": "📅",
    "title": "Steady Cadence",
    "description": "Solve 75 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_90",
    "category": "daily",
    "icon": "📅",
    "title": "Weekday Warrior",
    "description": "Solve 90 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_100",
    "category": "daily",
    "icon": "📅",
    "title": "Weekend Regular",
    "description": "Solve 100 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_125",
    "category": "daily",
    "icon": "📅",
    "title": "Datebook Devotee",
    "description": "Solve 125 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_150",
    "category": "daily",
    "icon": "📅",
    "title": "Chronicle Keeper",
    "description": "Solve 150 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_200",
    "category": "daily",
    "icon": "📅",
    "title": "Year-Round Ace",
    "description": "Solve 200 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_solve_250",
    "category": "daily",
    "icon": "📅",
    "title": "Timeless Legend",
    "description": "Solve 250 Daily puzzles.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_5",
    "category": "daily",
    "icon": "⚡",
    "title": "Spark Plug",
    "description": "Reach 5/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_10",
    "category": "daily",
    "icon": "⚡",
    "title": "Static Shock",
    "description": "Reach 10/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_15",
    "category": "daily",
    "icon": "⚡",
    "title": "Double Digits",
    "description": "Reach 15/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_20",
    "category": "daily",
    "icon": "⚡",
    "title": "Quarter Charge",
    "description": "Reach 20/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_25",
    "category": "daily",
    "icon": "⚡",
    "title": "Silver Wire",
    "description": "Reach 25/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_30",
    "category": "daily",
    "icon": "⚡",
    "title": "Copper Coil",
    "description": "Reach 30/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_40",
    "category": "daily",
    "icon": "⚡",
    "title": "Voltage Rising",
    "description": "Reach 40/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_50",
    "category": "daily",
    "icon": "⚡",
    "title": "Arc Flash",
    "description": "Reach 50/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_60",
    "category": "daily",
    "icon": "⚡",
    "title": "Neon Surge",
    "description": "Reach 60/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_70",
    "category": "daily",
    "icon": "⚡",
    "title": "Overclocked",
    "description": "Reach 70/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_80",
    "category": "daily",
    "icon": "⚡",
    "title": "High Current",
    "description": "Reach 80/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_90",
    "category": "daily",
    "icon": "⚡",
    "title": "Megawatt",
    "description": "Reach 90/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "weekly100_prog_100",
    "category": "daily",
    "icon": "⚡",
    "title": "Storm Chaser",
    "description": "Reach 100/100 in Qu0x! 100 (Weekly).",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_2",
    "category": "daily",
    "icon": "🔥",
    "title": "First Spark",
    "description": "Reach a Daily Streak of 2 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_3",
    "category": "daily",
    "icon": "🔥",
    "title": "Two in a Row",
    "description": "Reach a Daily Streak of 3 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_5",
    "category": "daily",
    "icon": "🔥",
    "title": "Hat Trick",
    "description": "Reach a Daily Streak of 5 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_7",
    "category": "daily",
    "icon": "🔥",
    "title": "Four-Leaf Run",
    "description": "Reach a Daily Streak of 7 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_10",
    "category": "daily",
    "icon": "🔥",
    "title": "Workweek Warrior",
    "description": "Reach a Daily Streak of 10 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_14",
    "category": "daily",
    "icon": "🔥",
    "title": "Almost a Week",
    "description": "Reach a Daily Streak of 14 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_21",
    "category": "daily",
    "icon": "🔥",
    "title": "Lucky Week",
    "description": "Reach a Daily Streak of 21 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_30",
    "category": "daily",
    "icon": "🔥",
    "title": "Ten-Day Habit",
    "description": "Reach a Daily Streak of 30 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_45",
    "category": "daily",
    "icon": "🔥",
    "title": "Fortnight",
    "description": "Reach a Daily Streak of 45 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_60",
    "category": "daily",
    "icon": "🔥",
    "title": "Three-Week Lock",
    "description": "Reach a Daily Streak of 60 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_90",
    "category": "daily",
    "icon": "🔥",
    "title": "Monthly Menace",
    "description": "Reach a Daily Streak of 90 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_180",
    "category": "daily",
    "icon": "🔥",
    "title": "45-Day Heater",
    "description": "Reach a Daily Streak of 180 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "daily_streak_365",
    "category": "daily",
    "icon": "🔥",
    "title": "Two-Month Legend",
    "description": "Reach a Daily Streak of 365 days.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_1",
    "category": "golf",
    "icon": "🏌️",
    "title": "First Tee Jitters",
    "description": "Complete 1 full 18-hole Golf round.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_2",
    "category": "golf",
    "icon": "🏌️",
    "title": "Back Nine Believer",
    "description": "Complete 2 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_3",
    "category": "golf",
    "icon": "🏌️",
    "title": "Caddie's Favorite",
    "description": "Complete 3 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_4",
    "category": "golf",
    "icon": "🏌️",
    "title": "Cart Regular",
    "description": "Complete 4 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_5",
    "category": "golf",
    "icon": "🏌️",
    "title": "Clubhouse Legend",
    "description": "Complete 5 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_6",
    "category": "golf",
    "icon": "🏌️",
    "title": "Sunrise Tee Time",
    "description": "Complete 6 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_7",
    "category": "golf",
    "icon": "🏌️",
    "title": "Dew Sweeper",
    "description": "Complete 7 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_8",
    "category": "golf",
    "icon": "🏌️",
    "title": "Rain Check Refused",
    "description": "Complete 8 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_9",
    "category": "golf",
    "icon": "🏌️",
    "title": "Links Nomad",
    "description": "Complete 9 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_10",
    "category": "golf",
    "icon": "🏌️",
    "title": "Bermuda Triangle",
    "description": "Complete 10 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_11",
    "category": "golf",
    "icon": "🏌️",
    "title": "Bunker Architect",
    "description": "Complete 11 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_12",
    "category": "golf",
    "icon": "🏌️",
    "title": "Flagstick Hunter",
    "description": "Complete 12 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_13",
    "category": "golf",
    "icon": "🏌️",
    "title": "Twilight Round",
    "description": "Complete 13 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_14",
    "category": "golf",
    "icon": "🏌️",
    "title": "Playoff Ready",
    "description": "Complete 14 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "golf_course_15",
    "category": "golf",
    "icon": "🏌️",
    "title": "Hall of Fame Swings",
    "description": "Complete 15 full 18-hole Golf rounds.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_mgs_snake_87",
    "category": "goofy",
    "icon": "📦",
    "title": "Snake? SNAAKE! (Remix 87)",
    "description": "Lose a 5+ streak on the very last puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_bttf_flux_88",
    "category": "math",
    "icon": "⚡",
    "title": "Flux Capacitor Approved (Remix 88)",
    "description": "Solve a puzzle in under 3 seconds.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_matrix_pill_89",
    "category": "math",
    "icon": "💊",
    "title": "Red Pill Math (Remix 89)",
    "description": "Solve a puzzle using negative numbers and exponents.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_lotr_precious_90",
    "category": "goofy",
    "icon": "💍",
    "title": "My Precious Target (Remix 90)",
    "description": "Spend over 2 minutes staring at a single puzzle.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_sw_odds_91",
    "category": "math",
    "icon": "🎲",
    "title": "Never Tell Me the Odds (Remix 91)",
    "description": "Clear a board with 3+ mutators active.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "math_solve_100",
    "category": "math",
    "icon": "🧮",
    "title": "Decimal Dodger",
    "description": "Solve 100 total puzzles across all modes.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_terminator_back_92",
    "category": "goofy",
    "icon": "🕶️",
    "title": "I'll Be Back (Remix 92)",
    "description": "Retry and solve a puzzle after 3 wrong attempts.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "math_solve_200",
    "category": "math",
    "icon": "🧮",
    "title": "Integer Whisperer",
    "description": "Solve 200 total puzzles across all modes.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "math_solve_300",
    "category": "math",
    "icon": "🧮",
    "title": "Function Junction",
    "description": "Solve 300 total puzzles across all modes.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "pop_bbt_bazinga_93",
    "category": "math",
    "icon": "💥",
    "title": "Bazinga! (Remix 93)",
    "description": "Nail a puzzle on the very first try.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_friends_break_94",
    "category": "daily",
    "icon": "🛋️",
    "title": "We Were on a Break! (Remix 94)",
    "description": "Return to Daily puzzles after missing 3+ days.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_office_parkour_95",
    "category": "goofy",
    "icon": "🤸",
    "title": "Hardcore Parkour! (Remix 95)",
    "description": "Use 4+ different operators in one expression.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_darksouls_bonfire_96",
    "category": "campaign",
    "icon": "🔥",
    "title": "Bonfire Lit (Remix 96)",
    "description": "Reach a checkpoint in Campaign mode.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_mario_1up_97",
    "category": "math",
    "icon": "🍄",
    "title": "1-UP Calculation (Remix 97)",
    "description": "Solve a puzzle whose target is 100.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "pop_skyrim_arrow_98",
    "category": "goofy",
    "icon": "🏹",
    "title": "Arrow to the Knee (Remix 98)",
    "description": "Fail a Golf hole by over +5 strokes.",
    "type": "Secret",
    "isHidden": true
  },
  {
    "id": "timed_solve_1",
    "category": "timed",
    "icon": "⏱️",
    "title": "Quick Draw",
    "description": "Solve 1 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "timed_solve_5",
    "category": "timed",
    "icon": "⏱️",
    "title": "Stopwatch Rival",
    "description": "Solve 5 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "timed_solve_10",
    "category": "timed",
    "icon": "⏱️",
    "title": "Caffeine Rush",
    "description": "Solve 10 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "timed_solve_25",
    "category": "timed",
    "icon": "⏱️",
    "title": "Turbo Fingers",
    "description": "Solve 25 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "timed_solve_50",
    "category": "timed",
    "icon": "⏱️",
    "title": "Beat the Buzzer",
    "description": "Solve 50 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "timed_solve_100",
    "category": "timed",
    "icon": "⏱️",
    "title": "Lightning Thumb",
    "description": "Solve 100 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "timed_solve_200",
    "category": "timed",
    "icon": "⏱️",
    "title": "Sprint Specialist",
    "description": "Solve 200 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "timed_solve_350",
    "category": "timed",
    "icon": "⏱️",
    "title": "Zero Hesitation",
    "description": "Solve 350 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "timed_solve_500",
    "category": "timed",
    "icon": "⏱️",
    "title": "Warp Speed",
    "description": "Solve 500 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  },
  {
    "id": "timed_solve_1000",
    "category": "timed",
    "icon": "⏱️",
    "title": "Pit Crew",
    "description": "Solve 1000 puzzles in Timed mode.",
    "type": "Regular",
    "isHidden": true
  }
];
}
const allAchs = buildAllAchievements();
  const unlockedCount = allAchs.filter(a => a.unlocked).length;
  if (typeof syncAllProgressAchievements === "function") syncAllProgressAchievements(true);
  const achCtrEl = document.getElementById("achUnlockedCounter"); if (achCtrEl && typeof ALL_512_ACHIEVEMENTS !== "undefined") achCtrEl.innerText = `${Object.keys(unlockedAchievements).length} / ${ALL_512_ACHIEVEMENTS.length}`; if (typeof renderAchievementsUI === "function") renderAchievementsUI();

  const filterEl = document.getElementById("achFilterSelect"); const filter = filterEl ? filterEl.value : "all";
  const filtered = filter === "all" ? allAchs : allAchs.filter(a => a.cat === filter);

  const list = document.getElementById("achievementsList");
  if (!list) return;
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

const _legacyAchFilterEl = document.getElementById("achFilterSelect");
if (_legacyAchFilterEl) {
  _legacyAchFilterEl.addEventListener("change", () => {
    updateStatsModal();
  });
}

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
        : lockedEliteDays[currentDay]?.expression;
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
  const golfDailyStreak = computeStreakForPredicate(d => isDailyGolfBeaten(lockedDailyGolfDays[d])).currentStreak;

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
  } else if (currentMode === "dailygolf" && isDailyGolfBeaten(lockedDailyGolfDays[day])) {
    qu0xAnimation.classList.add("hidden");
    document.getElementById("shareBtn").classList.remove("hidden");
  } else {
    qu0xAnimation.classList.add("hidden");
    document.getElementById("shareBtn").classList.add("hidden");
  }

  if (currentMode === "campaign") renderCampaignUI();
  if (currentMode === "timed") updateTimedScoreboard();
  if (currentMode === "golf") renderGolfUI();
  if (currentMode === "weekly100") renderWeekly100UI();
  if (currentMode === "qu0x9") renderQu0x9UI();
  updateConstraintButtonStates();
  updateDailyModeTabStyles();
}

// ==================== MODE SWITCHING ====================
function updateModeRulesList(mode) {
  document.querySelectorAll("#modeRulesList li").forEach(li => {
    const modes = (li.getAttribute("data-modes") || "").split(/\s+/);
    const show = modes.includes("all") || modes.includes(mode);
    li.classList.toggle("hidden", !show);
  });
}

function switchMode(newMode) {
  if (timedInterval) {
    clearInterval(timedInterval);
    timedInterval = null;
    timedActive = false;
  }
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
    countdownActive = false;
  }

  currentMode = newMode;
  dailyGolfReplayingDay = null;

  document.querySelectorAll(".mode-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.mode === newMode);
  });

  updateModeRulesList(newMode);

  const isDayMode = newMode === "daily" || newMode === "reverse" || newMode === "elite" || newMode === "dailygolf";
  document.getElementById("dayNavPanel").classList.toggle("hidden", !isDayMode);
  document.getElementById("eliteRuleRow").classList.toggle("hidden", newMode !== "elite");
  document.getElementById("reverseHintRow").classList.toggle("hidden", newMode !== "reverse");
  document.getElementById("dailyGolfRow").classList.toggle("hidden", newMode !== "dailygolf");
  document.getElementById("dailyGolfTierStrip").classList.toggle("hidden", newMode !== "dailygolf");
  const dgBanner = document.getElementById("dailyGolfSolvedBanner");
  if (dgBanner && newMode !== "dailygolf") dgBanner.classList.add("hidden");

  const toast = document.getElementById("golfHoleToast");
  if (toast) toast.classList.add("hidden");

  const titles = {
    daily: "🎲 Daily Qu0x! Puzzle (Target 1–100)",
    reverse: "🔄 Daily !x0uQ Puzzle (Target 1–100)",
    elite: "☣️ Daily Mutator Challenge",
    dailygolf: "⛳ Daily Golf Hole (Replay to Beat Par!)"
  };
  if (titles[newMode]) {
    document.getElementById("modeBannerTitle").innerText = titles[newMode];
  }

  document.getElementById("weekly100Panel").classList.toggle("hidden", newMode !== "weekly100");
  targetBox.classList.toggle("hidden", newMode === "weekly100");
  document.getElementById("qu0x9Panel").classList.toggle("hidden", newMode !== "qu0x9");
  document.getElementById("timedPanel").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("countdownPanel").classList.toggle("hidden", newMode !== "countdown");
  document.getElementById("campaignPanel").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("golfPanel").classList.toggle("hidden", newMode !== "golf");  document.getElementById("sandboxPanel").classList.toggle("hidden", newMode !== "sandbox");

  document.getElementById("dailyScoreboard").classList.toggle("hidden", newMode !== "daily");
  document.getElementById("reverseScoreboard").classList.toggle("hidden", newMode !== "reverse");
  document.getElementById("eliteScoreboard").classList.toggle("hidden", newMode !== "elite");
  document.getElementById("dailyGolfScoreboard").classList.toggle("hidden", newMode !== "dailygolf");
  document.getElementById("weekly100Scoreboard").classList.toggle("hidden", newMode !== "weekly100");
  document.getElementById("qu0x9Scoreboard").classList.toggle("hidden", newMode !== "qu0x9");
  document.getElementById("timedScoreboard").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("countdownScoreboard").classList.toggle("hidden", newMode !== "countdown");
  document.getElementById("campaignScoreboard").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("golfScoreboard").classList.toggle("hidden", newMode !== "golf");  document.getElementById("sandboxScoreboard").classList.toggle("hidden", newMode !== "sandbox");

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

  if (newMode === "weekly100") {
    maxWeekIdx = getWeekIndex(new Date());
    currentWeekIdx = maxWeekIdx;
    lastWeekly100SolvedNum = null;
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
  if (newMode === "countdown") {
    document.getElementById("countdownScore").innerText = "0";
    document.getElementById("countdownClock").innerText = "01:00.0";
    document.getElementById("startCountdownBtn").innerText = "▶ Start Countdown";
    document.getElementById("skipCountdownBtn").classList.add("hidden");
    updateCountdownScoreboard();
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
      isSolved = isDailyGolfBeaten(lockedDailyGolfDays[i]);
      icon = "⛳ ";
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


document.addEventListener("DOMContentLoaded", () => {
  const prevWeekBtn = document.getElementById("prevWeekBtn");
  const nextWeekBtn = document.getElementById("nextWeekBtn");
  if (prevWeekBtn) {
    prevWeekBtn.addEventListener("click", () => {
      if (currentWeekIdx > 0) {
        currentWeekIdx--;
        lastWeekly100SolvedNum = null;
        renderGame(currentDay);
      }
    });
  }
  if (nextWeekBtn) {
    nextWeekBtn.addEventListener("click", () => {
      maxWeekIdx = getWeekIndex(new Date());
      if (currentWeekIdx < maxWeekIdx) {
        currentWeekIdx++;
        lastWeekly100SolvedNum = null;
        renderGame(currentDay);
      }
    });
  }
});




document.addEventListener("DOMContentLoaded", () => {
  const prevBtn = document.getElementById("prevQu0x9LvlBtn");
  const nextBtn = document.getElementById("nextQu0x9LvlBtn");
  const toggleBtn = document.getElementById("toggleQu0x9BrowserBtn");
  const browser = document.getElementById("qu0x9Browser");
  const worldSel = document.getElementById("qu0x9WorldSelect");
  const jumpBtn = document.getElementById("qu0x9JumpLatestBtn");

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (currentQu0x9LevelIdx > 0) startQu0x9Level(currentQu0x9LevelIdx - 1);
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      if (currentQu0x9LevelIdx < TOTAL_QU0X9_LEVELS - 1) startQu0x9Level(currentQu0x9LevelIdx + 1);
    });
  }
  if (toggleBtn && browser) {
    toggleBtn.addEventListener("click", () => {
      browser.classList.toggle("hidden");
      if (!browser.classList.contains("hidden")) {
        populateQu0x9WorldSelect();
        renderQu0x9LevelGrid();
      }
    });
  }
  if (worldSel) {
    worldSel.addEventListener("change", (e) => {
      renderQu0x9LevelGrid(Number(e.target.value));
    });
  }
  if (jumpBtn) {
    jumpBtn.addEventListener("click", () => {
      let nextOpen = 0;
      for (let i = 0; i < TOTAL_QU0X9_LEVELS; i++) {
        if (!qu0x9ClearedLevels[i]) { nextOpen = i; break; }
      }
      startQu0x9Level(nextOpen);
      if (browser) browser.classList.add("hidden");
    });
  }
});


// ==================== 500 ACHIEVEMENTS ENGINE (HIDDEN UNTIL UNLOCKED) ====================
let unlockedAchievements = JSON.parse(localStorage.getItem("qu0xUnlockedAchievements") || "{}");
let achCounters = JSON.parse(localStorage.getItem("qu0xAchCounters") || "{}");

function getAchCounter(key) {
  return Number(achCounters[key] || 0);
}

function incAchCounter(key, by = 1) {
  achCounters[key] = getAchCounter(key) + by;
  localStorage.setItem("qu0xAchCounters", JSON.stringify(achCounters));
  return achCounters[key];
}




const ALL_512_ACHIEVEMENTS = buildAll512Achievements();

// ==================== SESSION TRACKERS FOR SECRET ACHIEVEMENTS ====================
const achSession = {
  puzzleKey: "",
  puzzleMisses: 0,
  puzzleClears: 0,
  puzzleEdited: false,
  lastWrongVal: null,
  sameWrongStreak: 0,
  lastWrongDiff: null,
  prevPuzzleMisses: 0,
  cleanStreak: 0,
  firstTryStreak: 0,
  noEditStreak: 0,
  dailyFirstTryStreak: 0,
  campQ9CleanStreak: 0,
  postBlunderRecovery: 0,
  sessionEdits: 0,
  timedRunMisses: 0,
  lateNightSolves: 0
};

function getCurrentPuzzleAchKey() {
  if (currentMode === "campaign") return `camp_${currentCampaignIdx}`;
  if (currentMode === "qu0x9") return `q9_${currentQu0x9LevelIdx}`;
  if (currentMode === "golf") return `golf_${activeGolfCourseIdx}_${activeGolfHoleIdx}`;
  if (currentMode === "weekly100") return `w100_${currentWeekIdx}_${Object.keys(getWeekly100SolvedMap(currentWeekIdx)).length}`;
  if (currentMode === "timed") return `timed_${timedFormat}_${timedSolvedCount}`;
  return `${currentMode}_${currentDay}_${target}`;
}

function syncPuzzleSessionKey() {
  const key = getCurrentPuzzleAchKey();
  if (achSession.puzzleKey !== key) {
    achSession.prevPuzzleMisses = achSession.puzzleMisses;
    achSession.puzzleKey = key;
    achSession.puzzleMisses = 0;
    achSession.puzzleClears = 0;
    achSession.puzzleEdited = false;
    achSession.lastWrongVal = null;
    achSession.sameWrongStreak = 0;
    achSession.lastWrongDiff = null;
  }
}

function recordAchEditAction(isClear = false) {
  syncPuzzleSessionKey();
  achSession.puzzleEdited = true;
  achSession.sessionEdits++;
  if (isClear) {
    achSession.puzzleClears++;
    if (achSession.puzzleClears >= 5 && achSession.puzzleMisses === 0) {
      unlockAchievement("ight_head_out");
    }
  }
}

function showAchievementToast(ach) {
  const container = document.getElementById("achToastContainer");
  if (!container) return;
  const el = document.createElement("div");
  el.className = "ach-toast";
  el.innerHTML = `
    <div class="ach-toast-icon">${ach.icon}</div>
    <div>
      <div class="ach-toast-title">Achievement Unlocked: ${ach.title}</div>
      <div class="ach-toast-desc">${ach.desc}</div>
    </div>
  `;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function checkMetaSecretAchievements(silent = false) {
  const secretUnlocked = ALL_512_ACHIEVEMENTS.filter(a => a.isHidden && Boolean(unlockedAchievements[a.id])).length;
  if (secretUnlocked >= 50) unlockAchievement("meta_50_secret", silent);
  if (secretUnlocked >= 200) unlockAchievement("meta_meme_lord", silent);
}

function unlockAchievement(id, silent = false) {
  if (unlockedAchievements[id]) return false;
  const ach = ALL_512_ACHIEVEMENTS.find(a => a.id === id);
  if (!ach) return false;
  unlockedAchievements[id] = Date.now();
  localStorage.setItem("qu0xUnlockedAchievements", JSON.stringify(unlockedAchievements));
  if (!silent) {
    showAchievementToast(ach);
    renderAchievementsUI();
  }
  if (ach.isHidden && id !== "meta_50_secret" && id !== "meta_meme_lord") {
    checkMetaSecretAchievements(silent);
  }
  return true;
}

function checkMemeNumbers(rawVal, expr, isFirstTry = false, targetVal = null) {
  if (!Number.isFinite(rawVal)) return;
  const clean = (expr || "").replace(/\s+/g, "");
  const opCount = (clean.match(/[+\-*/^!]/g) || []).length;

  if (rawVal === 69) unlockAchievement("num_69");
  if (rawVal === 420) unlockAchievement("num_420");
  if (rawVal === 666) unlockAchievement("num_666");
  if (rawVal === 777) unlockAchievement("num_777");
  if (rawVal === 1337) unlockAchievement("num_1337");
  if (rawVal === 404) unlockAchievement("num_404");
  if (rawVal > 9000) unlockAchievement("num_over_9000");
  if (rawVal >= 9001 && !clean.includes("!")) unlockAchievement("num_9001");
  if (rawVal === 42) unlockAchievement("num_42");
  if (rawVal === 314) unlockAchievement("num_314");
  if (rawVal === 67) unlockAchievement("num_67");
  if (rawVal === 21) {
    unlockAchievement("num_21");
    if (isFirstTry) unlockAchievement("num_blackjack");
  }
  if (rawVal === 25) unlockAchievement("num_25");
  if (rawVal === 24) unlockAchievement("num_24");
  if (rawVal === 911) unlockAchievement("num_911");
  if (rawVal === 747) unlockAchievement("num_747");
  if (rawVal === 7 && opCount >= 3) unlockAchievement("num_007");
  if (rawVal === 13) unlockAchievement("num_13");
  if (rawVal === 100) unlockAchievement("num_100");
  if (rawVal === 350) unlockAchievement("num_350");
  if (rawVal === 1984) unlockAchievement("num_1984");
  if (rawVal === 2000) unlockAchievement("num_2000");
  if (rawVal === 2026) unlockAchievement("num_2026");
  if (rawVal === 20) unlockAchievement("num_20");
  if (rawVal === 1 && targetVal !== null && targetVal !== 1) unlockAchievement("num_nat1");
  if (rawVal === 1 && opCount >= 4) unlockAchievement("op_stairway_1");
  if (rawVal === 11) unlockAchievement("num_11");
  if (rawVal >= 1000000) unlockAchievement("num_million");
  if (rawVal === -273) unlockAchievement("num_neg273");
  if (rawVal === 212) unlockAchievement("num_212");
  if (rawVal === 451) unlockAchievement("num_451");
  if (rawVal === 51) unlockAchievement("num_51");
  if (rawVal === 66) unlockAchievement("num_66");
  if (rawVal === 182) unlockAchievement("num_182");
  if (rawVal === 99) unlockAchievement("num_99");
  if ([111, 222, 333, 444, 555, 888, 999].includes(rawVal)) unlockAchievement("num_triple");
  if (rawVal === 101 || rawVal === 110) unlockAchievement("num_binary");
  if (rawVal === 256) unlockAchievement("num_256");
  if (rawVal === 1024) unlockAchievement("num_1024");
  if (rawVal === 365) unlockAchievement("num_365");
  if (rawVal === 360) unlockAchievement("num_360");
  if (rawVal === 180) unlockAchievement("num_180");
  if (rawVal === 64) unlockAchievement("num_64");
  if (rawVal === 300) unlockAchievement("num_300");
  if (rawVal === 500) unlockAchievement("num_500");
  if (rawVal === 8008 || rawVal === 58008 || rawVal === 80085) unlockAchievement("num_8008");
  if (rawVal === 123) unlockAchievement("num_123");
  if (rawVal === 321) unlockAchievement("num_321");
  if (rawVal === 720) unlockAchievement("num_720");
  if (rawVal === 1776) unlockAchievement("num_1776");
  if (rawVal === 88) unlockAchievement("num_88");
  if (rawVal === 50) unlockAchievement("num_50");
  if (rawVal === -69) unlockAchievement("num_neg69");
  if (rawVal === -1) unlockAchievement("num_neg1");

  if ((clean.match(/\^/g) || []).length >= 2) unlockAchievement("goofy_pow_tower");
  if ((clean.match(/!/g) || []).length >= 2) unlockAchievement("goofy_fact_fan");
  if ((clean.match(/\(/g) || []).length >= 3) unlockAchievement("goofy_paren_party");
  if (clean.length >= 3 && clean === clean.split("").reverse().join("")) unlockAchievement("op_palindrome");
}

function checkClockEasterEggs(isWin) {
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes();
  const dow = now.getDay();
  const dom = now.getDate();

  if (!isWin) {
    if (dow === 1 && h < 10) unlockAchievement("clk_mondays");
    return;
  }

  if ((h === 11 || h === 23) && m === 11) unlockAchievement("clk_1111");
  if ((h === 4 || h === 16) && m === 20) unlockAchievement("clk_420");
  if (h === 3) unlockAchievement("clk_3am");
  if (h >= 2 && h <= 4) unlockAchievement("clk_night_owl");
  if ((h === 23 && m >= 55) || (h === 0 && m <= 5)) unlockAchievement("clk_cinderella");
  if (dow >= 1 && dow <= 5 && h >= 9 && h < 17) unlockAchievement("clk_boss_dollar");
  if (h === 12 && (currentMode === "daily" || currentMode === "reverse" || currentMode === "elite" || currentMode === "dailygolf")) {
    unlockAchievement("clk_lunch_bandit");
  }
  if (dow === 5 && h >= 17) unlockAchievement("clk_tgif");
  if (dom === 13) unlockAchievement("clk_fri13");
  if (h >= 23 && (currentMode === "daily" || currentMode === "reverse" || currentMode === "elite" || currentMode === "dailygolf")) {
    unlockAchievement("clk_buzzer_daily");
  }
  if (h >= 5 && h < 7) unlockAchievement("clk_early_bird");

  if (h >= 23) {
    achSession.lateNightSolves++;
    if (achSession.lateNightSolves >= 5) unlockAchievement("clk_midnight_snack");
  }

  const todayKey = `day_solves_${now.getFullYear()}_${now.getMonth() + 1}_${dom}`;
  const todayCnt = incAchCounter(todayKey, 1);
  if (todayCnt >= 50) unlockAchievement("clk_touch_grass");
  if (todayCnt >= 100) unlockAchievement("clk_chronically_online");
}

function recordWrongSubmission(diffAbs, rawVal, expr) {
  syncPuzzleSessionKey();
  const misses = incAchCounter("total_misses", 1);

  if (achSession.cleanStreak >= 10) unlockAchievement("emotional_damage");
  achSession.cleanStreak = 0;
  achSession.firstTryStreak = 0;
  achSession.noEditStreak = 0;
  achSession.campQ9CleanStreak = 0;
  achSession.postBlunderRecovery = 0;
  if (currentMode === "daily" || currentMode === "reverse" || currentMode === "elite" || currentMode === "dailygolf") {
    achSession.dailyFirstTryStreak = 0;
  }
  if (currentMode === "timed" && timedActive) {
    achSession.timedRunMisses++;
    if (achSession.timedRunMisses >= 3) unlockAchievement("timed_penalty_box");
  }

  const wasFirstTry = achSession.puzzleMisses === 0;
  achSession.puzzleMisses++;

  if (achSession.puzzleMisses >= 5) unlockAchievement("fries_in_bag");
  if (achSession.lastWrongVal !== null && rawVal === achSession.lastWrongVal) {
    achSession.sameWrongStreak++;
    if (achSession.sameWrongStreak >= 2) unlockAchievement("bro_is_cooked");
    if (achSession.sameWrongStreak >= 3) unlockAchievement("def_insanity");
  } else {
    achSession.lastWrongVal = rawVal;
    achSession.sameWrongStreak = 1;
  }

  if (achSession.lastWrongDiff === 1 && diffAbs > 1) unlockAchievement("gen_fumble");
  achSession.lastWrongDiff = diffAbs;

  if (diffAbs === 1) unlockAchievement("goofy_off_1");
  if (diffAbs >= 100) unlockAchievement("goofy_off_100");
  if (diffAbs >= 1000) unlockAchievement("goofy_off_1000");
  if (diffAbs >= 100000) unlockAchievement("goofy_off_100000");
  if (diffAbs >= 1000000) unlockAchievement("minus_1000_aura");
  if (rawVal < 0) unlockAchievement("goofy_neg_submit");
  if (rawVal < -100) unlockAchievement("goofy_huge_neg");
  if (rawVal < -10000) unlockAchievement("never_recover");
  if (rawVal === 0 && diffAbs !== 0) unlockAchievement("goofy_zero_submit");

  if (typeof target === "number" && currentMode !== "weekly100") {
    if (target <= 10) unlockAchievement("brick_layup");
    if (rawVal === -target && target !== 0) unlockAchievement("delete_history");
    if (rawVal === target * 2 && target !== 0) unlockAchievement("double_it_next");
    if (target !== 0 && rawVal * 2 === target) unlockAchievement("half_baked");
  }

  if (misses >= 5) unlockAchievement("goofy_miss_5");
  if (misses >= 50) unlockAchievement("goofy_miss_50");
  if (misses >= 100) unlockAchievement("goofy_miss_100");
  if (misses >= 250) unlockAchievement("entire_circus");

  checkMemeNumbers(rawVal, expr, wasFirstTry, typeof target === "number" ? target : null);
  checkClockEasterEggs(false);
}

function recordExpressionErrorAchievements(expr, errMsg) {
  const clean = (expr || "").replace(/\s+/g, "");
  const msg = String(errMsg || "").toLowerCase();
  if (msg.includes("divide by zero") || msg.includes("division by zero") || /\/0(?!\d)/.test(clean)) {
    unlockAchievement("div_zero_enjoyer");
  }
  if (msg.includes("overflow") || msg.includes("too large") || msg.includes("infinity") || msg.includes("nan")) {
    unlockAchievement("sir_wendys");
  }
}

function recordWinExpressionAchievements(expr, solvedVal) {
  syncPuzzleSessionKey();
  const clean = (expr || "").replace(/\s+/g, "");
  const val = Number(solvedVal);
  const wasFirstTry = achSession.puzzleMisses === 0;
  const noEdits = !achSession.puzzleEdited;
  const puzzleMissesBeforeWin = achSession.puzzleMisses;

  achSession.cleanStreak++;
  if (achSession.cleanStreak >= 15) unlockAchievement("easy_let_him_cook");
  if (achSession.cleanStreak >= 25) unlockAchievement("easy_business");
  if (achSession.cleanStreak >= 50) unlockAchievement("easy_plus_1000_aura");
  if (achSession.cleanStreak >= 100) unlockAchievement("easy_goat");

  if (wasFirstTry) {
    achSession.firstTryStreak++;
    const ftTotal = incAchCounter("first_try_solves", 1);
    if (achSession.firstTryStreak >= 3) unlockAchievement("easy_3_streak");
    if (ftTotal >= 20) unlockAchievement("easy_one_punch");
    if (achSession.prevPuzzleMisses >= 3) unlockAchievement("easy_nah_id_win");
    if (val > 100) unlockAchievement("easy_cinema");
    if (val > 200) unlockAchievement("easy_stonks");
    if (noEdits && val >= 100) unlockAchievement("easy_no_reaction");
  } else {
    achSession.firstTryStreak = 0;
  }

  if (wasFirstTry && noEdits) {
    achSession.noEditStreak++;
    if (achSession.noEditStreak >= 5) unlockAchievement("easy_light_work");
    if (achSession.noEditStreak >= 10) unlockAchievement("easy_beethoven");
  } else {
    achSession.noEditStreak = 0;
  }

  if (achSession.prevPuzzleMisses >= 3 || achSession.postBlunderRecovery > 0) {
    achSession.postBlunderRecovery++;
    if (achSession.postBlunderRecovery >= 5) unlockAchievement("easy_so_back");
  }

  if (achSession.sessionEdits >= 50) unlockAchievement("easy_button_masher");

  const modeMask = incAchCounter(`mode_played_${currentMode}`, 1);
  if (modeMask >= 1) {
    const allModes = ["daily", "reverse", "elite", "dailygolf", "weekly100", "campaign", "qu0x9", "golf", "timed", "countdown", "sandbox"];
    const playedCount = allModes.filter(m => getAchCounter(`mode_played_${m}`) > 0).length;
    if (playedCount >= 5) unlockAchievement("mode_hopper");
  }

  if (currentMode === "daily") {
    if (wasFirstTry) {
      unlockAchievement("mode_daily_bread");
      achSession.dailyFirstTryStreak++;
      if (achSession.dailyFirstTryStreak >= 3) unlockAchievement("easy_main_char");
    }
  } else if (currentMode === "reverse") {
    if (wasFirstTry) unlockAchievement("mode_rev_first");
    const revCnt = incAchCounter("reverse_solves", 1);
    if (revCnt >= 10) unlockAchievement("mode_rev_10");
  } else if (currentMode === "elite") {
    unlockAchievement("mode_elite_1");
    const elCnt = incAchCounter("elite_solves", 1);
    if (elCnt >= 10) unlockAchievement("mode_elite_10");
  } else if (currentMode === "campaign") {
    if (puzzleMissesBeforeWin >= 5) unlockAchievement("mode_camp_hardstuck");
    if (wasFirstTry) {
      achSession.campQ9CleanStreak++;
      if (achSession.campQ9CleanStreak >= 5) unlockAchievement("easy_flawless");
    }
  } else if (currentMode === "qu0x9") {
    if (puzzleMissesBeforeWin >= 3) unlockAchievement("mode_q9_nine_lives");
    if (clean.includes("7") && clean.includes("8") && clean.includes("9")) unlockAchievement("mode_q9_789");
    if (wasFirstTry) {
      achSession.campQ9CleanStreak++;
      if (achSession.campQ9CleanStreak >= 5) unlockAchievement("easy_flawless");
    }
  } else if (currentMode === "sandbox") {
    const sbCnt = Math.max(incAchCounter("sandbox_solves", 1), Number(sandboxSolvedCount || 0));
    if (sbCnt >= 5) unlockAchievement("mode_sb_mad");
  }

  if (val === 69) unlockAchievement("num_69_win");
  checkMemeNumbers(val, clean, wasFirstTry, val);
  checkClockEasterEggs(true);

  const opsOnly = clean.match(/[+\-*/^!]/g) || [];
  const binOps = clean.match(/[+\-*/^]/g) || [];
  const uniqueOps = new Set(opsOnly);
  const plusCnt = (clean.match(/\+/g) || []).length;
  const minusCnt = (clean.match(/-/g) || []).length;
  const mulCnt = (clean.match(/\*/g) || []).length;
  const divCnt = (clean.match(/\//g) || []).length;
  const powCnt = (clean.match(/\^/g) || []).length;
  const factCnt = (clean.match(/!/g) || []).length;
  const parenCnt = (clean.match(/\(/g) || []).length;

  if (opsOnly.length > 0 && uniqueOps.size === 1) {
    if (uniqueOps.has("+")) unlockAchievement("op_only_plus");
    if (uniqueOps.has("-")) unlockAchievement("op_only_minus");
    if (uniqueOps.has("*")) unlockAchievement("op_only_mul");
    if (uniqueOps.has("/")) unlockAchievement("op_only_div");
    if (uniqueOps.has("^")) unlockAchievement("op_only_pow");
  }

  if (plusCnt >= 4) unlockAchievement("op_4_plus");
  if (minusCnt >= 4) unlockAchievement("op_4_minus");
  if (mulCnt >= 3) unlockAchievement("op_3_mul");
  if (divCnt >= 2) unlockAchievement("op_2_div");
  if (clean.includes("!!")) unlockAchievement("op_double_fact");
  if (clean.includes("!!!")) unlockAchievement("op_triple_fact");
  if (factCnt >= 3) unlockAchievement("op_3_fact");
  if ((clean.match(/!+/g) || []).length >= 2) unlockAchievement("op_two_facts");
  if (powCnt >= 1 && factCnt >= 1) unlockAchievement("op_pow_and_fact");
  if (powCnt >= 2) unlockAchievement("op_tower_pow");
  if (parenCnt >= 3) unlockAchievement("op_ogre_layers");
  if (parenCnt >= 4) unlockAchievement("op_4_parens");

  if (clean.startsWith("(") && clean.endsWith(")")) {
    unlockAchievement("op_start_paren");
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < clean.length - 1; i++) {
      if (clean[i] === "(") depth++;
      else if (clean[i] === ")") depth--;
      if (depth === 0) { wrapsAll = false; break; }
    }
    if (wrapsAll) unlockAchievement("op_gift_wrapped");
  }

  if (opsOnly.length >= 3 && parenCnt === 0) unlockAchievement("op_pemdas_police");
  if (plusCnt > 0 && minusCnt > 0 && mulCnt > 0 && divCnt > 0) unlockAchievement("op_all_four");
  if (plusCnt > 0 && minusCnt > 0 && mulCnt > 0 && divCnt > 0 && powCnt > 0) unlockAchievement("op_chaos_agent");
  if (plusCnt > 0 && minusCnt > 0 && mulCnt > 0 && divCnt > 0 && powCnt > 0 && factCnt > 0) unlockAchievement("op_rainbow");

  if (/(\d)-\1(?!\d)/.test(clean)) unlockAchievement("op_cancel_culture");
  if (/(\d)\/\1(?!\d)/.test(clean)) unlockAchievement("op_self_divided");
  if (/\*1(?!\d)|\/1(?!\d)|(?<!\d)1\*/.test(clean)) unlockAchievement("op_identity_crisis");
  if (/\/1(?!\d)/.test(clean)) unlockAchievement("op_div_by_1");
  if (/\*1(?!\d)|(?<!\d)1\*/.test(clean)) unlockAchievement("op_mul_by_1");
  if (/\^1(?!\d)/.test(clean)) unlockAchievement("op_power_of_one");
  if (/\^\((\d)-\1\)/.test(clean)) unlockAchievement("op_zero_power");
  if (/\^(\(1\/2\))/.test(clean)) unlockAchievement("op_sqrt_hack");

  const expGroupMatch = clean.match(/\^\(([^()]+)\)/);
  if (expGroupMatch) {
    try {
      const expVal = evaluateExpressionSafe(expGroupMatch[1]);
      if (Number.isFinite(expVal) && expVal < 0) unlockAchievement("op_neg_exp");
    } catch (_) {}
  }

  const negSubMatch = clean.match(/-\(([^()]+)\)/);
  if (negSubMatch) {
    try {
      const subVal = evaluateExpressionSafe(negSubMatch[1]);
      if (Number.isFinite(subVal) && subVal < 0) unlockAchievement("op_double_neg");
    } catch (_) {}
  }

  for (let d = 1; d <= 9; d++) {
    const hasMulD = new RegExp(`(\\*${d}|${d}\\*)(?!\\d)`).test(clean);
    const hasDivD = new RegExp(`/${d}(?!\\d)`).test(clean);
    if (hasMulD && hasDivD) { unlockAchievement("op_ouroboros"); break; }
  }

  if (clean.length >= 18) unlockAchievement("op_wall_text");
  if (clean.length > 0 && clean.length <= 9) unlockAchievement("op_minimalist");
  if (val < 10 && opsOnly.length >= 5) unlockAchievement("op_overcomplicated");
  if (val < 20 && (powCnt > 0 || factCnt > 0)) unlockAchievement("op_hydrogen_bomb");

  const digits = (clean.match(/\d/g) || []).map(Number);
  if (digits.length >= 3) {
    const counts = {};
    digits.forEach(d => { counts[d] = (counts[d] || 0) + 1; });
    const maxFreq = Math.max(...Object.values(counts));
    if (maxFreq >= 3) unlockAchievement("op_same_digit_3");
    if (maxFreq >= 4) unlockAchievement("op_yahtzee");
    if ((counts[1] || 0) >= 2) unlockAchievement("op_snake_eyes");
    if ((counts[6] || 0) >= 2) unlockAchievement("op_boxcars");

    let inc = true, dec = true;
    for (let i = 1; i < digits.length; i++) {
      if (digits[i] <= digits[i - 1]) inc = false;
      if (digits[i] >= digits[i - 1]) dec = false;
    }
    if (inc) unlockAchievement("op_ascending");
    if (dec) unlockAchievement("op_descending");

    if (digits.every(d => d % 2 === 0)) unlockAchievement("op_all_evens");
    if (digits.every(d => d % 2 === 1)) unlockAchievement("op_all_odds");
  }

  if (typeof hasNestedParentheses === "function" && hasNestedParentheses(clean)) {
    unlockAchievement("op_nested_parens");
  }
  if (/\([^()]+\)[+\-*/^]\([^()]+\)/.test(clean)) unlockAchievement("op_twin_brackets");
  if (plusCnt >= 2 && plusCnt === minusCnt) unlockAchievement("op_pm_balance");
  if (mulCnt >= 2 && mulCnt === divCnt) unlockAchievement("op_md_balance");

  if (val > 50 && mulCnt === 0 && powCnt === 0 && factCnt === 0) unlockAchievement("op_no_mul_big");
  if (val > 50 && plusCnt === 0) unlockAchievement("op_no_plus_big");
  if (val > 50 && minusCnt === 0) unlockAchievement("op_no_minus_big");
  if (val > 100 && factCnt > 0 && mulCnt === 0 && powCnt === 0) unlockAchievement("op_fact_carry");
  if (val > 100 && powCnt > 0 && mulCnt === 0 && factCnt === 0) unlockAchievement("op_pow_carry");

  if (/\^3(?!\d)/.test(clean)) unlockAchievement("op_cube_it");
  if (/\^2(?!\d)/.test(clean)) unlockAchievement("op_square_up");
  if (/\^4(?!\d)/.test(clean)) unlockAchievement("op_fourth_dim");
  if (clean.startsWith("1") && clean.endsWith("1")) unlockAchievement("op_one_sided");
  if (/^\d/.test(clean) && /\d$/.test(clean) && clean[0] === clean[clean.length - 1]) unlockAchievement("op_mirror_ends");
  if (/[56]!/.test(clean)) unlockAchievement("op_big_boom");
  if (/[23]!/.test(clean)) unlockAchievement("op_baby_fact");
  if (/1!/.test(clean)) unlockAchievement("op_useless_fact");
  if (/\/[2-6]$/.test(clean)) unlockAchievement("op_end_div");
  if (/[+-]1$/.test(clean)) unlockAchievement("op_end_pm1");

  if (binOps.length >= 4) {
    let allAlt = true;
    for (let i = 1; i < binOps.length; i++) {
      if (binOps[i] === binOps[i - 1]) { allAlt = false; break; }
    }
    if (allAlt) unlockAchievement("op_alt_ops");
  }
  for (let i = 0; i <= binOps.length - 3; i++) {
    if (binOps[i] === binOps[i + 1] && binOps[i + 1] === binOps[i + 2]) {
      unlockAchievement("op_3_same_row");
      break;
    }
  }
  if (binOps.join("").includes("+-+-")) unlockAchievement("op_plus_then_minus");

  if (wasFirstTry) {
    if (powCnt > 0 && factCnt > 0 && parenCnt > 0) unlockAchievement("easy_galaxy_brain");
    if (uniqueOps.size === 2 && uniqueOps.has("+") && uniqueOps.has("*")) unlockAchievement("easy_gigachad");
    if (uniqueOps.size === 2 && uniqueOps.has("/") && uniqueOps.has("*")) unlockAchievement("easy_noscope");
    if (uniqueOps.size === 2 && uniqueOps.has("-") && uniqueOps.has("/")) unlockAchievement("easy_silent_assassin");
    if (factCnt > 0) unlockAchievement("easy_wait_worked");
    if (parenCnt >= 3) unlockAchievement("easy_hold_beer");
    if (/\*1(?!\d)|\/1(?!\d)|(?<!\d)1\*/.test(clean)) unlockAchievement("easy_um_actually");
    if (divCnt > 0) unlockAchievement("easy_built_diff");
    if (powCnt >= 2) unlockAchievement("easy_too_spicy");
  }
}

function recordTimedSprintComplete(formatStr, finalMs, prevBestMs, isNewRecord) {
  if (isNewRecord && prevBestMs !== null) unlockAchievement("timed_pb");
  if (achSession.timedRunMisses === 0) unlockAchievement("timed_clean");
  if (formatStr === "5" && finalMs < 60000) unlockAchievement("timed_sub60");
  if (formatStr === "5" && finalMs < 35000) unlockAchievement("timed_turbo");
  if (prevBestMs !== null && Math.abs(finalMs - prevBestMs) <= 2000) unlockAchievement("timed_photo_finish");
}

function recordGolfHoleAchievements(diff) {
  let key = null;
  if (diff <= -3) key = "albatross";
  else if (diff === -2) key = "eagle";
  else if (diff === -1) key = "birdie";
  else if (diff === 0) key = "par";
  else if (diff === 1) key = "bogey";

  if (currentMode === "dailygolf" && diff <= -3) {
    unlockAchievement("golf_daily_albatross");
  }

  if (key) {
    const c = incAchCounter(`golf_${key}`, 1);
    for (const n of [1, 3, 5, 10, 25]) {
      if (c >= n) unlockAchievement(`golf_${key}_${n}`);
    }
  }
}

function recordGolfRoundAchievements(roundDiffs, totalRelative) {
  const coursesDone = incAchCounter("golf_courses_done", 1);
  for (let i = 1; i <= 15; i++) {
    if (coursesDone >= i) unlockAchievement(`golf_course_${i}`);
  }
  if (totalRelative <= -50) unlockAchievement("golf_round_minus_50");
  if (totalRelative <= -40) unlockAchievement("golf_round_minus_40");
  if (totalRelative <= -30) unlockAchievement("golf_round_minus_30");
  if (totalRelative <= -20) unlockAchievement("golf_round_minus_20");
  if (totalRelative <= -10) unlockAchievement("golf_round_minus_10");
  if (totalRelative === 0) unlockAchievement("golf_round_even");
  if (totalRelative >= 18) unlockAchievement("golf_round_plus_18");
  if (totalRelative === -7) unlockAchievement("golf_lucky_7");
  if (totalRelative === 8) unlockAchievement("golf_eight_ball");

  if (Array.isArray(roundDiffs) && roundDiffs.length === 18) {
    if (roundDiffs.every(d => d === 1)) unlockAchievement("golf_bogey_bob");
    if (roundDiffs.every(d => d <= -3)) unlockAchievement("golf_all_albatross");
    if (roundDiffs.every(d => d === -2)) unlockAchievement("golf_all_eagle");
    if (roundDiffs.every(d => d === -1)) unlockAchievement("golf_all_birdie");
    if (roundDiffs.every(d => d === 0)) unlockAchievement("golf_all_par");

    const albs = roundDiffs.filter(d => d <= -3).length;
    const eags = roundDiffs.filter(d => d === -2).length;
    const birds = roundDiffs.filter(d => d === -1).length;
    const pars = roundDiffs.filter(d => d === 0).length;
    const bogs = roundDiffs.filter(d => d >= 1).length;

    if (albs >= 1 && bogs >= 1) unlockAchievement("golf_good_round");
    if (bogs === 0) unlockAchievement("golf_strictly_biz");
    if (albs === 0 && eags === 0 && birds === 0) unlockAchievement("golf_cardio_only");
    if (albs >= 1 && eags >= 1 && birds >= 1 && pars >= 1 && bogs >= 1) unlockAchievement("golf_all_vibes");
    if (albs >= 3) unlockAchievement("golf_happy_gilmore");
    if (bogs >= 10) unlockAchievement("golf_double_bogey_energy");
    if (pars >= 12) unlockAchievement("golf_jurassic_par");

    const front9 = roundDiffs.slice(0, 9).reduce((a, b) => a + b, 0);
    const back9 = roundDiffs.slice(9).reduce((a, b) => a + b, 0);
    if (front9 < 0 && back9 > 0) unlockAchievement("golf_front_nine");
    if (front9 > 0 && totalRelative < 0) unlockAchievement("golf_back_nine");

    const thru17 = roundDiffs.slice(0, 17).reduce((a, b) => a + b, 0);
    if (thru17 < 0 && totalRelative > 0) unlockAchievement("golf_choke_artist");

    if (roundDiffs[16] >= 1 && roundDiffs[17] <= -1) unlockAchievement("golf_clutch_gene");
    if (roundDiffs[15] >= 1 && roundDiffs[16] >= 1 && roundDiffs[17] >= 1) unlockAchievement("golf_club_lake");
    if (roundDiffs[0] >= 1 && totalRelative <= -10) unlockAchievement("golf_frosty_start");
    if (roundDiffs[17] <= -3) unlockAchievement("golf_walkoff");
    if (roundDiffs[0] >= 1 && roundDiffs[17] >= 1) unlockAchievement("golf_fore");

    let parkourCount = 0;
    let bogStreak = 0, eagStreak = 0, birdStreak = 0, parStreak = 0;
    for (let i = 0; i < 18; i++) {
      const d = roundDiffs[i];
      if (i > 0) {
        const prev = roundDiffs[i - 1];
        if (prev >= 1 && d <= -1) parkourCount++;
        if (prev >= 1 && d === -2) unlockAchievement("golf_bounce_back");
        if ((prev <= -3 && d >= 1) || (prev >= 1 && d <= -3)) unlockAchievement("golf_jekyll_hyde");
      }
      bogStreak = d >= 1 ? bogStreak + 1 : 0;
      eagStreak = d === -2 ? eagStreak + 1 : 0;
      birdStreak = d === -1 ? birdStreak + 1 : 0;
      parStreak = d === 0 ? parStreak + 1 : 0;
      if (bogStreak >= 5) unlockAchievement("golf_bunker");
      if (eagStreak >= 3) unlockAchievement("golf_murica");
      if (birdStreak >= 5) unlockAchievement("golf_twitter");
      if (parStreak >= 6) unlockAchievement("golf_boringly_consistent");
    }
    if (parkourCount >= 3) unlockAchievement("golf_parkour");
  }
}

function syncAllProgressAchievements(silent = true) {
  let changed = false;
  const tryUnlock = (id) => {
    if (unlockAchievement(id, silent)) changed = true;
  };

  const campMilestones = [
    10,20,30,40,50,60,70,80,90,100,110,120,130,140,150,160,170,180,190,200,
    220,240,260,280,300,320,340,360,380,400,420,440,460,480,500,520,540,560,580,600,
    620,640,660,680,700,720,740,760,780,800,820,840,860,880,900,920,940,960,980,1000
  ];

  const campCleared = typeof campaignStars === "object" && campaignStars ? Object.keys(campaignStars).length : 0;
  for (const n of campMilestones) {
    if (campCleared >= n) tryUnlock(`camp_clear_${n}`);
  }

  const q9Cleared = typeof qu0x9ClearedLevels === "object" && qu0x9ClearedLevels ? Object.keys(qu0x9ClearedLevels).length : 0;
  for (const n of campMilestones) {
    if (q9Cleared >= n) tryUnlock(`qu0x9_clear_${n}`);
  }

  let dailyTotal = 0;
  if (typeof getValidDailyCount === "function") {
    dailyTotal =
      getValidDailyCount(bestScores, true) +
      getValidDailyCount(lockedReverseDays, false) +
      getValidDailyCount(bestEliteScores, true) +
      getValidDailyCount(lockedDailyGolfDays, false);
  }
  const dailyEffective = Math.max(dailyTotal, getAchCounter("daily_solves"));
  for (const n of [1,2,3,5,7,10,15,20,25,30,40,50,60,75,90,100,125,150,175,200]) {
    if (dailyEffective >= n) tryUnlock(`daily_solve_${n}`);
  }

  if (typeof computeDailyStreaks === "function") {
    const { currentStreak, bestStreak } = computeDailyStreaks();
    const maxStreak = Math.max(currentStreak || 0, bestStreak || 0);
    for (const n of [1,2,3,4,5,6,7,10,14,21,30,45,60,75,100]) {
      if (maxStreak >= n) tryUnlock(`daily_streak_${n}`);
    }
  }

  let bestWeeklyCount = 0;
  if (typeof weekly100Data === "object" && weekly100Data) {
    for (const wk of Object.values(weekly100Data)) {
      if (wk && typeof wk === "object") {
        bestWeeklyCount = Math.max(bestWeeklyCount, Object.keys(wk).length);
      }
    }
  }
  for (const n of [5,10,15,20,25,30,40,50,60,70,75,80,85,90,100]) {
    if (bestWeeklyCount >= n) tryUnlock(`weekly100_prog_${n}`);
  }
  if (bestWeeklyCount >= 50) tryUnlock("mode_w100_50");
  if (bestWeeklyCount >= 100) tryUnlock("mode_w100_100");

  if (typeof golfStats === "object" && golfStats) {
    const coursesDone = Math.max(
      getAchCounter("golf_courses_done"),
      Number(golfStats.rounds || 0),
      golfStats.courseBests ? Object.keys(golfStats.courseBests).length : 0
    );
    for (let i = 1; i <= 15; i++) {
      if (coursesDone >= i) tryUnlock(`golf_course_${i}`);
    }
    const golfPairs = [
      ["albatross", Math.max(getAchCounter("golf_albatross"), Number(golfStats.albatrosses || 0))],
      ["eagle", Math.max(getAchCounter("golf_eagle"), Number(golfStats.eagles || 0))],
      ["birdie", Math.max(getAchCounter("golf_birdie"), Number(golfStats.birdies || 0))],
      ["par", getAchCounter("golf_par")],
      ["bogey", getAchCounter("golf_bogey")]
    ];
    for (const [k, cnt] of golfPairs) {
      for (const n of [1, 3, 5, 10, 25]) {
        if (cnt >= n) tryUnlock(`golf_${k}_${n}`);
      }
    }
  }

  const globalSolved = typeof getGlobalTotalQu0xSolved === "function" ? getGlobalTotalQu0xSolved() : 0;
  const totalSolved = Math.max(getAchCounter("total_solves"), globalSolved);
  for (const n of [1,5,10,15,20,25,35,50,75,100,125,150,200,250,300,400,500,650,800,1000]) {
    if (totalSolved >= n) tryUnlock(`math_solve_${n}`);
  }

  const ts = getAchCounter("timed_solves");
  for (const n of [5,10,15,20,25,30,40,50,60,75,90,100,125,150,175,200,250,300,400,500]) {
    if (ts >= n) tryUnlock(`timed_solve_${n}`);
  }

  checkMetaSecretAchievements(silent);

  if (changed && silent) {
    renderAchievementsUI();
  }
}

function checkProgressAchievements(incrementSolve = true, solvedExpr = null, solvedVal = null) {
  if (incrementSolve) {
    incAchCounter("total_solves", 1);
    if (currentMode === "daily" || currentMode === "reverse" || currentMode === "elite" || currentMode === "dailygolf") {
      incAchCounter("daily_solves", 1);
    }
    if (currentMode === "timed") {
      incAchCounter("timed_solves", 1);
    }
    const exprToUse = solvedExpr !== null ? solvedExpr : (typeof isSlotMode === "function" && isSlotMode() ? buildStringFromSlotTokens() : (expressionBox ? expressionBox.innerText : ""));
    const valToUse = solvedVal !== null ? solvedVal : (currentMode === "weekly100" ? Number(evaluationBox ? evaluationBox.innerText : NaN) : target);
    if (exprToUse) {
      recordWinExpressionAchievements(exprToUse, valToUse);
    }
  }
  syncAllProgressAchievements(false);
}

function renderAchievementsUI() {
  const grid = document.getElementById("achGrid");
  const label = document.getElementById("achProgressLabel");
  if (label) {
    const count = Object.keys(unlockedAchievements).length;
    label.innerText = `(${count} / ${ALL_512_ACHIEVEMENTS.length})`;
  }
  if (!grid) return;
  const q = (document.getElementById("achSearchInput")?.value || "").trim().toLowerCase();
  const cat = document.getElementById("achCatFilter")?.value || "all";
  const state = document.getElementById("achStateFilter")?.value || "all";

  const filtered = ALL_512_ACHIEVEMENTS.filter(a => {
    const isU = Boolean(unlockedAchievements[a.id]);
    if (cat !== "all" && a.cat !== cat) return false;
    if (state === "unlocked" && !isU) return false;
    if (state === "locked" && isU) return false;
    if (q) {
      const hay = (a.title + " " + (isU ? a.desc : "")).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  grid.innerHTML = "";
  for (const a of filtered) {
    const isU = Boolean(unlockedAchievements[a.id]);
    const card = document.createElement("div");
    card.className = "ach-card" + (isU ? " unlocked" : " mystery");
    card.innerHTML = `
      <div class="ach-card-icon">${isU ? a.icon : "❓"}</div>
      <div>
        <div class="ach-card-title">${a.title}</div>
        <div class="ach-card-desc">${isU ? a.desc : "??? — Secret achievement (unlock to reveal)"}</div>
      </div>
    `;
    grid.appendChild(card);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  ["achSearchInput", "achCatFilter", "achStateFilter"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", renderAchievementsUI);
      el.addEventListener("change", renderAchievementsUI);
    }
  });
  const openStatsBtn = document.getElementById("openStatsBtn");
  if (openStatsBtn) {
    openStatsBtn.addEventListener("click", () => {
      syncAllProgressAchievements(true);
      renderAchievementsUI();
    });
  }
  syncAllProgressAchievements(true);
  renderAchievementsUI();
  updateModeRulesList(currentMode);
});


(function initTimedModeDropdown() {
  const dropdown = document.getElementById("timedModeDropdown");
  const btn = document.getElementById("timedDropdownBtn");
  const menu = document.getElementById("timedDropdownMenu");
  if (!dropdown || !btn || !menu) return;

  function closeMenu() {
    menu.classList.add("hidden");
    btn.setAttribute("aria-expanded", "false");
  }

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = menu.classList.contains("hidden");
    closeMenu();
    if (willOpen) {
      menu.classList.remove("hidden");
      btn.setAttribute("aria-expanded", "true");
    }
  });

  menu.querySelectorAll(".mode-dropdown-item").forEach((item) => {
    item.addEventListener("click", (e) => {
      e.stopPropagation();
      const targetMode = item.dataset.mode;
      closeMenu();
      if (targetMode && typeof switchMode === "function") {
        switchMode(targetMode);
      }
    });
  });

  document.addEventListener("click", (e) => {
    if (!dropdown.contains(e.target)) {
      closeMenu();
    }
  });
})();
