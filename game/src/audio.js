// Prism Arena sound: every effect is synthesised with WebAudio oscillators
// and a shared noise buffer, so the game ships no audio files. A tiny step
// sequencer plays a bass pulse and sparse lead notes under the action.
// M toggles mute; the context starts on the first user gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let musicOn = false;
  let stepIndex = 0;
  let nextStepAt = 0;

  const BASS_LINE = [55, 55, 82.4, 55, 65.4, 55, 98, 73.4];
  const LEAD_LINE = [440, 0, 523.25, 0, 659.25, 0, 523.25, 392];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    const len = ctx.sampleRate;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return true;
  }

  function tone(freqFrom, freqTo, seconds, type, volume, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq, delay = 0) {
    if (!ctx || muted || !noiseBuffer) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(80, t0 + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
  }

  return {
    ensure,
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    shoot() {
      tone(880, 240, 0.09, 'square', 0.10);
    },
    dash() {
      noise(0.16, 0.16, 2400);
      tone(300, 720, 0.14, 'sine', 0.08);
    },
    explosion(big = false) {
      noise(big ? 0.55 : 0.25, big ? 0.4 : 0.22, big ? 900 : 1400);
      tone(big ? 160 : 220, 40, big ? 0.5 : 0.25, 'triangle', 0.2);
    },
    hit() {
      tone(220, 55, 0.3, 'sawtooth', 0.25);
      noise(0.25, 0.25, 700);
    },
    shieldDown() {
      tone(660, 180, 0.25, 'triangle', 0.2);
    },
    graze() {
      tone(1320, 1760, 0.07, 'sine', 0.07);
    },
    powerup() {
      tone(523.25, 523.25, 0.09, 'square', 0.1);
      tone(659.25, 659.25, 0.09, 'square', 0.1, 0.07);
      tone(783.99, 783.99, 0.14, 'square', 0.1, 0.14);
    },
    waveStart() {
      tone(392, 392, 0.12, 'square', 0.12);
      tone(587.33, 587.33, 0.18, 'square', 0.12, 0.1);
    },
    bossWarn() {
      tone(110, 110, 0.3, 'sawtooth', 0.18);
      tone(116.54, 116.54, 0.3, 'sawtooth', 0.18, 0.05);
    },
    gameOver() {
      tone(392, 392, 0.25, 'triangle', 0.2);
      tone(311.13, 311.13, 0.25, 'triangle', 0.2, 0.22);
      tone(261.63, 130.81, 0.6, 'triangle', 0.22, 0.44);
    },
    startMusic() {
      if (!ensure()) return;
      musicOn = true;
      stepIndex = 0;
      nextStepAt = ctx.currentTime + 0.05;
    },
    stopMusic() {
      musicOn = false;
    },
    updateMusic() {
      if (!ctx || !musicOn || muted) return;
      const stepSeconds = 0.21;
      while (nextStepAt < ctx.currentTime + 0.12) {
        const delay = Math.max(0, nextStepAt - ctx.currentTime);
        const bass = BASS_LINE[stepIndex % BASS_LINE.length];
        const lead = LEAD_LINE[stepIndex % LEAD_LINE.length];
        tone(bass, bass, 0.18, 'triangle', 0.12, delay);
        if (lead > 0) tone(lead, lead, 0.16, 'square', 0.045, delay);
        stepIndex++;
        nextStepAt += stepSeconds;
      }
    },
  };
}
