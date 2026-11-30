// Synthesised sound only: every effect is an oscillator or filtered noise made
// in code, so the game ships no audio files and loads nothing over the network.
// The audio context is created lazily on the first user gesture; until then every
// call is a silent no-op.

export function createAudio() {
  let context = null;
  let master = null;
  let crackleTimer = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!ensure()) return;
    try {
      const now = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noiseBurst(duration, volume, filterFreq) {
    if (!ensure()) return;
    try {
      const now = context.currentTime;
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = context.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(now);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    chop() { noiseBurst(0.09, 0.7, 900); tone(140, 0.08, 'triangle', 0.5, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.5, 990); },
    craft() { tone(520, 0.08, 'square', 0.25, 520); tone(780, 0.12, 'square', 0.25, 780); },
    denied() { tone(180, 0.16, 'sawtooth', 0.3, 120); },
    eat() { tone(300, 0.07, 'triangle', 0.4, 220); tone(420, 0.07, 'triangle', 0.35, 300); },
    hurt() { tone(110, 0.25, 'sawtooth', 0.6, 55); noiseBurst(0.15, 0.5, 500); },
    wolfBite() { tone(220, 0.12, 'sawtooth', 0.5, 90); },
    wolfDie() { tone(320, 0.3, 'sawtooth', 0.4, 60); },
    howl() { tone(420, 0.9, 'sine', 0.35, 640); tone(640, 0.9, 'sine', 0.22, 380); },
    fire() { noiseBurst(0.3, 0.25, 2400); },
    dawn() { tone(523, 0.5, 'sine', 0.35); tone(659, 0.5, 'sine', 0.3); tone(784, 0.8, 'sine', 0.3); },
    win() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.5, 'sine', 0.35), i * 160);
      });
    },
    lose() { tone(392, 0.6, 'sine', 0.35, 196); tone(196, 1.0, 'sine', 0.3, 98); },
    /** A soft crackle loop while a campfire is lit; call once per second from the loop. */
    crackle() {
      if (!context || Math.random() < 0.5) return;
      noiseBurst(0.05 + Math.random() * 0.08, 0.12 + Math.random() * 0.15, 1800 + Math.random() * 1500);
    },
    startCrackleLoop() {
      if (crackleTimer !== null) return;
      crackleTimer = setInterval(() => this.crackle(), 420);
    },
    stopCrackleLoop() {
      if (crackleTimer !== null) {
        clearInterval(crackleTimer);
        crackleTimer = null;
      }
    },
  };
}
