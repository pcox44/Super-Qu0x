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
  "qu0xWeekly100Data",
  "qu0x9Cleared",
  "qu0xUnlockedAchievements"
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

function getWeekIndex(date) {
  const start = new Date(2026, 10, 30);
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
          alert(`#${n} solved with:\n${expr}`);
        };
      }
      grid.appendChild(cell);
    }
  }
  updateDailyModeTabStyles();
}


// ==================== 500 SECRET ACHIEVEMENTS ENGINE ====================
const ACHIEVEMENT_CATEGORIES = [
  { key: "daily", label: "Daily & Weekly", icon: "📅" },
  { key: "golf", label: "Golf", icon: "⛳" },
  { key: "campaign", label: "Campaign", icon: "🗺️" },
  { key: "qu0x9", label: "Qu0x9", icon: "🔢" },
  { key: "math", label: "Math & Ops", icon: "🧮" },
  { key: "timed", label: "Timed & Sandbox", icon: "⏱️" },
  { key: "goofy", label: "Goofy", icon: "🤪" }
];

function buildSecretAchievements() {
  const list = [];
  const cats = ACHIEVEMENT_CATEGORIES.map(c => c.key);
  for (let i = 1; i <= 500; i++) {
    const cat = cats[(i - 1) % cats.length];
    list.push({
      id: `secret_${i}`,
      number: i,
      title: `Secret #${i}`,
      category: cat,
      secret: true,
      hint: "Locked secret — discover its trigger in play."
    });
  }
  return list;
}

const SECRET_ACHIEVEMENTS = buildSecretAchievements();
let unlockedAchievements = JSON.parse(localStorage.getItem("qu0xUnlockedAchievements") || "{}");

function showAchievementToast(ach) {
  const container = document.getElementById("achToastContainer");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = "ach-toast";
  toast.innerHTML = `<div class="ach-toast-title">🤫 Secret Unlocked!</div><div class="ach-toast-body">${ach.title}</div>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3400);
}

function unlockAchievement(id) {
  if (unlockedAchievements[id]) return false;
  const ach = SECRET_ACHIEVEMENTS.find(a => a.id === id);
  if (!ach) return false;
  unlockedAchievements[id] = { unlockedAt: Date.now() };
  localStorage.setItem("qu0xUnlockedAchievements", JSON.stringify(unlockedAchievements));
  showAchievementToast(ach);
  renderAchievementsUI();
  return true;
}

function renderAchievementsUI() {
  const grid = document.getElementById("achGrid");
  const label = document.getElementById("achProgressLabel");
  const search = (document.getElementById("achSearchInput")?.value || "").trim().toLowerCase();
  const catFilter = document.getElementById("achCatFilter")?.value || "all";
  const stateFilter = document.getElementById("achStateFilter")?.value || "all";

  const unlockedCount = Object.keys(unlockedAchievements).length;
  if (label) label.innerText = `(${unlockedCount} / 500)`;

  if (!grid) return;
  const filtered = SECRET_ACHIEVEMENTS.filter(ach => {
    const isUnlocked = Boolean(unlockedAchievements[ach.id]);
    if (catFilter !== "all" && ach.category !== catFilter) return false;
    if (stateFilter === "unlocked" && !isUnlocked) return false;
    if (stateFilter === "locked" && isUnlocked) return false;
    if (search) {
      const hay = `${ach.title} ${ach.category} ${ach.number}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  grid.innerHTML = "";
  const frag = document.createDocumentFragment();
  filtered.slice(0, 120).forEach(ach => {
    const isUnlocked = Boolean(unlockedAchievements[ach.id]);
    const card = document.createElement("div");
    card.className = "ach-card secret-card " + (isUnlocked ? "unlocked" : "locked");
    card.innerHTML = `
      <div class="ach-card-top">
        <span class="ach-badge">${isUnlocked ? "🔓" : "🤫"} #${ach.number}</span>
        <span class="ach-cat">${ach.category}</span>
      </div>
      <div class="ach-title">${isUnlocked ? ach.title : "???"}</div>
      <div class="ach-desc">${isUnlocked ? "Discovered!" : ach.hint}</div>
    `;
    frag.appendChild(card);
  });
  grid.appendChild(frag);
}
