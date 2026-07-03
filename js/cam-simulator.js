/* ============================================
   Canvas 凸輪動畫模擬引擎
   Cam Mechanism Lab - Cam Simulator Engine
   ============================================ */

class CamSimulator {
  constructor(canvasId, options = {}) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');

    // Settings
    this.speed = options.speed || 1;         // rotations per second
    this.eccentricity = options.eccentricity || 0.3; // 0-1
    this.camShape = options.camShape || 'ellipse'; // ellipse, circle, heart, triangle, egg
    this.numCams = options.numCams || 1;
    this.phaseOffset = options.phaseOffset || 0; // degrees between cams
    this.showTrace = options.showTrace !== false;
    this.showFollower = options.showFollower !== false;

    // State
    this.angle = 0;
    this.running = false;
    this.traceData = [];
    this.maxTracePoints = 200;
    this.time = 0;

    // Colors
    this.colors = {
      cam: '#00f5ff',
      camFill: 'rgba(0, 245, 255, 0.15)',
      follower: '#ff00ff',
      shaft: '#555580',
      trace: '#00ff88',
      grid: 'rgba(255,255,255,0.03)',
      text: '#8888bb',
      guideLine: 'rgba(255,255,255,0.08)',
    };

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  // Get cam radius at a given angle for different shapes
  getCamRadius(angle, baseRadius, shape) {
    const e = this.eccentricity;
    switch (shape) {
      case 'circle':
        // Eccentric circle - offset center
        return baseRadius + baseRadius * e * Math.cos(angle);

      case 'ellipse':
        const a = baseRadius * (1 + e);
        const b = baseRadius * (1 - e * 0.5);
        return (a * b) / Math.sqrt(
          (b * Math.cos(angle)) ** 2 + (a * Math.sin(angle)) ** 2
        );

      case 'heart':
        const heartR = baseRadius * (1 + e * 0.8 * (1 - Math.abs(Math.sin(angle))));
        return heartR * (1 + e * 0.3 * Math.cos(angle));

      case 'triangle':
        // Rounded triangle
        const n = 3;
        const triR = baseRadius * (1 + e * 0.6 * Math.cos(n * angle));
        return triR;

      case 'egg':
        return baseRadius * (1 + e * 0.7 * Math.cos(angle));

      default:
        return baseRadius * (1 + e * Math.cos(angle));
    }
  }

  drawGrid() {
    const ctx = this.ctx;
    const step = 40;
    ctx.strokeStyle = this.colors.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x < this.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = 0; y < this.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
  }

  drawCam(cx, cy, baseRadius, rotAngle, shape, color) {
    const ctx = this.ctx;
    const steps = 120;

    // Draw cam outline
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = this.getCamRadius(a, baseRadius, shape);
      const x = cx + r * Math.cos(a + rotAngle);
      const y = cy + r * Math.sin(a + rotAngle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();

    // Fill
    ctx.fillStyle = color.replace('1)', '0.12)').replace('#', 'rgba(') || this.colors.camFill;
    ctx.fillStyle = this.colors.camFill;
    ctx.fill();

    // Stroke with glow
    ctx.shadowColor = color || this.colors.cam;
    ctx.shadowBlur = 15;
    ctx.strokeStyle = color || this.colors.cam;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Center dot
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = color || this.colors.cam;
    ctx.fill();

    // Radius line
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const lineR = this.getCamRadius(0, baseRadius, shape);
    ctx.lineTo(cx + lineR * Math.cos(rotAngle), cy + lineR * Math.sin(rotAngle));
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  drawFollower(cx, topY, followerY, camColor) {
    const ctx = this.ctx;
    const followerWidth = 20;
    const followerHeight = 12;

    // Follower rod
    ctx.beginPath();
    ctx.moveTo(cx, followerY);
    ctx.lineTo(cx, topY - 30);
    ctx.strokeStyle = this.colors.follower;
    ctx.lineWidth = 3;
    ctx.shadowColor = this.colors.follower;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Follower head (flat)
    ctx.beginPath();
    ctx.roundRect(cx - followerWidth / 2, followerY - followerHeight / 2, followerWidth, followerHeight, 3);
    ctx.fillStyle = this.colors.follower;
    ctx.shadowColor = this.colors.follower;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Guide rails
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.moveTo(cx - followerWidth / 2 - 4, topY - 30);
    ctx.lineTo(cx - followerWidth / 2 - 4, followerY + 30);
    ctx.moveTo(cx + followerWidth / 2 + 4, topY - 30);
    ctx.lineTo(cx + followerWidth / 2 + 4, followerY + 30);
    ctx.strokeStyle = this.colors.guideLine;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawTrace(startX, startY, traceWidth, traceHeight) {
    if (!this.showTrace || this.traceData.length < 2) return;
    const ctx = this.ctx;

    // Trace background
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.strokeStyle = this.colors.guideLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(startX, startY, traceWidth, traceHeight, 8);
    ctx.fill();
    ctx.stroke();

    // Label
    ctx.fillStyle = this.colors.text;
    ctx.font = '11px Orbitron, sans-serif';
    ctx.fillText('位移-時間曲線', startX + 8, startY + 16);

    // Draw trace line
    ctx.beginPath();
    const points = this.traceData;
    const maxPoints = this.maxTracePoints;
    const plotX = startX + 8;
    const plotW = traceWidth - 16;
    const plotY = startY + 28;
    const plotH = traceHeight - 36;

    for (let i = 0; i < points.length; i++) {
      const x = plotX + (i / maxPoints) * plotW;
      const y = plotY + plotH - points[i] * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = this.colors.trace;
    ctx.lineWidth = 2;
    ctx.shadowColor = this.colors.trace;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  drawSingle() {
    const ctx = this.ctx;
    const camCenterX = this.width * 0.35;
    const camCenterY = this.height * 0.6;
    const baseRadius = Math.min(this.width, this.height) * 0.18;

    // Shaft (horizontal line)
    ctx.beginPath();
    ctx.moveTo(camCenterX - baseRadius * 1.5, camCenterY);
    ctx.lineTo(camCenterX + baseRadius * 1.5, camCenterY);
    ctx.strokeStyle = this.colors.shaft;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Draw cam
    this.drawCam(camCenterX, camCenterY, baseRadius, this.angle, this.camShape, this.colors.cam);

    // Calculate follower position
    const topCamR = this.getCamRadius(-Math.PI / 2, baseRadius, this.camShape);
    const followerY = camCenterY - this.getCamRadius(-Math.PI / 2 - this.angle, baseRadius, this.camShape);
    const minY = camCenterY - baseRadius * (1 + this.eccentricity);
    const maxY = camCenterY - baseRadius * (1 - this.eccentricity * 0.5);
    const normalizedY = 1 - (followerY - minY) / (maxY - minY || 1);

    // Draw follower
    if (this.showFollower) {
      this.drawFollower(camCenterX, camCenterY - baseRadius * 1.8, followerY, this.colors.cam);

      // Label
      const displacement = Math.round(normalizedY * 100);
      ctx.fillStyle = this.colors.follower;
      ctx.font = 'bold 13px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`位移: ${displacement}%`, camCenterX, camCenterY - baseRadius * 1.8 - 10);
      ctx.textAlign = 'start';
    }

    // Trace
    this.traceData.push(Math.max(0, Math.min(1, normalizedY)));
    if (this.traceData.length > this.maxTracePoints) this.traceData.shift();

    const traceX = this.width * 0.6;
    const traceW = this.width * 0.36;
    const traceH = this.height * 0.4;
    const traceY = this.height * 0.1;
    this.drawTrace(traceX, traceY, traceW, traceH);

    // Info labels
    ctx.fillStyle = this.colors.text;
    ctx.font = '11px Orbitron, sans-serif';
    const angle_deg = Math.round((this.angle * 180 / Math.PI) % 360);
    ctx.fillText(`角度: ${angle_deg}°`, traceX, this.height * 0.6);
    ctx.fillText(`形狀: ${this.getShapeName()}`, traceX, this.height * 0.6 + 20);
    ctx.fillText(`偏心度: ${Math.round(this.eccentricity * 100)}%`, traceX, this.height * 0.6 + 40);
    ctx.fillText(`轉速: ${this.speed.toFixed(1)} rps`, traceX, this.height * 0.6 + 60);
  }

  drawMultiple() {
    const ctx = this.ctx;
    const n = this.numCams;
    const spacing = this.width / (n + 1);
    const baseRadius = Math.min(spacing * 0.35, this.height * 0.15);
    const camY = this.height * 0.65;

    // Shared shaft
    ctx.beginPath();
    ctx.moveTo(20, camY);
    ctx.lineTo(this.width - 20, camY);
    ctx.strokeStyle = this.colors.shaft;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Handle
    const handleX = this.width - 40;
    const handleLen = 25;
    ctx.beginPath();
    ctx.moveTo(handleX, camY);
    ctx.lineTo(handleX + handleLen * Math.cos(this.angle), camY + handleLen * Math.sin(this.angle));
    ctx.strokeStyle = this.colors.cam;
    ctx.lineWidth = 3;
    ctx.stroke();

    const camColors = ['#00f5ff', '#ff00ff', '#00ff88', '#ffdd00', '#ff8800', '#ff3366'];

    for (let i = 0; i < n; i++) {
      const cx = spacing * (i + 1);
      const phase = (this.phaseOffset * Math.PI / 180) * i;
      const color = camColors[i % camColors.length];

      // Cam
      this.drawCam(cx, camY, baseRadius, this.angle + phase, this.camShape, color);

      // Follower
      const fY = camY - this.getCamRadius(-Math.PI / 2 - this.angle - phase, baseRadius, this.camShape);
      this.drawFollower(cx, camY - baseRadius * 2, fY, color);

      // Label
      ctx.fillStyle = color;
      ctx.font = 'bold 11px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`#${i + 1}`, cx, camY + baseRadius + 25);
      ctx.textAlign = 'start';
    }
  }

  getShapeName() {
    const names = {
      circle: '圓形偏心', ellipse: '橢圓形', heart: '心形',
      triangle: '三角圓角', egg: '蛋形'
    };
    return names[this.camShape] || this.camShape;
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    this.drawGrid();

    if (this.numCams > 1) {
      this.drawMultiple();
    } else {
      this.drawSingle();
    }
  }

  update(dt) {
    this.angle += this.speed * Math.PI * 2 * dt;
    this.time += dt;
  }

  start() {
    if (this.running) return;
    this.running = true;
    let lastTime = performance.now();

    const loop = (now) => {
      if (!this.running) return;
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
  }

  reset() {
    this.angle = 0;
    this.traceData = [];
    this.time = 0;
    this.draw();
  }

  setSpeed(v) { this.speed = v; }
  setEccentricity(v) { this.eccentricity = v; this.traceData = []; }
  setShape(s) { this.camShape = s; this.traceData = []; }
  setNumCams(n) { this.numCams = n; }
  setPhaseOffset(deg) { this.phaseOffset = deg; }
}

// --- Particle Background ---
function initParticles(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const particles = [];
  const count = 60;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      r: Math.random() * 2 + 0.5,
      alpha: Math.random() * 0.3 + 0.1,
    });
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw connections
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 150) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(0, 245, 255, ${0.08 * (1 - dist / 150)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }

    // Draw & update particles
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
      if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 245, 255, ${p.alpha})`;
      ctx.fill();
    });

    requestAnimationFrame(draw);
  }
  draw();
}

// --- Shared Utilities ---
function createNavbar(activePage) {
  const nav = document.createElement('nav');
  nav.className = 'navbar';
  nav.innerHTML = `
    <a href="index.html" class="navbar-brand">⚙️ CAM LAB</a>
    <button class="nav-toggle" onclick="document.querySelector('.navbar-links').classList.toggle('show')">☰</button>
    <ul class="navbar-links">
      <li><a href="index.html" ${activePage === 'home' ? 'class="active"' : ''}>首頁</a></li>
      <li><a href="experiments/whack-a-mole.html" ${activePage === 'exp1' ? 'class="active"' : ''}>打地鼠</a></li>
      <li><a href="experiments/wave-machine.html" ${activePage === 'exp2' ? 'class="active"' : ''}>海浪機</a></li>
      <li><a href="experiments/dancing-puppet.html" ${activePage === 'exp3' ? 'class="active"' : ''}>跳舞人偶</a></li>
      <li><a href="experiments/vibration-bug.html" ${activePage === 'exp4' ? 'class="active"' : ''}>振動蟲</a></li>
      <li><a href="experiments/circus.html" ${activePage === 'exp5' ? 'class="active"' : ''}>馬戲團</a></li>
      <li><a href="experiments/cam-shapes.html" ${activePage === 'exp6' ? 'class="active"' : ''}>形狀實驗</a></li>
      <li><a href="quiz.html" ${activePage === 'quiz' ? 'class="active"' : ''}>測驗</a></li>
      <li><a href="slides.html" ${activePage === 'slides' ? 'class="active"' : ''}>簡報</a></li>
    </ul>
  `;
  // Fix paths if in experiments/ subdirectory
  if (window.location.pathname.includes('/experiments/')) {
    nav.querySelectorAll('a').forEach(a => {
      const href = a.getAttribute('href');
      if (!href || href.startsWith('http')) return;
      if (href.startsWith('experiments/')) {
        // Already in experiments/ dir, strip the prefix
        a.setAttribute('href', href.replace('experiments/', ''));
      } else {
        // Go up one level for root-level files
        a.setAttribute('href', '../' + href);
      }
    });
  }
  document.body.prepend(nav);
}

function createAudioToggle() {
  const btn = document.createElement('button');
  btn.className = 'audio-toggle';
  btn.innerHTML = '🔊';
  btn.title = '開關音效';
  btn.addEventListener('click', () => {
    const muted = AudioSystem.toggleMute();
    btn.innerHTML = muted ? '🔇' : '🔊';
    btn.classList.toggle('muted', muted);
  });
  document.body.appendChild(btn);
}

function createFooter() {
  const footer = document.createElement('footer');
  footer.className = 'footer no-print';
  footer.innerHTML = `<p>⚙️ 凸輪機構實驗室 Cam Mechanism Lab © 2026 | 適合國小 1-6 年級</p>`;
  document.body.appendChild(footer);
}
