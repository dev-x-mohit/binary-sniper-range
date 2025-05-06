'use strict';

/**
 * Web Audio API synthesizer for tactical range-finder sound effects.
 * Lazily initializes AudioContext on first user interaction to avoid autoplay warnings.
 */
class TacticalAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
  }

  playTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(650, now + 0.025);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  playFire() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playTelemetry(isTooLow) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startFreq = isTooLow ? 330 : 520;
    const endFreq = isTooLow ? 440 : 390;
    osc.frequency.setValueAtTime(startFreq, now + 0.06);
    osc.frequency.linearRampToValueAtTime(endFreq, now + 0.18);
    gain.gain.setValueAtTime(0.001, now + 0.06);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + 0.06);
    osc.stop(now + 0.23);
  }

  playVictory() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.29);
    });
  }

  playFail() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 165].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.14;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }
}

/**
 * Core Binary Sniper game engine & 60fps Canvas renderer.
 */
class BinarySniperGame {
  constructor() {
    this.audio = new TacticalAudio();

    // DOM elements
    this.canvas = document.getElementById('rangeCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.hudLow = document.getElementById('hudLow');
    this.hudMid = document.getElementById('hudMid');
    this.hudHigh = document.getElementById('hudHigh');
    this.hudAmmo = document.getElementById('hudAmmo');
    this.hudSpace = document.getElementById('hudSpace');
    this.hudSpacePct = document.getElementById('hudSpacePct');
    this.hudScore = document.getElementById('hudScore');
    this.hudShots = document.getElementById('hudShots');
    this.statusDot = document.getElementById('statusDot');
    this.telemetryBanner = document.getElementById('telemetryBanner');
    this.aimValue = document.getElementById('aimValue');
    this.coordInput = document.getElementById('coordInput');
    this.coordSlider = document.getElementById('coordSlider');
    this.shotLog = document.getElementById('shotLog');

    this.btnFire = document.getElementById('btnFire');
    this.btnSnapMid = document.getElementById('btnSnapMid');
    this.btnStep = document.getElementById('btnStep');
    this.btnAuto = document.getElementById('btnAuto');
    this.btnReset = document.getElementById('btnReset');
    this.btnAssist = document.getElementById('btnAssist');
    this.assistState = document.getElementById('assistState');
    this.btnMute = document.getElementById('btnMute');
    this.muteIcon = document.getElementById('muteIcon');
    this.modeButtons = Array.from(document.querySelectorAll('.mode-selector button'));

    // Game configuration
    this.maxN = 100;
    this.midAssist = true;
    this.autoSolveTimer = null;

    // Visual animation state
    this.animLow = 1;
    this.animHigh = 100;
    this.animAim = 50;
    this.beams = [];
    this.particles = [];
    this.popups = [];
    this.pulseTime = 0;
    this.isDragging = false;
    this.canvasWidth = 800;
    this.canvasHeight = 290;
    this.railPadX = 44;

    this.bindEvents();
    this.resizeCanvas();
    this.resetGame(100);
    this.startLoop();
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resizeCanvas());

    this.modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const range = Number(btn.dataset.range);
        this.modeButtons.forEach((b) => b.classList.toggle('active', b === btn));
        this.audio.playTick();
        this.resetGame(range);
      });
    });

    this.btnAssist.addEventListener('click', () => {
      this.midAssist = !this.midAssist;
      this.btnAssist.classList.toggle('active', this.midAssist);
      this.btnAssist.setAttribute('aria-pressed', String(this.midAssist));
      this.assistState.textContent = this.midAssist ? 'ON' : 'OFF';
      this.audio.playTick();
    });

    this.btnMute.addEventListener('click', () => {
      const nextMuted = !this.audio.muted;
      this.audio.setMuted(nextMuted);
      this.btnMute.setAttribute('aria-pressed', String(nextMuted));
      this.muteIcon.textContent = nextMuted ? 'SFX: OFF' : 'SFX: ON';
      if (!nextMuted) this.audio.playTick();
    });

    this.coordInput.addEventListener('input', () => {
      const val = this.clampCoord(Number(this.coordInput.value));
      if (!Number.isNaN(val)) {
        this.setAim(val, false);
      }
    });

    this.coordInput.addEventListener('change', () => {
      this.setAim(this.clampCoord(Number(this.coordInput.value) || this.mid), true);
    });

    this.coordSlider.addEventListener('input', () => {
      this.setAim(Number(this.coordSlider.value), true);
    });

    this.btnFire.addEventListener('click', () => this.fireAt(this.aim));
    this.btnSnapMid.addEventListener('click', () => {
      this.setAim(this.mid, true);
      this.audio.playTick();
    });
    this.btnStep.addEventListener('click', () => this.stepOptimal());
    this.btnAuto.addEventListener('click', () => this.toggleAutoSolve());
    this.btnReset.addEventListener('click', () => {
      this.audio.playTick();
      this.resetGame(this.maxN);
    });

    // Pointer interaction on canvas
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.gameOver) return;
      this.isDragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      const coord = this.clientXToCoord(e.clientX);
      this.setAim(coord, true);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.gameOver) return;
      const coord = this.clientXToCoord(e.clientX);
      if (this.isDragging || e.pointerType === 'mouse') {
        this.setAim(coord, true);
      }
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
      if (!this.gameOver) {
        const coord = this.clientXToCoord(e.clientX);
        this.setAim(coord, true);
        this.fireAt(this.aim);
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      const isInputFocused = activeTag === 'INPUT';

      if (e.key === 'Enter') {
        e.preventDefault();
        if (!this.gameOver) this.fireAt(this.aim);
        return;
      }

      if (isInputFocused) return;

      if (e.key === ' ') {
        e.preventDefault();
        if (!this.gameOver) this.fireAt(this.aim);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const step = e.shiftKey ? Math.max(1, Math.floor(this.maxN / 25)) : 1;
        this.setAim(this.aim - step, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.shiftKey ? Math.max(1, Math.floor(this.maxN / 25)) : 1;
        this.setAim(this.aim + step, true);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        this.setAim(this.mid, true);
        this.audio.playTick();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        this.audio.playTick();
        this.resetGame(this.maxN);
      }
    });
  }

  resizeCanvas() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvasWidth = Math.max(300, rect.width);
    this.canvasHeight = Math.max(220, rect.height);
    this.canvas.width = Math.floor(this.canvasWidth * dpr);
    this.canvas.height = Math.floor(this.canvasHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resetGame(rangeN) {
    this.stopAutoSolve();
    this.maxN = rangeN;
    this.low = 1;
    this.high = rangeN;
    this.mid = Math.floor((this.low + this.high) / 2);
    this.target = Math.floor(Math.random() * rangeN) + 1;
    this.maxAmmo = Math.ceil(Math.log2(rangeN));
    this.shotsFired = 0;
    this.optimalHits = 0;
    this.gameOver = false;
    this.won = false;
    this.history = [];
    this.beams = [];
    this.particles = [];
    this.popups = [];

    this.animLow = this.low;
    this.animHigh = this.high;

    this.coordInput.min = '1';
    this.coordInput.max = String(rangeN);
    this.coordSlider.min = '1';
    this.coordSlider.max = String(rangeN);

    this.setAim(this.mid, true);
    this.animAim = this.aim;

    this.setBanner('READY // ACQUIRE TARGET ON CALIBRATION RAIL', 'phosphor');
    this.renderLog();
    this.updateHUD();
  }

  clampCoord(val) {
    if (Number.isNaN(val)) return this.aim;
    return Math.max(1, Math.min(this.maxN, Math.round(val)));
  }

  setAim(val, syncInput) {
    const clamped = this.clampCoord(val);
    this.aim = clamped;
    this.aimValue.textContent = String(clamped);
    this.coordSlider.value = String(clamped);
    if (syncInput) {
      this.coordInput.value = String(clamped);
    }
  }

  coordToX(coord) {
    const usable = this.canvasWidth - this.railPadX * 2;
    if (this.maxN <= 1) return this.railPadX;
    return this.railPadX + ((coord - 1) / (this.maxN - 1)) * usable;
  }

  clientXToCoord(clientX) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const usable = this.canvasWidth - this.railPadX * 2;
    const ratio = Math.max(0, Math.min(1, (x - this.railPadX) / usable));
    return this.clampCoord(1 + ratio * (this.maxN - 1));
  }

  fireAt(guess) {
    if (this.gameOver) return;
    const coord = this.clampCoord(guess);
    this.setAim(coord, true);

    const wasOptimal = coord === this.mid;
    if (wasOptimal) {
      this.optimalHits += 1;
    }

    this.shotsFired += 1;
    this.audio.playFire();

    const targetX = this.coordToX(coord);
    const railY = this.canvasHeight * 0.56;
    this.beams.push({
      x1: this.canvasWidth * 0.5,
      y1: 16,
      x2: targetX,
      y2: railY,
      life: 1.0,
      color: coord === this.target ? '#4ade80' : coord < this.target ? '#fbbf24' : '#f87171',
    });

    let result = 'HIT';
    if (coord === this.target) {
      this.won = true;
      this.gameOver = true;
      this.stopAutoSolve();
      this.audio.playVictory();
      this.spawnParticles(targetX, railY, '#4ade80', 34);
      this.popups.push({ x: targetX, y: railY - 26, text: `LOCKED [${coord}]`, color: '#4ade80', life: 1.6 });
      this.setBanner(`TARGET ACQUIRED AT ${coord} IN ${this.shotsFired} SHOTS`, 'phosphor');
    } else if (coord < this.target) {
      result = 'TOO LOW';
      if (coord >= this.low) {
        this.low = Math.min(this.high, coord + 1);
      }
      this.audio.playTelemetry(true);
      this.spawnParticles(targetX, railY, '#fbbf24', 14);
      this.popups.push({ x: targetX, y: railY - 24, text: 'TOO LOW ▲', color: '#fbbf24', life: 1.2 });
      this.setBanner(`PROBE ${coord} TOO LOW // LOW BOUND -> ${this.low}`, 'amber');
    } else {
      result = 'TOO HIGH';
      if (coord <= this.high) {
        this.high = Math.max(this.low, coord - 1);
      }
      this.audio.playTelemetry(false);
      this.spawnParticles(targetX, railY, '#f87171', 14);
      this.popups.push({ x: targetX, y: railY - 24, text: 'TOO HIGH ▼', color: '#f87171', life: 1.2 });
      this.setBanner(`PROBE ${coord} TOO HIGH // HIGH BOUND -> ${this.high}`, 'danger');
    }

    this.mid = Math.floor((this.low + this.high) / 2);

    this.history.unshift({
      shot: this.shotsFired,
      guess: coord,
      result,
      low: this.low,
      high: this.high,
      optimal: wasOptimal,
    });

    if (!this.won && this.shotsFired >= this.maxAmmo) {
      this.gameOver = true;
      this.stopAutoSolve();
      this.audio.playFail();
      this.setBanner(`AMMO DEPLETED // TARGET WAS AT ${this.target}`, 'danger');
    }

    this.renderLog();
    this.updateHUD();
  }

  stepOptimal() {
    if (this.gameOver) return;
    this.setAim(this.mid, true);
    this.fireAt(this.mid);
  }

  toggleAutoSolve() {
    if (this.autoSolveTimer) {
      this.stopAutoSolve();
      return;
    }
    if (this.gameOver) return;
    this.btnAuto.classList.add('active');
    this.btnAuto.textContent = 'STOP AUTO';
    this.stepOptimal();
    this.autoSolveTimer = window.setInterval(() => {
      if (this.gameOver) {
        this.stopAutoSolve();
        return;
      }
      this.stepOptimal();
    }, 450);
  }

  stopAutoSolve() {
    if (this.autoSolveTimer) {
      clearInterval(this.autoSolveTimer);
      this.autoSolveTimer = null;
    }
    this.btnAuto.classList.remove('active');
    this.btnAuto.textContent = 'AUTO-SOLVE';
  }

  setBanner(text, tone) {
    this.telemetryBanner.textContent = text;
    this.statusDot.className = 'status-dot';
    if (tone === 'amber') this.statusDot.classList.add('amber');
    if (tone === 'danger') this.statusDot.classList.add('danger');
  }

  computeEfficiency() {
    if (this.shotsFired === 0) return 100;
    if (this.gameOver && !this.won) return 0;
    const optimalRatio = this.optimalHits / this.shotsFired;
    const ammoBonus = (this.maxAmmo - this.shotsFired) / this.maxAmmo;
    const raw = this.won
      ? Math.round(65 + optimalRatio * 25 + ammoBonus * 10)
      : Math.round(optimalRatio * 100);
    return Math.max(0, Math.min(100, raw));
  }

  updateHUD() {
    const remainingAmmo = Math.max(0, this.maxAmmo - this.shotsFired);
    const space = Math.max(1, this.high - this.low + 1);
    const spacePct = ((space / this.maxN) * 100).toFixed(1);

    this.hudLow.textContent = String(this.low);
    this.hudMid.textContent = String(this.mid);
    this.hudHigh.textContent = String(this.high);
    this.hudAmmo.textContent = `${remainingAmmo} / ${this.maxAmmo}`;
    this.hudAmmo.className = `telemetry-value ${remainingAmmo <= 2 && !this.won ? 'text-danger-tac' : 'text-phosphor'}`;
    this.hudSpace.textContent = String(space);
    this.hudSpacePct.textContent = `${spacePct}% ACTIVE`;
    this.hudScore.textContent = `${this.computeEfficiency()}%`;
    this.hudShots.textContent = `${this.shotsFired} SHOT${this.shotsFired === 1 ? '' : 'S'} FIRED`;

    const disabled = this.gameOver;
    this.btnFire.disabled = disabled;
    this.btnSnapMid.disabled = disabled;
    this.btnStep.disabled = disabled;
    this.btnAuto.disabled = disabled;
  }

  renderLog() {
    if (this.history.length === 0) {
      this.shotLog.innerHTML = '<div class="log-empty">Awaiting first probe launch...</div>';
      return;
    }

    this.shotLog.innerHTML = this.history
      .map((item) => {
        const cls = item.result === 'HIT' ? 'hit' : item.result === 'TOO LOW' ? 'low' : 'high';
        const badgeColor = item.result === 'HIT'
          ? 'text-phosphor'
          : item.result === 'TOO LOW'
            ? 'text-amber'
            : 'text-danger-tac';
        const optTag = item.optimal ? ' [MID]' : '';
        return `
          <div class="log-entry ${cls}">
            <span>#${String(item.shot).padStart(2, '0')} &rarr; <strong>${item.guess}</strong>${optTag}</span>
            <span class="${badgeColor} fw-bold">${item.result}</span>
            <span class="text-muted-tac">[${item.low}..${item.high}]</span>
          </div>
        `;
      })
      .join('');
  }

  spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 1.2 + Math.random() * 3.4;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.5 + Math.random() * 2.2,
        color,
        life: 1.0,
      });
    }
  }

  startLoop() {
    let lastTime = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  update(dt) {
    this.pulseTime += dt * 3.2;
    const lerpSpeed = Math.min(1, dt * 14);
    this.animLow += (this.low - this.animLow) * lerpSpeed;
    this.animHigh += (this.high - this.animHigh) * lerpSpeed;
    this.animAim += (this.aim - this.animAim) * lerpSpeed;

    for (let i = this.beams.length - 1; i >= 0; i -= 1) {
      this.beams[i].life -= dt * 3.2;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt * 1.8;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pop = this.popups[i];
      pop.y -= dt * 22;
      pop.life -= dt * 0.95;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvasWidth;
    const h = this.canvasHeight;
    const railY = h * 0.56;
    const leftX = this.coordToX(1);
    const rightX = this.coordToX(this.maxN);
    const lowX = this.coordToX(this.animLow);
    const highX = this.coordToX(this.animHigh);
    const midX = this.coordToX(this.mid);
    const aimX = this.coordToX(this.animAim);

    ctx.clearRect(0, 0, w, h);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 40) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Eliminated dead-zones
    ctx.fillStyle = 'rgba(248, 113, 113, 0.09)';
    if (lowX > leftX) {
      ctx.fillRect(leftX, railY - 26, lowX - leftX, 52);
    }
    if (highX < rightX) {
      ctx.fillRect(highX, railY - 26, rightX - highX, 52);
    }

    // Active candidate zone [Low..High]
    const activeW = Math.max(2, highX - lowX);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.11)';
    ctx.fillRect(lowX, railY - 26, activeW, 52);

    // Base calibration rail
    ctx.strokeStyle = 'rgba(142, 163, 139, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leftX, railY);
    ctx.lineTo(rightX, railY);
    ctx.stroke();

    // Active rail segment
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lowX, railY);
    ctx.lineTo(highX, railY);
    ctx.stroke();

    // Rail tick marks (10 segments)
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const divisions = 10;
    for (let i = 0; i <= divisions; i += 1) {
      const coord = Math.round(1 + ((this.maxN - 1) * i) / divisions);
      const tx = this.coordToX(coord);
      ctx.strokeStyle = 'rgba(142, 163, 139, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tx, railY - 7);
      ctx.lineTo(tx, railY + 7);
      ctx.stroke();

      ctx.fillStyle = 'rgba(142, 163, 139, 0.8)';
      ctx.fillText(String(coord), tx, railY + 24);
    }

    // Low / High Bracket arms
    this.drawBracket(lowX, railY, true, `L:${this.low}`);
    this.drawBracket(highX, railY, false, `H:${this.high}`);

    // Midpoint Assist indicator
    if (this.midAssist && !this.gameOver) {
      const pulse = 0.55 + Math.sin(this.pulseTime) * 0.25;
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(midX, railY - 46);
      ctx.lineTo(midX, railY + 42);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`MID ${this.mid}`, midX, railY - 52);
    }

    // Historical shot markers
    this.history.forEach((item) => {
      const sx = this.coordToX(item.guess);
      ctx.fillStyle = item.result === 'HIT' ? '#4ade80' : item.result === 'TOO LOW' ? '#fbbf24' : '#f87171';
      ctx.beginPath();
      ctx.arc(sx, railY, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Reveal target on game over
    if (this.gameOver) {
      const tx = this.coordToX(this.target);
      ctx.strokeStyle = this.won ? '#4ade80' : '#f87171';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, railY, 12 + Math.sin(this.pulseTime * 1.6) * 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = this.won ? '#4ade80' : '#f87171';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(`TARGET ${this.target}`, tx, railY + 46);
    }

    // Crosshair reticle at current aim
    if (!this.gameOver) {
      this.drawReticle(aimX, railY);
    }

    // Laser tracer beams
    this.beams.forEach((b) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    });

    // Particles
    this.particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Floating telemetry popups
    this.popups.forEach((pop) => {
      ctx.save();
      ctx.globalAlpha = Math.min(1, pop.life);
      ctx.fillStyle = pop.color;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    });
  }

  drawBracket(x, railY, isLeft, label) {
    const ctx = this.ctx;
    const dir = isLeft ? 1 : -1;
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + dir * 7, railY - 30);
    ctx.lineTo(x, railY - 30);
    ctx.lineTo(x, railY + 30);
    ctx.lineTo(x + dir * 7, railY + 30);
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, railY - 36);
  }

  drawReticle(x, y) {
    const ctx = this.ctx;
    const r = 16;
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair ticks
    ctx.beginPath();
    ctx.moveTo(x - r - 6, y);
    ctx.lineTo(x - r + 4, y);
    ctx.moveTo(x + r - 4, y);
    ctx.lineTo(x + r + 6, y);
    ctx.moveTo(x, y - r - 6);
    ctx.lineTo(x, y - r + 4);
    ctx.moveTo(x, y + r - 4);
    ctx.lineTo(x, y + r + 6);
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.binarySniper = new BinarySniperGame();
});
