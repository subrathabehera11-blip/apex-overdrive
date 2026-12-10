/**
 * APEX OVERDRIVE — Real-World Procedural Web Audio Engine
 * Distinct W16 / V12 / GT3 engine harmonics, 7-speed gearshift exhaust crackle,
 * turbo whine, wind rush, tyre slip, braking, tunnel resonance, and lookahead music.
 */
(function (global) {
  "use strict";

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;

      this.masterVolume = 0.8;
      this.musicVolume = 0.15;
      this.musicDuck = 1.0;
      this.sfxVolume = 0.85;
      this.muted = false;

      this.engineRunning = false;
      this.engineProfile = "w16";
      this.engOsc1 = null;
      this.engOsc2 = null;
      this.engOsc3 = null;
      this.turboOsc = null;
      this.turboGain = null;
      this.engFilter = null;
      this.engGain = null;

      this.tyreGain = null;
      this.brakeGain = null;
      this.windGain = null;
      this.wetGain = null;
      this.curbOsc = null;
      this.curbGain = null;
      this.nitroNoiseGain = null;

      // 3-track local music player + procedural synth fallback
      this.musicTracks = {
        intro: { url: "/static/audio/track1_intro.mp3", baseGain: 0.25 },
        lounge: { url: "/static/audio/track2_lounge.mp3", baseGain: 0.25 },
        main: { url: "/static/audio/track3_main.mp3", baseGain: 0.3 },
      };
      this.decks = {};
      this._desiredTrackKey = null;
      this._pendingPlayRetry = false;
      this.currentDuck = 1.0;
      this.targetDuck = 1.0;
      this._fadeRaf = null;
      this._fadeLastMs = 0;

      // Lookahead procedural synth fallback (used only if local MP3 fails to load)
      this.musicTimer = null;
      this.musicPlaying = false;
      this.musicStep = 0;
      this.nextNoteTime = 0;

      this.noiseBuffer = null;
      this.userUnlocked = false;
      this._pendingMenuMusic = false;
      this._initDecks();
      this._bindGestureUnlock();
    }

    _initDecks() {
      if (typeof Audio === "undefined") return;
      Object.entries(this.musicTracks).forEach(([key, cfg]) => {
        const el = new Audio(cfg.url);
        el.loop = true;
        el.preload = "auto";
        el.volume = 0;
        const deck = { key, url: cfg.url, baseGain: cfg.baseGain, el, weight: 0, failed: false };
        el.addEventListener("error", () => {
          deck.failed = true;
          if (this._desiredTrackKey === key && !this.musicPlaying) {
            this._startSynthMenuMusic();
          }
        });
        this.decks[key] = deck;
      });
    }

    _bindGestureUnlock() {
      const unlock = () => {
        this.userUnlocked = true;
        this.init();
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        if (this._desiredTrackKey) {
          this._ensureDesiredTrackPlaying(false);
        } else if (this._pendingMenuMusic && !this.musicPlaying) {
          this._pendingMenuMusic = false;
          this._startSynthMenuMusic();
        }
        window.removeEventListener("pointerdown", unlock, true);
        window.removeEventListener("keydown", unlock, true);
        window.removeEventListener("touchstart", unlock, true);
      };
      window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
      window.addEventListener("keydown", unlock, { capture: true, passive: true });
      window.addEventListener("touchstart", unlock, { capture: true, passive: true });
    }

    init() {
      if (!this.userUnlocked) return;
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const bufSize = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this._applyVolumes();
    }

    setVolumes({ master, music, sfx, muted }) {
      if (typeof master === "number") this.masterVolume = Math.max(0, Math.min(1, master));
      if (typeof music === "number") this.musicVolume = Math.max(0, Math.min(1, music));
      if (typeof sfx === "number") this.sfxVolume = Math.max(0, Math.min(1, sfx));
      if (typeof muted === "boolean") this.muted = muted;
      this._applyVolumes();
    }

    setMusicDuck(duckFactor = 1.0) {
      this.musicDuck = Math.max(0.25, Math.min(1.0, duckFactor));
      this.targetDuck = this.musicDuck;
      this._ensureFadeLoop();
      this._applyVolumes();
    }

    _sliderMusicScale() {
      // Calibrated so default slider (0.15) = 1.0x -> ~0.20 on intro/lounge & ~0.24 on main (with 80% master)
      if (this.musicVolume <= 0.0001) return 0;
      if (this.musicVolume <= 0.15) return this.musicVolume / 0.15;
      return 1.0 + ((this.musicVolume - 0.15) / 0.85) * 1.25;
    }

    _computeDeckVolume(deck) {
      if (this.muted || this.masterVolume <= 0 || this.musicVolume <= 0) return 0;
      const w = Math.max(0, Math.min(1, deck.weight));
      const smoothW = w * w * (3 - 2 * w);
      const gain = deck.baseGain * this.masterVolume * this._sliderMusicScale() * this.currentDuck * smoothW;
      return Math.max(0, Math.min(1, gain));
    }

    _applyDeckVolumes() {
      Object.values(this.decks).forEach((deck) => {
        if (!deck.el) return;
        deck.el.volume = this._computeDeckVolume(deck);
      });
    }

    _applyVolumes() {
      this._applyDeckVolumes();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const m = this.muted ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(m, now, 0.04);
      this.musicGain.gain.setTargetAtTime(this.musicVolume * this.musicDuck, now, 0.12);
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.04);
    }

    _ensureDesiredTrackPlaying(restart = false) {
      const key = this._desiredTrackKey;
      if (!key) return;
      const deck = this.decks[key];
      if (!deck || deck.failed || !deck.el) {
        this._startSynthMenuMusic();
        return;
      }
      this._stopSynthMenuMusic();
      if (restart) {
        try {
          deck.el.currentTime = 0;
        } catch (_) {}
      }
      if (deck.el.paused) {
        const p = deck.el.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            this._pendingPlayRetry = true;
            this._bindRetryOnGesture();
          });
        }
      }
      this._applyDeckVolumes();
      this._ensureFadeLoop();
    }

    _bindRetryOnGesture() {
      if (this._retryBound) return;
      this._retryBound = true;
      const retry = () => {
        this._retryBound = false;
        if (this._pendingPlayRetry && this._desiredTrackKey) {
          this._pendingPlayRetry = false;
          this._ensureDesiredTrackPlaying(false);
        }
      };
      window.addEventListener("pointerdown", retry, { once: true, capture: true, passive: true });
      window.addEventListener("keydown", retry, { once: true, capture: true, passive: true });
      window.addEventListener("touchstart", retry, { once: true, capture: true, passive: true });
    }

    _ensureFadeLoop() {
      if (this._fadeRaf) return;
      this._fadeLastMs = performance.now();
      this._fadeRaf = setInterval(() => {
        const now = performance.now();
        const dt = Math.max(0.001, (now - this._fadeLastMs) / 1000);
        this._fadeLastMs = now;

        let activeWork = false;
        const fadeStep = dt / 0.8; // Smooth 0.8s wall-clock crossfade

        // Smooth ducking transition (~0.35s)
        const duckDiff = this.targetDuck - this.currentDuck;
        if (Math.abs(duckDiff) > 0.004) {
          this.currentDuck += duckDiff * (1 - Math.exp(-8.5 * dt));
          activeWork = true;
        } else {
          this.currentDuck = this.targetDuck;
        }

        Object.values(this.decks).forEach((deck) => {
          const targetW = deck.key === this._desiredTrackKey ? 1 : 0;
          if (Math.abs(targetW - deck.weight) > 0.002) {
            if (deck.weight < targetW) {
              deck.weight = Math.min(1, deck.weight + fadeStep);
            } else {
              deck.weight = Math.max(0, deck.weight - fadeStep);
            }
            activeWork = true;
          } else {
            deck.weight = targetW;
          }

          if (deck.weight <= 0.001 && targetW === 0 && deck.el && !deck.el.paused) {
            deck.el.pause();
          }
        });

        this._applyDeckVolumes();

        if (!activeWork) {
          clearInterval(this._fadeRaf);
          this._fadeRaf = null;
        }
      }, 32);
    }

    playMusicTrack(trackKey = "intro", opts = {}) {
      const normalized = this.musicTracks[trackKey] ? trackKey : "intro";
      const changed = this._desiredTrackKey !== normalized;
      this._desiredTrackKey = normalized;

      const anyActive = Object.values(this.decks).some((d) => d.weight > 0.01);
      const targetDeck = this.decks[normalized];
      if (!anyActive && targetDeck && !targetDeck.failed && !opts.fadeIn) {
        // First start when nothing is playing yet still fades in smoothly over 0.8s (already starts from 0)
        targetDeck.weight = Math.max(targetDeck.weight, 0.01);
      }

      if (changed || opts.restart || (targetDeck && targetDeck.el && targetDeck.el.paused)) {
        this._ensureDesiredTrackPlaying(!!opts.restart);
      } else {
        this._ensureFadeLoop();
      }
    }

    stopMusic() {
      this._desiredTrackKey = null;
      this._pendingMenuMusic = false;
      this._ensureFadeLoop();
      this._stopSynthMenuMusic();
    }

    startMenuMusic() {
      this.playMusicTrack("intro");
    }

    _startSynthMenuMusic() {
      this.init();
      if (!this.ctx) {
        this._pendingMenuMusic = true;
        return;
      }
      if (this.musicPlaying) return;
      this.musicPlaying = true;
      this.musicStep = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.08;

      // Subtle, lush chill-midnight ambient progression (Dm9 -> Bbmaj7 -> C6 -> Am7)
      const bassRoot = [73.42, 58.27, 65.41, 55.0];
      const padChords = [
        [293.66, 349.23, 440.0, 523.25], // Dm7
        [233.08, 293.66, 349.23, 440.0], // Bbmaj7
        [261.63, 329.63, 392.0, 440.0],  // C6
        [220.0, 261.63, 329.63, 392.0],  // Am7
      ];
      const bellMotif = [
        [587.33, 0, 523.25, 0, 440.0, 0, 349.23, 0],
        [587.33, 0, 440.0, 0, 466.16, 0, 349.23, 0],
        [523.25, 0, 392.0, 0, 440.0, 0, 329.63, 0],
        [440.0, 0, 392.0, 0, 329.63, 0, 293.66, 0],
      ];

      this.musicTimer = setInterval(() => {
        if (!this.musicPlaying || !this.ctx || this.ctx.state !== "running") return;
        const stepDur = 0.32;
        while (this.nextNoteTime < this.ctx.currentTime + 0.24) {
          const bar = Math.floor(this.musicStep / 8) % 4;
          const step = this.musicStep % 8;
          const t = this.nextNoteTime;

          // Warm padded ambient chord at start of every bar
          if (step === 0) {
            padChords[bar].forEach((freq, idx) => {
              this._playPadVoice(freq, 2.6, idx === 0 ? 0.055 : 0.036, 740, this.musicGain, t);
            });
          }

          // Gentle sub-bass pulse on beats 0 & 4
          if (step % 4 === 0) {
            this._playPadVoice(bassRoot[bar], 1.15, 0.095, 290, this.musicGain, t);
          }

          // Subtle muted Rhodes/bell shimmer (zero harsh waves)
          const motifFreq = bellMotif[bar][step];
          if (motifFreq > 0) {
            this._playSynthNote(motifFreq, "sine", 0.36, 0.034, 860, this.musicGain, t);
          }

          this.nextNoteTime += stepDur;
          this.musicStep++;
        }
      }, 80);
    }

    _playPadVoice(freq, dur, peakGain, filterCutoff, dest, startTime) {
      if (!this.ctx || !dest) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, startTime);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(filterCutoff, startTime);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.42, dur * 0.3));
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.04);
    }

    _stopSynthMenuMusic() {
      this._pendingMenuMusic = false;
      this.musicPlaying = false;
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    stopMenuMusic() {
      this.stopMusic();
    }

    _playSynthNote(freq, type, dur, peakGain, filterCutoff, dest, startTime) {
      if (!this.ctx || !dest) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(filterCutoff, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc.start(startTime);
      osc.stop(startTime + dur + 0.02);
    }

    startRaceEngine(engineType = "w16") {
      this.init();
      if (!this.ctx || this.engineRunning) return;
      this.engineRunning = true;
      this.engineProfile = engineType || "w16";
      const now = this.ctx.currentTime;

      this.engOsc1 = this.ctx.createOscillator();
      this.engOsc2 = this.ctx.createOscillator();
      this.engOsc3 = this.ctx.createOscillator();
      this.engFilter = this.ctx.createBiquadFilter();
      this.engGain = this.ctx.createGain();

      // Smooth, refined multi-harmonic hypercar engine signatures (zero harsh square buzz!)
      if (this.engineProfile === "v12") {
        this.engOsc1.type = "triangle";
        this.engOsc2.type = "sawtooth";
        this.engOsc3.type = "sine";
      } else if (this.engineProfile === "gt3") {
        this.engOsc1.type = "triangle";
        this.engOsc2.type = "sawtooth";
        this.engOsc3.type = "sine";
      } else {
        // W16 deep quad-turbo purr
        this.engOsc1.type = "triangle";
        this.engOsc2.type = "sine";
        this.engOsc3.type = "sawtooth";
      }

      this.engFilter.type = "lowpass";
      this.engFilter.frequency.setValueAtTime(240, now);
      this.engFilter.Q.setValueAtTime(1.6, now);

      this.engGain.gain.setValueAtTime(0.0001, now);
      this.engGain.gain.linearRampToValueAtTime(0.11, now + 0.2);

      this.engOsc1.connect(this.engFilter);
      this.engOsc2.connect(this.engFilter);
      this.engOsc3.connect(this.engFilter);
      this.engFilter.connect(this.engGain);
      this.engGain.connect(this.sfxGain);

      this.engOsc1.start(now);
      this.engOsc2.start(now);
      this.engOsc3.start(now);

      // Subtle turbocharger whine
      this.turboOsc = this.ctx.createOscillator();
      this.turboGain = this.ctx.createGain();
      this.turboOsc.type = "sine";
      this.turboOsc.frequency.setValueAtTime(900, now);
      this.turboGain.gain.setValueAtTime(0.0, now);
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.sfxGain);
      this.turboOsc.start(now);

      if (this.noiseBuffer) {
        const mkNoise = (filterType, freq, q = 1.0) => {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          src.loop = true;
          const filt = this.ctx.createBiquadFilter();
          filt.type = filterType;
          filt.frequency.setValueAtTime(freq, now);
          filt.Q.setValueAtTime(q, now);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0, now);
          src.connect(filt);
          filt.connect(g);
          g.connect(this.sfxGain);
          src.start(now);
          return { src, g };
        };

        const tyre = mkNoise("bandpass", 1450, 6.0);
        this._tyreSrc = tyre.src;
        this.tyreGain = tyre.g;

        const brake = mkNoise("highpass", 950, 1.0);
        this._brakeSrc = brake.src;
        this.brakeGain = brake.g;

        const wind = mkNoise("bandpass", 420, 0.7);
        this._windSrc = wind.src;
        this.windGain = wind.g;

        const wet = mkNoise("highpass", 2400, 0.75);
        this._wetSrc = wet.src;
        this.wetGain = wet.g;

        const nitro = mkNoise("bandpass", 680, 1.5);
        this._nitroSrc = nitro.src;
        this.nitroNoiseGain = nitro.g;
      }

      // FIA serrated curb rumble oscillator (45–75 Hz)
      this.curbOsc = this.ctx.createOscillator();
      const curbFilt = this.ctx.createBiquadFilter();
      curbFilt.type = "lowpass";
      curbFilt.frequency.setValueAtTime(125, now);
      this.curbGain = this.ctx.createGain();
      this.curbOsc.type = "triangle";
      this.curbOsc.frequency.setValueAtTime(52, now);
      this.curbGain.gain.setValueAtTime(0, now);
      this.curbOsc.connect(curbFilt);
      curbFilt.connect(this.curbGain);
      this.curbGain.connect(this.sfxGain);
      this.curbOsc.start(now);
    }

    updateRaceEngine({
      speedRatio,
      rpm = 2400,
      justShifted = false,
      throttle,
      braking,
      slip,
      nitroActive,
      inTunnel = false,
      onCurb = false,
      paused,
    }) {
      if (!this.engineRunning || !this.ctx) return;
      const now = this.ctx.currentTime;

      if (paused) {
        this.engGain.gain.setTargetAtTime(0.0001, now, 0.05);
        if (this.turboGain) this.turboGain.gain.setTargetAtTime(0, now, 0.04);
        if (this.tyreGain) this.tyreGain.gain.setTargetAtTime(0, now, 0.04);
        if (this.brakeGain) this.brakeGain.gain.setTargetAtTime(0, now, 0.04);
        if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.04);
        if (this.wetGain) this.wetGain.gain.setTargetAtTime(0, now, 0.04);
        if (this.curbGain) this.curbGain.gain.setTargetAtTime(0, now, 0.04);
        if (this.nitroNoiseGain) this.nitroNoiseGain.gain.setTargetAtTime(0, now, 0.04);
        return;
      }

      const rpmNorm = Math.max(0, Math.min(1.15, (rpm - 1200) / 7600));
      let baseFreq = 42 + rpmNorm * 95;
      let mult2 = 2.0;
      let mult3 = 0.5;
      if (this.engineProfile === "v12") {
        baseFreq = 58 + rpmNorm * 135;
        mult2 = 1.5;
        mult3 = 3.0;
      } else if (this.engineProfile === "gt3") {
        baseFreq = 50 + rpmNorm * 112;
        mult2 = 1.98;
        mult3 = 2.95;
      }

      this.engOsc1.frequency.setTargetAtTime(baseFreq, now, 0.035);
      this.engOsc2.frequency.setTargetAtTime(baseFreq * mult2, now, 0.035);
      this.engOsc3.frequency.setTargetAtTime(baseFreq * mult3, now, 0.035);

      const tunnelResonance = inTunnel ? 2.6 : 1.65;
      this.engFilter.Q.setTargetAtTime(tunnelResonance, now, 0.09);
      this.engFilter.frequency.setTargetAtTime(
        Math.min(1450, 210 + rpmNorm * 820 + (throttle ? 240 : 0) + (nitroActive ? 420 : 0) + (inTunnel ? 280 : 0)),
        now,
        0.045
      );
      this.engGain.gain.setTargetAtTime(
        0.068 + (throttle ? 0.042 : 0) + (nitroActive ? 0.028 : 0) + (inTunnel ? 0.018 : 0),
        now,
        0.045
      );

      if (this.turboOsc && this.turboGain) {
        this.turboOsc.frequency.setTargetAtTime(860 + rpmNorm * 1450 + (nitroActive ? 450 : 0), now, 0.07);
        this.turboGain.gain.setTargetAtTime(
          (this.engineProfile !== "v12" && throttle && rpmNorm > 0.35) ? 0.011 * rpmNorm : 0,
          now,
          0.06
        );
      }

      if (justShifted) {
        this._playShiftPop(now);
      }

      if (this.tyreGain) {
        const screechLevel = slip > 0.28 && speedRatio > 0.16 ? Math.min(0.075, (slip - 0.25) * 0.14) : 0;
        this.tyreGain.gain.setTargetAtTime(screechLevel, now, 0.05);
      }
      if (this.brakeGain) {
        const brakeLevel = braking && speedRatio > 0.1 ? Math.min(0.055, speedRatio * 0.065) : 0;
        this.brakeGain.gain.setTargetAtTime(brakeLevel, now, 0.05);
      }
      if (this.windGain) {
        const windLevel = speedRatio > 0.42 ? Math.min(0.065, (speedRatio - 0.42) * 0.11) : 0;
        this.windGain.gain.setTargetAtTime(windLevel, now, 0.09);
      }
      if (this.wetGain) {
        const wetLevel = speedRatio > 0.25 ? Math.min(0.052, (speedRatio - 0.25) * 0.072) : 0;
        this.wetGain.gain.setTargetAtTime(wetLevel, now, 0.08);
      }
      if (this.curbOsc && this.curbGain) {
        if (onCurb && speedRatio > 0.12) {
          this.curbOsc.frequency.setTargetAtTime(46 + Math.min(28, speedRatio * 28), now, 0.04);
          this.curbGain.gain.setTargetAtTime(0.065, now, 0.04);
        } else {
          this.curbGain.gain.setTargetAtTime(0, now, 0.05);
        }
      }
      if (this.nitroNoiseGain) {
        this.nitroNoiseGain.gain.setTargetAtTime(nitroActive ? 0.095 : 0, now, 0.05);
      }
    }

    _playShiftPop(now) {
      if (!this.noiseBuffer || !this.ctx) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(550, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.08);
    }

    stopRaceEngine() {
      if (!this.engineRunning) return;
      this.engineRunning = false;
      const stopAndDisc = (n) => {
        try {
          if (n) {
            n.stop();
            n.disconnect();
          }
        } catch (_) {}
      };
      stopAndDisc(this.engOsc1);
      stopAndDisc(this.engOsc2);
      stopAndDisc(this.engOsc3);
      stopAndDisc(this.turboOsc);
      stopAndDisc(this._tyreSrc);
      stopAndDisc(this._brakeSrc);
      stopAndDisc(this._windSrc);
      stopAndDisc(this._wetSrc);
      stopAndDisc(this._nitroSrc);
      stopAndDisc(this.curbOsc);
      this.engOsc1 = this.engOsc2 = this.engOsc3 = this.turboOsc = null;
      this._tyreSrc = this._brakeSrc = this._windSrc = this._wetSrc = this._nitroSrc = this.curbOsc = null;
    }

    playPassByWhoosh(pan = 0) {
      this.init();
      if (!this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.Q.setValueAtTime(1.4, now);
      filt.frequency.setValueAtTime(650, now);
      filt.frequency.exponentialRampToValueAtTime(240, now + 0.28);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);

      src.connect(filt);
      filt.connect(g);
      if (typeof this.ctx.createStereoPanner === "function") {
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
        g.connect(panner);
        panner.connect(this.sfxGain);
      } else {
        g.connect(this.sfxGain);
      }
      src.start(now);
      src.stop(now + 0.32);
    }

    playSpeedTrap() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._playSynthNote(1174.66, "sine", 0.08, 0.11, 3600, this.sfxGain, now);
      this._playSynthNote(1567.98, "sine", 0.14, 0.12, 4200, this.sfxGain, now + 0.05);
    }

    playLaunchConfirm() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._playShiftPop(now);
      this._playSynthNote(659.25, "triangle", 0.12, 0.13, 3000, this.sfxGain, now + 0.02);
      this._playSynthNote(987.77, "triangle", 0.18, 0.14, 3400, this.sfxGain, now + 0.07);
    }

    playClick() {
      this.init();
      if (!this.ctx) return;
      this._playSynthNote(760, "sine", 0.06, 0.09, 2500, this.sfxGain, this.ctx.currentTime);
    }

    playHover() {
      if (!this.ctx || this.ctx.state !== "running") return;
      this._playSynthNote(1120, "sine", 0.03, 0.035, 3000, this.sfxGain, this.ctx.currentTime);
    }

    playStarCollect(comboCount = 1) {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
      const base = scale[Math.min(scale.length - 1, Math.max(0, comboCount - 1))];
      this._playSynthNote(base, "triangle", 0.14, 0.14, 3800, this.sfxGain, now);
      this._playSynthNote(base * 1.5, "sine", 0.22, 0.12, 4200, this.sfxGain, now + 0.045);
    }

    playOvertake() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._playSynthNote(660, "triangle", 0.12, 0.11, 2800, this.sfxGain, now);
      this._playSynthNote(880, "triangle", 0.18, 0.12, 3200, this.sfxGain, now + 0.06);
    }

    playCleanOvertakeTick() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._playSynthNote(784, "sine", 0.09, 0.08, 2600, this.sfxGain, now);
      this._playSynthNote(1046.5, "sine", 0.14, 0.085, 3000, this.sfxGain, now + 0.045);
    }

    playLapComplete() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 783.99, 1046.5].forEach((f, idx) => {
        this._playSynthNote(f, "triangle", 0.2, 0.12, 3000, this.sfxGain, now + idx * 0.07);
      });
    }

    playCountdownBeep(isGo = false) {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (isGo) {
        this._playSynthNote(880, "sawtooth", 0.35, 0.18, 3200, this.sfxGain, now);
        this._playSynthNote(1318.5, "triangle", 0.4, 0.16, 3600, this.sfxGain, now + 0.03);
      } else {
        this._playSynthNote(440, "triangle", 0.18, 0.16, 1800, this.sfxGain, now);
      }
    }

    playCollision(intensity = 0.6) {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const vol = Math.min(0.28, 0.08 + intensity * 0.2);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.21);

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = "bandpass";
        filt.frequency.setValueAtTime(850, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(vol * 0.7, now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        src.connect(filt);
        filt.connect(ng);
        ng.connect(this.sfxGain);
        src.start(now);
        src.stop(now + 0.15);
      }
    }

    playNitroActivate() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.46);
    }

    playCheckpoint() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((f, i) => {
        this._playSynthNote(f, "triangle", 0.22, 0.13, 3000, this.sfxGain, now + i * 0.06);
      });
    }

    playCorrectAnswer() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
        this._playSynthNote(f, "triangle", 0.24, 0.16, 3600, this.sfxGain, now + i * 0.07);
      });
    }

    playIncorrectAnswer() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._playSynthNote(210, "sawtooth", 0.2, 0.13, 700, this.sfxGain, now);
      this._playSynthNote(165, "sawtooth", 0.3, 0.13, 600, this.sfxGain, now + 0.14);
    }

    playRaceFinish() {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._playSynthNote(f, "sawtooth", 0.45, 0.14, 2800, this.sfxGain, now + i * 0.11);
      });
      this._playSynthNote(1046.5, "triangle", 0.85, 0.18, 3600, this.sfxGain, now + 0.44);
    }
  }

  global.ApexAudio = new AudioEngine();
})(window);
