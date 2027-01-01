(() => {
  'use strict';

  document.documentElement.classList.add('js');
  // Keep interactive celebration animations active even if OS animation effects are minimized
  const REDUCED_MOTION = false;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const XLINK_NS = 'http://www.w3.org/1999/xlink';

  function createIconEl(symbolId) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'ico');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#${symbolId}`);
    use.setAttributeNS(XLINK_NS, 'xlink:href', `#${symbolId}`);
    svg.appendChild(use);
    return svg;
  }

  /* ========================================================================
     1. CANVAS FX ENGINE (Distance Pointer Trail, Fireflies, Confetti, Petals)
     ======================================================================== */
  const canvas = document.getElementById('fxCanvas');
  const ctx = canvas.getContext('2d');
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  const PALETTE = ['#ff4fa3', '#f6d38b', '#ffe6a7', '#e11d74', '#ffffff', '#f472b6'];
  const fireflies = [];
  const particles = [];

  function resizeCanvas() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);

  function randomRange(min, max) {
    return Math.random() * (max - min) + min;
  }

  function damp(current, target, lambda, dt) {
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
  }

  function createGlowSprite(colorHex) {
    const off = document.createElement('canvas');
    off.width = 24;
    off.height = 24;
    const octx = off.getContext('2d');
    const grad = octx.createRadialGradient(12, 12, 1, 12, 12, 12);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.32, colorHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, 24, 24);
    return off;
  }
  const SPRITE_GOLD = createGlowSprite('#f6d38b');
  const SPRITE_PINK = createGlowSprite('#ff7eb9');

  for (let i = 0; i < 24; i++) {
    fireflies.push({
      x: randomRange(0, width),
      y: randomRange(0, height),
      r: randomRange(1.4, 2.8),
      vx: randomRange(-0.24, 0.24),
      vy: randomRange(-0.4, -0.1),
      alpha: randomRange(0.25, 0.72),
      phase: randomRange(0, Math.PI * 2),
      sprite: i % 2 === 0 ? SPRITE_GOLD : SPRITE_PINK,
    });
  }

  const TRAIL_CAPACITY = REDUCED_MOTION ? 0 : 96;
  const TRAIL_STEP = 11;
  const trailRing = new Array(TRAIL_CAPACITY).fill(null).map(() => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 2,
    age: 0,
    life: 1.2,
    phase: 0,
    sprite: SPRITE_GOLD,
  }));

  const emitter = {
    hasPointer: false,
    px: width * 0.5,
    py: height * 0.5,
    x: width * 0.5,
    y: height * 0.5,
    lx: width * 0.5,
    ly: height * 0.5,
    acc: 0,
    idleAcc: 0,
    ringIndex: 0,
  };

  function spawnTrailMote(x, y, ang, isIdle = false) {
    if (TRAIL_CAPACITY === 0) return;
    const i = emitter.ringIndex;
    emitter.ringIndex = (i + 1) % TRAIL_CAPACITY;
    const m = trailRing[i];

    const lateral = randomRange(-28, 28);
    const back = isIdle ? 0 : -14;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);

    m.active = true;
    m.x = x + randomRange(-6, 6);
    m.y = y + randomRange(-6, 6);
    m.vx = cosA * back - sinA * lateral;
    m.vy = sinA * back + cosA * lateral - randomRange(4, 14);
    m.r = randomRange(1.4, 3.2);
    m.age = 0;
    m.life = isIdle ? randomRange(1.4, 2.1) : randomRange(0.95, 1.6);
    m.phase = randomRange(0, Math.PI * 2);
    m.sprite = Math.random() > 0.42 ? SPRITE_GOLD : SPRITE_PINK;
  }

  window.addEventListener('pointermove', (e) => {
    if (!emitter.hasPointer) {
      emitter.hasPointer = true;
      emitter.x = emitter.lx = e.clientX;
      emitter.y = emitter.ly = e.clientY;
    }
    emitter.px = e.clientX;
    emitter.py = e.clientY;
  });

  function launchConfetti(originX = width / 2, originY = height * 0.45, count = 90) {
    if (REDUCED_MOTION) return;
    for (let i = 0; i < count; i++) {
      const angle = randomRange(-Math.PI, 0) + randomRange(-0.6, 0.6);
      const speed = randomRange(4, 14);
      particles.push({
        kind: 'confetti',
        x: originX + randomRange(-40, 40),
        y: originY + randomRange(-20, 20),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - randomRange(1, 5),
        w: randomRange(6, 12),
        h: randomRange(4, 8),
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        rot: randomRange(0, Math.PI * 2),
        vRot: randomRange(-0.16, 0.16),
        gravity: 0.24,
        drag: 0.985,
        life: 1,
        decay: randomRange(0.006, 0.012),
      });
    }
  }

  function launchFireworks(burstCount = 4) {
    if (REDUCED_MOTION) return;
    for (let b = 0; b < burstCount; b++) {
      setTimeout(() => {
        const cx = randomRange(width * 0.18, width * 0.82);
        const cy = randomRange(height * 0.16, height * 0.5);
        const baseColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
        const sparks = 48;
        for (let i = 0; i < sparks; i++) {
          const angle = (Math.PI * 2 * i) / sparks + randomRange(-0.08, 0.08);
          const speed = randomRange(2.5, 8.5);
          particles.push({
            kind: 'spark',
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            r: randomRange(1.8, 3.6),
            color: i % 3 === 0 ? '#ffe6a7' : baseColor,
            gravity: 0.09,
            drag: 0.96,
            life: 1,
            decay: randomRange(0.012, 0.02),
          });
        }
      }, b * 280);
    }
  }

  function launchPetals(count = 45) {
    if (REDUCED_MOTION) return;
    const petalColors = ['#ff4fa3', '#e11d74', '#fda4af', '#f43f5e', '#fbcfe8'];
    for (let i = 0; i < count; i++) {
      particles.push({
        kind: 'petal',
        x: randomRange(0, width),
        y: randomRange(-120, -10),
        vx: randomRange(-1.2, 1.2),
        vy: randomRange(1.5, 3.4),
        w: randomRange(10, 16),
        h: randomRange(7, 12),
        color: petalColors[Math.floor(Math.random() * petalColors.length)],
        rot: randomRange(0, Math.PI * 2),
        vRot: randomRange(-0.05, 0.05),
        swayPhase: randomRange(0, Math.PI * 2),
        gravity: 0.012,
        drag: 0.995,
        life: 1,
        decay: randomRange(0.0022, 0.0042),
      });
    }
  }

  let lastTime = performance.now();
  let fxRafId = null;

  /* Scroll-reactive & pointer-interactive Luminous Swallowtail Butterflies */
  function createButterflyWingSprite(coreHex, midHex, tipHex, rimHex) {
    const w = 130;
    const h = 160;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');

    // Origin at thorax on left edge (x=6, y=82) extending right
    octx.translate(6, 82);

    // Upper forewing (sweeping swallowtail silhouette)
    const foreGrad = octx.createRadialGradient(8, -10, 4, 52, -32, 95);
    foreGrad.addColorStop(0, '#ffffff');
    foreGrad.addColorStop(0.18, coreHex);
    foreGrad.addColorStop(0.55, midHex);
    foreGrad.addColorStop(1, tipHex);

    octx.save();
    octx.globalAlpha = 0.86;
    octx.fillStyle = foreGrad;
    octx.beginPath();
    octx.moveTo(0, -4);
    octx.bezierCurveTo(22, -48, 76, -84, 114, -72);
    octx.bezierCurveTo(122, -52, 106, -24, 92, -10);
    octx.bezierCurveTo(68, 2, 30, 4, 0, 2);
    octx.closePath();
    octx.fill();
    octx.lineWidth = 1.8;
    octx.strokeStyle = rimHex;
    octx.stroke();

    // Lower hindwing with graceful swallowtail tip
    const hindGrad = octx.createRadialGradient(8, 12, 3, 42, 26, 72);
    hindGrad.addColorStop(0, '#ffffff');
    hindGrad.addColorStop(0.24, coreHex);
    hindGrad.addColorStop(0.7, midHex);
    hindGrad.addColorStop(1, tipHex);

    octx.globalAlpha = 0.80;
    octx.fillStyle = hindGrad;
    octx.beginPath();
    octx.moveTo(0, 2);
    octx.bezierCurveTo(34, 4, 72, 10, 78, 30);
    octx.bezierCurveTo(78, 44, 62, 54, 52, 68);
    octx.bezierCurveTo(45, 74, 42, 62, 34, 54);
    octx.bezierCurveTo(16, 48, 4, 28, 0, 6);
    octx.closePath();
    octx.fill();
    octx.lineWidth = 1.5;
    octx.strokeStyle = rimHex;
    octx.stroke();

    // Delicate glowing veins on forewing & hindwing
    octx.globalAlpha = 0.55;
    octx.strokeStyle = '#ffffff';
    octx.lineWidth = 0.9;
    const veins = [
      [0, -3, 44, -36, 98, -62],
      [0, -2, 48, -24, 94, -38],
      [0, 0, 42, -10, 82, -16],
      [0, 3, 30, 18, 66, 30],
      [0, 4, 24, 30, 48, 56],
    ];
    for (const [x0, y0, cx1, cy1, x1, y1] of veins) {
      octx.beginPath();
      octx.moveTo(x0, y0);
      octx.quadraticCurveTo(cx1, cy1, x1, y1);
      octx.stroke();
    }

    // Translucent stardust dots inside wing membrane
    octx.globalAlpha = 0.85;
    octx.fillStyle = '#ffffff';
    const glints = [
      [68, -42, 1.8], [86, -54, 1.4], [98, -62, 2.0], [74, -24, 1.3],
      [54, -28, 1.2], [52, 26, 1.6], [42, 40, 1.3], [62, 36, 1.5],
    ];
    for (const [gx, gy, gr] of glints) {
      octx.beginPath();
      octx.arc(gx, gy, gr, 0, Math.PI * 2);
      octx.fill();
    }
    octx.restore();
    return off;
  }

  const WING_SPRITES = [
    {
      wing: createButterflyWingSprite('#a5f3fc', 'rgba(56, 189, 248, 0.78)', 'rgba(139, 92, 246, 0.42)', 'rgba(186, 230, 253, 0.92)'),
      trail: '#38bdf8',
      spark: '#bae6fd',
    },
    {
      wing: createButterflyWingSprite('#fbcfe8', 'rgba(244, 114, 182, 0.78)', 'rgba(192, 132, 252, 0.42)', 'rgba(253, 230, 138, 0.9)'),
      trail: '#f472b6',
      spark: '#fbcfe8',
    },
    {
      wing: createButterflyWingSprite('#fef3c7', 'rgba(251, 191, 36, 0.76)', 'rgba(244, 63, 94, 0.36)', 'rgba(255, 247, 204, 0.94)'),
      trail: '#fbbf24',
      spark: '#fde68a',
    },
  ];

  const BUTTERFLY_COUNT = 10;
  const butterflies = new Array(BUTTERFLY_COUNT).fill(null).map((_, idx) => {
    const style = WING_SPRITES[idx % WING_SPRITES.length];
    const startX = randomRange(60, Math.max(260, width - 60));
    const startY = randomRange(90, Math.max(280, height - 90));
    return {
      x: startX,
      y: startY,
      vx: randomRange(-42, 42) || 26,
      vy: randomRange(-28, 20),
      scale: randomRange(0.26, 0.42),
      wingPhase: randomRange(0, Math.PI * 2),
      turnPhase: randomRange(0, Math.PI * 2),
      style,
      trail: [],
      sparkTimer: 0,
    };
  });

  let lastScrollY = window.scrollY;
  let scrollBoost = 0;
  window.addEventListener(
    'scroll',
    () => {
      const dy = Math.abs(window.scrollY - lastScrollY);
      lastScrollY = window.scrollY;
      scrollBoost = Math.min(3.2, scrollBoost + dy * 0.025);
    },
    { passive: true }
  );

  function drawButterfly(b) {
    // 1. Flowing luminous comet/stardust ribbon behind the butterfly
    if (b.trail.length > 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let t = 1; t < b.trail.length; t++) {
        const p0 = b.trail[t - 1];
        const p1 = b.trail[t];
        // Skip wrap-around jumps across viewport edges
        if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 90) continue;
        const ratio = t / b.trail.length;
        ctx.globalAlpha = ratio * 0.42;
        ctx.strokeStyle = b.style.trail;
        ctx.lineWidth = ratio * (b.scale * 16);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    const flap = Math.cos(b.wingPhase);
    const wingScaleX = 0.22 + 0.78 * Math.abs(flap);
    const heading = Math.atan2(b.vy, b.vx) + Math.PI * 0.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Core glow flare around thorax
    const glowR = 46 * b.scale;
    ctx.globalAlpha = 0.55;
    ctx.drawImage(SPRITE_GOLD, b.x - glowR, b.y - glowR, glowR * 2, glowR * 2);

    ctx.translate(b.x, b.y);
    ctx.rotate(heading * 0.55);

    const w = 130 * b.scale;
    const h = 160 * b.scale;
    const pivotY = -82 * b.scale;
    const pivotX = -6 * b.scale;

    // Right translucent swallowtail wing
    ctx.save();
    ctx.scale(wingScaleX, 1);
    ctx.globalAlpha = 0.92;
    ctx.drawImage(b.style.wing, pivotX, pivotY, w, h);
    ctx.restore();

    // Left mirrored translucent swallowtail wing
    ctx.save();
    ctx.scale(-wingScaleX, 1);
    ctx.globalAlpha = 0.92;
    ctx.drawImage(b.style.wing, pivotX, pivotY, w, h);
    ctx.restore();

    // Luminous body + slender curved antennae
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -18 * b.scale);
    ctx.lineTo(0, 20 * b.scale);
    ctx.moveTo(0, -16 * b.scale);
    ctx.quadraticCurveTo(-12 * b.scale, -34 * b.scale, -20 * b.scale, -32 * b.scale);
    ctx.moveTo(0, -16 * b.scale);
    ctx.quadraticCurveTo(12 * b.scale, -34 * b.scale, 20 * b.scale, -32 * b.scale);
    ctx.stroke();

    ctx.restore();
  }

  function renderFX(now) {
    if (document.hidden) {
      fxRafId = null;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    ctx.clearRect(0, 0, width, height);

    if (emitter.hasPointer && TRAIL_CAPACITY > 0) {
      emitter.x = damp(emitter.x, emitter.px, 16, dt);
      emitter.y = damp(emitter.y, emitter.py, 16, dt);

      const dx = emitter.x - emitter.lx;
      const dy = emitter.y - emitter.ly;
      const moved = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);

      emitter.acc += moved;
      let guard = 0;
      while (emitter.acc >= TRAIL_STEP && guard++ < 14) {
        emitter.acc -= TRAIL_STEP;
        const t = moved > 1e-6 ? Math.min(1, (guard * TRAIL_STEP) / moved) : 0;
        spawnTrailMote(emitter.lx + dx * t, emitter.ly + dy * t, ang, false);
      }

      emitter.lx = emitter.x;
      emitter.ly = emitter.y;

      emitter.idleAcc += dt;
      if (emitter.idleAcc >= 0.42) {
        emitter.idleAcc = 0;
        if (moved < 0.8) {
          spawnTrailMote(emitter.x, emitter.y, -Math.PI / 2, true);
        }
      }
    }

    const tSec = now * 0.001;
    for (let i = 0; i < TRAIL_CAPACITY; i++) {
      const m = trailRing[i];
      if (!m.active) continue;
      m.age += dt;
      const u = m.age / m.life;
      if (u >= 1) {
        m.active = false;
        continue;
      }

      const coast = Math.max(0, 1 - 0.55 * dt);
      m.vx = m.vx * coast + Math.sin(tSec * 1.3 + m.phase) * 14 * dt;
      m.vy = m.vy * coast - 16 * dt + Math.cos(tSec * 1.1 + 1.7 * m.phase) * 10 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      const fadeIn = Math.min(1, u / 0.12);
      const fadeOut = u > 0.22 ? 1 - (u - 0.22) / 0.78 : 1;
      const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut * 0.88));
      const size = m.r * (3.2 + 1.2 * u);

      ctx.globalAlpha = alpha;
      ctx.drawImage(m.sprite, m.x - size, m.y - size, size * 2, size * 2);
    }

    for (const f of fireflies) {
      f.x += f.vx;
      f.y += f.vy;
      f.phase += 0.03;

      if (f.y < -10) f.y = height + 10;
      if (f.x < -10) f.x = width + 10;
      if (f.x > width + 10) f.x = -10;

      const glowAlpha = Math.max(0.12, f.alpha * (0.65 + 0.35 * Math.sin(f.phase)));
      const size = f.r * 3.5;
      ctx.globalAlpha = glowAlpha;
      ctx.drawImage(f.sprite, f.x - size, f.y - size, size * 2, size * 2);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      if (p.kind === 'petal') {
        p.swayPhase += 0.04;
        p.x += p.vx + Math.sin(p.swayPhase) * 0.9;
      } else {
        p.x += p.vx;
      }
      p.y += p.vy;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > height + 40) {
        particles.splice(i, 1);
        continue;
      }

      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;

      if (p.kind === 'spark') {
        const s = p.r * 3.2;
        ctx.drawImage(p.r > 2.6 ? SPRITE_GOLD : SPRITE_PINK, p.x - s, p.y - s, s * 2, s * 2);
      } else if (p.kind === 'confetti') {
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      } else if (p.kind === 'petal') {
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.w / 2, p.h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    // Update & render scroll-reactive flying butterflies
    scrollBoost = Math.max(0, scrollBoost - dt * 2.2);
    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i];
      b.turnPhase += dt * (1.2 + scrollBoost * 0.9);
      b.wingPhase += dt * (11 + scrollBoost * 14);

      b.vx += Math.cos(b.turnPhase + i) * 32 * dt;
      b.vy += Math.sin(b.turnPhase * 1.3 + i) * 24 * dt - scrollBoost * 18 * dt;

      // Interactive pointer swoop when cursor or finger comes near
      if (emitter.hasPointer) {
        const dx = b.x - emitter.px;
        const dy = b.y - emitter.py;
        const dist = Math.hypot(dx, dy);
        if (dist < 110 && dist > 1) {
          b.vx += (dx / dist) * 140 * dt;
          b.vy += ((dy / dist) * 140 - 40) * dt;
          b.wingPhase += dt * 10;
        }
      }

      const speed = Math.hypot(b.vx, b.vy);
      const maxSpd = 65 + scrollBoost * 75;
      if (speed > maxSpd) {
        b.vx = (b.vx / speed) * maxSpd;
        b.vy = (b.vy / speed) * maxSpd;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < -40) { b.x = width + 35; b.trail.length = 0; }
      if (b.x > width + 40) { b.x = -35; b.trail.length = 0; }
      if (b.y < -40) { b.y = height + 35; b.trail.length = 0; }
      if (b.y > height + 40) { b.y = -35; b.trail.length = 0; }

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 18) b.trail.shift();

      // Shed wing stardust while scrolling or fluttering fast
      b.sparkTimer += dt * (1 + scrollBoost * 4.5);
      if (b.sparkTimer >= 0.22 && particles.length < 240) {
        b.sparkTimer = 0;
        particles.push({
          kind: 'spark',
          x: b.x + randomRange(-8, 8),
          y: b.y + randomRange(-8, 8),
          vx: -b.vx * 0.12 + randomRange(-10, 10) * 0.08,
          vy: -b.vy * 0.12 + randomRange(4, 16) * 0.06,
          r: randomRange(1.4, 2.6),
          color: b.style.spark,
          gravity: 0.015,
          drag: 0.98,
          life: 0.82,
          decay: 0.022,
        });
      }

      drawButterfly(b);
    }

    ctx.globalAlpha = 1;

    fxRafId = requestAnimationFrame(renderFX);
  }

  function startFXLoop() {
    if (fxRafId === null && !document.hidden) {
      lastTime = performance.now();
      fxRafId = requestAnimationFrame(renderFX);
    }
  }
  startFXLoop();

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) startFXLoop();
  });

  /* ========================================================================
     2. LIVE MOTION GROUP CELEBRATION STAGE
     ======================================================================== */
  function initGroupCelebrationStage() {
    const groupStage = document.getElementById('groupStage');
    const cinemaFrame = document.getElementById('groupCinemaFrame');
    const motionCanvas = document.getElementById('groupMotionCanvas');
    const cheerBtn = document.getElementById('cheerGroupBtn');
    const toggleOriginalBtn = document.getElementById('toggleGroupOriginalBtn');
    const groupImg = document.getElementById('groupStageImg');
    const modeLabel = document.getElementById('stageModeLabel');
    if (!groupStage || !cinemaFrame || !motionCanvas) return;

    const gctx = motionCanvas.getContext('2d');
    let gw = 600;
    let gh = 340;
    const sparks = [];
    const glints = [];

    function resizeGroupCanvas() {
      gw = cinemaFrame.clientWidth || 600;
      gh = cinemaFrame.clientHeight || 340;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      motionCanvas.width = Math.floor(gw * dpr);
      motionCanvas.height = Math.floor(gh * dpr);
      gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeGroupCanvas();
    window.addEventListener('resize', resizeGroupCanvas);

    for (let i = 0; i < 22; i++) {
      glints.push({
        x: Math.random() * gw,
        y: Math.random() * (gh * 0.45),
        r: randomRange(1.2, 2.6),
        phase: Math.random() * Math.PI * 2,
        speed: randomRange(1.8, 3.6),
        sprite: i % 3 === 0 ? SPRITE_PINK : SPRITE_GOLD,
      });
    }

    function spawnGroupCheerBurst() {
      if (REDUCED_MOTION) return;
      for (let i = 0; i < 55; i++) {
        const fromLeft = i % 2 === 0;
        sparks.push({
          x: fromLeft ? gw * 0.14 : gw * 0.86,
          y: gh * 0.88,
          vx: (fromLeft ? 1 : -1) * randomRange(1.8, 6.2),
          vy: -randomRange(3.5, 9.5),
          r: randomRange(2.0, 4.0),
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          life: 1,
          decay: randomRange(0.012, 0.022),
        });
      }
    }

    const groupExpandBtn = document.getElementById('groupExpandBtn');
    let showingOriginal = false;
    toggleOriginalBtn.addEventListener('click', () => {
      showingOriginal = !showingOriginal;
      groupImg.style.opacity = '0.45';
      setTimeout(() => {
        groupImg.src = showingOriginal ? 'assets/friends-group-original.jpg' : 'assets/friends-group-celebration.jpg';
        groupImg.style.opacity = '1';
      }, 180);

      toggleOriginalBtn.setAttribute('aria-pressed', String(showingOriginal));
      toggleOriginalBtn.querySelector('span').textContent = showingOriginal ? 'Show Festive Party' : 'Compare Original';
      modeLabel.querySelector('span').textContent = showingOriginal ? 'Original Class Memory' : 'Festive Party Edition';
    });

    if (groupExpandBtn) {
      groupExpandBtn.addEventListener('click', () => {
        const src = showingOriginal ? 'assets/friends-group-original.jpg' : 'assets/friends-group-celebration.jpg';
        const cap = showingOriginal ? 'Original Class Photo Memory' : 'Everyone Dressed Up for Sree’s Birthday Celebration';
        if (window.SreeOpenLightbox) window.SreeOpenLightbox(src, cap);
      });
    }

    cheerBtn.addEventListener('click', () => {
      groupStage.classList.remove('cheering');
      void groupStage.offsetWidth;
      groupStage.classList.add('cheering');
      spawnGroupCheerBurst();
      const rect = cinemaFrame.getBoundingClientRect();
      launchConfetti(rect.left + rect.width / 2, rect.top + rect.height * 0.35, 110);
      launchFireworks(3);
      playCelebrationChord();
    });

    let isVisible = false;
    let gRaf = null;
    let lastG = performance.now();

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? false;
        if (isVisible && gRaf === null && !document.hidden) {
          lastG = performance.now();
          gRaf = requestAnimationFrame(renderGroupFX);
        }
      },
      { threshold: 0.05 }
    );
    io.observe(cinemaFrame);

    function renderGroupFX(now) {
      if (!isVisible || document.hidden) {
        gRaf = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastG) / 1000));
      lastG = now;

      gctx.clearRect(0, 0, gw, gh);

      for (const gl of glints) {
        gl.phase += gl.speed * dt;
        const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(gl.phase));
        const s = gl.r * 3.0;
        gctx.globalAlpha = a;
        gctx.drawImage(gl.sprite, (gl.x % gw) - s, gl.y - s, s * 2, s * 2);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.vx *= 0.985;
        sp.vy += 12 * dt;
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= sp.decay;
        if (sp.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        gctx.globalAlpha = sp.life;
        gctx.fillStyle = sp.color;
        gctx.beginPath();
        gctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        gctx.fill();
      }
      gctx.globalAlpha = 1;

      if (!REDUCED_MOTION) {
        gRaf = requestAnimationFrame(renderGroupFX);
      }
    }
  }
  initGroupCelebrationStage();

  /* ========================================================================
     3. INTERACTIVE 3D CELESTIAL MAGIC (Crown / Lotus Bloom / Galaxy)
     ======================================================================== */
  function initCelestialMagic() {
    const magicCanvas = document.getElementById('dissolveCanvas');
    const wrap = document.getElementById('relicWrap');
    const pulseBtn = document.getElementById('pulseRelicBtn');
    const modePills = document.querySelectorAll('.magic-pill');
    if (!magicCanvas || !wrap) return;

    const mctx = magicCanvas.getContext('2d');
    let cw = 400;
    let ch = 340;
    let dpr = 1;

    function resizeMagic() {
      cw = wrap.clientWidth || 360;
      ch = wrap.clientHeight || 320;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      magicCanvas.width = Math.floor(cw * dpr);
      magicCanvas.height = Math.floor(ch * dpr);
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeMagic();
    window.addEventListener('resize', resizeMagic);

    const COUNT = 1350;

    function generateShapePoints(shapeName) {
      const pts = [];
      for (let i = 0; i < COUNT; i++) {
        let x = 0, y = 0, z = 0, isGold = false;

        if (shapeName === 'crown') {
          if (i < COUNT * 0.68) {
            // Jeweled Royal Crown arches + circlet
            const t = (i / (COUNT * 0.68)) * Math.PI * 2;
            const peaks = 5;
            const band = Math.random();
            const radius = 10.2 + (band - 0.5) * 0.9;
            const arch = Math.pow(Math.abs(Math.cos(t * peaks * 0.5)), 1.5);
            const h = band < 0.28 ? -4.2 + band * 5 : -4.2 + arch * 9.6 * (0.4 + 0.6 * band);
            x = Math.cos(t) * radius;
            z = Math.sin(t) * radius;
            y = -h + 0.5;
            isGold = band < 0.3 || arch > 0.72;
          } else if (i < COUNT * 0.86) {
            // Crown top gem pearls
            const peakIdx = i % 5;
            const baseAng = (peakIdx / 5) * Math.PI * 2;
            const jAng = Math.random() * Math.PI * 2;
            const jRad = Math.random() * 1.1;
            x = Math.cos(baseAng) * 10.2 + Math.cos(jAng) * jRad;
            z = Math.sin(baseAng) * 10.2 + Math.sin(jAng) * jRad;
            y = -6.2 + (Math.random() - 0.5) * 1.4;
            isGold = true;
          } else {
            // Orbiting starlight halo ring
            const ang = Math.random() * Math.PI * 2;
            const rad = 13.5 + (Math.random() - 0.5) * 1.8;
            x = Math.cos(ang) * rad;
            z = Math.sin(ang) * rad;
            y = 4.6 + Math.sin(ang * 3) * 0.8;
            isGold = Math.random() > 0.4;
          }
        } else if (shapeName === 'lotus') {
          if (i < COUNT * 0.82) {
            // Multi-tiered 3D blooming lotus petals
            const layer = i % 3;
            const petals = layer === 0 ? 6 : layer === 1 ? 8 : 10;
            const petalIdx = Math.floor(Math.random() * petals);
            const u = Math.random(); // radial along petal
            const v = (Math.random() - 0.5) * 2; // width across petal
            const baseAngle = (petalIdx / petals) * Math.PI * 2 + layer * 0.35;
            const spread = (4.5 + layer * 3.2) * u;
            const widthAtU = Math.sin(u * Math.PI) * (1.5 + layer * 0.45);
            const angle = baseAngle + (v * widthAtU) / Math.max(2, spread);
            const cupHeight = Math.pow(u, 1.4) * (5.2 - layer * 1.1) - 3.6 + layer * 0.9;
            x = Math.cos(angle) * spread;
            z = Math.sin(angle) * spread;
            y = -cupHeight;
            isGold = u > 0.82 || layer === 0;
          } else {
            // Glowing golden stamen & rising pollen
            const ang = Math.random() * Math.PI * 2;
            const rad = Math.random() * 3.2;
            x = Math.cos(ang) * rad;
            z = Math.sin(ang) * rad;
            y = -Math.random() * 6.5 + 1.8;
            isGold = true;
          }
        } else {
          // Starburst Galaxy Nebula (3 logarithmic spiral arms + halo)
          const arms = 3;
          const arm = i % arms;
          const r = Math.pow(Math.random(), 0.75) * 14.5;
          const spin = r * 0.46 + (arm * Math.PI * 2) / arms + (Math.random() - 0.5) * 0.65;
          const thickness = (1 - r / 16) * 3.6 + 0.5;
          x = Math.cos(spin) * r;
          z = Math.sin(spin) * r;
          y = (Math.random() - 0.5) * thickness + Math.sin(r * 0.6) * 0.9;
          isGold = r < 4.5 || Math.random() > 0.55;
        }
        pts.push({ x, y, z, isGold });
      }
      return pts;
    }

    const shapes = {
      crown: generateShapePoints('crown'),
      lotus: generateShapePoints('lotus'),
      galaxy: generateShapePoints('galaxy'),
    };
    let activeShape = 'crown';

    const particles3D = shapes.crown.map((pt) => ({
      tx: pt.x,
      ty: pt.y,
      tz: pt.z,
      cx: pt.x,
      cy: pt.y,
      cz: pt.z,
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
      r: randomRange(1.4, 3.0),
      phase: randomRange(0, Math.PI * 2),
      isGold: pt.isGold,
    }));

    function switchShape(shapeName) {
      if (!shapes[shapeName]) return;
      activeShape = shapeName;
      const target = shapes[shapeName];
      for (let i = 0; i < COUNT; i++) {
        particles3D[i].tx = target[i].x;
        particles3D[i].ty = target[i].y;
        particles3D[i].tz = target[i].z;
        particles3D[i].isGold = target[i].isGold;
        particles3D[i].vx += (Math.random() - 0.5) * 18;
        particles3D[i].vy += (Math.random() - 0.5) * 18;
      }
    }

    modePills.forEach((pill) => {
      pill.addEventListener('click', () => {
        modePills.forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        switchShape(pill.dataset.shape);
      });
    });

    const pointer = { active: false, x: 0, y: 0 };
    let pulseForce = 0;

    function updatePointer(e) {
      const rect = magicCanvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    }

    wrap.addEventListener('pointerdown', updatePointer);
    wrap.addEventListener('pointermove', updatePointer);
    wrap.addEventListener('pointerleave', () => {
      pointer.active = false;
    });

    if (pulseBtn) {
      pulseBtn.addEventListener('click', () => {
        pulseForce = 1.0;
        const rect = magicCanvas.getBoundingClientRect();
        launchConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2, 85);
        playCelebrationChord();
      });
    }

    let angleY = 0;
    let isVisible = true;
    let magicRaf = null;
    let lastMagicTime = performance.now();

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible && magicRaf === null && !document.hidden) {
          lastMagicTime = performance.now();
          magicRaf = requestAnimationFrame(renderMagic);
        }
      },
      { threshold: 0.02 }
    );
    io.observe(wrap);

    function renderMagic(now) {
      if (!isVisible || document.hidden) {
        magicRaf = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastMagicTime) / 1000));
      lastMagicTime = now;
      if (!REDUCED_MOTION) {
        angleY += dt * 0.55;
      }

      mctx.clearRect(0, 0, cw, ch);

      const cx = cw * 0.5;
      const cy = ch * 0.52;
      const scale = Math.min(cw, ch) / 34;

      const aura = mctx.createRadialGradient(cx, cy, 4, cx, cy, scale * 17);
      aura.addColorStop(0, 'rgba(246, 211, 139, 0.24)');
      aura.addColorStop(0.55, 'rgba(225, 29, 116, 0.14)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      mctx.fillStyle = aura;
      mctx.fillRect(0, 0, cw, ch);

      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      const tiltX = activeShape === 'galaxy' ? 0.52 : 0.24;
      const cosX = Math.cos(tiltX);
      const sinX = Math.sin(tiltX);
      const brushRadius = Math.max(56, Math.min(cw, ch) * 0.22);

      if (pulseForce > 0) {
        pulseForce = Math.max(0, pulseForce - dt * 1.4);
      }

      const morphLerp = 1 - Math.exp(-5.5 * dt);

      for (let i = 0; i < COUNT; i++) {
        const p = particles3D[i];
        p.cx += (p.tx - p.cx) * morphLerp;
        p.cy += (p.ty - p.cy) * morphLerp;
        p.cz += (p.tz - p.cz) * morphLerp;

        const rx = p.cx * cosY - p.cz * sinY;
        const rz0 = p.cx * sinY + p.cz * cosY;
        const ry0 = p.cy + Math.sin(now * 0.002 + p.phase) * 0.22;

        const ry = ry0 * cosX - rz0 * sinX;
        const rz = ry0 * sinX + rz0 * cosX;

        const persp = 44 / (44 + rz * 0.85);
        const homeX = cx + rx * scale * persp;
        const homeY = cy + ry * scale * persp;

        const curX = homeX + p.ox;
        const curY = homeY + p.oy;

        if (pointer.active && !REDUCED_MOTION) {
          const dx = curX - pointer.x;
          const dy = curY - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < brushRadius && dist > 0.001) {
            const strength = (1 - dist / brushRadius) * 440 * dt;
            p.vx += (dx / dist) * strength + (Math.random() - 0.5) * 50 * dt;
            p.vy += (dy / dist) * strength + (Math.random() - 0.5) * 50 * dt;
          }
        }

        if (pulseForce > 0.7 && !REDUCED_MOTION) {
          const dx = curX - cx;
          const dy = curY - cy;
          const dist = Math.hypot(dx, dy) || 1;
          p.vx += (dx / dist) * 300 * dt;
          p.vy += (dy / dist) * 300 * dt;
        }

        p.vx += -p.ox * 15 * dt;
        p.vy += -p.oy * 15 * dt;
        const dampVel = Math.exp(-5.2 * dt);
        p.vx *= dampVel;
        p.vy *= dampVel;
        p.ox += p.vx * dt * 10;
        p.oy += p.vy * dt * 10;

        const drawX = homeX + p.ox;
        const drawY = homeY + p.oy;
        const depthAlpha = Math.max(0.28, Math.min(1, 0.74 + rz * 0.04));
        const size = p.r * persp * 2.25;

        mctx.globalAlpha = depthAlpha;
        mctx.drawImage(p.isGold ? SPRITE_GOLD : SPRITE_PINK, drawX - size, drawY - size, size * 2, size * 2);
      }
      mctx.globalAlpha = 1;

      if (!REDUCED_MOTION) {
        magicRaf = requestAnimationFrame(renderMagic);
      }
    }

    if (REDUCED_MOTION) {
      renderMagic(performance.now());
    } else {
      magicRaf = requestAnimationFrame(renderMagic);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && isVisible && magicRaf === null) {
          lastMagicTime = performance.now();
          magicRaf = requestAnimationFrame(renderMagic);
        }
      });
    }
  }
  initCelestialMagic();

  /* ========================================================================
     4. STAGGERED WORD REVEAL
     ======================================================================== */
  function splitWordReveal(element) {
    if (element.dataset.wordRevealReady === 'true') return;
    const text = element.textContent || '';
    const parts = text.split(/(\s+)/);
    let wordIndex = 0;

    element.textContent = '';
    element.setAttribute('aria-label', text.trim());

    parts.forEach((part) => {
      if (!part.trim()) {
        element.appendChild(document.createTextNode(part));
        return;
      }
      const word = document.createElement('span');
      word.className = 'word-reveal__word';
      word.setAttribute('aria-hidden', 'true');
      word.style.setProperty('--word-index', wordIndex);
      word.textContent = part;
      element.appendChild(word);
      wordIndex += 1;
    });

    element.dataset.wordRevealReady = 'true';
    element.classList.add('is-ready');
  }

  function initWordReveals() {
    const elements = Array.from(document.querySelectorAll('[data-word-reveal]'));
    if (REDUCED_MOTION || !('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('is-ready', 'is-visible'));
      return;
    }

    const wordObserver = new IntersectionObserver(
      (entries, io) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -6% 0px' }
    );

    elements.forEach((el) => {
      splitWordReveal(el);
      wordObserver.observe(el);
    });
  }
  initWordReveals();

  /* ========================================================================
     5. INTERACTIVE FIREWORKS, CRACKERS, BINDU NAME SKY & WISH LANTERNS
     ======================================================================== */
  function initFireworksSky() {
    const skyWrap = document.getElementById('fireworksSkyWrap');
    const skyCanvas = document.getElementById('crackersCanvas');
    const counterEl = document.getElementById('fireworkCounter');
    const binduBtn = document.getElementById('binduNameBtn');
    const rocketsBtn = document.getElementById('launchRocketsBtn');
    const sparklersBtn = document.getElementById('launchSparklersBtn');
    const lanternsBtn = document.getElementById('releaseLanternsBtn');
    const finaleBtn = document.getElementById('grandFinaleBtn');
    if (!skyWrap || !skyCanvas) return;

    const sctx = skyCanvas.getContext('2d');
    let sw = 600;
    let sh = 400;
    let burstsTotal = 0;

    const stars = [];
    const rockets = [];
    const skySparks = [];
    const nameSparks = [];
    const chakras = [];
    const lanterns = [];

    function resizeSky() {
      sw = skyWrap.clientWidth || 600;
      sh = skyWrap.clientHeight || 400;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      skyCanvas.width = Math.floor(sw * dpr);
      skyCanvas.height = Math.floor(sh * dpr);
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeSky();
    window.addEventListener('resize', resizeSky);

    for (let i = 0; i < 72; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random() * 0.85,
        r: randomRange(0.7, 2.0),
        phase: Math.random() * Math.PI * 2,
      });
    }

    function bumpCounter() {
      burstsTotal += 1;
      if (counterEl) {
        counterEl.textContent = `${burstsTotal} ${burstsTotal === 1 ? 'Burst' : 'Bursts'} Lit`;
      }
    }

    function sampleNamePoints(topText, mainText) {
      const off = document.createElement('canvas');
      off.width = 460;
      off.height = 180;
      const octx = off.getContext('2d');
      octx.clearRect(0, 0, off.width, off.height);
      octx.fillStyle = '#ffffff';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';

      octx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      octx.fillText(topText, off.width / 2, 42);
      octx.font = '700 84px "Cormorant Garamond", Georgia, serif';
      octx.fillText(mainText, off.width / 2, 118);

      const imgData = octx.getImageData(0, 0, off.width, off.height).data;
      const pts = [];
      const step = sw < 480 ? 5 : 4;
      const scaleX = (sw * 0.78) / off.width;
      const scaleY = (sh * 0.48) / off.height;
      const scale = Math.min(scaleX, scaleY);
      const offsetX = sw * 0.5 - (off.width * scale) / 2;
      const offsetY = sh * 0.42 - (off.height * scale) / 2;

      for (let py = 0; py < off.height; py += step) {
        for (let px = 0; px < off.width; px += step) {
          const alpha = imgData[(py * off.width + px) * 4 + 3];
          if (alpha > 140) {
            pts.push({
              tx: offsetX + px * scale,
              ty: offsetY + py * scale,
              isMain: py > 70,
            });
          }
        }
      }
      return pts;
    }

    function launchBinduNameFirework() {
      bumpCounter();
      const targets = sampleNamePoints('HAPPY BIRTHDAY', 'BINDU');
      const originX = sw * 0.5;
      const originY = sh * 0.48;
      for (let i = 0; i < targets.length; i++) {
        const pt = targets[i];
        nameSparks.push({
          x: originX + randomRange(-12, 12),
          y: originY + randomRange(-12, 12),
          tx: pt.tx,
          ty: pt.ty,
          vx: randomRange(-3, 3),
          vy: randomRange(-3, 3),
          r: pt.isMain ? randomRange(2.1, 3.2) : randomRange(1.4, 2.2),
          color: pt.isMain ? (i % 3 === 0 ? '#ffe6a7' : '#ff4fa3') : '#ffe6a7',
          age: 0,
          maxAge: 4.8,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    function explodeFirework(tx, ty, colorSeed) {
      bumpCounter();
      const baseColor = colorSeed || PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const ringCount = 64;
      for (let i = 0; i < ringCount; i++) {
        const ang = (Math.PI * 2 * i) / ringCount + randomRange(-0.08, 0.08);
        const spd = randomRange(1.8, 6.6);
        skySparks.push({
          x: tx,
          y: ty,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: randomRange(1.8, 3.6),
          color: i % 3 === 0 ? '#ffe6a7' : baseColor,
          life: 1,
          decay: randomRange(0.009, 0.016),
          gravity: 0.068,
        });
      }
      for (let j = 0; j < 22; j++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = randomRange(0.7, 2.8);
        skySparks.push({
          x: tx,
          y: ty,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: randomRange(1.6, 3.0),
          color: '#ffffff',
          life: 1,
          decay: randomRange(0.014, 0.024),
          gravity: 0.04,
        });
      }
    }

    function launchRocket(targetX, targetY) {
      const startX = targetX + randomRange(-40, 40);
      const startY = sh + 8;
      const dx = targetX - startX;
      const dy = targetY - startY;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = 10.5;
      rockets.push({
        x: startX,
        y: startY,
        tx: targetX,
        ty: targetY,
        vx: (dx / dist) * speed,
        vy: (dy / dist) * speed,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      });
    }

    function spawnChakra(cx, cy) {
      bumpCounter();
      chakras.push({
        x: cx,
        y: cy,
        angle: 0,
        life: 1,
      });
    }

    function spawnLanterns(count = 6) {
      for (let i = 0; i < count; i++) {
        lanterns.push({
          x: randomRange(sw * 0.12, sw * 0.88),
          y: sh + randomRange(10, 60),
          vy: -randomRange(0.7, 1.3),
          sway: randomRange(0, Math.PI * 2),
          scale: randomRange(0.8, 1.2),
        });
      }
    }

    skyWrap.addEventListener('pointerdown', (e) => {
      const rect = skyCanvas.getBoundingClientRect();
      const tx = e.clientX - rect.left;
      const ty = Math.min(sh * 0.72, Math.max(36, e.clientY - rect.top));
      launchRocket(tx, ty);
      playCelebrationChord();
    });

    binduBtn?.addEventListener('click', () => {
      launchBinduNameFirework();
      playCelebrationChord();
    });

    rocketsBtn?.addEventListener('click', () => {
      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
          launchRocket(randomRange(sw * 0.14, sw * 0.86), randomRange(sh * 0.16, sh * 0.54));
        }, i * 160);
      }
      playCelebrationChord();
    });

    sparklersBtn?.addEventListener('click', () => {
      spawnChakra(sw * 0.28, sh * 0.78);
      spawnChakra(sw * 0.72, sh * 0.78);
      playCelebrationChord();
    });

    lanternsBtn?.addEventListener('click', () => {
      spawnLanterns(7);
    });

    finaleBtn?.addEventListener('click', () => {
      launchBinduNameFirework();
      spawnChakra(sw * 0.22, sh * 0.8);
      spawnChakra(sw * 0.78, sh * 0.8);
      spawnLanterns(6);
      for (let i = 0; i < 8; i++) {
        setTimeout(() => {
          launchRocket(randomRange(sw * 0.12, sw * 0.88), randomRange(sh * 0.14, sh * 0.55));
        }, i * 150);
      }
      const rect = skyWrap.getBoundingClientRect();
      launchConfetti(rect.left + rect.width / 2, rect.top + 60, 110);
      playCelebrationChord();
    });

    let isVisible = false;
    let skyRaf = null;
    let firedIntroName = false;
    let autoLaunchTimer = 0;
    let lastSkyTime = performance.now();

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? false;
        if (isVisible && skyRaf === null && !document.hidden) {
          if (lanterns.length === 0) spawnLanterns(5);
          if (!firedIntroName) {
            firedIntroName = true;
            setTimeout(() => launchBinduNameFirework(), 300);
          }
          lastSkyTime = performance.now();
          skyRaf = requestAnimationFrame(renderSky);
        }
      },
      { threshold: 0.04 }
    );
    io.observe(skyWrap);

    function renderSky(now) {
      if (!isVisible || document.hidden) {
        skyRaf = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastSkyTime) / 1000));
      lastSkyTime = now;

      // Gentle auto-firework every ~1.8s so sky is always alive
      autoLaunchTimer += dt;
      if (autoLaunchTimer >= 1.8) {
        autoLaunchTimer = 0;
        launchRocket(randomRange(sw * 0.15, sw * 0.85), randomRange(sh * 0.16, sh * 0.52));
      }

      sctx.fillStyle = 'rgba(11, 3, 10, 0.24)';
      sctx.fillRect(0, 0, sw, sh);

      const t = now * 0.002;
      for (const st of stars) {
        const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t + st.phase));
        sctx.globalAlpha = a;
        sctx.fillStyle = '#ffe6a7';
        sctx.beginPath();
        sctx.arc(st.x * sw, st.y * sh, st.r, 0, Math.PI * 2);
        sctx.fill();
      }
      sctx.globalAlpha = 1;

      for (let i = lanterns.length - 1; i >= 0; i--) {
        const l = lanterns[i];
        l.sway += 0.025;
        l.x += Math.sin(l.sway) * 0.45;
        l.y += l.vy;
        if (l.y < -45) {
          lanterns.splice(i, 1);
          continue;
        }
        sctx.save();
        sctx.translate(l.x, l.y);
        sctx.scale(l.scale, l.scale);
        const grad = sctx.createRadialGradient(0, 4, 2, 0, 0, 22);
        grad.addColorStop(0, '#fff7cc');
        grad.addColorStop(0.5, '#ff9e44');
        grad.addColorStop(1, 'rgba(225, 29, 116, 0)');
        sctx.fillStyle = grad;
        sctx.beginPath();
        sctx.arc(0, 0, 22, 0, Math.PI * 2);
        sctx.fill();

        sctx.fillStyle = 'rgba(255, 185, 92, 0.92)';
        sctx.fillRect(-7, -11, 14, 19);
        sctx.restore();
      }

      // BINDU Name Firework Sparks
      for (let i = nameSparks.length - 1; i >= 0; i--) {
        const n = nameSparks[i];
        n.age += dt;
        if (n.age >= n.maxAge) {
          nameSparks.splice(i, 1);
          continue;
        }
        if (n.age < 3.4) {
          n.x = damp(n.x, n.tx, 6.5, dt);
          n.y = damp(n.y, n.ty, 6.5, dt);
        } else {
          n.vy += 14 * dt;
          n.x += n.vx * dt * 10;
          n.y += n.vy * dt * 10;
        }
        const fadeOut = n.age > 3.5 ? Math.max(0, 1 - (n.age - 3.5) / 1.3) : 1;
        const twinkle = 0.72 + 0.28 * Math.sin(now * 0.015 + n.phase);
        sctx.globalAlpha = fadeOut * twinkle;
        sctx.fillStyle = n.color;
        sctx.beginPath();
        sctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        sctx.fill();
      }
      sctx.globalAlpha = 1;

      for (let i = chakras.length - 1; i >= 0; i--) {
        const c = chakras[i];
        c.angle += 0.35;
        c.life -= 0.0065;
        if (c.life <= 0) {
          chakras.splice(i, 1);
          continue;
        }
        for (let k = 0; k < 4; k++) {
          const ang = c.angle + (k * Math.PI) / 2;
          skySparks.push({
            x: c.x + Math.cos(ang) * 14,
            y: c.y + Math.sin(ang) * 14,
            vx: Math.cos(ang + 1.1) * randomRange(2.4, 5.4),
            vy: Math.sin(ang + 1.1) * randomRange(2.4, 5.4) - 0.8,
            r: randomRange(1.6, 2.8),
            color: k % 2 === 0 ? '#ffe6a7' : '#ff4fa3',
            life: 0.95,
            decay: 0.026,
            gravity: 0.08,
          });
        }
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx;
        r.y += r.vy;
        sctx.fillStyle = '#ffe6a7';
        sctx.beginPath();
        sctx.arc(r.x, r.y, 2.8, 0, Math.PI * 2);
        sctx.fill();

        if (Math.hypot(r.tx - r.x, r.ty - r.y) < 14 || r.y <= r.ty) {
          explodeFirework(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      for (let i = skySparks.length - 1; i >= 0; i--) {
        const sp = skySparks[i];
        sp.vx *= 0.975;
        sp.vy = sp.vy * 0.975 + sp.gravity;
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= sp.decay;
        if (sp.life <= 0) {
          skySparks.splice(i, 1);
          continue;
        }
        sctx.globalAlpha = sp.life;
        sctx.fillStyle = sp.color;
        sctx.beginPath();
        sctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        sctx.fill();
      }
      sctx.globalAlpha = 1;

      skyRaf = requestAnimationFrame(renderSky);
    }
  }
  initFireworksSky();

  /* ========================================================================
     6. ALWAYS-ON BACKGROUND MP3 SONG CONTROLLER (Bindu Birthday MP3)
     ======================================================================== */
  const birthdayAudio = document.getElementById('birthdayAudio');
  const musicToggle = document.getElementById('musicToggle');
  const musicLabel = musicToggle.querySelector('.music-label');
  let userPausedMusic = false;

  function syncPlayerUI(playing) {
    musicToggle.classList.toggle('playing', playing);
    musicToggle.setAttribute('aria-pressed', String(playing));
    musicLabel.textContent = playing ? 'Pause Song' : 'Play Song';
  }

  function startSong() {
    if (!birthdayAudio || userPausedMusic) return;
    birthdayAudio.play().then(() => syncPlayerUI(true)).catch(() => syncPlayerUI(false));
  }

  function toggleSong() {
    if (!birthdayAudio) return;
    if (birthdayAudio.paused) {
      userPausedMusic = false;
      startSong();
    } else {
      userPausedMusic = true;
      birthdayAudio.pause();
      syncPlayerUI(false);
    }
  }

  startSong();
  const unlockAutoplay = () => {
    if (!userPausedMusic && birthdayAudio && birthdayAudio.paused) {
      startSong();
    }
  };
  ['pointerdown', 'touchstart', 'keydown'].forEach((evt) => {
    window.addEventListener(evt, unlockAutoplay, { once: true, passive: true });
  });

  musicToggle.addEventListener('click', toggleSong);

  let audioCtx = null;
  function playCelebrationChord() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const now = audioCtx.currentTime + idx * 0.06;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.8);
    });
  }

  /* ========================================================================
     6. ENTRANCE GATE & HERO ACTIONS
     ======================================================================== */
  const entranceGate = document.getElementById('entranceGate');
  const openCelebrationBtn = document.getElementById('openCelebrationBtn');
  const burstConfettiBtn = document.getElementById('burstConfettiBtn');
  const heroFireworksBtn = document.getElementById('heroFireworksBtn');

  if (REDUCED_MOTION) {
    document.body.classList.add('celebration-started');
  }

  openCelebrationBtn.addEventListener('click', () => {
    entranceGate.classList.add('opened');
    document.body.classList.add('celebration-started');
    startSong();
    launchConfetti(width / 2, height * 0.45, 110);
    launchFireworks(3);
  });

  burstConfettiBtn.addEventListener('click', () => {
    launchConfetti(width / 2, height * 0.35, 100);
    playCelebrationChord();
  });

  heroFireworksBtn.addEventListener('click', () => {
    launchFireworks(4);
    launchConfetti(width * 0.5, height * 0.5, 75);
    playCelebrationChord();
  });

  /* ========================================================================
     7. SCROLL PROGRESS, REVEAL OBSERVER & OFFSCREEN PAUSING
     ======================================================================== */
  const scrollProgress = document.getElementById('scrollProgress');
  window.addEventListener(
    'scroll',
    () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      scrollProgress.style.width = `${pct}%`;
    },
    { passive: true }
  );

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );
  document.querySelectorAll('.reveal-up').forEach((el) => revealObserver.observe(el));

  const offscreenObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
      });
    },
    { threshold: 0.01 }
  );
  document.querySelectorAll('main > section').forEach((sec) => offscreenObserver.observe(sec));

  /* ========================================================================
     8. 3D PARALLAX TILT ON HERO PORTRAIT
     ======================================================================== */
  const tiltCard = document.getElementById('heroTiltCard');
  const glare = document.getElementById('portraitGlare');

  if (tiltCard && glare) {
    tiltCard.addEventListener('pointermove', (e) => {
      if (REDUCED_MOTION || e.pointerType === 'touch') return;
      const rect = tiltCard.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      const rotateY = (x - 0.5) * 16;
      const rotateX = (0.5 - y) * 16;

      tiltCard.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      glare.style.opacity = '1';
      glare.style.background = `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(255, 255, 255, 0.28), transparent 58%)`;
    });

    tiltCard.addEventListener('pointerleave', () => {
      tiltCard.style.transform = 'rotateX(0deg) rotateY(0deg)';
      glare.style.opacity = '0';
    });
  }

  /* ========================================================================
     9. FLIP CARDS INTERACTION
     ======================================================================== */
  document.querySelectorAll('.flip-card').forEach((card) => {
    card.addEventListener('click', () => card.classList.toggle('flipped'));
  });

  /* ========================================================================
     10. INTERACTIVE CAKE & CANDLE BLOWING CEREMONY
     ======================================================================== */
  const candles = Array.from(document.querySelectorAll('.candle'));
  const blowAllBtn = document.getElementById('blowAllBtn');
  const relightBtn = document.getElementById('relightBtn');
  const wishRevealBanner = document.getElementById('wishRevealBanner');
  const cakeInstruction = document.getElementById('cakeInstruction');

  function checkAllCandlesBlown() {
    const anyLit = candles.some((c) => c.classList.contains('lit'));
    if (!anyLit) {
      wishRevealBanner.classList.add('visible');
      blowAllBtn.classList.add('hidden');
      relightBtn.classList.remove('hidden');
      cakeInstruction.textContent = 'All candles blown out! Make your brightest wish for 2027.';
      const rect = wishRevealBanner.getBoundingClientRect();
      launchConfetti(rect.left + rect.width / 2, Math.max(120, rect.top), 120);
      launchFireworks(3);
      playCelebrationChord();
    }
  }

  function extinguishCandle(candle) {
    if (!candle.classList.contains('lit')) return;
    candle.classList.remove('lit');
    candle.classList.add('blown');
    checkAllCandlesBlown();
  }

  candles.forEach((candle) => {
    candle.addEventListener('click', () => extinguishCandle(candle));
  });

  blowAllBtn.addEventListener('click', () => {
    candles.forEach((candle, idx) => {
      setTimeout(() => extinguishCandle(candle), idx * 140);
    });
  });

  relightBtn.addEventListener('click', () => {
    candles.forEach((candle) => {
      candle.classList.remove('blown');
      candle.classList.add('lit');
    });
    wishRevealBanner.classList.remove('visible');
    relightBtn.classList.add('hidden');
    blowAllBtn.classList.remove('hidden');
    cakeInstruction.textContent =
      'Tap each flickering candle—or press the button below—to blow them out and unlock your birthday blessing!';
  });

  /* ========================================================================
     11. PORTRAIT STUDIO & LIGHTBOX
     ======================================================================== */
  const studioFrame = document.getElementById('studioFrame');
  const studioPreviewImg = document.getElementById('studioPreviewImg');
  const stylePills = document.querySelectorAll('.style-pill');
  const petalShowerBtn = document.getElementById('petalShowerBtn');
  const openLightboxBtn = document.getElementById('openLightboxBtn');
  const studioImgTrigger = document.getElementById('studioImgTrigger');
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxClose = document.getElementById('lightboxClose');

  stylePills.forEach((pill) => {
    pill.addEventListener('click', () => {
      stylePills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      studioFrame.className = `studio-frame frame-${pill.dataset.frame} liquid-metal-shell`;
    });
  });

  petalShowerBtn.addEventListener('click', () => launchPetals(55));

  function openLightbox(src, caption) {
    lightboxImg.src = src || studioPreviewImg.src;
    lightboxCaption.textContent = caption || 'Happiest Birthday, Sree';
    lightbox.classList.add('open');
  }
  window.SreeOpenLightbox = openLightbox;

  function closeLightbox() {
    lightbox.classList.remove('open');
  }

  document.querySelectorAll('.lightbox-trigger').forEach((item) => {
    item.addEventListener('click', () => openLightbox(item.dataset.src, item.dataset.caption));
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(item.dataset.src, item.dataset.caption);
      }
    });
  });

  openLightboxBtn.addEventListener('click', () => openLightbox(studioPreviewImg.src));
  studioImgTrigger.addEventListener('click', () => openLightbox(studioPreviewImg.src));
  studioImgTrigger.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openLightbox(studioPreviewImg.src);
    }
  });
  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox.classList.contains('open')) closeLightbox();
  });

  /* ========================================================================
     12. WISH WALL WITH SVG EMBLEMS & LOCAL STORAGE
     ======================================================================== */
  const STORAGE_KEY = 'sree_birthday_wishes_v2';
  const DEFAULT_WISHES = [
    {
      author: 'Your Best Friend',
      message: 'Happiest Birthday Sree! May your smile always shine as bright as it does today. Stay blessed forever!',
      icon: 'ico-heart',
      time: 'Jan 1 • Today',
    },
    {
      author: 'All Class Friends',
      message: 'Wishing you endless laughter, great success, good vibes, and unforgettable celebrations all year long!',
      icon: 'ico-sparkle',
      time: 'Jan 1 • Today',
    },
    {
      author: 'Golden Hour Squad',
      message: 'To the sweetest soul—may every single dream you chase turn into reality this year. Happy Birthday!',
      icon: 'ico-crown',
      time: 'Jan 1 • Today',
    },
  ];

  const wishWall = document.getElementById('wishWall');
  const wishForm = document.getElementById('wishForm');
  const wishAuthorInput = document.getElementById('wishAuthor');
  const wishMessageInput = document.getElementById('wishMessage');
  const charmButtons = document.querySelectorAll('.charm-opt');
  let selectedIcon = 'ico-sparkle';

  charmButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      charmButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedIcon = btn.dataset.icon || 'ico-sparkle';
    });
  });

  function loadWishes() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch (_) {}
    return [...DEFAULT_WISHES];
  }

  function saveWishes(wishes) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
    } catch (_) {}
  }

  function renderWishes(wishes) {
    wishWall.innerHTML = '';
    wishes.forEach((wish) => {
      const card = document.createElement('article');
      card.className = 'wish-card';

      const top = document.createElement('div');
      top.className = 'wish-card-top';

      const charm = document.createElement('span');
      charm.className = 'wish-charm';
      charm.appendChild(createIconEl(wish.icon || 'ico-sparkle'));

      const time = document.createElement('span');
      time.className = 'wish-time';
      time.textContent = wish.time || 'Today';

      top.append(charm, time);

      const text = document.createElement('p');
      text.className = 'wish-text';
      text.textContent = wish.message;

      const author = document.createElement('p');
      author.className = 'wish-author';
      author.textContent = `— ${wish.author}`;

      card.append(top, text, author);
      wishWall.appendChild(card);
    });
  }

  let wishes = loadWishes();
  renderWishes(wishes);

  wishForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const author = wishAuthorInput.value.trim();
    const message = wishMessageInput.value.trim();
    if (!author || !message) return;

    const newWish = {
      author,
      message,
      icon: selectedIcon,
      time: 'Just now',
    };

    wishes = [newWish, ...wishes];
    saveWishes(wishes);
    renderWishes(wishes);

    wishAuthorInput.value = '';
    wishMessageInput.value = '';

    const rect = wishForm.getBoundingClientRect();
    launchConfetti(rect.left + rect.width / 2, rect.top + 80, 75);
    launchPetals(28);
    playCelebrationChord();
  });
})();
