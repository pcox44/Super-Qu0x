(() => {
  "use strict";

  const STORAGE_KEY = "qu0x_profile_v84";
  const ACHIEVEMENT_TOTAL = 500;

  // 1. Canonical Gameplay Rules (single source of truth)
  const RULES_SECTIONS = [
    {
      title: "Core Mechanics & Evaluation",
      items: [
        "Build arithmetic expressions (+, -, *, /, parentheses) to match each level's target value within floating-point tolerance (1e-6).",
        "Division by zero is rejected; standard operator precedence applies.",
        "Campaign and Qu0x9 default to loading your first unfinished level when entered or switched to."
      ]
    },
    {
      title: "Campaign & Qu0x9 Progression",
      items: [
        "Campaign contains 60 curated levels; Qu0x9 contains 90 grid/sequence challenges.",
        "Selecting a specific level tile in the browser overrides the default until you switch modes or click First Unfinished.",
        "If all levels in a mode are completed, it safely defaults back to Level 1."
      ]
    },
    {
      title: "Golf, Weekly 100, Timed & Sandbox",
      items: [
        "Golf: 18-hole scoring against DP-computed par; under-par shots earn bonus progress.",
        "Weekly 100: 100-puzzle weekly ladder tracked across sessions.",
        "Timed & Sandbox: Speed runs vs. unconstrained expression experimentation.",
        `Achievements: ${ACHIEVEMENT_TOTAL} total milestones tracked across modes, streaks, and mastery tiers.`
      ]
    }
  ];

  // 2. Levels for Campaign and Qu0x9
  const CAMPAIGN_LEVELS = Array.from({ length: 60 }, (_, i) => ({
    id: `camp-${i + 1}`,
    index: i,
    label: `C${i + 1}`,
    target: 10 + ((i * 7) % 89),
    par: 2 + (i % 4)
  }));

  const QU0X9_LEVELS = Array.from({ length: 90 }, (_, i) => ({
    id: `q9-${i + 1}`,
    index: i,
    label: `Q${i + 1}`,
    target: 9 + ((i * 11) % 90),
    par: 3 + (i % 3)
  }));

  // 3. Exactly 500 Achievements
  function buildAchievements() {
    const list = [];
    const modes = ["campaign", "qu0x9", "golf", "daily", "weekly100", "timed", "sandbox"];
    const tiers = [1, 3, 5, 10, 25, 50, 100, 250, 500, 1000];

    const handCrafted = [
      { id: "ach-001", title: "First Spark", desc: "Solve your first Qu0x! puzzle.", category: "milestone", mode: "daily", target: 1 },
      { id: "ach-002", title: "Campaign Scout", desc: "Complete your first Campaign level.", category: "campaign", mode: "campaign", target: 1 },
      { id: "ach-003", title: "Qu0x9 Initiate", desc: "Complete your first Qu0x9 level.", category: "qu0x9", mode: "qu0x9", target: 1 },
      { id: "ach-004", title: "Under Par", desc: "Beat DP par on any Golf hole.", category: "golf", mode: "golf", target: 1 },
      { id: "ach-005", title: "Century Club", desc: "Reach 100 total solves across all modes.", category: "mastery", mode: "weekly100", target: 100 }
    ];
    list.push(...handCrafted);

    let seq = list.length + 1;
    while (list.length < ACHIEVEMENT_TOTAL) {
      const mode = modes[seq % modes.length];
      const tier = tiers[seq % tiers.length];
      const id = `ach-${String(seq).padStart(3, "0")}`;
      list.push({
        id,
        title: `${mode.toUpperCase()} Mastery #${seq}`,
        desc: `Achieve ${tier} ${mode} milestone completions or streak points.`,
        category: mode,
        mode,
        target: tier
      });
      seq++;
    }
    return list.slice(0, ACHIEVEMENT_TOTAL);
  }

  const ACHIEVEMENTS = buildAchievements();

  function loadProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          completed: Array.isArray(parsed.completed) ? parsed.completed : [],
          solves: Number(parsed.solves) || 0,
          streak: Number(parsed.streak) || 0,
          unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
          levelSelection: parsed.levelSelection || { campaign: 0, qu0x9: 0 }
        };
      }
    } catch (_) {
      // ignore storage errors
    }
    return {
      completed: [],
      solves: 0,
      streak: 0,
      unlockedAchievements: [],
      levelSelection: { campaign: 0, qu0x9: 0 }
    };
  }

  const profile = loadProfile();

  function saveProfile() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch (_) {
      // ignore storage errors
    }
  }

  // Default to first unfinished level for Campaign & Qu0x9
  function getFirstUnfinishedLevelIndex(levels) {
    const doneSet = new Set(profile.completed);
    const idx = levels.findIndex((lvl) => !doneSet.has(lvl.id));
    return idx === -1 ? 0 : idx;
  }

  const state = {
    mode: "daily",
    levelIndex: 0,
    achPage: 1,
    achPageSize: 30
  };

  function getLevelsForMode(mode) {
    if (mode === "campaign") return CAMPAIGN_LEVELS;
    if (mode === "qu0x9") return QU0X9_LEVELS;
    return null;
  }

  function setMode(newMode) {
    state.mode = newMode;
    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === newMode);
    });

    const levels = getLevelsForMode(newMode);
    if (levels) {
      const firstUnfinished = getFirstUnfinishedLevelIndex(levels);
      state.levelIndex = firstUnfinished;
      profile.levelSelection[newMode] = firstUnfinished;
      saveProfile();
    } else {
      state.levelIndex = 0;
    }

    renderBoard();
  }

  function evaluateExpression(expr) {
    const cleaned = expr.replace(/[^0-9+\-*/().\s]/g, "");
    if (!cleaned.trim() || cleaned !== expr) {
      return { ok: false, error: "Only numbers, +, -, *, /, and parentheses are allowed." };
    }
    try {
      // eslint-disable-next-line no-new-func
      const val = Function(`"use strict"; return (${cleaned});`)();
      if (typeof val !== "number" || !Number.isFinite(val)) {
        return { ok: false, error: "Expression did not evaluate to a finite number." };
      }
      return { ok: true, value: val };
    } catch (_) {
      return { ok: false, error: "Invalid arithmetic expression." };
    }
  }

  function syncAchievements() {
    const unlockedSet = new Set(profile.unlockedAchievements);
    if (profile.solves >= 1) unlockedSet.add("ach-001");
    if (profile.completed.some((id) => id.startsWith("camp-"))) unlockedSet.add("ach-002");
    if (profile.completed.some((id) => id.startsWith("q9-"))) unlockedSet.add("ach-003");
    if (profile.solves >= 100) unlockedSet.add("ach-005");

    for (const ach of ACHIEVEMENTS) {
      if (profile.solves >= ach.target * 25) {
        unlockedSet.add(ach.id);
      }
    }
    profile.unlockedAchievements = Array.from(unlockedSet);
    saveProfile();
    const badge = document.getElementById("ach-count-badge");
    if (badge) badge.textContent = `${profile.unlockedAchievements.length}/${ACHIEVEMENTS.length}`;
  }

  function renderRulesHtml() {
    return RULES_SECTIONS.map(
      (sec) => `<h3>${sec.title}</h3><ul>${sec.items.map((it) => `<li>${it}</li>`).join("")}</ul>`
    ).join("");
  }

  function renderBoard() {
    const titleEl = document.getElementById("mode-title");
    const subEl = document.getElementById("mode-subtitle");
    const targetEl = document.getElementById("target-value");
    const parEl = document.getElementById("par-timer-value");
    const levelInd = document.getElementById("level-indicator");
    const browser = document.getElementById("campaign-browser");
    const levelControls = document.getElementById("level-controls");

    const levels = getLevelsForMode(state.mode);
    if (levels) {
      levelControls.style.display = "flex";
      const lvl = levels[state.levelIndex] || levels[0];
      titleEl.textContent = state.mode === "campaign" ? "Campaign" : "Qu0x9";
      subEl.textContent = `Defaulting to first unfinished level (${lvl.label}).`;
      targetEl.textContent = String(lvl.target);
      parEl.textContent = `Par ${lvl.par}`;
      levelInd.textContent = `Level ${state.levelIndex + 1} / ${levels.length}`;

      const doneSet = new Set(profile.completed);
      browser.innerHTML = levels
        .map((item, idx) => {
          const cls = [
            "level-tile",
            doneSet.has(item.id) ? "done" : "",
            idx === state.levelIndex ? "current" : ""
          ]
            .filter(Boolean)
            .join(" ");
          return `<button class="${cls}" data-level-idx="${idx}">${item.label}</button>`;
        })
        .join("");
    } else {
      levelControls.style.display = "none";
      browser.innerHTML = "";
      titleEl.textContent = state.mode.charAt(0).toUpperCase() + state.mode.slice(1);
      subEl.textContent = "Enter an expression matching the target value.";
      targetEl.textContent = "24";
      parEl.textContent = state.mode === "golf" ? "Par 3" : "—";
    }
  }

  function renderAchievements() {
    const q = (document.getElementById("ach-search").value || "").trim().toLowerCase();
    const filter = document.getElementById("ach-filter").value;
    const unlockedSet = new Set(profile.unlockedAchievements);

    const filtered = ACHIEVEMENTS.filter((ach) => {
      const isUnlocked = unlockedSet.has(ach.id);
      if (filter === "unlocked" && !isUnlocked) return false;
      if (filter === "locked" && isUnlocked) return false;
      if (filter !== "all" && filter !== "unlocked" && filter !== "locked" && ach.mode !== filter) {
        return false;
      }
      if (q && !ach.title.toLowerCase().includes(q) && !ach.desc.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / state.achPageSize));
    state.achPage = Math.min(Math.max(1, state.achPage), totalPages);
    const start = (state.achPage - 1) * state.achPageSize;
    const slice = filtered.slice(start, start + state.achPageSize);

    document.getElementById("ach-list").innerHTML = slice
      .map((ach) => {
        const done = unlockedSet.has(ach.id);
        return `<div class="ach-item ${done ? "unlocked" : ""}">
          <div class="title">${done ? "✓ " : ""}${ach.title}</div>
          <div class="desc">${ach.desc}</div>
        </div>`;
      })
      .join("");

    document.getElementById("ach-page-info").textContent =
      `Page ${state.achPage} / ${totalPages} (${filtered.length} matching of ${ACHIEVEMENTS.length})`;
  }

  function initEvents() {
    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.mode));
    });

    document.getElementById("btn-first-unfinished").addEventListener("click", () => {
      const levels = getLevelsForMode(state.mode);
      if (!levels) return;
      state.levelIndex = getFirstUnfinishedLevelIndex(levels);
      renderBoard();
    });

    document.getElementById("btn-prev-level").addEventListener("click", () => {
      const levels = getLevelsForMode(state.mode);
      if (!levels) return;
      state.levelIndex = (state.levelIndex - 1 + levels.length) % levels.length;
      renderBoard();
    });

    document.getElementById("btn-next-level").addEventListener("click", () => {
      const levels = getLevelsForMode(state.mode);
      if (!levels) return;
      state.levelIndex = (state.levelIndex + 1) % levels.length;
      renderBoard();
    });

    document.getElementById("campaign-browser").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-level-idx]");
      if (!btn) return;
      state.levelIndex = Number(btn.dataset.levelIdx) || 0;
      renderBoard();
    });

    document.getElementById("btn-submit").addEventListener("click", () => {
      const input = document.getElementById("expr-input");
      const banner = document.getElementById("status-banner");
      const currentEl = document.getElementById("current-value");
      const target = Number(document.getElementById("target-value").textContent);

      const res = evaluateExpression(input.value);
      if (!res.ok) {
        banner.className = "status-banner error";
        banner.textContent = res.error;
        return;
      }

      currentEl.textContent = String(Number(res.value.toFixed(6)));
      if (Math.abs(res.value - target) < 1e-6) {
        profile.solves += 1;
        profile.streak += 1;
        const levels = getLevelsForMode(state.mode);
        if (levels) {
          const lvl = levels[state.levelIndex];
          if (lvl && !profile.completed.includes(lvl.id)) {
            profile.completed.push(lvl.id);
          }
        }
        syncAchievements();
        banner.className = "status-banner success";
        banner.textContent = `Solved! ${input.value} = ${target}`;
        renderBoard();
      } else {
        banner.className = "status-banner";
        banner.textContent = `Evaluated to ${currentEl.textContent}, target is ${target}.`;
      }
    });

    document.getElementById("btn-clear").addEventListener("click", () => {
      document.getElementById("expr-input").value = "";
      document.getElementById("current-value").textContent = "—";
    });

    document.getElementById("btn-rules").addEventListener("click", () => {
      document.getElementById("rules-modal-body").innerHTML = renderRulesHtml();
      document.getElementById("rules-modal").classList.remove("hidden");
    });

    document.getElementById("btn-achievements").addEventListener("click", () => {
      state.achPage = 1;
      renderAchievements();
      document.getElementById("achievements-modal").classList.remove("hidden");
    });

    document.getElementById("btn-stats").addEventListener("click", () => {
      document.getElementById("stats-modal-body").innerHTML = `
        <p><strong>Total Solves:</strong> ${profile.solves}</p>
        <p><strong>Current Streak:</strong> ${profile.streak}</p>
        <p><strong>Completed Levels:</strong> ${profile.completed.length}</p>
        <p><strong>Achievements Unlocked:</strong> ${profile.unlockedAchievements.length} / ${ACHIEVEMENTS.length}</p>
      `;
      document.getElementById("stats-modal").classList.remove("hidden");
    });

    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.close).classList.add("hidden");
      });
    });

    document.getElementById("ach-search").addEventListener("input", () => {
      state.achPage = 1;
      renderAchievements();
    });

    document.getElementById("ach-filter").addEventListener("change", () => {
      state.achPage = 1;
      renderAchievements();
    });

    document.getElementById("ach-prev-page").addEventListener("click", () => {
      state.achPage -= 1;
      renderAchievements();
    });

    document.getElementById("ach-next-page").addEventListener("click", () => {
      state.achPage += 1;
      renderAchievements();
    });
  }

  document.getElementById("quick-rules-container").innerHTML = renderRulesHtml();
  syncAchievements();
  initEvents();
  renderBoard();
})();
