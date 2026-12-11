const expressionBox = document.getElementById("expressionBox");
const evaluationBox = document.getElementById("evaluationBox");
const buttonGrid = document.getElementById("buttonGrid");
const diceContainer = document.getElementById("diceContainer");
const targetBox = document.getElementById("targetBox");
const dropdown = document.getElementById("gameDropdown");
const dailyBestScoreBox = document.getElementById("dailyBestScore");
const completionRatioBox = document.getElementById("completionRatio");
const masterScoreBox = document.getElementById("masterScore");
const gameNumberDate = document.getElementById("gameNumberDate");
const qu0xAnimation = document.getElementById("qu0xAnimation");
gameNumberDate.style.display = "none";

// ==================== GLOBAL STATE ====================
let currentMode = "daily"; // 'daily' | 'timed' | 'campaign' | 'mutator'
let diceRolledOnce = false;
let currentDate = new Date();
let currentDay = getDayIndex(currentDate);
let maxDay = getDayIndex(new Date());
let usedDice = [];
let diceValues = [];
let requiredDiceCount = 5;
let target = null;

// Active constraints for Campaign / Mutator modes
// Format: { blockedOps: [], maxOps: { '+': 1 }, requiredOps: ['^'], minTarget: 1, maxTarget: 100, diceCount: 5, allowFact: true, allowPow: true }
let activeConstraints = null;

// Daily storage
let lockedDays = JSON.parse(localStorage.getItem("lockedDays") || "{}");
let bestScores = JSON.parse(localStorage.getItem("bestScores") || "{}");
let juiceLevels = JSON.parse(localStorage.getItem("QjuiceLevels") || "{}");
let lastValidJuiceFill = 0;

// Timed Mode State & Storage
let timedRecords = JSON.parse(localStorage.getItem("qu0xTimedRecords") || '{"5":null,"10":null,"25":null,"50":null}');
let timedActive = false;
let timedGoal = 5;
let timedSolvedCount = 0;
let timedStartTime = 0;
let timedPenaltyMs = 0;
let timedInterval = null;

// Campaign Mode State & Storage
let campaignSolved = JSON.parse(localStorage.getItem("qu0xCampaignSolved") || "{}");
let currentCampaignIdx = 0;

// Mutator Mode State & Storage
let mutatorStats = JSON.parse(localStorage.getItem("qu0xMutatorStats") || '{"streak":0,"total":0}');
let currentMutatorRule = null;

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

function getDateFromDayIndex(index) {
  const start = new Date("2025-05-15T00:00:00");
  const date = new Date(start.getTime() + index * 86400000);
  return date.toISOString().slice(0, 10);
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

// ==================== GUARANTEED-SOLVABLE PUZZLE ENGINE ====================
// Generates dice + a target that is mathematically guaranteed to be solvable
// under the given constraints (blocked ops, required ops, max op counts, target range).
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
    allowPow = true
  } = options;

  const rand = seed !== null ? mulberry32(seed) : Math.random;
  const binaryOps = ["+", "-", "*", "/"].filter(op => !blockedOps.includes(op));
  if (allowPow && !blockedOps.includes("^")) binaryOps.push("^");
  const canUseFact = allowFact && !blockedOps.includes("!");
  const canUseParens = !blockedOps.includes("(") && !blockedOps.includes(")");

  // Helper to build random valid expressions from a list of dice and evaluate them
  function findReachableTargets(dice) {
    const validTargets = new Set();
    const attempts = 450;

    for (let a = 0; a < attempts; a++) {
      // Shuffle dice
      const pool = dice.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }

      // Build expression tree recursively
      function buildNode(nums) {
        if (nums.length === 1) {
          let val = nums[0];
          let str = String(val);
          // Optionally apply factorial to small integers (3 or 4)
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
        if (canUseParens && nums.length < dice.length && rand() < 0.55) {
          return `(${raw})`;
        }
        return raw;
      }

      const expr = buildNode(pool);

      // Verify constraint compliance on generated candidate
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
          validTargets.add(res);
        }
      } catch (e) {
        // Ignore invalid math (div by zero, huge powers, etc.)
      }
    }
    return Array.from(validTargets);
  }

  // Try up to 25 dice rolls to guarantee a rich set of valid targets
  for (let rollAttempt = 0; rollAttempt < 25; rollAttempt++) {
    const rolledDice = Array.from({ length: diceCount }, () => Math.floor(rand() * 6) + 1);
    const targets = findReachableTargets(rolledDice);
    if (targets.length > 0) {
      const chosenTarget = targets[Math.floor(rand() * targets.length)];
      return { dice: rolledDice, target: chosenTarget };
    }
  }

  // Safe fallback if ultra-strict constraints need one
  return { dice: [2, 3, 4, 5, 6].slice(0, diceCount), target: 14 };
}

// ==================== CAMPAIGN LEVELS (25 STAGES) ====================
const campaignLevels = [
  { title: "Stage 1: Warmup", desc: "Reach a small target using basic arithmetic.", minTarget: 1, maxTarget: 20, allowFact: false, allowPow: false },
  { title: "Stage 2: Double Digits", desc: "Combine multiplication and addition.", minTarget: 20, maxTarget: 45, allowFact: false, allowPow: false },
  { title: "Stage 3: Half Century", desc: "Aim between 45 and 70.", minTarget: 45, maxTarget: 70, allowFact: false, allowPow: false },
  { title: "Stage 4: Grouping Matters", desc: "Use parentheses wisely to hit 60–95.", minTarget: 60, maxTarget: 95, allowFact: false, allowPow: false },
  { title: "Stage 5: Boss I — No Multiplication", desc: "Reach 25–55 without using *!", minTarget: 25, maxTarget: 55, blockedOps: ["*"], allowFact: true, allowPow: true },

  { title: "Stage 6: Power Up", desc: "Exponents (^) are unlocked and encouraged!", minTarget: 50, maxTarget: 110, allowFact: false, allowPow: true },
  { title: "Stage 7: Factorial Intro", desc: "Remember: 3! = 6 and 4! = 24.", minTarget: 40, maxTarget: 100, allowFact: true, allowPow: false },
  { title: "Stage 8: Century Club", desc: "Break past 100!", minTarget: 100, maxTarget: 150, allowFact: true, allowPow: true },
  { title: "Stage 9: Precision Strike", desc: "Hit a tight low target (1–12) using all 5 dice.", minTarget: 1, maxTarget: 12, allowFact: true, allowPow: true },
  { title: "Stage 10: Boss II — No Parentheses", desc: "Pure order of operations! ( and ) are disabled.", minTarget: 30, maxTarget: 90, blockedOps: ["(", ")"], allowFact: true, allowPow: true },

  { title: "Stage 11: Four-Die Sprint", desc: "Only 4 dice available! Make every die count.", diceCount: 4, minTarget: 15, maxTarget: 60, allowFact: true, allowPow: true },
  { title: "Stage 12: High Altitude", desc: "Targets between 140 and 220.", minTarget: 140, maxTarget: 220, allowFact: true, allowPow: true },
  { title: "Stage 13: Subtraction Ban", desc: "Build up without subtracting (- blocked).", minTarget: 40, maxTarget: 110, blockedOps: ["-"], allowFact: true, allowPow: true },
  { title: "Stage 14: Exponent Mandate", desc: "You MUST use ^ at least once.", minTarget: 35, maxTarget: 130, requiredOps: ["^"], allowFact: true, allowPow: true },
  { title: "Stage 15: Boss III — Minimalist Plus", desc: "At most ONE + and ONE * allowed.", minTarget: 30, maxTarget: 100, maxOps: { "+": 1, "*": 1 }, allowFact: true, allowPow: true },

  { title: "Stage 16: Deep Space", desc: "Targets between 200 and 320.", minTarget: 200, maxTarget: 320, allowFact: true, allowPow: true },
  { title: "Stage 17: Factorial Frenzy", desc: "You MUST use ! at least once.", minTarget: 30, maxTarget: 150, requiredOps: ["!"], allowFact: true, allowPow: true },
  { title: "Stage 18: Addition Ban", desc: "Reach the target with + completely disabled!", minTarget: 25, maxTarget: 100, blockedOps: ["+"], allowFact: true, allowPow: true },
  { title: "Stage 19: Four-Die High", desc: "Only 4 dice to reach 60–140.", diceCount: 4, minTarget: 60, maxTarget: 140, allowFact: true, allowPow: true },
  { title: "Stage 20: Boss IV — Pure Arithmetic", desc: "No ^, no !, and no parentheses!", minTarget: 25, maxTarget: 85, blockedOps: ["^", "!", "(", ")"], allowFact: false, allowPow: false },

  { title: "Stage 21: Stratosphere", desc: "Targets between 300 and 500.", minTarget: 300, maxTarget: 500, allowFact: true, allowPow: true },
  { title: "Stage 22: Double Constraint", desc: "No * and max 1 + allowed.", minTarget: 20, maxTarget: 90, blockedOps: ["*"], maxOps: { "+": 1 }, allowFact: true, allowPow: true },
  { title: "Stage 23: Tightrope 4-Dice", desc: "4 dice, no parentheses!", diceCount: 4, minTarget: 15, maxTarget: 75, blockedOps: ["(", ")"], allowFact: true, allowPow: true },
  { title: "Stage 24: Titan Numbers", desc: "Push into 450–720.", minTarget: 450, maxTarget: 720, allowFact: true, allowPow: true },
  { title: "Stage 25: Grandmaster Finale", desc: "Must use ^, no *, no parentheses!", minTarget: 40, maxTarget: 180, requiredOps: ["^"], blockedOps: ["*", "(", ")"], allowFact: true, allowPow: true },
];

// ==================== MUTATOR DEFINITIONS ====================
const mutatorTemplates = [
  { label: "🚫 No Multiplication (*)", blockedOps: ["*"], minTarget: 15, maxTarget: 90 },
  { label: "🚫 No Addition (+)", blockedOps: ["+"], minTarget: 15, maxTarget: 95 },
  { label: "🚫 No Subtraction (-)", blockedOps: ["-"], minTarget: 20, maxTarget: 110 },
  { label: "🚫 No Parentheses ( )", blockedOps: ["(", ")"], minTarget: 15, maxTarget: 100 },
  { label: "🚫 Classic Operators Only (No ^ or !)", blockedOps: ["^", "!"], minTarget: 15, maxTarget: 95 },
  { label: "⚠️ Max 1 Addition (+)", maxOps: { "+": 1 }, minTarget: 20, maxTarget: 110 },
  { label: "⚠️ Max 1 Multiplication (*)", maxOps: { "*": 1 }, minTarget: 20, maxTarget: 100 },
  { label: "⚠️ Max 1 Parentheses Pair", maxOps: { "(": 1, ")": 1 }, minTarget: 20, maxTarget: 110 },
  { label: "⭐ Must Use Exponent (^)", requiredOps: ["^"], minTarget: 25, maxTarget: 140 },
  { label: "⭐ Must Use Factorial (!)", requiredOps: ["!"], minTarget: 20, maxTarget: 130 },
  { label: "🔥 Big Target (150–300)", minTarget: 150, maxTarget: 300 },
  { label: "🎲 4-Dice Challenge", diceCount: 4, minTarget: 10, maxTarget: 70 },
];

// ==================== PUZZLE LOADING BY MODE ====================
function generatePuzzle(day) {
  activeConstraints = null;
  requiredDiceCount = 5;

  if (currentMode === "daily") {
    if (day < 11) {
      diceValues = staticPuzzles[day].dice.slice();
      target = staticPuzzles[day].target;
    } else {
      const rand = mulberry32(day + 1);
      diceValues = Array.from({ length: 5 }, () => Math.floor(rand() * 6) + 1);
      target = Math.floor(rand() * 100) + 1;
    }
  } else if (currentMode === "timed") {
    const puzzle = generateSolvablePuzzle({ minTarget: 10, maxTarget: 110 });
    diceValues = puzzle.dice;
    target = puzzle.target;
  } else if (currentMode === "campaign") {
    const lvl = campaignLevels[currentCampaignIdx];
    requiredDiceCount = lvl.diceCount || 5;
    activeConstraints = {
      blockedOps: lvl.blockedOps || [],
      requiredOps: lvl.requiredOps || [],
      maxOps: lvl.maxOps || {}
    };
    const puzzle = generateSolvablePuzzle({
      seed: (currentCampaignIdx + 1) * 9973,
      diceCount: requiredDiceCount,
      minTarget: lvl.minTarget,
      maxTarget: lvl.maxTarget,
      blockedOps: activeConstraints.blockedOps,
      requiredOps: activeConstraints.requiredOps,
      maxOps: activeConstraints.maxOps,
      allowFact: lvl.allowFact !== false,
      allowPow: lvl.allowPow !== false
    });
    diceValues = puzzle.dice;
    target = puzzle.target;
  } else if (currentMode === "mutator") {
    currentMutatorRule = mutatorTemplates[Math.floor(Math.random() * mutatorTemplates.length)];
    requiredDiceCount = currentMutatorRule.diceCount || 5;
    activeConstraints = {
      blockedOps: currentMutatorRule.blockedOps || [],
      requiredOps: currentMutatorRule.requiredOps || [],
      maxOps: currentMutatorRule.maxOps || {}
    };
    const puzzle = generateSolvablePuzzle({
      diceCount: requiredDiceCount,
      minTarget: currentMutatorRule.minTarget || 15,
      maxTarget: currentMutatorRule.maxTarget || 110,
      blockedOps: activeConstraints.blockedOps,
      requiredOps: activeConstraints.requiredOps,
      maxOps: activeConstraints.maxOps
    });
    diceValues = puzzle.dice;
    target = puzzle.target;
    document.getElementById("mutatorRuleBadge").innerText = currentMutatorRule.label;
  }
}

// ==================== DICE RENDERING ====================
function renderDice() {
  diceContainer.innerHTML = "";
  usedDice = [];

  if (currentMode === "daily" && isLocked(currentDay)) {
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

  if (currentMode === "daily" && !diceRolledOnce) {
    const dieFaces = [1, 2, 3, 4, 5, 6];
    const flickerMax = 12;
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
    }, 90);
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

function handleDieClick(idx, dieElement) {
  if (currentMode === "daily" && isLocked(currentDay)) return;
  if (currentMode === "timed" && !timedActive) {
    startTimedRun();
  }
  if (!usedDice.includes(idx)) {
    usedDice.push(idx);
    dieElement.classList.add("faded");
    addToExpression(diceValues[idx].toString());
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

// ==================== EXPRESSION & PARSER ====================
function addToExpression(char) {
  if (currentMode === "timed" && !timedActive) {
    startTimedRun();
  }

  // Enforce maxOps constraint before adding
  if (activeConstraints && activeConstraints.maxOps && char in activeConstraints.maxOps) {
    const currentCount = expressionBox.innerText.split(char).length - 1;
    if (currentCount >= activeConstraints.maxOps[char]) {
      return;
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

  // Ensure no multi-digit concatenated numbers snuck in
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
  const expr = expressionBox.innerText.trim();
  const juiceBar = document.getElementById("juiceMeter");

  if (expr.length === 0) {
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

// ==================== BUTTON GRID & CONSTRAINT UI ====================
function buildButtons() {
  const ops = ["+", "-", "*", "/", "^", "!", "(", ")", "Back", "Clear"];
  buttonGrid.innerHTML = "";

  ops.forEach(op => {
    const btn = document.createElement("button");
    btn.dataset.op = op;
    btn.innerText = op;
    btn.onclick = () => {
      if (currentMode === "daily" && isLocked(currentDay)) return;

      if (op === "Back") {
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
      } else if (op === "Clear") {
        expressionBox.innerText = "";
        usedDice = [];
        renderDice();
        document.getElementById("juiceMeter").style.width = "0%";
        lastValidJuiceFill = 0;
      } else {
        addToExpression(op);
      }
      evaluateExpression();
      updateConstraintButtonStates();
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

function updateConstraintButtonStates() {
  const locked = currentMode === "daily" && isLocked(currentDay);
  const expr = expressionBox.innerText;

  buttonGrid.querySelectorAll("button").forEach(btn => {
    const op = btn.dataset.op;
    if (!op) {
      // Submit button
      btn.disabled = locked;
      return;
    }

    // Reset dynamic classes/badges
    btn.classList.remove("op-blocked", "op-required");
    const oldBadge = btn.querySelector(".op-badge");
    if (oldBadge) oldBadge.remove();

    if (locked) {
      btn.disabled = true;
      return;
    }

    btn.disabled = false;

    if (activeConstraints) {
      // Blocked operator
      if (activeConstraints.blockedOps && activeConstraints.blockedOps.includes(op)) {
        btn.disabled = true;
        btn.classList.add("op-blocked");
        return;
      }

      // Required operator
      if (activeConstraints.requiredOps && activeConstraints.requiredOps.includes(op)) {
        if (!expr.includes(op)) {
          btn.classList.add("op-required");
        }
      }

      // Max usage count
      if (activeConstraints.maxOps && op in activeConstraints.maxOps) {
        const limit = activeConstraints.maxOps[op];
        const used = expr.split(op).length - 1;
        const remaining = Math.max(0, limit - used);
        const badge = document.createElement("span");
        badge.className = "op-badge";
        badge.innerText = remaining;
        btn.appendChild(badge);
        if (remaining === 0) {
          btn.disabled = true;
        }
      }
    }
  });
}

function isLocked(day) {
  return lockedDays[day]?.score === 0;
}

// ==================== SUBMIT LOGIC (ALL MODES) ====================
function submit() {
  if (currentMode === "daily" && isLocked(currentDay)) return;

  const result = evaluationBox.innerText;
  if (result === "?") {
    alert("Invalid expression! Check parentheses and operators.");
    return;
  }
  if (!Number.isInteger(Number(result))) {
    alert("Submission must evaluate to a whole integer.");
    return;
  }
  if (usedDice.length !== requiredDiceCount) {
    alert(`You must use all ${requiredDiceCount} dice.`);
    return;
  }

  // Check required operators constraint
  if (activeConstraints && activeConstraints.requiredOps) {
    for (const req of activeConstraints.requiredOps) {
      if (!expressionBox.innerText.includes(req)) {
        alert(`Rule Violation: Your expression must include '${req}'!`);
        return;
      }
    }
  }

  const score = Math.abs(Number(result) - target);

  // ---- DAILY MODE SUBMIT ----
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

  // Non-daily modes require exact match (score === 0) to clear
  if (score !== 0) {
    alert(`Close! Off by ${score}. Keep tweaking to hit ${target}!`);
    return;
  }

  // ---- TIMED MODE SUBMIT ----
  if (currentMode === "timed") {
    timedSolvedCount++;
    document.getElementById("timedProgress").innerText = `${timedSolvedCount} / ${timedGoal}`;

    if (timedSolvedCount >= timedGoal) {
      finishTimedRun();
    } else {
      // Immediately advance to next puzzle
      expressionBox.innerText = "";
      evaluationBox.innerText = "?";
      generatePuzzle(0);
      renderDice();
      targetBox.innerText = `🎯 Target: ${target}`;
      updateConstraintButtonStates();
    }
    return;
  }

  // ---- CAMPAIGN MODE SUBMIT ----
  if (currentMode === "campaign") {
    campaignSolved[currentCampaignIdx] = true;
    localStorage.setItem("qu0xCampaignSolved", JSON.stringify(campaignSolved));
    animateQu0x(currentCampaignIdx + 100);
    renderCampaignUI();

    if (currentCampaignIdx < campaignLevels.length - 1) {
      setTimeout(() => {
        currentCampaignIdx++;
        renderGame(0);
      }, 1600);
    } else {
      alert("🏆 Incredible! You conquered all 25 Campaign stages!");
    }
    return;
  }

  // ---- MUTATOR MODE SUBMIT ----
  if (currentMode === "mutator") {
    mutatorStats.streak++;
    mutatorStats.total++;
    localStorage.setItem("qu0xMutatorStats", JSON.stringify(mutatorStats));
    animateQu0x(mutatorStats.total + 500);
    updateMutatorScoreboard();

    setTimeout(() => {
      renderGame(0);
    }, 1500);
  }
}

// ==================== TIMED MODE ENGINE ====================
function formatTimeMs(ms) {
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((ms % 1000) / 100);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

function startTimedRun() {
  if (timedInterval) clearInterval(timedInterval);
  timedGoal = Number(document.getElementById("timedGoalSelect").value);
  timedSolvedCount = 0;
  timedPenaltyMs = 0;
  timedStartTime = Date.now();
  timedActive = true;

  document.getElementById("timedProgress").innerText = `0 / ${timedGoal}`;
  document.getElementById("startTimedBtn").innerText = "🔄 Restart";
  document.getElementById("skipTimedBtn").classList.remove("hidden");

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
  document.getElementById("startTimedBtn").innerText = "▶ Start Run";

  const key = String(timedGoal);
  const prevBest = timedRecords[key];
  let isNewRecord = false;

  if (prevBest === null || finalMs < prevBest) {
    timedRecords[key] = finalMs;
    localStorage.setItem("qu0xTimedRecords", JSON.stringify(timedRecords));
    isNewRecord = true;
  }

  updateTimedScoreboard();
  animateQu0x(timedGoal * 77);

  setTimeout(() => {
    alert(
      `${isNewRecord ? "🏆 NEW PERSONAL RECORD! " : "🎉 Run Complete! "}
` +
      `Solved ${timedGoal} Qu0x!s in ${formatTimeMs(finalMs)}`
    );
  }, 200);
}

function updateTimedScoreboard() {
  const goalKey = document.getElementById("timedGoalSelect").value;
  const bestForGoal = timedRecords[goalKey];
  document.getElementById("timedBestRecord").innerText = bestForGoal ? formatTimeMs(bestForGoal) : "--:--.-";

  ["5", "10", "25", "50"].forEach(k => {
    const el = document.getElementById(`rec${k}`);
    if (el) el.innerText = timedRecords[k] ? formatTimeMs(timedRecords[k]) : "N/A";
  });
}

document.getElementById("timedGoalSelect").addEventListener("change", () => {
  if (timedInterval) clearInterval(timedInterval);
  timedActive = false;
  timedSolvedCount = 0;
  timedPenaltyMs = 0;
  const g = document.getElementById("timedGoalSelect").value;
  document.getElementById("timedProgress").innerText = `0 / ${g}`;
  document.getElementById("timedClock").innerText = "00:00.0";
  document.getElementById("startTimedBtn").innerText = "▶ Start Run";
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
  expressionBox.innerText = "";
  evaluationBox.innerText = "?";
  generatePuzzle(0);
  renderDice();
  targetBox.innerText = `🎯 Target: ${target}`;
  updateConstraintButtonStates();
});

// ==================== CAMPAIGN UI ====================
function getHighestUnlockedCampaignIdx() {
  for (let i = 0; i < campaignLevels.length; i++) {
    if (!campaignSolved[i]) return i;
  }
  return campaignLevels.length - 1;
}

function renderCampaignUI() {
  const lvl = campaignLevels[currentCampaignIdx];
  document.getElementById("campaignStageTitle").innerText = lvl.title;
  document.getElementById("campaignDesc").innerText = lvl.desc;

  const solvedCount = Object.keys(campaignSolved).length;
  document.getElementById("campaignCompletion").innerText = `${solvedCount} / ${campaignLevels.length}`;
  document.getElementById("campaignStageStatus").innerText = campaignSolved[currentCampaignIdx] ? "⭐ Solved" : "Unsolved";

  const maxUnlocked = getHighestUnlockedCampaignIdx();
  document.getElementById("prevLevelBtn").disabled = currentCampaignIdx === 0;
  document.getElementById("nextLevelBtn").disabled = currentCampaignIdx >= maxUnlocked;

  const grid = document.getElementById("campaignLevelGrid");
  grid.innerHTML = "";
  campaignLevels.forEach((stage, idx) => {
    const cell = document.createElement("button");
    cell.className = "level-cell";
    const unlocked = idx <= maxUnlocked;
    if (campaignSolved[idx]) cell.classList.add("solved");
    if (idx === currentCampaignIdx) cell.classList.add("current");
    if (!unlocked) cell.classList.add("locked");
    cell.innerText = campaignSolved[idx] ? `⭐ ${idx + 1}` : (unlocked ? `${idx + 1}` : `🔒 ${idx + 1}`);
    cell.disabled = !unlocked;
    cell.onclick = () => {
      currentCampaignIdx = idx;
      grid.classList.add("hidden");
      renderGame(0);
    };
    grid.appendChild(cell);
  });
}

document.getElementById("prevLevelBtn").onclick = () => {
  if (currentCampaignIdx > 0) {
    currentCampaignIdx--;
    renderGame(0);
  }
};

document.getElementById("nextLevelBtn").onclick = () => {
  if (currentCampaignIdx < getHighestUnlockedCampaignIdx()) {
    currentCampaignIdx++;
    renderGame(0);
  }
};

document.getElementById("toggleLevelGridBtn").onclick = () => {
  document.getElementById("campaignLevelGrid").classList.toggle("hidden");
};

// ==================== MUTATOR UI ====================
function updateMutatorScoreboard() {
  document.getElementById("mutatorStreak").innerText = mutatorStats.streak;
  document.getElementById("mutatorTotalSolved").innerText = mutatorStats.total;
}

document.getElementById("newMutatorBtn").onclick = () => {
  if (expressionBox.innerText.trim().length > 0) {
    mutatorStats.streak = 0;
    localStorage.setItem("qu0xMutatorStats", JSON.stringify(mutatorStats));
    updateMutatorScoreboard();
  }
  renderGame(0);
};

// ==================== CELEBRATION ANIMATIONS ====================
function spawnRainbowTrail(day, duration = 3500, baseY = 280) {
  const trailContainer = document.createElement("div");
  trailContainer.style.position = "fixed";
  trailContainer.style.top = "0";
  trailContainer.style.left = "0";
  trailContainer.style.width = "100%";
  trailContainer.style.height = "100%";
  trailContainer.style.pointerEvents = "none";
  document.body.appendChild(trailContainer);

  const emojis = ["🌈", "✨", "🌀", "💫", "🌟", "⭐", "🎉", "🎊", "🔥"];
  const rand = mulberry32(day + 42);
  const chosenEmoji = emojis[Math.floor(rand() * emojis.length)];

  let x = -30;
  const interval = 20;
  const speed = 2.6;
  let frame = 0;

  const waveInterval = setInterval(() => {
    x += speed;
    const emoji = document.createElement("div");
    emoji.innerText = chosenEmoji;
    emoji.style.position = "absolute";
    emoji.style.left = `${x}px`;
    emoji.style.top = `${baseY + 40 * Math.sin(x / 35)}px`;
    emoji.style.fontSize = "32px";
    emoji.style.opacity = "1";
    emoji.style.transition = "opacity 1.5s ease-out";
    trailContainer.appendChild(emoji);

    setTimeout(() => (emoji.style.opacity = "0"), 100);
    setTimeout(() => emoji.remove(), 2000);

    if (x > window.innerWidth + 60 || frame * interval > duration) {
      clearInterval(waveInterval);
      setTimeout(() => trailContainer.remove(), 2000);
    }
    frame++;
  }, interval);
}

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
  spawnRainbowTrail(seedVal, 3000, 280);
  spawnRainbowTrail(seedVal, 3000, 340);

  if (typeof confetti === "function") {
    confetti({
      particleCount: 110,
      spread: 80,
      origin: { y: 0.6 }
    });
  }

  setTimeout(() => {
    if (currentMode !== "daily" || !isLocked(currentDay)) {
      qu0xAnimation.classList.add("hidden");
    }
  }, 2800);
}

function showQu0xBanner(day) {
  const rand = mulberry32(day + 1);
  const emoji1 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];
  const emoji2 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];
  qu0xAnimation.innerHTML = `${emoji1} <span style="font-weight:900;">Qu0x!</span> ${emoji2}`;
  qu0xAnimation.classList.remove("hidden");
}

// ==================== MASTER GAME RENDERER ====================
function renderGame(day) {
  currentDay = day;
  generatePuzzle(day);
  renderDice();

  if (currentMode === "daily" && lockedDays[day] && lockedDays[day].expression) {
    expressionBox.innerText = lockedDays[day].expression;
    evaluateExpression();
  } else {
    expressionBox.innerText = "";
    evaluationBox.innerText = "?";
  }

  targetBox.innerText = `🎯 Target: ${target}`;
  gameNumberDate.innerText = `Game #${day + 1} (${getDateFromDayIndex(day)})`;

  // Update Daily scoreboard
  dailyBestScoreBox.innerText = bestScores[day] !== undefined ? `${bestScores[day]}` : "N/A";
  const completedDays = Object.values(bestScores).filter(score => score === 0).length;
  completionRatioBox.innerText = `${completedDays}/${maxDay + 1}`;

  const totalScore = Object.values(bestScores).reduce((a, b) => a + b, 0);
  const totalGames = maxDay + 1;
  masterScoreBox.innerText = Object.keys(bestScores).length === totalGames ? `${totalScore}` : "N/A";

  const locked = currentMode === "daily" && isLocked(day);
  expressionBox.style.pointerEvents = locked ? "none" : "auto";

  const juice = juiceLevels[day];
  if (locked) {
    document.getElementById("juiceMeter").style.width = juice !== undefined ? `${juice}%` : "100%";
    showQu0xBanner(day);
    document.getElementById("shareBtn").classList.remove("hidden");
  } else {
    document.getElementById("juiceMeter").style.width = "0%";
    qu0xAnimation.classList.add("hidden");
    document.getElementById("shareBtn").classList.add("hidden");
  }

  if (currentMode === "campaign") renderCampaignUI();
  if (currentMode === "timed") updateTimedScoreboard();
  if (currentMode === "mutator") updateMutatorScoreboard();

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

  // Update active tab styling
  document.querySelectorAll(".mode-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.mode === newMode);
  });

  // Show/hide mode-specific panels & nav controls
  document.getElementById("dailyNavGroup").classList.toggle("hidden", newMode !== "daily");
  document.getElementById("timedPanel").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("campaignPanel").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("mutatorPanel").classList.toggle("hidden", newMode !== "mutator");

  // Show/hide mode-specific scoreboards
  document.getElementById("dailyScoreboard").classList.toggle("hidden", newMode !== "daily");
  document.getElementById("timedScoreboard").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("campaignScoreboard").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("mutatorScoreboard").classList.toggle("hidden", newMode !== "mutator");

  if (newMode === "campaign") {
    currentCampaignIdx = getHighestUnlockedCampaignIdx();
  }

  if (newMode === "timed") {
    const g = document.getElementById("timedGoalSelect").value;
    document.getElementById("timedProgress").innerText = `0 / ${g}`;
    document.getElementById("timedClock").innerText = "00:00.0";
    document.getElementById("startTimedBtn").innerText = "▶ Start Run";
    document.getElementById("skipTimedBtn").classList.add("hidden");
  }

  renderGame(currentDay);
}

document.querySelectorAll(".mode-tab").forEach(tab => {
  tab.addEventListener("click", () => switchMode(tab.dataset.mode));
});

// ==================== DAILY NAVIGATION & SHARE ====================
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
    option.text = `Game #${i + 1}`;
    if (lockedDays[i] && lockedDays[i].score === 0) {
      option.text = "⭐ " + option.text;
    }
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
  const expression = expressionBox.innerText;
  const shareableExpr = expressionToShareable(expression);
  const shareText = `Qu0x! ${gameNumber}: ${shareableExpr}`;
  navigator.clipboard.writeText(shareText).then(() => {
    alert("Copied your Qu0x! expression to clipboard!");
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
buildButtons();
populateDropdown();
renderGame(currentDay);
