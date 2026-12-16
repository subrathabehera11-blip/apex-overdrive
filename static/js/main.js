/**
 * APEX OVERDRIVE — Main Application Controller & Race Orchestrator
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  function formatTime(sec) {
    if (sec === null || sec === undefined || !Number.isFinite(sec)) return "--:--.--";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const cs = Math.floor((sec - Math.floor(sec)) * 100);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  }

  function ordinal(n) {
    if (n === 1) return "1ST";
    if (n === 2) return "2ND";
    if (n === 3) return "3RD";
    return `${n}TH`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // ==================== PERSISTENT LOCAL SETTINGS & FALLBACK ====================
  const SETTINGS_KEY = "apex_overdrive_settings_v2";
  const LOCAL_DB_KEY = "apex_overdrive_local_fallback_v1";

  const defaultSettings = {
    quality: "high",
    masterVol: 80,
    musicVol: 15,
    sfxVol: 85,
    muted: false,
    defaultCamera: 0,
    sensitivity: 100,
    touchMode: "auto",
    showGhost: true,
    racingLine: "auto",
    showFps: false,
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...defaultSettings, ...JSON.parse(raw) } : { ...defaultSettings };
    } catch (_) {
      return { ...defaultSettings };
    }
  }

  function saveSettings(s) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch (_) {}
  }

  // Local-only fallback store (used ONLY if Flask server is unreachable)
  const LocalFallbackStore = {
    _read() {
      try {
        const raw = localStorage.getItem(LOCAL_DB_KEY);
        return raw ? JSON.parse(raw) : { players: {} };
      } catch (_) {
        return { players: {} };
      }
    },
    _write(data) {
      try {
        localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(data));
      } catch (_) {}
    },
    register(username) {
      const clean = username.replace(/[<>&"'`]/g, "").trim().replace(/\s+/g, " ").slice(0, 18);
      const key = clean.toLowerCase();
      const db = this._read();
      if (db.players[key]) {
        return { isNew: false, player: db.players[key] };
      }
      const p = {
        username: clean,
        racesPlayed: 0,
        totalEventPoints: 0,
        qualifyingTime: null,
        highestRaceScore: 0,
        bestRaceTime: null,
        bestLapTime: null,
        mathAccuracy: 0,
        correctAnswers: 0,
        incorrectAnswers: 0,
        avgAnswerTime: 0,
        difficultyLevel: 1,
        selectedCar: "chiron",
        selectedPaint: "#1d4ed8",
        selectedUnderglow: "#00f0ff",
        selectedTrack: "circuit",
        totalStars: 0,
        lastPlayedDate: null,
      };
      db.players[key] = p;
      this._write(db);
      return { isNew: true, player: p };
    },
    getLeaderboard() {
      const db = this._read();
      return Object.values(db.players)
        .filter((p) => p.racesPlayed > 0)
        .sort((a, b) => {
          if (b.totalEventPoints !== a.totalEventPoints) return b.totalEventPoints - a.totalEventPoints;
          return (a.qualifyingTime || 999999) - (b.qualifyingTime || 999999);
        })
        .slice(0, 15)
        .map((p, idx) => ({ ...p, rank: idx + 1 }));
    },
    submitRace(payload) {
      const key = payload.username.trim().toLowerCase();
      const db = this._read();
      const p = db.players[key] || this.register(payload.username).player;
      const starPoints = payload.starPoints || 0;
      const starsCollected = payload.starsCollected || 0;
      const totalScore = payload.mathPoints + payload.racingPoints + starPoints;
      const improved =
        p.racesPlayed === 0 ||
        totalScore > p.totalEventPoints ||
        (totalScore === p.totalEventPoints && payload.raceTime < (p.qualifyingTime || 999999));

      p.racesPlayed += 1;
      if (improved) {
        p.totalEventPoints = totalScore;
        p.qualifyingTime = payload.raceTime;
      }
      p.highestRaceScore = Math.max(p.highestRaceScore, totalScore);
      p.totalStars = (p.totalStars || 0) + starsCollected;
      p.bestRaceTime = p.bestRaceTime === null ? payload.raceTime : Math.min(p.bestRaceTime, payload.raceTime);
      p.bestLapTime = p.bestLapTime === null ? payload.bestLapTime : Math.min(p.bestLapTime, payload.bestLapTime);
      const prevQ = p.correctAnswers + p.incorrectAnswers;
      const newQ = payload.correctAnswers + payload.incorrectAnswers;
      const totalTime = p.avgAnswerTime * prevQ + payload.avgAnswerTime * newQ;
      p.correctAnswers += payload.correctAnswers;
      p.incorrectAnswers += payload.incorrectAnswers;
      p.mathAccuracy = prevQ + newQ > 0 ? Math.round((p.correctAnswers / (prevQ + newQ)) * 1000) / 10 : 0;
      p.avgAnswerTime = prevQ + newQ > 0 ? Math.round((totalTime / (prevQ + newQ)) * 100) / 100 : 0;
      p.difficultyLevel = payload.difficultyLevel;
      p.selectedCar = payload.carId;
      p.selectedPaint = payload.paint;
      p.selectedUnderglow = payload.underglow || p.selectedUnderglow || "#00f0ff";
      p.selectedTrack = payload.trackId;
      p.lastPlayedDate = new Date().toISOString();

      db.players[key] = p;
      this._write(db);
      const lb = this.getLeaderboard();
      const found = lb.find((e) => e.username.toLowerCase() === key);
      return {
        player: p,
        newRank: found ? found.rank : null,
        rankImproved: improved,
        isNewLeader: found && found.rank === 1,
        improvedQualifying: improved,
        leaderboard: lb,
        totalRankedPlayers: Object.values(db.players).filter((x) => x.racesPlayed > 0).length,
      };
    },
    removePlayer(username) {
      const key = username.trim().toLowerCase();
      const db = this._read();
      const existing = db.players[key];
      if (!existing) return null;
      const removedName = existing.username;
      delete db.players[key];
      this._write(db);
      const lb = this.getLeaderboard();
      return {
        removed: true,
        username: removedName,
        leaderboard: lb,
        totalRankedPlayers: Object.values(db.players).filter((x) => x.racesPlayed > 0).length,
      };
    },
  };

  // ==================== APP STATE ====================
  const state = {
    serverOnline: false,
    lanUrl: "",
    currentScreen: "screen-register",
    prevScreenBeforeLeaderboard: "screen-menu",
    flowMode: "menu", // 'menu' | 'event' (guides player straight through Car -> Track -> Difficulty -> Race)
    player: null,
    selectedCar: "chiron",
    selectedPaint: "#0e1118",
    selectedUnderglow: "#00f0ff",
    selectedTrack: "circuit",
    difficultyLevel: 1,
    settings: loadSettings(),
    leaderboardEntries: [],
    totalRankedPlayers: 0,
    prevRanksByUser: new Map(),
    organizerPin: sessionStorage.getItem("apex_organizer_pin") || "",
    cachedGhostByTrack: {},
    personalBestSplits: {},
    sessionBestSplits: {},
  };

  const mathBank = new window.ApexMathBank.MathQuestionBank();
  const engine = new window.ApexEngine.ApexEngine($("game-canvas"));

  async function prefetchGhost(trackId) {
    if (!state.serverOnline || !trackId) return;
    try {
      const res = await fetch(`/api/ghosts/${encodeURIComponent(trackId)}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ghost) {
          state.cachedGhostByTrack[trackId] = data.ghost;
        }
      }
    } catch (_) {}
  }

  // ==================== SERVER & SSE SYNC ====================
  let eventSource = null;
  let sseRetryDelay = 2000;
  let sseRetryTimer = null;

  async function checkServerHealth() {
    const pill = $("server-status-pill");
    const txt = $("server-status-text");
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) throw new Error("Health failed");
      const data = await res.json();
      state.serverOnline = true;
      state.lanUrl = data.lanUrl || window.location.origin;
      state.totalRankedPlayers = data.totalRankedPlayers || 0;
      pill.classList.remove("local");
      pill.classList.add("online");
      txt.textContent = `LIVE SCHOOL SERVER · ${state.totalRankedPlayers} RACERS`;
      connectLeaderboardStream();
      prefetchGhost("circuit");
      prefetchGhost("cyberpunk");
    } catch (_) {
      state.serverOnline = false;
      pill.classList.remove("online");
      pill.classList.add("local");
      txt.textContent = "LOCAL-ONLY MODE (SERVER OFFLINE)";
    }
  }

  function connectLeaderboardStream() {
    if (eventSource || !window.EventSource) return;
    try {
      eventSource = new EventSource("/api/leaderboard/stream");
      eventSource.addEventListener("open", () => {
        sseRetryDelay = 2000;
      });
      eventSource.addEventListener("leaderboard", (ev) => {
        sseRetryDelay = 2000;
        const payload = JSON.parse(ev.data);
        applyLeaderboardPayload(payload);
      });
      eventSource.onerror = () => {
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
        if (!sseRetryTimer) {
          sseRetryTimer = setTimeout(() => {
            sseRetryTimer = null;
            fetchLeaderboard();
            connectLeaderboardStream();
          }, sseRetryDelay);
          sseRetryDelay = Math.min(15000, sseRetryDelay * 2);
        }
      };
    } catch (_) {}
  }

  function applyLeaderboardPayload(payload) {
    const newEntries = payload.entries || [];
    state.totalRankedPlayers = payload.totalRankedPlayers || newEntries.length;

    const newRanks = new Map();
    newEntries.forEach((e) => newRanks.set(e.username.toLowerCase(), e.rank));

    const banner = $("lb-notification");
    if (payload.lastRemoved) {
      banner.style.display = "flex";
      banner.innerHTML = `<span>ORGANIZER ACTION: <strong>${escapeHtml(payload.lastRemoved)}</strong> was removed from the leaderboard.</span><span class="badge">UPDATED</span>`;
    } else if (payload.lastRace) {
      const lr = payload.lastRace;
      const safeUser = escapeHtml(lr.username);
      if (lr.isNewLeader) {
        banner.style.display = "flex";
        banner.innerHTML = `<span>NEW SCHOOL LEADER: <strong>${safeUser}</strong> claimed #1!</span><span class="badge">LIVE UPDATE</span>`;
      } else if (lr.rankImproved && lr.newRank) {
        banner.style.display = "flex";
        banner.innerHTML = `<span>RANK UP: <strong>${safeUser}</strong> climbed to #${Number(lr.newRank) || "-"}!</span><span class="badge">LIVE UPDATE</span>`;
      }
    }

    state.leaderboardEntries = newEntries;
    renderLeaderboardTable(newRanks);
    state.prevRanksByUser = newRanks;

    if ($("lb-last-updated")) {
      $("lb-last-updated").textContent = `SYNCED · ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
    }

    if (state.serverOnline) {
      $("server-status-text").textContent = `LIVE SCHOOL SERVER · ${state.totalRankedPlayers} RACERS`;
    }
  }

  async function fetchLeaderboard() {
    const btn = $("btn-lb-refresh");
    if (btn) btn.textContent = "↻ SYNCING...";
    if (state.serverOnline) {
      try {
        const res = await fetch("/api/leaderboard", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          applyLeaderboardPayload(data);
          if (btn) btn.textContent = "↻ REFRESH";
          return;
        }
      } catch (_) {}
    }
    const entries = LocalFallbackStore.getLeaderboard();
    applyLeaderboardPayload({ entries, totalRankedPlayers: entries.length });
    if (btn) btn.textContent = "↻ REFRESH";
  }

  async function removePlayerFromLeaderboard(username) {
    if (!state.organizerPin) {
      openOrganizerPinModal();
      return;
    }
    let result = null;
    if (state.serverOnline) {
      try {
        const res = await fetch(`/api/players/${encodeURIComponent(username)}`, {
          method: "DELETE",
          headers: { "X-Admin-Pin": state.organizerPin },
        });
        if (res.status === 403) {
          state.organizerPin = "";
          sessionStorage.removeItem("apex_organizer_pin");
          openOrganizerPinModal("Session expired or invalid PIN. Re-enter Organizer PIN.");
          return;
        }
        if (res.ok) {
          result = await res.json();
        }
      } catch (_) {}
    } else {
      result = LocalFallbackStore.removePlayer(username);
    }

    if (!result) {
      fetchLeaderboard();
      return;
    }

    if (state.player && state.player.username.toLowerCase() === username.toLowerCase()) {
      state.player = null;
      $("active-player-chip").style.display = "none";
      $("reg-profile-preview").style.display = "none";
      syncSummaryLabels();
    }

    applyLeaderboardPayload({
      entries: result.leaderboard,
      totalRankedPlayers: result.totalRankedPlayers,
      lastRemoved: result.username || username,
    });
  }

  async function savePreferencesToServer() {
    if (!state.player) return;
    if (state.serverOnline) {
      try {
        const res = await fetch(`/api/players/${encodeURIComponent(state.player.username)}/preferences`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            difficultyLevel: state.difficultyLevel,
            selectedCar: state.selectedCar,
            selectedPaint: state.selectedPaint,
            selectedUnderglow: state.selectedUnderglow,
            selectedTrack: state.selectedTrack,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          state.player = data.player;
        }
      } catch (_) {}
    }
  }

  // ==================== NAVIGATION & UI SYNC ====================
  function syncScreenMusic(opts = {}) {
    let trackKey = "intro";
    let duck = 1.0;

    if ($("modal-settings") && $("modal-settings").classList.contains("open")) {
      trackKey = "lounge";
    } else if ($("modal-howto") && $("modal-howto").classList.contains("open")) {
      trackKey = "intro";
    } else if (state.currentScreen === "screen-race" || race.active) {
      trackKey = "main";
      duck = race.phase === "math" ? 0.5 : 1.0;
    } else if (
      state.currentScreen === "screen-garage" ||
      state.currentScreen === "screen-tracks" ||
      state.currentScreen === "screen-difficulty" ||
      state.currentScreen === "screen-leaderboard" ||
      state.currentScreen === "screen-results"
    ) {
      trackKey = "lounge";
    } else {
      trackKey = "intro";
    }

    window.ApexAudio.setMusicDuck(duck);
    window.ApexAudio.playMusicTrack(trackKey, opts);
  }

  function showScreen(screenId) {
    if (screenId !== "screen-leaderboard" && typeof setLeaderboardMaximized === "function") {
      setLeaderboardMaximized(false);
    }
    if (screenId !== "screen-register" && document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
    const target = $(screenId);
    if (target) target.classList.add("active");
    state.currentScreen = screenId;

    const isRace = screenId === "screen-race";
    $("top-bar").classList.toggle("hidden", isRace);

    if (screenId === "screen-menu" || screenId === "screen-register") {
      engine.enterMenuMode(state.selectedCar, state.selectedPaint, state.selectedUnderglow);
    } else if (screenId === "screen-garage") {
      engine.enterGarageMode(state.selectedCar, state.selectedPaint, state.selectedUnderglow);
    } else if (screenId === "screen-leaderboard") {
      fetchLeaderboard();
    }

    syncScreenMusic();
    syncSummaryLabels();
  }

  function syncSummaryLabels() {
    const car = window.ApexCars.resolveCarSpec(state.selectedCar);
    const track = window.ApexTracks.TRACK_DEFS[state.selectedTrack] || window.ApexTracks.TRACK_DEFS.circuit;
    const diff = window.ApexMathBank.LEVEL_INFO[state.difficultyLevel] || window.ApexMathBank.LEVEL_INFO[1];

    $("menu-car-tag").textContent = car.shortName;
    $("menu-track-tag").textContent = track.name;
    $("menu-diff-tag").textContent = diff.name;

    if (state.player) {
      $("active-player-chip").style.display = "inline-flex";
      $("top-player-name").textContent = state.player.username;
      $("top-player-rank").textContent = state.player.rank ? `RANK #${state.player.rank}` : "UNRANKED";
      $("summary-races").textContent = state.player.racesPlayed;
      $("summary-score").textContent = state.player.totalEventPoints;
      $("summary-acc").textContent = `${state.player.mathAccuracy}%`;
    } else {
      $("active-player-chip").style.display = "none";
    }
  }

  // ==================== REGISTRATION ====================
  async function handleRegistration(rawUsername) {
    const clean = rawUsername.replace(/[<>&"'`]/g, "").trim().replace(/\s+/g, " ").slice(0, 18);
    if (clean.length < 2) {
      $("reg-error").textContent = "Username must be 2–18 characters.";
      return;
    }
    $("reg-error").textContent = "";

    let result;
    if (state.serverOnline) {
      try {
        const res = await fetch("/api/players/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: clean }),
        });
        const data = await res.json();
        if (!res.ok) {
          $("reg-error").textContent = data.error || "Registration error.";
          return;
        }
        result = data;
      } catch (_) {
        result = LocalFallbackStore.register(clean);
      }
    } else {
      result = LocalFallbackStore.register(clean);
    }

    state.player = result.player;
    const resolvedCar = window.ApexCars.resolveCarSpec(state.player.selectedCar);
    state.selectedCar = resolvedCar.id;
    const rawPaint = state.player.selectedPaint;
    state.selectedPaint =
      rawPaint && !(resolvedCar.id === "chiron" && rawPaint.toLowerCase() === "#00f0ff")
        ? rawPaint
        : resolvedCar.defaultPaint;
    state.selectedUnderglow = state.player.selectedUnderglow || "#00f0ff";
    state.selectedTrack = state.player.selectedTrack || "circuit";
    state.difficultyLevel = state.player.difficultyLevel || 1;
    mathBank.resetSession();

    const preview = $("reg-profile-preview");
    preview.style.display = "block";
    const safeName = escapeHtml(state.player.username);
    preview.innerHTML = result.isNew
      ? `<strong>New Profile Created:</strong> ${safeName} — Ready to race!`
      : `<strong>Welcome Back, ${safeName}!</strong> Races: ${state.player.racesPlayed} · Best Qualifying Score: ${state.player.totalEventPoints} · Math Accuracy: ${state.player.mathAccuracy}%`;

    renderGarageUI();
    renderTrackUI();
    renderDifficultyUI();
    syncSummaryLabels();

    if (state.flowMode === "event") {
      // Coming from PLAY button -> proceed directly into Car -> Track -> Difficulty -> Race!
      showScreen("screen-garage");
    } else {
      showScreen("screen-menu");
    }
  }

  $("form-register").addEventListener("submit", (e) => {
    e.preventDefault();
    window.ApexAudio.playClick();
    handleRegistration($("input-username").value);
  });

  $("btn-reg-leaderboard").addEventListener("click", () => {
    window.ApexAudio.playClick();
    state.prevScreenBeforeLeaderboard = "screen-register";
    showScreen("screen-leaderboard");
  });

  $("btn-switch-player").addEventListener("click", () => {
    window.ApexAudio.playClick();
    state.flowMode = "menu";
    $("input-username").value = "";
    $("reg-profile-preview").style.display = "none";
    showScreen("screen-register");
    $("input-username").focus();
  });

  // ==================== MAIN MENU BUTTONS ====================
  $("menu-btn-play").addEventListener("click", () => {
    window.ApexAudio.playClick();
    state.flowMode = "event";
    // Section 3: PLAY takes player into player registration process before racing begins
    if (state.player) {
      $("input-username").value = state.player.username;
      const preview = $("reg-profile-preview");
      preview.style.display = "block";
      preview.innerHTML = `Registered as <strong>${escapeHtml(state.player.username)}</strong>. Submit to continue with this profile or type another student's username.`;
    }
    showScreen("screen-register");
  });

  $("menu-btn-garage").addEventListener("click", () => {
    window.ApexAudio.playClick();
    state.flowMode = "menu";
    renderGarageUI();
    showScreen("screen-garage");
  });

  $("menu-btn-tracks").addEventListener("click", () => {
    window.ApexAudio.playClick();
    state.flowMode = "menu";
    renderTrackUI();
    showScreen("screen-tracks");
  });

  $("menu-btn-difficulty").addEventListener("click", () => {
    window.ApexAudio.playClick();
    state.flowMode = "menu";
    renderDifficultyUI();
    showScreen("screen-difficulty");
  });

  $("menu-btn-leaderboard").addEventListener("click", () => {
    window.ApexAudio.playClick();
    state.prevScreenBeforeLeaderboard = "screen-menu";
    showScreen("screen-leaderboard");
  });

  $("menu-btn-settings").addEventListener("click", () => {
    window.ApexAudio.playClick();
    openSettingsModal();
  });

  $("menu-btn-howto").addEventListener("click", () => {
    window.ApexAudio.playClick();
    $("modal-howto").classList.add("open");
    syncScreenMusic();
  });

  // ==================== GARAGE UI ====================
  function renderGarageUI() {
    const listEl = $("garage-car-list");
    listEl.innerHTML = "";

    Object.values(window.ApexCars.CAR_SPECS).forEach((car) => {
      const card = document.createElement("div");
      card.className = `car-card ${state.selectedCar === car.id ? "selected" : ""}`;
      card.innerHTML = `
        ${car.photoUrl ? `<img src="${car.photoUrl}" class="car-card-thumb" alt="${car.name}" loading="lazy" />` : ""}
        <div class="car-card-header">
          <h3>${car.name}</h3>
          <span class="car-cat-badge">${car.category}</span>
        </div>
        <p>${car.edition ? `<strong style="color:#e2e8f0;">${car.edition}</strong><br>` : ""}${car.tagline}</p>
        <div style="margin-top:6px; display:flex; justify-content:space-between; font-size:0.74rem; color:var(--cyan); font-weight:700;">
          <span>TOP SPEED: ${car.topSpeedKmh} KM/H</span>
          <span>${car.powerHp || ""}</span>
        </div>
      `;
      card.addEventListener("click", () => {
        window.ApexAudio.playClick();
        state.selectedCar = car.id;
        state.selectedPaint = car.defaultPaint;
        engine.setShowroomCar(state.selectedCar, state.selectedPaint, state.selectedUnderglow);
        renderGarageUI();
        savePreferencesToServer();
      });
      listEl.appendChild(card);
    });

    const activeSpec = window.ApexCars.resolveCarSpec(state.selectedCar);
    $("garage-car-name").textContent = `${activeSpec.name} · ${activeSpec.category}`;
    $("garage-car-desc").textContent = activeSpec.tagline;
    $("spec-top-speed").textContent = `${activeSpec.topSpeedKmh} km/h`;
    $("spec-zero-hundred").textContent = activeSpec.zeroToHundred;
    $("spec-grip-g").textContent = activeSpec.gripG;

    const statsEl = $("garage-stats");
    statsEl.innerHTML = "";
    [
      ["TOP SPEED", activeSpec.stats.speed],
      ["ACCELERATION", activeSpec.stats.acceleration],
      ["CORNERING / HANDLING", activeSpec.stats.handling],
      ["STABILITY", activeSpec.stats.stability],
    ].forEach(([label, val]) => {
      const row = document.createElement("div");
      row.className = "stat-row";
      row.innerHTML = `
        <div class="stat-label"><span>${label}</span><span>${val}/100</span></div>
        <div class="stat-bar"><div class="stat-fill" style="width:${val}%"></div></div>
      `;
      statsEl.appendChild(row);
    });

    const paintGrid = $("garage-paint-grid");
    paintGrid.innerHTML = "";
    window.ApexCars.PAINT_PALETTE.forEach((p) => {
      const sw = document.createElement("button");
      sw.type = "button";
      sw.title = p.name;
      sw.className = `paint-swatch ${state.selectedPaint.toLowerCase() === p.hex.toLowerCase() ? "selected" : ""}`;
      sw.style.background = p.hex;
      sw.addEventListener("click", () => {
        window.ApexAudio.playClick();
        state.selectedPaint = p.hex;
        engine.updateShowroomPaint(p.hex);
        renderGarageUI();
        savePreferencesToServer();
      });
      paintGrid.appendChild(sw);
    });

    const underglowGrid = $("garage-underglow-grid");
    if (underglowGrid && window.ApexCars.UNDERGLOW_PALETTE) {
      underglowGrid.innerHTML = "";
      window.ApexCars.UNDERGLOW_PALETTE.forEach((u) => {
        const sw = document.createElement("button");
        sw.type = "button";
        sw.title = `${u.name} Underglow`;
        sw.className = `paint-swatch ${state.selectedUnderglow.toLowerCase() === u.hex.toLowerCase() ? "selected" : ""}`;
        sw.style.background = u.hex;
        sw.style.boxShadow = `0 0 10px ${u.hex}88`;
        sw.addEventListener("click", () => {
          window.ApexAudio.playClick();
          state.selectedUnderglow = u.hex;
          engine.updateShowroomUnderglow(u.hex);
          renderGarageUI();
          savePreferencesToServer();
        });
        underglowGrid.appendChild(sw);
      });
    }

    const orbitBtn = $("btn-garage-orbit");
    if (orbitBtn) {
      orbitBtn.textContent = engine.garageAutoOrbit ? "AUTO ORBIT: ON" : "AUTO ORBIT: OFF";
    }

    $("btn-garage-next").textContent =
      state.flowMode === "event" ? "SELECT CAR & CHOOSE TRACK →" : "SAVE VEHICLE & RETURN";
  }

  $("btn-garage-rot-l").addEventListener("click", () => engine.rotateGarage(-0.45));
  $("btn-garage-rot-r").addEventListener("click", () => engine.rotateGarage(0.45));
  $("btn-garage-zoom-in").addEventListener("click", () => engine.zoomGarage(-0.7));
  $("btn-garage-zoom-out").addEventListener("click", () => engine.zoomGarage(0.7));
  if ($("btn-garage-orbit")) {
    $("btn-garage-orbit").addEventListener("click", () => {
      window.ApexAudio.playClick();
      const active = engine.toggleGarageAutoOrbit();
      $("btn-garage-orbit").textContent = active ? "AUTO ORBIT: ON" : "AUTO ORBIT: OFF";
    });
  }

  $("btn-garage-back").addEventListener("click", () => {
    window.ApexAudio.playClick();
    showScreen("screen-menu");
  });

  $("btn-garage-next").addEventListener("click", () => {
    window.ApexAudio.playClick();
    savePreferencesToServer();
    if (state.flowMode === "event") {
      renderTrackUI();
      showScreen("screen-tracks");
    } else {
      showScreen("screen-menu");
    }
  });

  // ==================== TRACK SELECTION UI ====================
  function getTrackPreviewSvg(trackId) {
    if (trackId === "circuit") {
      return `
        <svg class="track-preview-svg" viewBox="0 0 320 140">
          <path d="M55,105 C35,105 32,48 65,30 C115,8 220,14 265,42 C295,62 285,106 230,115 C165,124 100,115 55,105 Z"
                fill="none" stroke="#00f0ff" stroke-width="10" stroke-linecap="round" opacity="0.28"/>
          <path d="M55,105 C35,105 32,48 65,30 C115,8 220,14 265,42 C295,62 285,106 230,115 C165,124 100,115 55,105 Z"
                fill="none" stroke="#00f0ff" stroke-width="3" stroke-dasharray="8 6"/>
          <circle cx="52" cy="80" r="6" fill="#fff"/>
          <circle cx="155" cy="18" r="5" fill="#a855f7"/>
          <circle cx="278" cy="76" r="5" fill="#a855f7"/>
          <circle cx="125" cy="116" r="5" fill="#ff2a85"/>
          <text x="160" y="75" text-anchor="middle" fill="#94a3b8" font-size="11" font-family="Orbitron, sans-serif">3 BROAD TURNS · 24M WIDE</text>
        </svg>`;
    }
    return `
      <svg class="track-preview-svg" viewBox="0 0 320 140">
        <path d="M45,98 L45,42 C45,22 85,18 145,20 L235,20 C275,20 285,48 282,78 C280,104 248,120 190,118 L92,118 C58,118 45,112 45,98 Z"
              fill="none" stroke="#ff2a85" stroke-width="10" stroke-linecap="round" opacity="0.28"/>
        <path d="M45,98 L45,42 C45,22 85,18 145,20 L235,20 C275,20 285,48 282,78 C280,104 248,120 190,118 L92,118 C58,118 45,112 45,98 Z"
              fill="none" stroke="#ff2a85" stroke-width="3"/>
        <line x1="45" y1="86" x2="45" y2="48" stroke="#00f0ff" stroke-width="6"/>
        <line x1="282" y1="55" x2="275" y2="95" stroke="#fbbf24" stroke-width="6"/>
        <text x="162" y="74" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="Orbitron, sans-serif">NEON TUNNEL · SKYBRIDGE</text>
      </svg>`;
  }

  function renderTrackUI() {
    const grid = $("track-grid");
    grid.innerHTML = "";
    Object.values(window.ApexTracks.TRACK_DEFS).forEach((t) => {
      const card = document.createElement("div");
      card.className = `track-card ${state.selectedTrack === t.id ? "selected" : ""}`;
      const tags =
        t.id === "circuit"
          ? ["24m Mirror-Wet Tarmac", "Sunset Coastal Cliffs", "Bay Skyscraper Skyline", "Double-Yellow & FIA Curbs"]
          : ["25m Rain-Slicked Asphalt", "LED Highway Lamps", "Lit Glass Skyscrapers", "Night Rain & Tunnel"];
      card.innerHTML = `
        <div>
          <small style="color:var(--cyan); font-weight:700; letter-spacing:0.12em;">${t.subtitle}</small>
          <h3 style="font-family:var(--font-display); font-size:1.25rem; margin-top:2px;">${t.name}</h3>
        </div>
        ${getTrackPreviewSvg(t.id)}
        <p style="font-size:0.84rem; color:var(--text-muted); line-height:1.45;">${t.description}</p>
        <div class="track-tags">${tags.map((x) => `<span class="track-tag">${x}</span>`).join("")}</div>
      `;
      card.addEventListener("click", () => {
        window.ApexAudio.playClick();
        state.selectedTrack = t.id;
        prefetchGhost(t.id);
        renderTrackUI();
        savePreferencesToServer();
      });
      grid.appendChild(card);
    });

    $("btn-tracks-next").textContent =
      state.flowMode === "event" ? "CONFIRM TRACK & SELECT DIFFICULTY →" : "CONFIRM TRACK & RETURN";
  }

  $("btn-tracks-back").addEventListener("click", () => {
    window.ApexAudio.playClick();
    showScreen("screen-menu");
  });

  $("btn-tracks-next").addEventListener("click", () => {
    window.ApexAudio.playClick();
    savePreferencesToServer();
    if (state.flowMode === "event") {
      renderDifficultyUI();
      showScreen("screen-difficulty");
    } else {
      showScreen("screen-menu");
    }
  });

  // ==================== DIFFICULTY UI ====================
  function renderDifficultyUI() {
    const grid = $("diff-grid");
    grid.innerHTML = "";
    Object.values(window.ApexMathBank.LEVEL_INFO).forEach((lvl) => {
      const card = document.createElement("div");
      card.className = `diff-card ${state.difficultyLevel === lvl.level ? "selected" : ""}`;
      card.innerHTML = `
        <div>
          <small style="color:var(--magenta); font-weight:700; letter-spacing:0.12em;">LEVEL ${lvl.level} · ${lvl.subtitle}</small>
          <h3>${lvl.name}</h3>
          <small style="color:var(--text-muted);">${lvl.timeLimit}s per checkpoint</small>
        </div>
        <div class="diff-topics">
          ${lvl.topics.map((t) => `<span>${t}</span>`).join("")}
        </div>
      `;
      card.addEventListener("click", () => {
        window.ApexAudio.playClick();
        state.difficultyLevel = lvl.level;
        renderDifficultyUI();
        savePreferencesToServer();
      });
      grid.appendChild(card);
    });
  }

  $("btn-diff-back").addEventListener("click", () => {
    window.ApexAudio.playClick();
    showScreen("screen-menu");
  });

  $("btn-diff-start").addEventListener("click", () => {
    window.ApexAudio.playClick();
    savePreferencesToServer();
    if (!state.player) {
      state.flowMode = "event";
      showScreen("screen-register");
      return;
    }
    startRace();
  });

  // ==================== LEADERBOARD & ORGANIZER PIN LOCK ====================
  function openOrganizerPinModal(errMsg = "") {
    $("input-admin-pin").value = "";
    $("pin-error").textContent = errMsg || "";
    $("modal-admin-pin").classList.add("open");
    setTimeout(() => $("input-admin-pin").focus(), 40);
  }

  function updateOrganizerUIState() {
    const unlocked = !!state.organizerPin;
    const btn = $("btn-lb-organizer");
    const th = $("lb-th-manage");
    const expBtn = $("btn-lb-export");
    if (btn) {
      btn.textContent = unlocked ? "🔓 ORGANIZER: UNLOCKED" : "🔒 ORGANIZER MODE";
      btn.classList.toggle("btn-magenta", unlocked);
    }
    if (th) th.style.display = unlocked ? "table-cell" : "none";
    if (expBtn) expBtn.style.display = unlocked ? "inline-flex" : "none";
  }

  $("btn-lb-export").addEventListener("click", async () => {
    window.ApexAudio.playClick();
    if (!state.organizerPin) {
      openOrganizerPinModal();
      return;
    }
    if (!state.serverOnline) {
      showToast("CSV EXPORT REQUIRES ONLINE SERVER", 2.0);
      return;
    }
    try {
      const res = await fetch("/api/export.csv", {
        headers: { "X-Admin-Pin": state.organizerPin },
      });
      if (res.status === 403) {
        state.organizerPin = "";
        sessionStorage.removeItem("apex_organizer_pin");
        updateOrganizerUIState();
        openOrganizerPinModal("Invalid Organizer PIN. Please unlock again.");
        return;
      }
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "apex-overdrive-leaderboard.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (_) {}
  });

  $("btn-lb-organizer").addEventListener("click", () => {
    window.ApexAudio.playClick();
    if (state.organizerPin) {
      state.organizerPin = "";
      sessionStorage.removeItem("apex_organizer_pin");
      updateOrganizerUIState();
      renderLeaderboardTable();
    } else {
      openOrganizerPinModal();
    }
  });

  $("btn-pin-cancel").addEventListener("click", () => {
    window.ApexAudio.playClick();
    $("modal-admin-pin").classList.remove("open");
  });

  $("input-admin-pin").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      $("btn-pin-submit").click();
    }
  });

  $("btn-pin-submit").addEventListener("click", async () => {
    window.ApexAudio.playClick();
    const pin = $("input-admin-pin").value.trim();
    if (!pin) {
      $("pin-error").textContent = "Please enter the Organizer PIN.";
      return;
    }
    let ok = false;
    if (state.serverOnline) {
      try {
        const res = await fetch("/api/organizer/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin }),
        });
        ok = res.ok;
      } catch (_) {}
    } else {
      ok = pin === "2026";
    }
    if (!ok) {
      $("pin-error").textContent = "Incorrect PIN. Try again.";
      return;
    }
    state.organizerPin = pin;
    sessionStorage.setItem("apex_organizer_pin", pin);
    $("modal-admin-pin").classList.remove("open");
    updateOrganizerUIState();
    renderLeaderboardTable();
  });

  function renderLeaderboardTable(newRanks = null) {
    updateOrganizerUIState();
    const unlocked = !!state.organizerPin;
    const tbody = $("lb-tbody");
    tbody.innerHTML = "";
    const entries = state.leaderboardEntries;
    const activeLower = state.player ? state.player.username.toLowerCase() : null;

    if (!entries.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="${unlocked ? 7 : 6}" style="text-align:center; padding:28px; color:var(--text-muted);">
            No completed races recorded yet. Be the first racer on the Top-15 Leaderboard!
          </td>
        </tr>`;
    } else {
      entries.forEach((e) => {
        const tr = document.createElement("tr");
        const key = e.username.toLowerCase();
        const isCurrent = activeLower && key === activeLower;
        const prevRank = state.prevRanksByUser.get(key);
        const improved = prevRank && newRanks && e.rank < prevRank;

        tr.className = [
          e.rank <= 3 ? `rank-${e.rank}` : "",
          isCurrent ? "current-player" : "",
          improved ? "rank-updated" : "",
        ]
          .filter(Boolean)
          .join(" ");

        const medal = e.rank === 1 ? "🥇 " : e.rank === 2 ? "🥈 " : e.rank === 3 ? "🥉 " : "";
        const deltaBadge = improved ? ` <span class="badge" style="padding:2px 6px; font-size:0.65rem;">▲</span>` : "";

        tr.innerHTML = `
          <td>${medal}#${Number(e.rank)}${deltaBadge}</td>
          <td>${escapeHtml(e.username)}${isCurrent ? ' <span class="badge" style="padding:2px 7px; font-size:0.65rem;">YOU</span>' : ""}</td>
          <td><strong>${Number(e.totalEventPoints) || 0}</strong> PTS</td>
          <td>${formatTime(e.qualifyingTime || e.bestRaceTime)}</td>
          <td>${Number(e.mathAccuracy) || 0}%</td>
          <td>${Number(e.racesPlayed) || 0}</td>
        `;

        if (unlocked) {
          const actionTd = document.createElement("td");
          actionTd.style.textAlign = "right";
          actionTd.style.whiteSpace = "nowrap";
          const rmBtn = document.createElement("button");
          rmBtn.type = "button";
          rmBtn.className = "btn-remove";
          rmBtn.textContent = "REMOVE";
          rmBtn.title = `Remove ${e.username} from leaderboard`;
          rmBtn.addEventListener("click", () => {
            window.ApexAudio.playClick();
            actionTd.innerHTML = "";
            const confirmBtn = document.createElement("button");
            confirmBtn.type = "button";
            confirmBtn.className = "btn-remove btn-confirm-del";
            confirmBtn.textContent = "CONFIRM";
            confirmBtn.addEventListener("click", () => {
              window.ApexAudio.playClick();
              removePlayerFromLeaderboard(e.username);
            });
            const cancelBtn = document.createElement("button");
            cancelBtn.type = "button";
            cancelBtn.className = "btn-remove";
            cancelBtn.style.marginLeft = "6px";
            cancelBtn.textContent = "CANCEL";
            cancelBtn.addEventListener("click", () => renderLeaderboardTable());
            actionTd.appendChild(confirmBtn);
            actionTd.appendChild(cancelBtn);
          });
          actionTd.appendChild(rmBtn);
          tr.appendChild(actionTd);
        }
        tbody.appendChild(tr);
      });
    }

    const outsideCard = $("lb-outside-card");
    if (state.player && state.player.racesPlayed > 0 && (!state.player.rank || state.player.rank > 15)) {
      outsideCard.style.display = "flex";
      outsideCard.innerHTML = `
        <span>Your Position: <strong>#${Number(state.player.rank) || "-"}</strong> · ${escapeHtml(state.player.username)} (${Number(state.player.totalEventPoints) || 0} PTS · Best Time ${formatTime(state.player.qualifyingTime)})</span>
        <span style="font-size:0.8rem; color:var(--cyan);">Complete faster races &amp; boost math accuracy to break into Top 15!</span>
      `;
    } else {
      outsideCard.style.display = "none";
    }

    $("lb-lan-note").textContent = state.serverOnline
      ? `Cross-Device Live Sync Active · Other school computers can join at: ${state.lanUrl}`
      : "Local-Only Mode: Start the Python server (python app.py) to share this leaderboard live across all school computers.";
  }

  function setLeaderboardMaximized(active) {
    const lbScreen = $("screen-leaderboard");
    const btn = $("btn-lb-maximize");
    const enabled = Boolean(active);
    if (lbScreen) lbScreen.classList.toggle("lb-maximized", enabled);
    document.body.classList.toggle("lb-solo-mode", enabled);
    if (btn) {
      btn.textContent = enabled ? "✕ MINIMIZE" : "⛶ MAXIMIZE";
      btn.title = enabled ? "Exit Full-Screen Leaderboard (Esc)" : "Maximize Leaderboard Solo View";
      btn.classList.toggle("btn-magenta", enabled);
    }
  }

  $("btn-lb-maximize").addEventListener("click", () => {
    window.ApexAudio.playClick();
    const isMax = $("screen-leaderboard").classList.contains("lb-maximized");
    setLeaderboardMaximized(!isMax);
  });

  $("btn-lb-refresh").addEventListener("click", () => {
    window.ApexAudio.playClick();
    fetchLeaderboard();
  });

  $("btn-lb-back").addEventListener("click", () => {
    window.ApexAudio.playClick();
    setLeaderboardMaximized(false);
    showScreen(state.prevScreenBeforeLeaderboard || "screen-menu");
  });

  // ==================== SETTINGS & HOW-TO MODALS ====================
  function isRacingLineVisible() {
    if (typeof race.racingLineOverride === "boolean") return race.racingLineOverride;
    const mode = state.settings.racingLine || "auto";
    if (mode === "on") return true;
    if (mode === "off") return false;
    return state.difficultyLevel <= 2;
  }

  function applySettingsToRuntime() {
    const s = state.settings;
    engine.setQuality(s.quality);
    engine.setCameraModeIndex(Number(s.defaultCamera) || 0);
    window.ApexAudio.setVolumes({
      master: s.masterVol / 100,
      music: s.musicVol / 100,
      sfx: s.sfxVol / 100,
      muted: s.muted,
    });
    if ($("hud-fps-badge")) {
      $("hud-fps-badge").style.display = s.showFps ? "inline-flex" : "none";
    }
    if ($("hud-btn-line")) {
      $("hud-btn-line").classList.toggle("active", isRacingLineVisible());
    }
    updateTouchControlsVisibility();
  }

  function updateTouchControlsVisibility() {
    const tc = $("touch-controls");
    const isTouchCapable = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    const mode = state.settings.touchMode;
    const shouldShow = mode === "on" || (mode === "auto" && isTouchCapable);
    tc.classList.toggle("visible", shouldShow && state.currentScreen === "screen-race");
  }

  function openSettingsModal() {
    const s = state.settings;
    $("set-quality").value = s.quality;
    $("set-master-vol").value = s.masterVol;
    $("set-music-vol").value = s.musicVol;
    $("set-sfx-vol").value = s.sfxVol;
    $("set-camera").value = String(s.defaultCamera);
    $("set-sensitivity").value = s.sensitivity;
    $("set-ghost").value = s.showGhost === false ? "off" : "on";
    $("set-line").value = s.racingLine || "auto";
    $("set-fps").value = s.showFps ? "on" : "off";
    $("set-touch").value = s.touchMode;
    $("set-mute-btn").textContent = s.muted ? "MUTED" : "UNMUTED";
    $("modal-settings").classList.add("open");
    syncScreenMusic();
  }

  $("set-quality").addEventListener("change", (e) => {
    state.settings.quality = e.target.value;
    saveSettings(state.settings);
    applySettingsToRuntime();
  });
  $("set-master-vol").addEventListener("input", (e) => {
    state.settings.masterVol = Number(e.target.value);
    saveSettings(state.settings);
    applySettingsToRuntime();
  });
  $("set-music-vol").addEventListener("input", (e) => {
    state.settings.musicVol = Number(e.target.value);
    saveSettings(state.settings);
    applySettingsToRuntime();
  });
  $("set-sfx-vol").addEventListener("input", (e) => {
    state.settings.sfxVol = Number(e.target.value);
    saveSettings(state.settings);
    applySettingsToRuntime();
  });
  $("set-mute-btn").addEventListener("click", () => {
    state.settings.muted = !state.settings.muted;
    $("set-mute-btn").textContent = state.settings.muted ? "MUTED" : "UNMUTED";
    saveSettings(state.settings);
    applySettingsToRuntime();
  });
  $("set-camera").addEventListener("change", (e) => {
    state.settings.defaultCamera = Number(e.target.value);
    saveSettings(state.settings);
    applySettingsToRuntime();
    $("hud-cam-label").textContent = engine.getCameraMode().label;
  });
  $("set-sensitivity").addEventListener("input", (e) => {
    state.settings.sensitivity = Number(e.target.value);
    saveSettings(state.settings);
  });
  $("set-ghost").addEventListener("change", (e) => {
    state.settings.showGhost = e.target.value !== "off";
    saveSettings(state.settings);
  });
  $("set-line").addEventListener("change", (e) => {
    state.settings.racingLine = e.target.value;
    race.racingLineOverride = null;
    saveSettings(state.settings);
    applySettingsToRuntime();
  });
  $("set-fps").addEventListener("change", (e) => {
    state.settings.showFps = e.target.value === "on";
    saveSettings(state.settings);
    applySettingsToRuntime();
  });
  $("set-touch").addEventListener("change", (e) => {
    state.settings.touchMode = e.target.value;
    saveSettings(state.settings);
    updateTouchControlsVisibility();
  });

  $("btn-settings-close").addEventListener("click", () => {
    window.ApexAudio.playClick();
    $("modal-settings").classList.remove("open");
    syncScreenMusic();
  });

  $("btn-howto-close").addEventListener("click", () => {
    $("modal-howto").classList.remove("open");
    syncScreenMusic();
  });
  $("btn-howto-ok").addEventListener("click", () => {
    $("modal-howto").classList.remove("open");
    syncScreenMusic();
  });

  // ==================== RACE STATE & GAMEPLAY ====================
  const race = {
    active: false,
    paused: false,
    // Strict FSM: 'idle' | 'grid_intro' | 'countdown' | 'racing' | 'math_decel' | 'math' | 'math_launch' | 'photo_finish' | 'finished'
    phase: "idle",
    track: null,
    racers: [],
    player: null,
    elapsed: 0,
    gridIntroTimer: 0,
    countdownTimer: 3.5,
    lastGantryPods: 0,
    goBannerTimer: 0,
    mathDecelTimer: 0,
    mathLaunchTimer: 0,
    photoFinishTimer: 0,
    nextCheckpointIdx: 0,
    // Aligned with 3D gantries: Gate 1 at u=0.66 (Lap 1), Gate 2 at u=0.33 (Lap 2), Gate 3 at u=0.92 (Lap 2)
    checkpointThresholds: [0.66, 1.33, 1.92],
    triggeredSectors: new Set(),
    lastSplitElapsed: 0,
    splitDeltaTimer: 0,
    lastTrapLap: 0,
    peakSpeedTrapKmh: 0,
    speedTrapBonus: 0,
    mathPoints: 0,
    starsCollected: 0,
    starPoints: 0,
    starCombo: 0,
    starComboTimer: 0,
    skillPointsBanked: 0,
    chainRawPts: 0,
    chainCount: 0,
    chainTimer: 0,
    cooldowns: new Map(),
    continuousDriftSec: 0,
    continuousDraftSec: 0,
    recentWallHitTimer: 0,
    rivalPassState: new Map(),
    correctCount: 0,
    incorrectCount: 0,
    streak: 0,
    answerTimes: [],
    pendingNitroSurge: false,
    activeQuestion: null,
    mathTimeLeft: 0,
    mathTimeMax: 22,
    mathAnswered: false,
    lastRank: 1,
    toastTimer: 0,
    toastPriority: 0,
    totalLaps: 2,
    finishTimeoutId: null,
    racingLineOverride: null,
    packExpanded: false,
    ghostSamples: [],
    ghostNextSampleT: 0,
    ghostCursor: 0,
    _prevPlayerX: 0,
    _prevPlayerZ: 0,
    _fpsFrames: 0,
    _fpsAccum: 0,
    currentFps: 60,
  };

  const input = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    handbrake: false,
    nitro: false,
    lookBack: false,
  };

  function resetInputs() {
    input.throttle = false;
    input.brake = false;
    input.left = false;
    input.right = false;
    input.handbrake = false;
    input.nitro = false;
    input.lookBack = false;
  }

  function isHotkeysLocked() {
    return (
      race.phase === "math" ||
      race.phase === "math_decel" ||
      race.phase === "photo_finish" ||
      race.phase === "finished"
    );
  }

  function showToast(msg, duration = 1.9, priority = 1) {
    if (race.toastTimer > 0 && priority < race.toastPriority) return;
    const el = $("event-toast");
    el.textContent = msg;
    el.style.display = "inline-block";
    race.toastTimer = duration;
    race.toastPriority = priority;
  }

  function getChainMultiplier(count) {
    if (count >= 3) return 2.0;
    if (count === 2) return 1.5;
    return 1.0;
  }

  function bankSkillChain() {
    if (race.chainRawPts <= 0) return;
    const gain = Math.round(race.chainRawPts * getChainMultiplier(race.chainCount));
    const room = Math.max(0, 180 - race.skillPointsBanked);
    const added = Math.min(room, gain);
    race.skillPointsBanked += added;
    race.chainRawPts = 0;
    race.chainCount = 0;
    race.chainTimer = 0;
    if (added > 0) {
      showToast(`SKILL BANKED +${added} PTS`, 1.4, 1);
    }
  }

  function addSkillEvent(label, basePts, cdKey = null, cdSec = 0) {
    if (race.skillPointsBanked >= 180) return false;
    if (cdKey && cdSec > 0) {
      const nextOk = race.cooldowns.get(cdKey) || 0;
      if (race.elapsed < nextOk) return false;
      race.cooldowns.set(cdKey, race.elapsed + cdSec);
    }
    race.chainRawPts += basePts;
    race.chainCount += 1;
    race.chainTimer = 4.2;
    const mult = getChainMultiplier(race.chainCount);
    showToast(`${label} +${basePts}${mult > 1 ? ` (×${mult.toFixed(1)})` : ""}`, 1.5, 2);
    return true;
  }

  function computeGhostPose() {
    const gData = engine.ghostData;
    if (!gData || !Array.isArray(gData.samples) || gData.samples.length < 2 || !race.track) return null;
    const samples = gData.samples;
    const t = race.elapsed;
    if (t <= samples[0].t) {
      const s0 = race.track.getSampleAtProgress(samples[0].s);
      return {
        x: s0.pos.x + s0.right.x * samples[0].l,
        y: s0.pos.y,
        z: s0.pos.z + s0.right.z * samples[0].l,
        yaw: Math.atan2(-s0.tan.x, -s0.tan.z),
        speed: samples[0].spd || 40,
      };
    }
    if (t >= samples[samples.length - 1].t) return null;
    while (race.ghostCursor < samples.length - 2 && samples[race.ghostCursor + 1].t < t) {
      race.ghostCursor += 1;
    }
    while (race.ghostCursor > 0 && samples[race.ghostCursor].t > t) {
      race.ghostCursor -= 1;
    }
    const a = samples[race.ghostCursor];
    const b = samples[race.ghostCursor + 1] || a;
    const span = Math.max(0.001, b.t - a.t);
    const frac = Math.max(0, Math.min(1, (t - a.t) / span));
    let ds = b.s - a.s;
    if (ds < -0.5) ds += 1.0;
    else if (ds > 0.5) ds -= 1.0;
    const u = (a.s + ds * frac + 1) % 1;
    const lat = a.l + (b.l - a.l) * frac;
    const sp = a.spd !== undefined ? a.spd + ((b.spd || a.spd) - a.spd) * frac : 50;
    const roadS = race.track.getSampleAtProgress(u);
    return {
      x: roadS.pos.x + roadS.right.x * lat,
      y: roadS.pos.y,
      z: roadS.pos.z + roadS.right.z * lat,
      yaw: Math.atan2(-roadS.tan.x, -roadS.tan.z),
      speed: sp,
    };
  }

  function flashSectorSplitDelta(sectorIdx) {
    const sectorTime = Math.max(0.5, race.elapsed - race.lastSplitElapsed);
    race.lastSplitElapsed = race.elapsed;
    const trk = state.selectedTrack;
    if (!state.sessionBestSplits[trk]) state.sessionBestSplits[trk] = [Infinity, Infinity, Infinity];
    if (!state.personalBestSplits[trk]) state.personalBestSplits[trk] = [Infinity, Infinity, Infinity];

    const sessBest = state.sessionBestSplits[trk][sectorIdx];
    const persBest = state.personalBestSplits[trk][sectorIdx];
    const el = $("hud-split-delta");
    if (!el) return;

    let cls = "amber";
    let ref = Number.isFinite(persBest) ? persBest : Number.isFinite(sessBest) ? sessBest : sectorTime;
    const delta = sectorTime - ref;
    const sign = delta <= 0 ? "-" : "+";
    el.textContent = `S${sectorIdx + 1} ${sectorTime.toFixed(1)}s (${sign}${Math.abs(delta).toFixed(2)}s)`;

    if (sectorTime < sessBest) {
      state.sessionBestSplits[trk][sectorIdx] = sectorTime;
      state.personalBestSplits[trk][sectorIdx] = Math.min(persBest, sectorTime);
      cls = "purple";
    } else if (sectorTime < persBest) {
      state.personalBestSplits[trk][sectorIdx] = sectorTime;
      cls = "green";
    } else {
      cls = "amber";
    }
    el.className = `hud-split-delta visible ${cls}`;
    race.splitDeltaTimer = 3.2;
  }

  function startRace() {
    if (race.finishTimeoutId) {
      clearTimeout(race.finishTimeoutId);
      race.finishTimeoutId = null;
    }
    resetInputs();
    mathBank.resetRaceTopics();
    engine.clearPooledEffects();

    const playerSpec = window.ApexCars.resolveCarSpec(state.selectedCar);
    window.ApexAudio.setMusicDuck(1.0);
    window.ApexAudio.playMusicTrack("main", { restart: true });
    window.ApexAudio.startRaceEngine(playerSpec.engineType);

    race.active = true;
    race.paused = false;
    race.phase = "grid_intro";
    race.elapsed = 0;
    race.gridIntroTimer = 2.4;
    race.countdownTimer = 3.5;
    race.lastGantryPods = 0;
    race.goBannerTimer = 0;
    race.mathDecelTimer = 0;
    race.mathLaunchTimer = 0;
    race.photoFinishTimer = 0;
    race.nextCheckpointIdx = 0;
    race.triggeredSectors = new Set();
    race.lastSplitElapsed = 0;
    race.splitDeltaTimer = 0;
    race.lastTrapLap = 0;
    race.peakSpeedTrapKmh = 0;
    race.speedTrapBonus = 0;
    race.mathPoints = 0;
    race.starsCollected = 0;
    race.starPoints = 0;
    race.starCombo = 0;
    race.starComboTimer = 0;
    race.skillPointsBanked = 0;
    race.chainRawPts = 0;
    race.chainCount = 0;
    race.chainTimer = 0;
    race.cooldowns = new Map();
    race.continuousDriftSec = 0;
    race.continuousDraftSec = 0;
    race.recentWallHitTimer = 0;
    race.rivalPassState = new Map();
    race.correctCount = 0;
    race.incorrectCount = 0;
    race.streak = 0;
    race.answerTimes = [];
    race.pendingNitroSurge = false;
    race.mathAnswered = false;
    race.toastTimer = 0;
    race.toastPriority = 0;
    race.racingLineOverride = null;
    race.packExpanded = false;
    race.ghostSamples = [];
    race.ghostNextSampleT = 0;
    race.ghostCursor = 0;

    $("countdown-text").textContent = "GRID FORMATION · SPACE TO SKIP";
    $("countdown-text").style.fontSize = "clamp(1.25rem, 2.8vw, 1.9rem)";
    $("event-toast").style.display = "none";
    if ($("hud-split-delta")) $("hud-split-delta").className = "hud-split-delta";
    if ($("hud-speedtrap-badge")) $("hud-speedtrap-badge").style.display = "none";
    if ($("hud-pack-list")) $("hud-pack-list").classList.remove("expanded");
    if ($("hud-btn-line")) $("hud-btn-line").classList.toggle("active", isRacingLineVisible());

    const tempTrack = engine.buildTrackForRace(state.selectedTrack);
    race.totalLaps = tempTrack.def.laps;

    const playerRacer = window.ApexPhysics.createRacerState({
      id: "player",
      name: state.player ? state.player.username : "PLAYER",
      isPlayer: true,
      carSpec: playerSpec,
      track: tempTrack,
      startGridIndex: 2,
    });
    playerRacer.paintHex = state.selectedPaint;
    playerRacer.underglowHex = state.selectedUnderglow;

    const aiSlots = [0, 1, 3];
    const racers = [playerRacer];
    window.ApexPhysics.AI_ROSTER.forEach((ai, idx) => {
      const aiRacer = window.ApexPhysics.createRacerState({
        id: `ai-${idx}`,
        name: ai.name,
        isPlayer: false,
        carSpec: window.ApexCars.resolveCarSpec(ai.carId),
        track: tempTrack,
        startGridIndex: aiSlots[idx] !== undefined ? aiSlots[idx] : idx,
        aiConfig: ai,
      });
      racers.push(aiRacer);
    });

    race.racers = racers;
    race.player = playerRacer;
    race._prevPlayerX = playerRacer.x;
    race._prevPlayerZ = playerRacer.z;
    race.lastRank = 3;

    const cachedGhost = state.cachedGhostByTrack[state.selectedTrack] || null;
    race.track = engine.setupRaceScene(state.selectedTrack, racers, tempTrack, cachedGhost);
    if (race.track.setStartLights) race.track.setStartLights(0);

    const camMode = engine.setCameraModeIndex(state.settings.defaultCamera);
    $("hud-cam-label").textContent = camMode.label;
    $("modal-pause").classList.remove("open");
    $("modal-math").classList.remove("open");
    $("nitro-overlay").classList.remove("active");

    showScreen("screen-race");
    updateTouchControlsVisibility();
  }

  function skipGridIntro() {
    if (!race.active || race.phase !== "grid_intro") return;
    race.phase = "countdown";
    race.countdownTimer = 3.5;
    race.lastGantryPods = 0;
    $("countdown-text").style.fontSize = "";
    $("countdown-text").textContent = "REV FOR LAUNCH";
    window.ApexAudio.playClick();
  }

  function triggerMathCheckpoint() {
    race.phase = "math";
    race.mathAnswered = false;
    resetInputs();
    window.ApexAudio.setMusicDuck(0.5);
    window.ApexAudio.updateRaceEngine({
      speedRatio: 0,
      rpm: 1200,
      throttle: false,
      braking: false,
      slip: 0,
      nitroActive: false,
      onCurb: false,
      paused: true,
    });

    const q = mathBank.nextQuestion(state.difficultyLevel, race.nextCheckpointIdx * 2);
    race.activeQuestion = q;
    race.mathTimeMax = q.timeLimit;
    race.mathTimeLeft = q.timeLimit;

    $("math-sector-badge").textContent = `SECTOR ${race.nextCheckpointIdx + 1} CHECKPOINT`;
    $("math-topic-badge").textContent = `${q.levelName} · ${q.topic}`;
    $("math-streak-badge").textContent = `STREAK ×${race.streak}`;
    $("math-question").textContent = q.prompt;
    $("math-timer-text").textContent = `${q.timeLimit.toFixed(1)}s`;
    $("math-timer-bar").style.width = "100%";

    const fb = $("math-feedback");
    fb.className = "math-feedback";
    fb.classList.remove("visible", "is-correct", "is-wrong");

    const optsEl = $("math-options");
    optsEl.innerHTML = "";
    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "math-opt-btn";
      btn.innerHTML = `<span class="opt-key">${idx + 1}</span><span>${escapeHtml(optText)}</span>`;
      btn.addEventListener("click", () => submitMathAnswer(idx));
      optsEl.appendChild(btn);
    });

    $("modal-math").classList.add("open");
  }

  function submitMathAnswer(chosenIdx) {
    if (race.phase !== "math" || race.mathAnswered) return;
    race.mathAnswered = true;

    const q = race.activeQuestion;
    const elapsedAns = Math.max(0.2, race.mathTimeMax - race.mathTimeLeft);
    race.answerTimes.push(elapsedAns);

    const isCorrect = chosenIdx === q.correctIndex;
    const buttons = Array.from($("math-options").querySelectorAll("button"));
    buttons.forEach((b, idx) => {
      b.disabled = true;
      if (idx === q.correctIndex) b.classList.add("correct");
      else if (idx === chosenIdx && !isCorrect) b.classList.add("wrong");
    });

    const fb = $("math-feedback");
    fb.classList.add("visible");

    if (isCorrect) {
      race.correctCount += 1;
      const basePts = 100;
      const speedBonus = Math.round(50 * Math.max(0, race.mathTimeLeft / race.mathTimeMax));
      const firstAttemptBonus = 25;
      const streakBonus = race.streak * 25;
      const earned = basePts + speedBonus + firstAttemptBonus + streakBonus;
      race.mathPoints += earned;
      race.streak += 1;

      race.player.nitroMeter = Math.min(100, race.player.nitroMeter + 55);
      race.pendingNitroSurge = true;

      window.ApexAudio.playCorrectAnswer();
      fb.classList.add("is-correct");
      $("math-fb-title").textContent = `CORRECT! +${earned} PTS · NITRO SURGE CHARGED!`;
      $("math-fb-detail").textContent = `Breakdown: 100 Base + ${speedBonus} Speed + ${firstAttemptBonus} First Attempt + ${streakBonus} Streak. ${q.explanation}`;
    } else {
      race.incorrectCount += 1;
      race.streak = 0;
      race.pendingNitroSurge = false;
      window.ApexAudio.playIncorrectAnswer();
      fb.classList.add("is-wrong");
      $("math-fb-title").textContent =
        chosenIdx === -1 ? "TIME EXPIRED · 0 PTS" : "INCORRECT ANSWER · 0 PTS";
      $("math-fb-detail").textContent = `Correct Answer: ${q.correctText}. ${q.explanation}`;
    }
  }

  function resumeFromMathCheckpoint() {
    if (race.phase !== "math" || !race.mathAnswered) return;
    window.ApexAudio.playClick();
    window.ApexAudio.setMusicDuck(1.0);
    $("modal-math").classList.remove("open");
    race.nextCheckpointIdx += 1;
    race.phase = "math_launch";
    race.mathLaunchTimer = race.pendingNitroSurge ? 1.2 : 0.75;

    if (race.pendingNitroSurge) {
      race.pendingNitroSurge = false;
      race.player.nitroActive = true;
      race.player.nitroTimer = 2.6;
      race.player.launchBoostTimer = 1.2;
      window.ApexAudio.playNitroActivate();
      showToast("CHECKPOINT NITRO LAUNCH!", 2.0, 3);
    } else {
      showToast(`SECTOR ${race.nextCheckpointIdx + 1} LAUNCH`, 1.4, 2);
    }
  }

  $("btn-math-resume").addEventListener("click", resumeFromMathCheckpoint);

  async function finishRace() {
    if (race.phase === "finished") return;
    race.phase = "finished";
    bankSkillChain();
    window.ApexAudio.stopRaceEngine();
    window.ApexAudio.setMusicDuck(1.0);
    window.ApexAudio.playRaceFinish();
    $("nitro-overlay").classList.remove("active");

    const standings = race.racers
      .slice()
      .sort((a, b) => b.totalProgress - a.totalProgress);
    const position = standings.findIndex((r) => r.isPlayer) + 1;

    const raceTime = Math.max(1.0, race.elapsed);
    const bestLap = race.player.bestLapTime || raceTime / race.totalLaps;
    const maxSpeed = Math.round(race.player.maxSpeedKmh);
    const totalQ = race.correctCount + race.incorrectCount;
    const accuracy = totalQ > 0 ? Math.round((race.correctCount / totalQ) * 1000) / 10 : 0;
    const avgAnswerTime =
      race.answerTimes.length > 0
        ? Math.round((race.answerTimes.reduce((a, b) => a + b, 0) / race.answerTimes.length) * 100) / 100
        : 0;

    // Anti-exploit Racing & Skill Score (<= 450): Completion +50, Pos [180,135,95,60], Speed Trap 15..40, Skill <=180
    const completionPts = 50;
    const posBonuses = [180, 135, 95, 60];
    const posPts = posBonuses[Math.min(3, Math.max(0, position - 1))];
    const trapBonus = Math.min(40, Math.max(0, race.speedTrapBonus));
    const skillPts = Math.min(180, race.skillPointsBanked);
    const racingPoints = Math.min(450, completionPts + posPts + trapBonus + skillPts);
    const starPoints = Math.min(350, race.starPoints);
    const totalScore = race.mathPoints + racingPoints + starPoints;

    const payload = {
      username: state.player ? state.player.username : "Guest",
      trackId: state.selectedTrack,
      carId: state.selectedCar,
      paint: state.selectedPaint,
      underglow: state.selectedUnderglow,
      difficultyLevel: state.difficultyLevel,
      position,
      mathPoints: race.mathPoints,
      racingPoints,
      starPoints,
      starsCollected: race.starsCollected,
      raceTime: Math.round(raceTime * 100) / 100,
      bestLapTime: Math.round(bestLap * 100) / 100,
      maxSpeed,
      speedTrapKmh: race.peakSpeedTrapKmh,
      ghostSamples: race.ghostSamples,
      correctAnswers: race.correctCount,
      incorrectAnswers: race.incorrectCount,
      avgAnswerTime,
    };

    let syncResult;
    if (state.serverOnline) {
      try {
        const res = await fetch("/api/races", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          syncResult = await res.json();
          $("res-sync-badge").textContent = "SYNCED TO LIVE SERVER";
        }
      } catch (_) {}
    }

    if (!syncResult) {
      syncResult = LocalFallbackStore.submitRace(payload);
      $("res-sync-badge").textContent = "SAVED LOCALLY (OFFLINE)";
    }

    state.player = syncResult.player;
    applyLeaderboardPayload({
      entries: syncResult.leaderboard,
      totalRankedPlayers: syncResult.totalRankedPlayers,
    });
    prefetchGhost(state.selectedTrack);

    $("res-headline").textContent = `${ordinal(position)} PLACE · RACE COMPLETE!`;
    $("res-total-score").textContent = `${totalScore} PTS`;
    $("res-math-pts").textContent = `${race.mathPoints} PTS`;
    $("res-racing-pts").textContent = `${racingPoints} PTS`;
    if ($("res-star-pts")) $("res-star-pts").textContent = `${starPoints} PTS`;
    if ($("res-stars-count")) $("res-stars-count").textContent = `★ ${race.starsCollected}`;
    $("res-pos").textContent = ordinal(position);
    $("res-time").textContent = formatTime(raceTime);
    $("res-best-lap").textContent = formatTime(bestLap);
    $("res-max-speed").textContent = `${maxSpeed} km/h`;
    if ($("res-speed-trap")) $("res-speed-trap").textContent = `${race.peakSpeedTrapKmh} km/h`;
    if ($("res-skill-pts")) $("res-skill-pts").textContent = `+${skillPts} PTS`;
    $("res-accuracy").textContent = `${accuracy}%`;
    $("res-correct-wrong").textContent = `${race.correctCount} / ${race.incorrectCount}`;
    $("res-avg-time").textContent = `${avgAnswerTime.toFixed(1)}s`;

    const rankText = syncResult.newRank ? `Rank #${syncResult.newRank}` : "Ranked";
    $("res-rank-text").textContent = syncResult.isNewLeader
      ? `🏆 NEW SCHOOL LEADER! ${state.player.username} is #1!`
      : syncResult.rankImproved
      ? `▲ RANK UP! Current Leaderboard Position: ${rankText}`
      : `Current Leaderboard Position: ${rankText}`;

    $("res-qualify-note").textContent = syncResult.improvedQualifying
      ? "New Personal Best Qualifying Score!"
      : `Best Qualifying Score Kept: ${state.player.totalEventPoints} PTS`;

    race.finishTimeoutId = setTimeout(() => {
      race.finishTimeoutId = null;
      race.active = false;
      showScreen("screen-results");
    }, 900);
  }

  // ==================== RACE HUD, CIRCULAR MINIMAP & PROXIMITY RADAR ====================
  function drawMinimap(ghostPose = null) {
    const canvas = $("minimap-canvas");
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, w * 0.48, 0, Math.PI * 2);
    ctx.clip();

    const samples = race.track.samples;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < samples.length; i += 4) {
      const p = samples[i].pos;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const pad = 20;
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const scale = (w - pad * 2) / span;
    const ox = (w - (maxX - minX) * scale) * 0.5;
    const oz = (h - (maxZ - minZ) * scale) * 0.5;
    const tx = (x) => ox + (x - minX) * scale;
    const tz = (z) => oz + (z - minZ) * scale;

    ctx.beginPath();
    for (let i = 0; i < samples.length; i += 4) {
      const p = samples[i].pos;
      if (i === 0) ctx.moveTo(tx(p.x), tz(p.z));
      else ctx.lineTo(tx(p.x), tz(p.z));
    }
    ctx.closePath();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
    ctx.lineWidth = 4;
    ctx.stroke();

    const gateUs = [0.66, 0.33, 0.92];
    gateUs.forEach((cu, idx) => {
      const s = race.track.getSampleAtProgress(cu);
      ctx.fillStyle =
        idx < race.nextCheckpointIdx
          ? "#10b981"
          : idx === race.nextCheckpointIdx
          ? "#fbbf24"
          : "#a855f7";
      ctx.beginPath();
      ctx.arc(tx(s.pos.x), tz(s.pos.z), idx === race.nextCheckpointIdx ? 4.4 : 3.1, 0, Math.PI * 2);
      ctx.fill();
    });

    if (race.track.stars) {
      ctx.fillStyle = "rgba(253, 224, 71, 0.85)";
      for (const st of race.track.stars) {
        if (st.collected) continue;
        ctx.beginPath();
        ctx.arc(tx(st.x), tz(st.z), 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (ghostPose && state.settings.showGhost !== false) {
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath();
      ctx.arc(tx(ghostPose.x), tz(ghostPose.z), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    race.racers.forEach((r) => {
      ctx.fillStyle = r.isPlayer ? "#00f0ff" : "#ff2a85";
      ctx.beginPath();
      ctx.arc(tx(r.x), tz(r.z), r.isPlayer ? 4.8 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawProximityRadar(player) {
    const wrap = $("hud-radar-wrap");
    const canvas = $("hud-radar-canvas");
    if (!wrap || !canvas || !player) return;

    const isDriving = race.phase === "racing" || race.phase === "math_launch";
    if (!isDriving) {
      wrap.classList.remove("active");
      return;
    }

    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);

    const nearby = [];
    for (const r of race.racers) {
      if (r.isPlayer) continue;
      const dx = r.x - player.x;
      const dz = r.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d <= 24.0) {
        nearby.push({
          d,
          relRight: dx * rightX + dz * rightZ,
          relFwd: dx * fwdX + dz * fwdZ,
        });
      }
    }

    if (!nearby.length) {
      wrap.classList.remove("active");
      return;
    }

    wrap.classList.add("active");
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.clearRect(0, 0, w, h);

    // Subtle 12m & 24m rings
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.stroke();

    // Player chevron in center
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx - 5.5, cy + 6);
    ctx.lineTo(cx + 5.5, cy + 6);
    ctx.closePath();
    ctx.fill();

    for (const rv of nearby) {
      const rx = cx + (rv.relRight / 24) * 52;
      const ry = cy - (rv.relFwd / 24) * 52;
      ctx.fillStyle = rv.d < 6.5 ? "#ef4444" : "#fbbf24";
      ctx.beginPath();
      ctx.arc(rx, ry, rv.d < 6.5 ? 5.2 : 4.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function updateRaceHUD(ghostPose = null) {
    const p = race.player;
    if (!p) return;

    const standings = race.racers.slice().sort((a, b) => b.totalProgress - a.totalProgress);
    const pos = standings.findIndex((r) => r.isPlayer) + 1;

    if (pos < race.lastRank && race.phase === "racing" && race.elapsed > 3) {
      engine.triggerOvertakeCamera();
      window.ApexAudio.playOvertake();
      showToast(`OVERTAKE! MOVED UP TO ${ordinal(pos)}`, 1.4, 1);
    }
    race.lastRank = pos;

    $("hud-pos").innerHTML = `${ordinal(pos)}<span style="font-size: 0.95rem; color: #cbd5e1; opacity: 0.9;">/4</span>`;
    $("hud-lap").textContent = `LAP ${Math.min(race.totalLaps, p.lap)}/${race.totalLaps}`;
    $("hud-sector").textContent = `SECTOR ${Math.min(3, race.nextCheckpointIdx + 1)}/3`;
    $("hud-points").textContent = String(race.mathPoints + race.starPoints + race.skillPointsBanked + race.speedTrapBonus);
    if ($("hud-stars")) $("hud-stars").textContent = `★ ${race.starsCollected}`;
    $("hud-streak").textContent = `×${race.streak}`;
    $("hud-timer").textContent = formatTime(race.elapsed);
    $("hud-best-lap").textContent = formatTime(p.bestLapTime);

    const chainPill = $("hud-skill-chain");
    if (chainPill) {
      if (race.chainRawPts > 0) {
        const mult = getChainMultiplier(race.chainCount);
        chainPill.style.display = "inline-block";
        chainPill.textContent = `CHAIN ${Math.round(race.chainRawPts)} ×${mult.toFixed(1)}`;
      } else {
        chainPill.style.display = "none";
      }
    }

    if (race.nextCheckpointIdx < race.checkpointThresholds.length) {
      const remProg = Math.max(0, race.checkpointThresholds[race.nextCheckpointIdx] - p.totalProgress);
      const meters = Math.round(remProg * race.track.totalLength);
      $("hud-next-gate").textContent = `MATH GATE ${race.nextCheckpointIdx + 1}: ${meters}m`;
    } else {
      const finProg = Math.max(0, race.totalLaps - p.totalProgress);
      $("hud-next-gate").textContent = `FINISH LINE: ${Math.round(finProg * race.track.totalLength)}m`;
    }

    const kmh = Math.max(0, Math.round(Math.abs(p.displayKmh !== undefined ? p.displayKmh : p.speed * 3.6)));
    $("hud-speed").textContent = String(kmh);

    const gearText = p.gear < 0 ? "R" : kmh < 2 ? "N" : `G${p.gear || 1}`;
    $("hud-gear").textContent = gearText;

    const rpmVal = p.rpm || 1200;
    const rpmNorm = Math.max(0, Math.min(1, rpmVal / 8000));
    $("hud-rpm-arc").style.strokeDashoffset = String(Math.round(235 * (1 - rpmNorm)));
    $("hud-rpm-text").textContent = `${rpmVal.toLocaleString()} RPM`;

    const launchArc = $("hud-launch-zone");
    if (launchArc) {
      launchArc.classList.toggle("visible", race.phase === "countdown");
    }

    $("hud-nitro-fill").style.width = `${Math.round(p.nitroMeter)}%`;
    $("hud-nitro-pct").textContent = `${Math.round(p.nitroMeter)}%`;
    $("nitro-overlay").classList.toggle("active", p.nitroActive);

    const tickerEl = $("hud-pack-ticker");
    if (tickerEl) {
      const nearestRival = standings.find((r) => !r.isPlayer);
      if (nearestRival) {
        const diffM = Math.round((nearestRival.totalProgress - p.totalProgress) * race.track.totalLength);
        const gapStr = diffM >= 0 ? `+${diffM}m` : `${diffM}m`;
        tickerEl.textContent = `PACK · ${ordinal(pos)} · ${nearestRival.name} ${gapStr}`;
      } else {
        tickerEl.textContent = `PACK · ${ordinal(pos)}/4`;
      }
    }

    const packEl = $("hud-pack-list");
    if (packEl && race.packExpanded) {
      packEl.innerHTML = standings
        .map((r, i) => {
          const diffM = Math.round((r.totalProgress - p.totalProgress) * race.track.totalLength);
          const gapText = r.isPlayer ? "YOU" : diffM >= 0 ? `+${diffM}m` : `${diffM}m`;
          return `<div class="pack-row ${r.isPlayer ? "is-you" : ""}">
            <span>P${i + 1} ${escapeHtml(r.name)}</span>
            <span style="color:${r.isPlayer ? "#00f0ff" : diffM >= 0 ? "#fde047" : "#f87171"}">${gapText}</span>
          </div>`;
        })
        .join("");
    }

    const isRacingPhase = race.phase === "racing" || race.phase === "math_launch";
    if ($("hud-draft-badge")) $("hud-draft-badge").classList.toggle("active", !!p.drafting && isRacingPhase);

    drawProximityRadar(p);
    drawMinimap(ghostPose);
  }

  // ==================== PAUSE / RESULTS BUTTONS ====================
  function togglePause() {
    if (!race.active || (race.phase !== "racing" && race.phase !== "math_launch")) return;
    race.paused = !race.paused;
    $("modal-pause").classList.toggle("open", race.paused);
    if (race.paused) {
      resetInputs();
      window.ApexAudio.updateRaceEngine({ speedRatio: 0, rpm: 1200, throttle: false, braking: false, slip: 0, nitroActive: false, onCurb: false, paused: true });
    }
  }

  $("hud-pack-ticker").addEventListener("click", () => {
    window.ApexAudio.playClick();
    race.packExpanded = !race.packExpanded;
    $("hud-pack-list").classList.toggle("expanded", race.packExpanded);
  });

  $("hud-btn-pause").addEventListener("click", togglePause);
  $("hud-btn-cam").addEventListener("click", () => {
    if (isHotkeysLocked()) return;
    const m = engine.cycleCamera();
    $("hud-cam-label").textContent = m.label;
  });
  $("hud-btn-line").addEventListener("click", () => {
    if (isHotkeysLocked()) return;
    race.racingLineOverride = !isRacingLineVisible();
    $("hud-btn-line").classList.toggle("active", isRacingLineVisible());
    showToast(isRacingLineVisible() ? "RACING LINE ON" : "RACING LINE OFF", 1.1, 1);
  });
  $("hud-btn-reset").addEventListener("click", () => {
    if (race.active && !isHotkeysLocked() && (race.phase === "racing" || race.phase === "math_launch")) {
      window.ApexPhysics.resetRacerToTrack(race.player, race.track);
      showToast("VEHICLE RESET", 1.2, 2);
    }
  });

  $("btn-pause-resume").addEventListener("click", togglePause);
  $("btn-pause-restart").addEventListener("click", () => {
    $("modal-pause").classList.remove("open");
    startRace();
  });
  $("btn-pause-settings").addEventListener("click", openSettingsModal);
  $("btn-pause-menu").addEventListener("click", () => {
    $("modal-pause").classList.remove("open");
    race.active = false;
    race.phase = "idle";
    engine.clearPooledEffects();
    window.ApexAudio.stopRaceEngine();
    showScreen("screen-menu");
  });

  $("btn-res-replay").addEventListener("click", () => {
    window.ApexAudio.playClick();
    startRace();
  });
  $("btn-res-menu").addEventListener("click", () => {
    window.ApexAudio.playClick();
    race.phase = "idle";
    engine.clearPooledEffects();
    showScreen("screen-menu");
  });
  $("btn-res-leaderboard").addEventListener("click", () => {
    window.ApexAudio.playClick();
    state.prevScreenBeforeLeaderboard = "screen-results";
    showScreen("screen-leaderboard");
  });
  $("btn-res-next-player").addEventListener("click", () => {
    window.ApexAudio.playClick();
    state.player = null;
    state.flowMode = "event";
    race.phase = "idle";
    engine.clearPooledEffects();
    $("input-username").value = "";
    $("reg-profile-preview").style.display = "none";
    showScreen("screen-register");
    $("input-username").focus();
  });

  $("game-canvas").addEventListener("click", () => {
    if (race.active && race.phase === "grid_intro") {
      skipGridIntro();
    }
  });

  // ==================== KEYBOARD & TOUCH INPUT ====================
  function setKeyState(code, isDown) {
    if (isDown && isHotkeysLocked()) return;
    if (code === "KeyW" || code === "ArrowUp") input.throttle = isDown;
    if (code === "KeyS" || code === "ArrowDown") input.brake = isDown;
    if (code === "KeyA" || code === "ArrowLeft") input.left = isDown;
    if (code === "KeyD" || code === "ArrowRight") input.right = isDown;
    if (code === "Space") input.handbrake = isDown;
    if (code === "ShiftLeft" || code === "ShiftRight" || code === "KeyN") input.nitro = isDown;
    if (code === "KeyB") input.lookBack = isDown;
  }

  window.addEventListener("keydown", (e) => {
    if (
      e.code === "Escape" &&
      $("screen-leaderboard") &&
      $("screen-leaderboard").classList.contains("active") &&
      $("screen-leaderboard").classList.contains("lb-maximized") &&
      !$("modal-admin-pin").classList.contains("open")
    ) {
      e.preventDefault();
      setLeaderboardMaximized(false);
      return;
    }
    const ae = document.activeElement;
    if (ae && ae.tagName === "INPUT" && ae.closest(".screen.active, .modal-backdrop.open")) return;

    if (race.active && race.phase === "grid_intro" && e.code === "Space" && !e.repeat) {
      e.preventDefault();
      skipGridIntro();
      return;
    }

    if (race.active && race.phase === "math") {
      const keyMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
      if (!race.mathAnswered && e.code in keyMap) {
        submitMathAnswer(keyMap[e.code]);
        return;
      }
      if (race.mathAnswered && (e.code === "Enter" || e.code === "Space")) {
        e.preventDefault();
        resumeFromMathCheckpoint();
        return;
      }
      return;
    }

    if (isHotkeysLocked()) return;
    setKeyState(e.code, true);

    if (race.active && !e.repeat) {
      if (e.code === "KeyC") {
        const m = engine.cycleCamera();
        $("hud-cam-label").textContent = m.label;
      } else if (e.code === "KeyL") {
        race.racingLineOverride = !isRacingLineVisible();
        if ($("hud-btn-line")) $("hud-btn-line").classList.toggle("active", isRacingLineVisible());
        showToast(isRacingLineVisible() ? "RACING LINE ON" : "RACING LINE OFF", 1.1, 1);
      } else if (e.code === "Escape") {
        togglePause();
      } else if (e.code === "KeyR" && (race.phase === "racing" || race.phase === "math_launch")) {
        window.ApexPhysics.resetRacerToTrack(race.player, race.track);
        showToast("VEHICLE RESET", 1.2, 2);
      }
    }
  });

  window.addEventListener("keyup", (e) => setKeyState(e.code, false));

  function bindTouchButton(btnId, prop) {
    const el = $(btnId);
    const down = (ev) => {
      ev.preventDefault();
      if (isHotkeysLocked()) return;
      input[prop] = true;
      el.classList.add("active");
    };
    const up = (ev) => {
      ev.preventDefault();
      input[prop] = false;
      el.classList.remove("active");
    };
    el.addEventListener("touchstart", down, { passive: false });
    el.addEventListener("touchend", up, { passive: false });
    el.addEventListener("touchcancel", up, { passive: false });
    el.addEventListener("mousedown", down);
    el.addEventListener("mouseup", up);
    el.addEventListener("mouseleave", up);
  }

  bindTouchButton("touch-left", "left");
  bindTouchButton("touch-right", "right");
  bindTouchButton("touch-gas", "throttle");
  bindTouchButton("touch-brake", "brake");
  bindTouchButton("touch-nitro", "nitro");
  bindTouchButton("touch-rear", "lookBack");
  $("touch-cam").addEventListener("click", () => {
    if (isHotkeysLocked()) return;
    const m = engine.cycleCamera();
    $("hud-cam-label").textContent = m.label;
  });

  window.addEventListener("blur", resetInputs);

  // ==================== MAIN ANIMATION LOOP ====================
  let lastTime = performance.now();
  let totalSec = 0;

  function crossedProgressU(prevU, currU, targetU) {
    if (currU >= prevU) return targetU >= prevU && targetU <= currU;
    return targetU >= prevU || targetU <= currU;
  }

  function stepGameplayTick(dt, simDt) {
    race.elapsed += simDt;
    const sens = state.settings.sensitivity / 100;
    const stopping = race.phase === "math_decel";
    const p = race.player;
    const prevU = p.u;
    race._prevPlayerX = p.x;
    race._prevPlayerZ = p.z;

    const pRes = window.ApexPhysics.stepPlayerPhysics(
      p,
      input,
      race.track,
      simDt,
      sens,
      stopping,
      race.racers
    );

    if (pRes.collidedWall && pRes.impactStrength > 0.12) {
      race.recentWallHitTimer = 1.25;
      window.ApexAudio.playCollision(pRes.impactStrength);
      engine.triggerWallImpact(pRes.impactStrength);
      if (pRes.impactStrength > 0.25 && race.chainRawPts > 0) {
        race.chainRawPts = 0;
        race.chainCount = 0;
        race.chainTimer = 0;
        showToast("CHAIN LOST · WALL HIT", 1.3, 2);
      }
      const sparkCount = state.settings.quality === "low" ? 2 : 5;
      for (let k = 0; k < sparkCount; k++) {
        engine.spawnParticle(
          p.x,
          p.y + 0.45,
          p.z,
          k % 2 === 0 ? "#fbbf24" : "#f97316",
          (Math.random() - 0.5) * 11,
          2.5 + Math.random() * 3,
          (Math.random() - 0.5) * 11,
          0.34,
          0.18
        );
      }
    }

    // AI opponents advance smoothly during racing / math_launch / photo_finish
    if (!stopping) {
      for (const r of race.racers) {
        if (!r.isPlayer) {
          window.ApexPhysics.stepAIPhysics(
            r,
            race.racers,
            race.track,
            simDt,
            state.difficultyLevel,
            race.elapsed,
            race.totalLaps
          );
        }
      }
      const carHits = window.ApexPhysics.resolveCarCollisions(race.racers);
      if (carHits.length > 0) {
        race.recentWallHitTimer = 1.0;
        window.ApexAudio.playCollision(carHits[0].intensity);
      }
    }

    const absSpd = Math.abs(p.speed);
    if (race.phase === "racing" || race.phase === "math_launch") {
      // Sample Ghost track positions (active time frozen during MATH_MODAL!)
      if (race.elapsed >= race.ghostNextSampleT && race.ghostSamples.length < 480) {
        race.ghostNextSampleT = race.elapsed + 0.25;
        race.ghostSamples.push({
          t: Math.round(race.elapsed * 100) / 100,
          s: Math.round(p.u * 10000) / 10000,
          l: Math.round(p.lateral * 100) / 100,
          spd: Math.round(p.speed * 10) / 10,
        });
      }

      // Smooth Drift & Slipstream Skill Chain triggers
      if (p.lateralSlip > 0.34 && absSpd > 18 && !pRes.collidedWall) {
        race.continuousDriftSec += simDt;
        if (race.continuousDriftSec >= 1.0) {
          race.continuousDriftSec = 0;
          addSkillEvent("SMOOTH DRIFT", 15, "drift", 3.5);
        }
      } else {
        race.continuousDriftSec = 0;
      }

      if (p.drafting && absSpd > 22) {
        race.continuousDraftSec += simDt;
        if (race.continuousDraftSec >= 1.8) {
          race.continuousDraftSec = 0;
          addSkillEvent("SLIPSTREAM SURGE", 15, "draft", 4.0);
        }
      } else {
        race.continuousDraftSec = 0;
      }

      // Clean Overtake, Near Miss & Stereo Doppler Pass-by Whoosh
      if (race.elapsed > 2.0) {
        const trackLen = Math.max(400, race.track.totalLength || 1800);
        const rightX = Math.cos(p.yaw);
        const rightZ = -Math.sin(p.yaw);
        for (const r of race.racers) {
          if (r.isPlayer) continue;
          const dx = r.x - p.x;
          const dz = r.z - p.z;
          const dist = Math.hypot(dx, dz);

          // Doppler pass-by whoosh >= 18 m/s relative closing/passing speed within 6m
          const rvx = r.vx - p.vx;
          const rvz = r.vz - p.vz;
          const relSpd = Math.hypot(rvx, rvz);
          if (dist <= 6.0 && relSpd >= 18.0) {
            const passKey = `passby:${r.id}`;
            if (race.elapsed >= (race.cooldowns.get(passKey) || 0)) {
              race.cooldowns.set(passKey, race.elapsed + 2.5);
              const pan = (dx * rightX + dz * rightZ) / 4.2;
              window.ApexAudio.playPassByWhoosh(pan);
            }
          }

          // Near Miss (>=175 km/h i.e. 48.6 m/s, <=2.0m lateral clearance outside OBB)
          const kmhNow = absSpd * 3.6;
          if (kmhNow >= 175 && dist <= 5.0 && Math.abs(r.lateral - p.lateral) <= 4.1 && race.recentWallHitTimer <= 0) {
            addSkillEvent("NEAR MISS", 15, `near:${r.id}`, 3.0);
          }

          const gapM = (p.totalProgress - r.totalProgress) * trackLen;
          let ps = race.rivalPassState.get(r.id);
          if (!ps) {
            ps = { wasAhead: gapM < -1.5 };
            race.rivalPassState.set(r.id, ps);
          }
          if (gapM < -2.4) {
            ps.wasAhead = true;
          } else if (ps.wasAhead && gapM >= 2.6 && race.recentWallHitTimer <= 0) {
            if (addSkillEvent(p.drafting ? "SLIPSTREAM OVERTAKE" : "CLEAN OVERTAKE", 15, `overtake:${r.id}`, 4.0)) {
              ps.wasAhead = false;
              race.overtakesCount += 1;
              window.ApexAudio.playCleanOvertakeTick();
            }
          }
        }
      }

      // Illuminated Speed Trap Gantry
      if (race.track.speedTrapU !== undefined && race.lastTrapLap !== p.lap) {
        if (crossedProgressU(prevU, p.u, race.track.speedTrapU)) {
          race.lastTrapLap = p.lap;
          const trapKmh = Math.round(Math.abs(p.displayKmh || absSpd * 3.6));
          if (trapKmh > race.peakSpeedTrapKmh) {
            race.peakSpeedTrapKmh = trapKmh;
            race.speedTrapBonus = Math.round(Math.max(15, Math.min(40, (trapKmh - 140) * 0.2)));
          }
          if (race.track.triggerSpeedTrapFlash) race.track.triggerSpeedTrapFlash();
          window.ApexAudio.playSpeedTrap();
          if ($("hud-speedtrap-badge")) {
            $("hud-speedtrap-badge").style.display = "inline-block";
            $("hud-speedtrap-badge").textContent = `TRAP ${race.peakSpeedTrapKmh} KM/H`;
          }
          showToast(`⚡ SPEED TRAP · ${trapKmh} KM/H`, 2.0, 3);
        }
      }

      // Player-Only Swept Segment Star Collision (AI NEVER steals player's stars!)
      if (race.track.stars) {
        const distSeg = window.ApexPhysics.distPointToSegSqXZ;
        for (const st of race.track.stars) {
          if (st.collected) continue;
          const dSq = distSeg(st.x, st.z, race._prevPlayerX, race._prevPlayerZ, p.x, p.z);
          if (dSq < 16.0) {
            st.collected = true;
            if (st.mesh && st.mesh.group) st.mesh.group.visible = false;
            race.starsCollected += 1;
            race.starCombo = race.starComboTimer > 0 ? race.starCombo + 1 : 1;
            race.starComboTimer = 6.0;
            const starGain = Math.min(25, 15 + Math.max(0, race.starCombo - 1) * 5);
            race.starPoints = Math.min(350, race.starPoints + starGain);
            p.nitroMeter = Math.min(100, p.nitroMeter + 8);
            engine.spawnStarBurst(st.x, st.y + 1.1, st.z);
            window.ApexAudio.playStarCollect(race.starCombo);
            showToast(race.starCombo > 1 ? `+${starGain} ★ COMBO ×${race.starCombo}` : `+${starGain} ★`, 1.1, 1);
          }
        }
      }

      // Lap transition
      const currentLap = Math.floor(Math.max(0, p.totalProgress)) + 1;
      if (currentLap > p.lap && currentLap <= race.totalLaps) {
        const lapTime = race.elapsed - p.lapStartTime;
        p.lapStartTime = race.elapsed;
        if (p.bestLapTime === null || lapTime < p.bestLapTime) {
          p.bestLapTime = lapTime;
        }
        p.lap = currentLap;
        if (race.track.resetStarsForLap) race.track.resetStarsForLap();
        window.ApexAudio.playLapComplete();
        showToast(`LAP ${currentLap} / ${race.totalLaps} · STARS RESPAWNED ★`, 1.9, 2);
      }

      // Sector Math Checkpoint Detection (guarded against double-triggering via triggeredSectors Set)
      if (
        race.nextCheckpointIdx < race.checkpointThresholds.length &&
        !race.triggeredSectors.has(race.nextCheckpointIdx) &&
        p.totalProgress >= race.checkpointThresholds[race.nextCheckpointIdx]
      ) {
        race.triggeredSectors.add(race.nextCheckpointIdx);
        input.lookBack = false;
        bankSkillChain();
        flashSectorSplitDelta(race.nextCheckpointIdx);
        race.phase = "math_decel";
        race.mathDecelTimer = 0.85;
        if (race.track.triggerGateFlash) race.track.triggerGateFlash(race.nextCheckpointIdx);
        window.ApexAudio.playCheckpoint();
        showToast(`SECTOR ${race.nextCheckpointIdx + 1} · BRAKING FOR MATH`, 1.4, 4);
      }

      // Race Finish -> Photo Finish 0.35x Slow-Mo
      if (p.totalProgress >= race.totalLaps) {
        const finalLapTime = race.elapsed - p.lapStartTime;
        if (p.bestLapTime === null || finalLapTime < p.bestLapTime) {
          p.bestLapTime = finalLapTime;
        }
        bankSkillChain();
        race.phase = "photo_finish";
        race.photoFinishTimer = 1.5;
        $("countdown-text").style.fontSize = "";
        $("countdown-text").textContent = "FINISH!";
        race.goBannerTimer = 1.5;
      }
    }

    if (race.phase === "math_decel") {
      race.mathDecelTimer -= dt;
      if (absSpd < 0.95 || race.mathDecelTimer <= 0) {
        p.speed = 0;
        p.vx = 0;
        p.vz = 0;
        triggerMathCheckpoint();
      }
    }

    const topMs = p.carSpec.topSpeedKmh / 3.6;
    if (race.phase !== "math") {
      window.ApexAudio.updateRaceEngine({
        speedRatio: Math.min(1.2, absSpd / topMs),
        rpm: p.rpm || 1200,
        justShifted: !!p.justShifted,
        throttle: input.throttle && !stopping,
        braking: p.braking,
        slip: p.lateralSlip,
        nitroActive: p.nitroActive,
        inTunnel: race.track.isInsideTunnel(p.u),
        onCurb: !!pRes.onCurb,
        paused: false,
      });
    }
  }

  function tick(now) {
    const rawDt = Math.max(0.001, (now - lastTime) / 1000);
    // Strict global dt safety clamp (max 50ms per physics step); wall clockDt keeps countdown/math clocks real-time
    const dt = Math.min(0.05, rawDt);
    const clockDt = Math.min(0.25, rawDt);
    lastTime = now;
    totalSec += dt;

    if (state.settings.showFps) {
      race._fpsFrames += 1;
      race._fpsAccum += rawDt;
      if (race._fpsAccum >= 0.4) {
        race.currentFps = Math.round(race._fpsFrames / race._fpsAccum);
        race._fpsFrames = 0;
        race._fpsAccum = 0;
        if ($("hud-fps-badge")) $("hud-fps-badge").textContent = `${race.currentFps} FPS`;
      }
    }

    if (race.active) {
      if (race.toastTimer > 0) {
        race.toastTimer -= dt;
        if (race.toastTimer <= 0) {
          race.toastPriority = 0;
          $("event-toast").style.display = "none";
        }
      }
      if (race.splitDeltaTimer > 0) {
        race.splitDeltaTimer -= dt;
        if (race.splitDeltaTimer <= 0 && $("hud-split-delta")) {
          $("hud-split-delta").classList.remove("visible");
        }
      }
      if (race.goBannerTimer > 0) {
        race.goBannerTimer -= dt;
        if (race.goBannerTimer <= 0) {
          $("countdown-text").textContent = "";
          $("countdown-text").style.fontSize = "";
        }
      }

      if (!race.paused) {
        if (race.starComboTimer > 0) {
          race.starComboTimer -= dt;
          if (race.starComboTimer <= 0) race.starCombo = 0;
        }
        if (race.recentWallHitTimer > 0) {
          race.recentWallHitTimer = Math.max(0, race.recentWallHitTimer - dt);
        }
        if (race.chainTimer > 0 && race.phase === "racing") {
          race.chainTimer -= dt;
          if (race.chainTimer <= 0) bankSkillChain();
        }

        switch (race.phase) {
          case "grid_intro": {
            race.gridIntroTimer -= clockDt;
            if (race.gridIntroTimer <= 0) {
              skipGridIntro();
            }
            break;
          }
          case "countdown": {
            race.countdownTimer -= clockDt;
            const elapsedCd = 3.5 - race.countdownTimer;
            const pods = Math.min(5, Math.max(0, Math.floor(elapsedCd / 0.58) + (elapsedCd > 0.15 ? 1 : 0)));
            if (pods > race.lastGantryPods) {
              race.lastGantryPods = pods;
              if (race.track.setStartLights) race.track.setStartLights(pods);
              window.ApexAudio.playCountdownBeep(false);
              $("countdown-text").textContent = pods <= 4 ? `READY (${pods}/5)` : "HOLD RPM...";
              $("countdown-text").style.fontSize = "clamp(1.7rem, 3.8vw, 2.7rem)";
            }

            const rpmNorm = window.ApexPhysics.stepCountdownRev(race.player, input.throttle, dt, totalSec);
            window.ApexAudio.updateRaceEngine({
              speedRatio: 0,
              rpm: race.player.rpm,
              justShifted: false,
              throttle: input.throttle,
              braking: false,
              slip: 0,
              nitroActive: false,
              onCurb: false,
              paused: false,
            });

            if (race.countdownTimer <= 0) {
              if (race.track.setStartLights) race.track.setStartLights(0);
              const isPerfect = rpmNorm >= 0.68 && rpmNorm <= 0.86;
              $("countdown-text").style.fontSize = "";
              if (isPerfect) {
                race.player.launchBoostTimer = 1.4;
                race.player.justShifted = true;
                race.goBannerTimer = 1.15;
                $("countdown-text").textContent = "PERFECT LAUNCH!";
                window.ApexAudio.playLaunchConfirm();
                addSkillEvent("PERFECT LAUNCH", 25);
              } else {
                race.goBannerTimer = 0.85;
                $("countdown-text").textContent = "GO!";
                window.ApexAudio.playCountdownBeep(true);
              }
              race.phase = "racing";
              race.player.lapStartTime = 0;
            }
            break;
          }
          case "racing":
          case "math_decel": {
            stepGameplayTick(dt, dt);
            break;
          }
          case "math_launch": {
            race.mathLaunchTimer -= dt;
            stepGameplayTick(dt, dt);
            if (race.mathLaunchTimer <= 0 && race.phase === "math_launch") {
              race.phase = "racing";
            }
            break;
          }
          case "math": {
            // Strictly frozen: active driving time, AI rivals, nitro decay, and collisions halt!
            if (!race.mathAnswered) {
              race.mathTimeLeft = Math.max(0, race.mathTimeLeft - clockDt);
              $("math-timer-text").textContent = `${race.mathTimeLeft.toFixed(1)}s`;
              $("math-timer-bar").style.width = `${(race.mathTimeLeft / race.mathTimeMax) * 100}%`;
              if (race.mathTimeLeft <= 0) {
                submitMathAnswer(-1);
              }
            }
            break;
          }
          case "photo_finish": {
            race.photoFinishTimer -= dt;
            stepGameplayTick(dt, dt * 0.35);
            if (race.photoFinishTimer <= 0) {
              finishRace();
            }
            break;
          }
          default:
            break;
        }
      }

      const ghostPose = state.settings.showGhost !== false ? computeGhostPose() : null;
      updateRaceHUD(ghostPose);
      engine.renderFrame(dt, totalSec, {
        racers: race.racers,
        player: race.player,
        phase: race.phase,
        countdownElapsed: 3.5 - race.countdownTimer,
        gridIntroProgress: 1.0 - Math.max(0, race.gridIntroTimer) / 2.4,
        ghostPose,
        showGhost: state.settings.showGhost !== false,
        showRacingLine: isRacingLineVisible(),
        lookBack: !!input.lookBack,
      });
    } else {
      engine.renderFrame(dt, totalSec, null);
    }

    requestAnimationFrame(tick);
  }

  window.addEventListener("resize", () => engine.resize());

  document.querySelectorAll(".btn").forEach((btn) => {
    btn.addEventListener("mouseenter", () => {
      if (window.ApexAudio && window.ApexAudio.playHover) {
        window.ApexAudio.playHover();
      }
    });
  });

  // ==================== BOOT ====================
  const urlParams = new URLSearchParams(window.location.search);
  const qCar = urlParams.get("car");
  const qTrack = urlParams.get("track");
  const qDiff = Number(urlParams.get("difficulty"));
  if (qCar) {
    const spec = window.ApexCars.resolveCarSpec(qCar);
    state.selectedCar = spec.id;
    state.selectedPaint = spec.defaultPaint;
  }
  if (qTrack && (qTrack === "circuit" || qTrack === "cyberpunk")) {
    state.selectedTrack = qTrack;
  }
  if (qDiff >= 1 && qDiff <= 4) {
    state.difficultyLevel = qDiff;
  }

  window.ApexCars.discoverAvailableGLBs();
  applySettingsToRuntime();
  renderGarageUI();
  renderTrackUI();
  renderDifficultyUI();
  showScreen("screen-register");
  checkServerHealth();
  requestAnimationFrame(tick);
})();
