// Procedural WebAudio: no external files. Lazy AudioContext, river + wind ambience,
// pentatonic plucks, and event cues (bell / splash / win / lose) plus a mute button.

const PLUCK_FREQS = [523.25, 587.33, 659.25, 783.99, 880];
const BELL_PARTIALS = [[880, 0.06], [1318.5, 0.03], [1760, 0.01]];
const WIN_NOTES = [659.25, 783.99, 1046.5];

export function createAudio() {
  let ctx = null, master = null, muted = false;
  let riverGain = null, windGain = null, noiseBuffer = null, pluckTimer = null;

  function noiseBuf() {
    if (noiseBuffer) return noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffer = buffer;
    return buffer;
  }

  function playPluck() {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = PLUCK_FREQS[(Math.random() * PLUCK_FREQS.length) | 0];
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.06);
    gain.gain.linearRampToValueAtTime(0, now + 1.6);
    osc.connect(gain); gain.connect(master);
    osc.start(now); osc.stop(now + 1.7);
  }

  function schedulePluck() {
    if (pluckTimer !== null) return;
    pluckTimer = setTimeout(() => {
      pluckTimer = null;
      if (ctx && ctx.state === 'running' && !muted) playPluck();
      schedulePluck();
    }, 3500 + Math.random() * 4500);
  }

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    ctx = new AudioContextClass();
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 6;
    master.gain.value = muted ? 0 : 0.8;
    master.connect(comp);
    comp.connect(ctx.destination);
    // River: looped white noise -> lowpass 420 Hz -> gain 0
    riverGain = ctx.createGain(); riverGain.gain.value = 0;
    const riverFilter = ctx.createBiquadFilter();
    riverFilter.type = 'lowpass'; riverFilter.frequency.value = 420;
    const riverSource = ctx.createBufferSource();
    riverSource.buffer = noiseBuf(); riverSource.loop = true;
    riverSource.connect(riverFilter); riverFilter.connect(riverGain); riverGain.connect(master);
    riverSource.start();
    // Wind: separate noise source -> bandpass 600 Hz Q0.6 -> gain 0
    windGain = ctx.createGain(); windGain.gain.value = 0;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 600; windFilter.Q.value = 0.6;
    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuf(); windSource.loop = true;
    windSource.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    windSource.start();
    schedulePluck();
  }

  function setAmbience(river01, wind01) {
    if (!ctx || !master) return;
    const clamp01 = v => Math.min(1, Math.max(0, Number(v) || 0));
    const now = ctx.currentTime;
    riverGain.gain.setTargetAtTime(0.08 * clamp01(river01), now, 0.5);
    windGain.gain.setTargetAtTime(0.04 * clamp01(wind01), now, 0.7);
  }

  function bell() {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    for (const [freq, amp] of BELL_PARTIALS) {
      const osc = ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
      osc.connect(gain); gain.connect(master);
      osc.start(now); osc.stop(now + 1.9);
    }
  }

  function splash() {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuf();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 750;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    source.connect(filter); filter.connect(gain); gain.connect(master);
    source.start(now); source.stop(now + 0.4);
  }

  function win() {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    WIN_NOTES.forEach((freq, i) => {
      const start = now + i * 0.16;
      const osc = ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(gain); gain.connect(master);
      osc.start(start); osc.stop(start + 1);
    });
  }

  function lose() {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(196, now);
    osc.frequency.exponentialRampToValueAtTime(147, now + 1.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.linearRampToValueAtTime(0, now + 1.3);
    osc.connect(gain); gain.connect(master);
    osc.start(now); osc.stop(now + 1.4);
  }

  function toggleMute() {
    muted = !muted;
    if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
    button.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    return muted;
  }

  const button = document.createElement('button');
  button.id = 'mute-btn';
  button.textContent = '🔊 Sound';
  button.style.cssText = 'position: fixed; bottom: 14px; right: 14px; z-index: 20;' +
    'font: 13px Georgia, "Times New Roman", serif; letter-spacing: 0.03em; color: #f0e2c8;' +
    'background: rgba(18, 16, 24, 0.82); border: 1px solid #b38a4e; border-radius: 8px;' +
    'padding: 7px 13px; cursor: pointer; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);';
  button.addEventListener('click', event => {
    event.stopPropagation(); // keep canvas marker logic from seeing this click
    toggleMute();
  });
  document.body.appendChild(button);

  return {
    unlock,
    toggleMute,
    bell,
    splash,
    win,
    lose,
    setAmbience,
    get muted() { return muted; },
    get state() { return ctx ? ctx.state : 'none'; },
  };
}
