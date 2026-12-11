

const expressionBox = document.getElementById("expressionBox");
const evaluationBox = document.getElementById("evaluationBox");
const buttonGrid = document.getElementById("buttonGrid");
const diceContainer = document.getElementById("diceContainer");
const targetBox = document.getElementById("targetBox");
const dropdown = document.getElementById("gameDropdown");
const qu0xAnimation = document.getElementById("qu0xAnimation");

// ==================== GLOBAL STATE ====================
// Modes: 'daily' | 'reverse' | 'hard' | 'campaign' | 'timed' | 'golf'
let currentMode = "daily";
let diceRolledOnce = false;
let currentDate = new Date();
let currentDay = getDayIndex(currentDate);
let maxDay = getDayIndex(new Date());
let usedDice = [];
let diceValues = [];
let requiredDiceCount = 5;
let target = null;
let currentParLength = 9;
let activeConstraints = null;

// Daily Classic Storage
let lockedDays = JSON.parse(localStorage.getItem("lockedDays") || "{}");
let bestScores = JSON.parse(localStorage.getItem("bestScores") || "{}");
let juiceLevels = JSON.parse(localStorage.getItem("QjuiceLevels") || "{}");
let lastValidJuiceFill = 0;

// Daily Reverse Qu0x! Storage & State
let lockedReverseDays = JSON.parse(localStorage.getItem("qu0xLockedReverseDays") || "{}");
let reverseTokens = [];
let activeSlotIdx = -1;

// Daily Hard (Mutator) Storage
let lockedHardDays = JSON.parse(localStorage.getItem("qu0xLockedHardDays") || "{}");
let bestHardScores = JSON.parse(localStorage.getItem("qu0xBestHardScores") || "{}");

// Timed Mode State & Storage
let timedRecords = JSON.parse(localStorage.getItem("qu0xTimedRecords") || '{"5":null,"10":null,"25":null,"50":null,"survival":0}');
if (timedRecords.survival === undefined) timedRecords.survival = 0;
let timedActive = false;
let timedFormat = "5";
let timedSolvedCount = 0;
let timedStartTime = 0;
let timedPenaltyMs = 0;
let timedBonusMs = 0;
let timedInterval = null;

// Campaign Mode (1,000 Levels) State & Storage
const TOTAL_CAMPAIGN_LEVELS = 1000;
const LEVELS_PER_WORLD = 50;
let campaignStars = JSON.parse(localStorage.getItem("qu0xCampaignStars") || "{}");
let currentCampaignIdx = 0;
let browserWorldIdx = 0;

// ==================== GOLF MODE: 6 COURSES x 18 HOLES ====================
const golfCourses = [
  {
    id: "meadows",
    name: "🌿 Emerald Meadows",
    desc: "Classic parkland opener • Balanced targets & all operators unlocked.",
    seedBase: 10111,
    diceCount: 5,
    minTarget: 12,
    maxTarget: 95,
    blockedOps: []
  },
  {
    id: "links",
    name: "🌬️ Pebble Links",
    desc: "Coastal winds block Parentheses ( ) • Clean order-of-operations shots required!",
    seedBase: 20233,
    diceCount: 5,
    minTarget: 15,
    maxTarget: 110,
    blockedOps: ["(", ")"]
  },
  {
    id: "canyon",
    name: "🏜️ Red Rock Canyon",
    desc: "High-altitude desert • Big targets (80–220) reward smart ^ and ! power shots.",
    seedBase: 30347,
    diceCount: 5,
    minTarget: 80,
    maxTarget: 220,
    blockedOps: []
  },
  {
    id: "glacier",
    name: "❄️ Frostbite Ridge",
    desc: "Icy bunkers freeze Multiplication (*) • Use +, −, ÷, and ^ to stay under Par.",
    seedBase: 40459,
    diceCount: 5,
    minTarget: 12,
    maxTarget: 100,
    blockedOps: ["*"]
  },
  {
    id: "islands",
    name: "🏝️ Four-Die Atoll",
    desc: "Narrow island fairways • Only 4 dice per hole for ultra-clean par scores.",
    seedBase: 50581,
    diceCount: 4,
    minTarget: 8,
    maxTarget: 75,
    blockedOps: []
  },
  {
    id: "championship",
    name: "👑 Qu0x! National (Championship)",
    desc: "Tour finals • 6 dice, massive targets (90–280), and deep strategic routes.",
    seedBase: 60697,
    diceCount: 6,
    minTarget: 90,
    maxTarget: 280,
    blockedOps: []
  }
];

let golfStats = JSON.parse(localStorage.getItem("qu0xGolfStats") || '{"rounds":0,"underPar":0,"courseBests":{}}');
if (!golfStats.courseBests) golfStats.courseBests = {};
let activeGolfCourseIdx = 0;
let activeGolfHoleIdx = 0; // 0..17
let golfRoundStrokes = Array(18).fill(null);
let golfRoundPars = Array(18).fill(5);
let golfHolePar = 5;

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
  const start = new Date("2025-05-15T00:00:00");
  const diff = Math.floor((date - start) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

function getDateFromDayIndex(index) {
  const start = new Date("2025-05-15T00:00:00");
  const date = new Date(start.getTime() + index * 86400000);
  return date.toISOString().slice(0, 10);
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

// ==================== MUTATOR POOL ====================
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

// ==================== GOLF STROKE CALCULATOR ====================
function getOpStrokeCost(op) {
  if (op === "+" || op === "-") return 1;
  if (op === "*" || op === "/") return 2;
  if (op === "^" || op === "!" || op === "(" || op === ")") return 3;
  return 0;
}

function calculateGolfStrokes(expr) {
  const clean = expr.replace(/\s+/g, "");
  let strokes = 0;
  for (const ch of clean) {
    strokes += getOpStrokeCost(ch);
  }
  return strokes;
}

// ==================== GUARANTEED-SOLVABLE PUZZLE ENGINE ====================
function generateSolvablePuzzle(options = {}) {
  const {
    seed = null,
    diceCount = 5,
    minTarget = 1,
    maxTarget = 120,
    blockedOps = [],
    requiredOps = [],
    maxOps = {},
    allowFact = true,
    allowPow = true,
    optimizeForGolf = false
  } = options;

  const rand = seed !== null ? mulberry32(seed) : Math.random;
  const binaryOps = ["+", "-", "*", "/"].filter(op => !blockedOps.includes(op));
  if (allowPow && !blockedOps.includes("^")) binaryOps.push("^");
  const canUseFact = allowFact && !blockedOps.includes("!");
  const canUseParens = !blockedOps.includes("(") && !blockedOps.includes(")");

  function findReachableTargets(dice) {
    const targetMap = new Map();
    const attempts = 560;

    for (let a = 0; a < attempts; a++) {
      const pool = dice.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }

      function buildNode(nums) {
        if (nums.length === 1) {
          let val = nums[0];
          let str = String(val);
          if (canUseFact && (val === 3 || val === 4) && rand() < 0.22) {
            str = `${val}!`;
          }
          return str;
        }
        const split = 1 + Math.floor(rand() * (nums.length - 1));
        const leftStr = buildNode(nums.slice(0, split));
        const rightStr = buildNode(nums.slice(split));
        const op = binaryOps[Math.floor(rand() * binaryOps.length)];
        const raw = `${leftStr}${op}${rightStr}`;
        if (canUseParens && nums.length < dice.length && rand() < 0.48) {
          return `(${raw})`;
        }
        return raw;
      }

      const expr = buildNode(pool);

      if (requiredOps.some(req => !expr.includes(req))) continue;

      let violatesMax = false;
      for (const [op, limit] of Object.entries(maxOps)) {
        const count = expr.split(op).length - 1;
        if (count > limit) {
          violatesMax = true;
          break;
        }
      }
      if (violatesMax) continue;

      try {
        const res = evaluateExpressionSafe(expr);
        if (Number.isInteger(res) && res >= minTarget && res <= maxTarget) {
          const cleanLen = expr.replace(/\s+/g, "").length;
          const strokes = calculateGolfStrokes(expr);
          const prev = targetMap.get(res);
          if (!prev) {
            targetMap.set(res, { expr, parLength: cleanLen, golfPar: strokes });
          } else {
            if (optimizeForGolf ? strokes < prev.golfPar : cleanLen < prev.parLength) {
              targetMap.set(res, {
                expr,
                parLength: Math.min(prev.parLength, cleanLen),
                golfPar: Math.min(prev.golfPar, strokes)
              });
            }
          }
        }
      } catch (e) {}
    }
    return targetMap;
  }

  for (let rollAttempt = 0; rollAttempt < 28; rollAttempt++) {
    const rolledDice = Array.from({ length: diceCount }, () => Math.floor(rand() * 6) + 1);
    const targetMap = findReachableTargets(rolledDice);
    if (targetMap.size > 0) {
      const entries = Array.from(targetMap.entries());
      const [chosenTarget, info] = entries[Math.floor(rand() * entries.length)];
      return {
        dice: rolledDice,
        target: chosenTarget,
        sampleExpr: info.expr,
        parLength: info.parLength,
        golfPar: info.golfPar
      };
    }
  }

  return {
    dice: [2, 3, 4, 5, 6].slice(0, diceCount),
    target: 14,
    sampleExpr: "2+3+4+5",
    parLength: 9,
    golfPar: 4
  };
}

// ==================== DAILY REVERSE QU0X! GENERATOR ====================
function buildDailyReversePuzzle(day) {
  const seed = (day + 1) * 73939 + 53;
  const diceCount = day % 3 === 0 ? 5 : 4;
  const puzzle = generateSolvablePuzzle({
    seed,
    diceCount,
    minTarget: 12,
    maxTarget: 150,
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

// ==================== GOLF COURSE HOLE GENERATOR ====================
function getGolfHolePuzzle(courseIdx, holeIdx) {
  const course = golfCourses[courseIdx];
  const holeSeed = course.seedBase + (holeIdx + 1) * 1999;
  const puzzle = generateSolvablePuzzle({
    seed: holeSeed,
    diceCount: course.diceCount,
    minTarget: course.minTarget,
    maxTarget: course.maxTarget,
    blockedOps: course.blockedOps,
    optimizeForGolf: true
  });
  return {
    course,
    dice: puzzle.dice,
    target: puzzle.target,
    par: Math.max(course.diceCount - 1, puzzle.golfPar)
  };
}

function initGolfCourseRound(courseIdx) {
  activeGolfCourseIdx = courseIdx;
  activeGolfHoleIdx = 0;
  golfRoundStrokes = Array(18).fill(null);
  for (let h = 0; h < 18; h++) {
    golfRoundPars[h] = getGolfHolePuzzle(courseIdx, h).par;
  }
}

// ==================== PUZZLE LOADING BY MODE ====================
function generatePuzzle(day) {
  activeConstraints = null;
  requiredDiceCount = 5;
  currentParLength = 9;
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
  } else if (currentMode === "hard") {
    const hardSeed = (day + 1) * 104729 + 31337;
    const rand = mulberry32(hardSeed);
    const chosenMutator = mutatorPool[Math.floor(rand() * mutatorPool.length)];
    requiredDiceCount = chosenMutator.diceCount || 5;
    activeConstraints = {
      blockedOps: chosenMutator.blockedOps || [],
      requiredOps: chosenMutator.requiredOps || [],
      maxOps: chosenMutator.maxOps || {}
    };
    const puzzle = generateSolvablePuzzle({
      seed: hardSeed + 7,
      diceCount: requiredDiceCount,
      minTarget: chosenMutator.minTarget || 20,
      maxTarget: chosenMutator.maxTarget || 130,
      blockedOps: activeConstraints.blockedOps,
      requiredOps: activeConstraints.requiredOps,
      maxOps: activeConstraints.maxOps
    });
    diceValues = puzzle.dice;
    target = puzzle.target;
    currentParLength = puzzle.parLength;
    document.getElementById("hardRuleBadge").innerText = chosenMutator.label;
  } else if (currentMode === "timed") {
    const puzzle = generateSolvablePuzzle({ minTarget: 10, maxTarget: 110 });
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
    diceValues = puzzle.dice;
    target = puzzle.target;
    currentParLength = puzzle.parLength;
  } else if (currentMode === "golf") {
    const holeData = getGolfHolePuzzle(activeGolfCourseIdx, activeGolfHoleIdx);
    requiredDiceCount = holeData.course.diceCount;
    activeConstraints = {
      blockedOps: holeData.course.blockedOps || [],
      requiredOps: [],
      maxOps: {}
    };
    diceValues = holeData.dice;
    target = holeData.target;
    golfHolePar = holeData.par;
    golfRoundPars[activeGolfHoleIdx] = golfHolePar;
  }
}

// ==================== DICE RENDERING ====================
function isCurrentPuzzleLocked() {
  if (currentMode === "daily") return lockedDays[currentDay]?.score === 0;
  if (currentMode === "reverse") return lockedReverseDays[currentDay]?.score === 0;
  if (currentMode === "hard") return lockedHardDays[currentDay]?.score === 0;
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

  if ((currentMode === "daily" || currentMode === "hard") && !diceRolledOnce) {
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

// ==================== SLOT-BASED EXPRESSION RENDERING (REVERSE QU0X!) ====================
function isSlotMode() {
  return currentMode === "reverse";
}

function renderSlotExpressionBox() {
  expressionBox.innerHTML = "";

  reverseTokens.forEach((tok, idx) => {
    if (tok.type === "fixed") {
      const span = document.createElement("span");
      span.className = "fixed-token";
      span.innerText = tok.val;
      expressionBox.appendChild(span);
    } else {
      const slot = document.createElement("span");
      slot.className = "blank-slot";
      if (idx === activeSlotIdx) slot.classList.add("active-slot");
      if (tok.userVal !== null) {
        slot.classList.add("filled-slot");
        slot.innerText = tok.userVal;
      } else {
        slot.innerText = "🎲";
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

  if (currentMode === "reverse") {
    fillActiveSlot(diceValues[idx]);
    return;
  }

  if (!usedDice.includes(idx)) {
    usedDice.push(idx);
    dieElement.classList.add("faded");
    addToExpression(diceValues[idx].toString());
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
    expressionBox.innerText += char;
  }

  evaluateExpression();
  updateConstraintButtonStates();
}

// ==================== MATH FACTORIALS & SAFE EVALUATOR ====================
function quadrupleFactorial(n) {
  if (n < 0 || !Number.isInteger(n)) throw "Invalid quadruple factorial";
  if (n === 0 || n === 1) return 1;
  let product = 1;
  for (let i = n; i > 1; i -= 4) product *= i;
  return product;
}

function quintupleFactorial(n) {
  if (n < 0 || !Number.isInteger(n)) throw "Invalid quintuple factorial";
  if (n === 0 || n === 1) return 1;
  let product = 1;
  for (let i = n; i > 1; i -= 5) product *= i;
  return product;
}

function doubleFactorial(n) {
  if (n < 0 || !Number.isInteger(n)) throw "Invalid double factorial";
  if (n === 0 || n === 1) return 1;
  let product = 1;
  for (let i = n; i > 1; i -= 2) product *= i;
  return product;
}

function tripleFactorial(n) {
  if (n < 0 || !Number.isInteger(n)) throw "Invalid triple factorial";
  if (n === 0 || n === 1) return 1;
  let product = 1;
  for (let i = n; i > 1; i -= 3) product *= i;
  return product;
}

function factorial(n) {
  if (n < 0 || !Number.isInteger(n)) throw "Invalid factorial";
  if (n > 15) throw "Factorial overflow";
  return n <= 1 ? 1 : n * factorial(n - 1);
}

function evaluateExpressionSafe(expr) {
  expr = expr.replace(/\s+/g, '');
  const tokenPattern = /(\d+|\^|\+|\-|\*|\/|\(|\)|!{1,5})/g;
  const tokens = expr.match(tokenPattern);
  if (!tokens) throw "Invalid expression";
  if (tokens.some(t => /^\d{2,}$/.test(t))) throw "Cannot concatenate dice digits";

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
    let value = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = tokens[pos++];
      let right = parseFactor();
      if (op === '*') value *= right;
      else {
        if (right === 0) throw "Division by zero";
        value /= right;
      }
    }
    return value;
  }

  function parseFactor() {
    let value = parsePower();
    while (peek() === '^') {
      pos++;
      let exponent = parsePower();
      value = Math.pow(value, exponent);
    }
    return value;
  }

  function parsePower() {
    let value = parsePrimary();
    while (peek() && /^!{1,5}$/.test(peek())) {
      const factToken = tokens[pos++];
      const n = value;
      if (!Number.isInteger(n) || n < 0) throw "Invalid factorial argument";
      switch (factToken.length) {
        case 1: value = factorial(n); break;
        case 2: value = doubleFactorial(n); break;
        case 3: value = tripleFactorial(n); break;
        case 4: value = quadrupleFactorial(n); break;
        case 5: value = quintupleFactorial(n); break;
        default: throw "Unsupported factorial type";
      }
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
    document.getElementById("golfStrokeBadge").innerText = `Current: ${strokes} strokes`;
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
}

function handleClear() {
  if (isCurrentPuzzleLocked()) return;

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
  if (e.target.tagName === "SELECT" || e.target.tagName === "INPUT") return;
  if (isCurrentPuzzleLocked()) return;

  if (/^[1-6]$/.test(e.key)) {
    const digit = Number(e.key);
    const availableIdx = diceValues.findIndex((val, idx) => val === digit && !usedDice.includes(idx));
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

    // In Reverse mode, operators are locked in the formula; only Back/Clear are active
    if (currentMode === "reverse") {
      btn.disabled = !["Back", "Clear"].includes(op);
      return;
    }

    btn.disabled = false;

    if (currentMode === "golf" && op !== "Back" && op !== "Clear") {
      const cost = getOpStrokeCost(op);
      const tag = document.createElement("span");
      tag.className = "golf-cost-tag";
      tag.innerText = `+${cost}`;
      btn.appendChild(tag);
    }

    if (activeConstraints) {
      if (activeConstraints.blockedOps && activeConstraints.blockedOps.includes(op)) {
        btn.disabled = true;
        btn.classList.add("op-blocked");
        return;
      }
      if (activeConstraints.requiredOps && activeConstraints.requiredOps.includes(op)) {
        if (!expr.includes(op)) {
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
    }
  });
}

// ==================== SUBMIT LOGIC (ALL 6 MODES) ====================
function submit() {
  if (isCurrentPuzzleLocked()) return;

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

  if (activeConstraints && activeConstraints.requiredOps) {
    for (const req of activeConstraints.requiredOps) {
      if (!expressionBox.innerText.includes(req)) {
        alert(`Rule Violation: Your expression must include '${req}'!`);
        return;
      }
    }
  }

  const score = Math.abs(Number(result) - target);

  // ---- DAILY CLASSIC SUBMIT ----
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

  // ---- DAILY REVERSE QU0X! SUBMIT ----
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

  // ---- DAILY HARD (MUTATOR) SUBMIT ----
  if (currentMode === "hard") {
    if (!(currentDay in bestHardScores) || score < bestHardScores[currentDay]) {
      bestHardScores[currentDay] = score;
      localStorage.setItem("qu0xBestHardScores", JSON.stringify(bestHardScores));
    }
    if (score === 0) {
      lockedHardDays[currentDay] = { score, expression: expressionBox.innerText };
      localStorage.setItem("qu0xLockedHardDays", JSON.stringify(lockedHardDays));
      animateQu0x(currentDay + 9999);
      document.getElementById("shareBtn").classList.remove("hidden");
      populateDropdown();
    }
    renderGame(currentDay);
    return;
  }

  if (score !== 0) {
    alert(`Close! Off by ${score}. Keep tweaking to hit ${target}!`);
    return;
  }

  // ---- TIMED MODE SUBMIT ----
  if (currentMode === "timed") {
    timedSolvedCount++;
    if (timedFormat === "survival") {
      timedBonusMs += 5000;
      document.getElementById("timedProgress").innerText = `${timedSolvedCount} Qu0x!s (+5s!)`;
      loadNextTimedBoard();
    } else {
      const goalNum = Number(timedFormat);
      document.getElementById("timedProgress").innerText = `${timedSolvedCount} / ${goalNum}`;
      if (timedSolvedCount >= goalNum) finishTimedRun();
      else loadNextTimedBoard();
    }
    return;
  }

  // ---- CAMPAIGN MODE SUBMIT ----
  if (currentMode === "campaign") {
    const cleanExprLen = expressionBox.innerText.replace(/\s+/g, "").length;
    const hasParens = expressionBox.innerText.includes("(");
    let earnedStars = 1;
    if (cleanExprLen <= currentParLength + 2) earnedStars = 2;
    if (cleanExprLen <= currentParLength || !hasParens) earnedStars = 3;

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

  // ---- GOLF MODE (18-HOLE ROUND) SUBMIT ----
  if (currentMode === "golf") {
    const strokes = calculateGolfStrokes(expressionBox.innerText);
    const diff = strokes - golfHolePar;
    golfRoundStrokes[activeGolfHoleIdx] = strokes;

    if (diff < 0) {
      golfStats.underPar++;
      localStorage.setItem("qu0xGolfStats", JSON.stringify(golfStats));
    }

    let term = "Par!";
    if (diff <= -2) term = "🦅 EAGLE!";
    else if (diff === -1) term = "🐦 BIRDIE!";
    else if (diff === 1) term = "Bogey (+1)";
    else if (diff > 1) term = `+${diff} Over Par`;

    animateQu0x((activeGolfCourseIdx + 1) * 100 + activeGolfHoleIdx);
    renderGolfUI();

    if (activeGolfHoleIdx < 17) {
      setTimeout(() => {
        alert(`⛳ Hole ${activeGolfHoleIdx + 1}: ${term}
${strokes} strokes (Par ${golfHolePar}). Moving to Hole ${activeGolfHoleIdx + 2}!`);
        activeGolfHoleIdx++;
        renderGame(0);
      }, 500);
    } else {
      // Completed all 18 holes!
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
      renderGolfUI();

      const relText = roundRel === 0 ? "Even Par (E)" : (roundRel > 0 ? `+${roundRel}` : `${roundRel}`);
      setTimeout(() => {
        alert(
          `🏆 18-HOLE ROUND COMPLETE!
` +
          `Course: ${course.name}
` +
          `Final Score: ${totalStrokes} strokes (${relText} vs Par ${totalPar})` +
          (newBestFlag ? `
🌟 NEW COURSE RECORD!` : "")
        );
        initGolfCourseRound(activeGolfCourseIdx);
        renderGame(0);
      }, 600);
    }
  }
}

// ==================== TIMED MODE ENGINE ====================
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
  targetBox.innerText = `🎯 Target: ${target}`;
  updateConstraintButtonStates();
}

function startTimedRun() {
  if (timedInterval) clearInterval(timedInterval);
  timedFormat = document.getElementById("timedGoalSelect").value;
  timedSolvedCount = 0;
  timedPenaltyMs = 0;
  timedBonusMs = 0;
  timedStartTime = Date.now();
  timedActive = true;

  document.getElementById("startTimedBtn").innerText = "🔄 Restart";
  document.getElementById("skipTimedBtn").classList.remove("hidden");

  if (timedFormat === "survival") {
    document.getElementById("timedProgress").innerText = "0 Qu0x!s";
    timedInterval = setInterval(() => {
      const elapsed = Date.now() - timedStartTime;
      const remaining = 60000 + timedBonusMs - timedPenaltyMs - elapsed;
      document.getElementById("timedClock").innerText = formatTimeMs(remaining);
      if (remaining <= 0) finishSurvivalRun();
    }, 100);
  } else {
    document.getElementById("timedProgress").innerText = `0 / ${timedFormat}`;
    timedInterval = setInterval(() => {
      const elapsed = (Date.now() - timedStartTime) + timedPenaltyMs;
      document.getElementById("timedClock").innerText = formatTimeMs(elapsed);
    }, 100);
  }
}

function finishSurvivalRun() {
  clearInterval(timedInterval);
  timedInterval = null;
  timedActive = false;

  document.getElementById("timedClock").innerText = "00:00.0";
  document.getElementById("skipTimedBtn").classList.add("hidden");
  document.getElementById("startTimedBtn").innerText = "▶ Start";

  const prevBest = timedRecords.survival || 0;
  let isNew = false;
  if (timedSolvedCount > prevBest) {
    timedRecords.survival = timedSolvedCount;
    localStorage.setItem("qu0xTimedRecords", JSON.stringify(timedRecords));
    isNew = true;
  }
  updateTimedScoreboard();
  if (timedSolvedCount > 0) animateQu0x(timedSolvedCount * 91);

  setTimeout(() => {
    alert(`${isNew ? "🏆 NEW SURVIVAL RECORD! " : "⏱️ Time's Up! "}
You solved ${timedSolvedCount} Qu0x!s in 60s Survival!`);
  }, 150);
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
    alert(`${isNewRecord ? "🏆 NEW SPRINT RECORD! " : "🎉 Sprint Complete! "}
Solved ${timedFormat} Qu0x!s in ${formatTimeMs(finalMs)}`);
  }, 150);
}

function updateTimedScoreboard() {
  const fmt = document.getElementById("timedGoalSelect").value;
  if (fmt === "survival") {
    document.getElementById("timedBestRecord").innerText = `${timedRecords.survival || 0} Qu0x!s`;
  } else {
    const best = timedRecords[fmt];
    document.getElementById("timedBestRecord").innerText = best ? formatTimeMs(best) : "--:--.-";
  }

  ["5", "10", "25", "50"].forEach(k => {
    const el = document.getElementById(`rec${k}`);
    if (el) el.innerText = timedRecords[k] ? formatTimeMs(timedRecords[k]) : "N/A";
  });
  document.getElementById("recSurvival").innerText = `${timedRecords.survival || 0} Qu0x!s`;
}

document.getElementById("timedGoalSelect").addEventListener("change", () => {
  if (timedInterval) clearInterval(timedInterval);
  timedActive = false;
  timedSolvedCount = 0;
  timedPenaltyMs = 0;
  timedBonusMs = 0;
  const fmt = document.getElementById("timedGoalSelect").value;
  if (fmt === "survival") {
    document.getElementById("timedProgress").innerText = "0 Qu0x!s";
    document.getElementById("timedClock").innerText = "01:00.0";
  } else {
    document.getElementById("timedProgress").innerText = `0 / ${fmt}`;
    document.getElementById("timedClock").innerText = "00:00.0";
  }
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

// ==================== CAMPAIGN UI ====================
function getHighestUnlockedCampaignIdx() {
  for (let i = 0; i < TOTAL_CAMPAIGN_LEVELS; i++) {
    if (!campaignStars[i]) return i;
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
  document.getElementById("campaignParBadge").innerText = `⭐ Par: ≤ ${currentParLength} chars`;

  const clearedCount = Object.keys(campaignStars).length;
  const totalStars = getTotalCampaignStars();
  const thisStars = campaignStars[currentCampaignIdx] || 0;

  document.getElementById("campaignCompletion").innerText = `${clearedCount} / ${TOTAL_CAMPAIGN_LEVELS}`;
  document.getElementById("campaignTotalStars").innerText = `${totalStars} / ${TOTAL_CAMPAIGN_LEVELS * 3} ⭐`;
  document.getElementById("campaignCurrentStars").innerText =
    thisStars > 0 ? "⭐".repeat(thisStars) : "Unsolved";

  const maxUnlocked = getHighestUnlockedCampaignIdx();
  document.getElementById("prevLevelBtn").disabled = currentCampaignIdx === 0;
  document.getElementById("nextLevelBtn").disabled = currentCampaignIdx >= maxUnlocked;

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
    const unlocked = idx <= maxUnlocked;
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
  if (currentCampaignIdx < getHighestUnlockedCampaignIdx()) {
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

// ==================== GOLF 18-HOLE COURSE UI & SCORECARD ====================
function populateGolfCourseSelector() {
  const select = document.getElementById("golfCourseSelect");
  select.innerHTML = "";
  golfCourses.forEach((c, idx) => {
    const opt = document.createElement("option");
    opt.value = idx;
    const best = golfStats.courseBests[c.id];
    opt.text = best !== undefined ? `${c.name} (Best: ${best})` : c.name;
    select.appendChild(opt);
  });
  select.value = activeGolfCourseIdx;
}

function buildNineHoleTableHTML(startHole, endHole, label) {
  let headerRow = `<tr><th>Hole</th>`;
  let parRow = `<tr><td><strong>Par</strong></td>`;
  let scoreRow = `<tr><td><strong>Score</strong></td>`;

  let parSum = 0;
  let scoreSum = 0;
  let anyScored = false;

  for (let h = startHole; h <= endHole; h++) {
    const par = golfRoundPars[h];
    const st = golfRoundStrokes[h];
    parSum += par;
    if (st !== null) {
      scoreSum += st;
      anyScored = true;
    }

    const isCurrent = h === activeGolfHoleIdx;
    let cls = isCurrent ? "current-hole-cell" : "";
    if (st !== null) {
      const diff = st - par;
      if (diff <= -2) cls += " score-eagle";
      else if (diff === -1) cls += " score-birdie";
      else if (diff === 0) cls += " score-par";
      else cls += " score-bogey";
    }

    headerRow += `<th>${h + 1}</th>`;
    parRow += `<td>${par}</td>`;
    scoreRow += `<td class="${cls.trim()}">${st !== null ? st : "-"}</td>`;
  }

  headerRow += `<th>${label}</th></tr>`;
  parRow += `<td><strong>${parSum}</strong></td></tr>`;
  scoreRow += `<td><strong>${anyScored ? scoreSum : "-"}</strong></td></tr>`;

  return headerRow + parRow + scoreRow;
}

function renderGolfUI() {
  const course = golfCourses[activeGolfCourseIdx];
  document.getElementById("golfCourseDesc").innerText = course.desc;
  document.getElementById("golfHoleTitle").innerText = `⛳ Hole ${activeGolfHoleIdx + 1} / 18`;
  document.getElementById("golfParBadge").innerText = `Par: ${golfHolePar}`;
  document.getElementById("golfStrokeBadge").innerText = `Current: 0 strokes`;

  // Compute cumulative round score relative to par on completed holes
  let playedStrokes = 0;
  let playedPar = 0;
  for (let h = 0; h < 18; h++) {
    if (golfRoundStrokes[h] !== null) {
      playedStrokes += golfRoundStrokes[h];
      playedPar += golfRoundPars[h];
    }
  }
  const rel = playedStrokes - playedPar;
  const relStr = playedPar === 0 ? "E (0)" : (rel === 0 ? `E (${playedStrokes})` : (rel > 0 ? `+${rel} (${playedStrokes})` : `${rel} (${playedStrokes})`));
  document.getElementById("golfRoundScoreBadge").innerText = `Round: ${relStr}`;

  // Update 18-hole scorecard tables
  document.getElementById("golfFrontNineTable").innerHTML = buildNineHoleTableHTML(0, 8, "OUT");
  document.getElementById("golfBackNineTable").innerHTML = buildNineHoleTableHTML(9, 17, "IN");

  // Update Golf Scoreboard
  const courseBest = golfStats.courseBests[course.id];
  const totalCoursePar = golfRoundPars.reduce((a, b) => a + b, 0);
  if (courseBest !== undefined) {
    const bestRel = courseBest - totalCoursePar;
    const bestRelStr = bestRel === 0 ? "E" : (bestRel > 0 ? `+${bestRel}` : `${bestRel}`);
    document.getElementById("golfCourseBest").innerText = `${courseBest} (${bestRelStr} vs Par ${totalCoursePar})`;
  } else {
    document.getElementById("golfCourseBest").innerText = `Not Finished (Par ${totalCoursePar})`;
  }
  document.getElementById("golfRoundsCompleted").innerText = golfStats.rounds;
  document.getElementById("golfUnderParCount").innerText = golfStats.underPar;
  populateGolfCourseSelector();
}

document.getElementById("golfCourseSelect").addEventListener("change", (e) => {
  const newCourseIdx = Number(e.target.value);
  initGolfCourseRound(newCourseIdx);
  renderGame(0);
});

document.getElementById("toggleScorecardBtn").addEventListener("click", () => {
  document.getElementById("golfScorecardDrawer").classList.toggle("hidden");
});

document.getElementById("restartRoundBtn").addEventListener("click", () => {
  if (confirm("Restart this 18-hole round from Hole 1?")) {
    initGolfCourseRound(activeGolfCourseIdx);
    renderGame(0);
  }
});

// ==================== STATS & ACHIEVEMENTS MODAL ====================
function updateStatsModal() {
  const dailyCleared = Object.values(bestScores).filter(s => s === 0).length;
  const reverseCleared = Object.keys(lockedReverseDays).length;
  const hardCleared = Object.values(bestHardScores).filter(s => s === 0).length;
  const campCleared = Object.keys(campaignStars).length;
  const totalStars = getTotalCampaignStars();
  const survivalBest = timedRecords.survival || 0;
  const totalQu0x = dailyCleared + reverseCleared + hardCleared + campCleared;

  document.getElementById("statTotalQu0x").innerText = totalQu0x;
  document.getElementById("statDailySolved").innerText = dailyCleared;
  document.getElementById("statReverseSolved").innerText = reverseCleared;
  document.getElementById("statHardSolved").innerText = hardCleared;
  document.getElementById("statCampaignLvl").innerText = `${getHighestUnlockedCampaignIdx() + 1} / 1000`;
  document.getElementById("statGolfRounds").innerText = golfStats.rounds;
  document.getElementById("statGolfBirdies").innerText = golfStats.underPar;
  document.getElementById("statCampaignStars").innerText = `${totalStars} ⭐`;
  document.getElementById("statSurvivalBest").innerText = survivalBest;

  const achievements = [
    { title: "🎯 First Qu0x!", desc: "Solve any puzzle with a perfect 0 score.", unlocked: totalQu0x >= 1 },
    { title: "🔄 Reverse Engineer", desc: "Complete your first Daily Reverse Qu0x! puzzle.", unlocked: reverseCleared >= 1 },
    { title: "🔥 Hardcore Challenger", desc: "Beat your first Daily Hard Mutator puzzle.", unlocked: hardCleared >= 1 },
    { title: "⛳ Under Par!", desc: "Score a Birdie or Eagle in Golf Mode.", unlocked: golfStats.underPar >= 1 },
    { title: "🏌️ Tour Pro", desc: "Complete a full 18-hole round of Qu0x! Golf.", unlocked: golfStats.rounds >= 1 },
    { title: "⏱️ Speed Demon", desc: "Complete any Timed Sprint milestone.", unlocked: Boolean(timedRecords["5"] || timedRecords["10"] || timedRecords["25"] || timedRecords["50"]) },
    { title: "⚡ Survivalist", desc: "Score 5+ Qu0x!s in a 60s Survival blitz.", unlocked: survivalBest >= 5 },
    { title: "👑 Centurion", desc: "Clear 100 Campaign levels.", unlocked: campCleared >= 100 },
    { title: "🏆 Grandmaster of 1,000", desc: "Conquer all 1,000 Campaign levels.", unlocked: campCleared >= 1000 }
  ];

  const list = document.getElementById("achievementsList");
  list.innerHTML = "";
  achievements.forEach(a => {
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
  if (confirm("Are you sure you want to wipe ALL saved scores, stars, and records?")) {
    localStorage.clear();
    location.reload();
  }
};

// ==================== CELEBRATIONS ====================
function animateQu0x(seedVal) {
  const rand = mulberry32(seedVal + 1);
  const emoji1 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];
  const emoji2 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];

  qu0xAnimation.innerHTML = `
    <span class="emoji">${emoji1}</span>
    <span style="font-weight:900; letter-spacing:2px;">Qu0x!</span>
    <span class="emoji">${emoji2}</span>
  `;
  qu0xAnimation.classList.remove("hidden");

  if (typeof confetti === "function") {
    confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
  }

  setTimeout(() => {
    if (!isCurrentPuzzleLocked()) {
      qu0xAnimation.classList.add("hidden");
    }
  }, 2500);
}

function showQu0xBanner(seedVal) {
  const rand = mulberry32(seedVal + 1);
  const emoji1 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];
  const emoji2 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];
  qu0xAnimation.innerHTML = `${emoji1} <span style="font-weight:900;">Qu0x!</span> ${emoji2}`;
  qu0xAnimation.classList.remove("hidden");
}

// ==================== MASTER GAME RENDERER ====================
function renderGame(day) {
  currentDay = day;
  generatePuzzle(day);

  const locked = isCurrentPuzzleLocked();
  if (locked && currentMode === "reverse" && lockedReverseDays[day]?.tokens) {
    reverseTokens = JSON.parse(JSON.stringify(lockedReverseDays[day].tokens));
    activeSlotIdx = -1;
  }

  renderDice();

  if (isSlotMode()) {
    renderSlotExpressionBox();
    evaluateExpression();
  } else if (locked) {
    const savedExpr = currentMode === "daily"
      ? lockedDays[day]?.expression
      : lockedHardDays[day]?.expression;
    expressionBox.innerText = savedExpr || "";
    evaluateExpression();
  } else {
    expressionBox.innerText = "";
    evaluationBox.innerText = "?";
  }

  targetBox.innerText = `🎯 Target: ${target}`;

  // Update Daily Classic Scoreboard
  document.getElementById("dailyBestScore").innerText =
    bestScores[day] !== undefined ? `${bestScores[day]}` : "N/A";
  const dailyDone = Object.values(bestScores).filter(s => s === 0).length;
  document.getElementById("completionRatio").innerText = `${dailyDone}/${maxDay + 1}`;

  // Update Daily Reverse Scoreboard
  const reverseDoneCount = Object.keys(lockedReverseDays).length;
  document.getElementById("reverseStatusText").innerText = lockedReverseDays[day] ? "⭐ Solved" : "Unsolved";
  document.getElementById("reverseCompletionRatio").innerText = `${reverseDoneCount}/${maxDay + 1}`;

  // Update Daily Hard Scoreboard
  document.getElementById("hardBestScore").innerText =
    bestHardScores[day] !== undefined ? `${bestHardScores[day]}` : "N/A";
  const hardDone = Object.values(bestHardScores).filter(s => s === 0).length;
  document.getElementById("hardCompletionRatio").innerText = `${hardDone}/${maxDay + 1}`;

  expressionBox.style.pointerEvents = locked ? "none" : "auto";

  if (locked) {
    const seedOffset = currentMode === "hard" ? 9999 : (currentMode === "reverse" ? 4444 : 0);
    showQu0xBanner(day + seedOffset);
    document.getElementById("shareBtn").classList.remove("hidden");
  } else {
    qu0xAnimation.classList.add("hidden");
    document.getElementById("shareBtn").classList.add("hidden");
  }

  if (currentMode === "campaign") renderCampaignUI();
  if (currentMode === "timed") updateTimedScoreboard();
  if (currentMode === "golf") renderGolfUI();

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

  document.querySelectorAll(".mode-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.mode === newMode);
  });

  const isDayMode = newMode === "daily" || newMode === "reverse" || newMode === "hard";
  document.getElementById("dayNavPanel").classList.toggle("hidden", !isDayMode);
  document.getElementById("hardRuleRow").classList.toggle("hidden", newMode !== "hard");
  document.getElementById("reverseHintRow").classList.toggle("hidden", newMode !== "reverse");

  const titles = {
    daily: "📅 Daily Classic Puzzle",
    reverse: "🔄 Daily Reverse Qu0x!",
    hard: "🔥 Daily Hard Mutator"
  };
  if (titles[newMode]) {
    document.getElementById("modeBannerTitle").innerText = titles[newMode];
  }

  document.getElementById("timedPanel").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("campaignPanel").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("golfPanel").classList.toggle("hidden", newMode !== "golf");

  document.getElementById("dailyScoreboard").classList.toggle("hidden", newMode !== "daily");
  document.getElementById("reverseScoreboard").classList.toggle("hidden", newMode !== "reverse");
  document.getElementById("hardScoreboard").classList.toggle("hidden", newMode !== "hard");
  document.getElementById("timedScoreboard").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("campaignScoreboard").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("golfScoreboard").classList.toggle("hidden", newMode !== "golf");

  if (isDayMode) populateDropdown();

  if (newMode === "campaign") {
    currentCampaignIdx = getHighestUnlockedCampaignIdx();
    browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
  }

  if (newMode === "timed") {
    const fmt = document.getElementById("timedGoalSelect").value;
    document.getElementById("timedProgress").innerText = fmt === "survival" ? "0 Qu0x!s" : `0 / ${fmt}`;
    document.getElementById("timedClock").innerText = fmt === "survival" ? "01:00.0" : "00:00.0";
    document.getElementById("startTimedBtn").innerText = "▶ Start";
    document.getElementById("skipTimedBtn").classList.add("hidden");
  }

  renderGame(currentDay);
}

document.querySelectorAll(".mode-tab").forEach(tab => {
  tab.addEventListener("click", () => switchMode(tab.dataset.mode));
});

// ==================== DAILY SUITE NAVIGATION & SHARE ====================
document.getElementById("prevDay").onclick = () => {
  if (currentDay > 0) {
    currentDay--;
    renderGame(currentDay);
    populateDropdown();
  }
};

document.getElementById("nextDay").onclick = () => {
  if (currentDay < maxDay) {
    currentDay++;
    renderGame(currentDay);
    populateDropdown();
  }
};

function populateDropdown() {
  dropdown.innerHTML = "";
  for (let i = 0; i <= maxDay; i++) {
    const option = document.createElement("option");
    option.value = i;
    let isSolved = false;
    let icon = "⭐ ";
    if (currentMode === "hard") {
      isSolved = lockedHardDays[i] && lockedHardDays[i].score === 0;
      icon = "🔥 ";
    } else if (currentMode === "reverse") {
      isSolved = lockedReverseDays[i] && lockedReverseDays[i].score === 0;
      icon = "🔄 ";
    } else {
      isSolved = lockedDays[i] && lockedDays[i].score === 0;
    }
    const prefix = isSolved ? icon : "";
    option.text = `${prefix}Game #${i + 1} (${getDateFromDayIndex(i)})`;
    dropdown.appendChild(option);
  }
  dropdown.value = currentDay;
}

dropdown.addEventListener("change", (e) => {
  const selectedDay = Number(e.target.value);
  if (selectedDay >= 0 && selectedDay <= maxDay) {
    renderGame(selectedDay);
  }
});

document.getElementById("shareBtn").addEventListener("click", () => {
  const gameNumber = currentDay + 1;
  const rawExpr = isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText;
  const shareableExpr = expressionToShareable(rawExpr);
  const tag = currentMode === "hard" ? " 🔥 HARD" : (currentMode === "reverse" ? " 🔄 REVERSE" : "");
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
initGolfCourseRound(0);
buildButtons();
populateWorldSelector();
populateGolfCourseSelector();
populateDropdown();
renderGame(currentDay);
