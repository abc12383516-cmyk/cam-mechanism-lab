/* ============================================
   Web Audio API 音效系統
   Cam Mechanism Lab - Audio System
   ============================================ */

const AudioSystem = (() => {
  let ctx = null;
  let muted = false;
  let masterGain = null;

  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.3;
    masterGain.connect(ctx.destination);
  }

  function ensureContext() {
    if (!ctx) init();
    if (ctx.state === 'suspended') ctx.resume();
  }

  // --- Sound Generators ---

  function playTone(freq, duration, type = 'sine', volume = 0.3) {
    if (muted) return;
    ensureContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  }

  function click() {
    playTone(800, 0.08, 'square', 0.15);
  }

  function hover() {
    playTone(1200, 0.05, 'sine', 0.08);
  }

  function correct() {
    if (muted) return;
    ensureContext();
    [523, 659, 784].forEach((freq, i) => {
      setTimeout(() => playTone(freq, 0.2, 'sine', 0.25), i * 100);
    });
  }

  function wrong() {
    if (muted) return;
    ensureContext();
    playTone(200, 0.3, 'sawtooth', 0.2);
    setTimeout(() => playTone(150, 0.3, 'sawtooth', 0.15), 150);
  }

  function mechanical() {
    if (muted) return;
    ensureContext();
    const bufferSize = ctx.sampleRate * 0.1;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3)) * 0.1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 400;
    filter.Q.value = 5;
    source.connect(filter);
    filter.connect(masterGain);
    source.start();
  }

  function success() {
    if (muted) return;
    ensureContext();
    [523, 659, 784, 1047].forEach((freq, i) => {
      setTimeout(() => playTone(freq, 0.3, 'sine', 0.2), i * 120);
    });
  }

  function whoosh() {
    if (muted) return;
    ensureContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() { return muted; }

  return { init, click, hover, correct, wrong, mechanical, success, whoosh, toggleMute, isMuted };
})();

// Auto-init on first interaction
document.addEventListener('click', () => AudioSystem.init(), { once: true });
document.addEventListener('keydown', () => AudioSystem.init(), { once: true });
