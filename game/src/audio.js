// Procedural WebAudio sound: every gobble, whoosh, alarm and music note is
// synthesised with oscillators — no audio files, no network. The context is
// created lazily on the first user gesture, so the title screen stays silent
// until the player starts.
const MELODY = [
  // A bouncy harvest reel: [midi note, beats]. Loops under the run.
  [79, 1], [81, 1], [83, 1], [81, 1], [79, 1], [76, 1], [74, 2],
  [76, 1], [79, 1], [81, 1], [83, 1], [86, 1], [83, 1], [81, 2],
  [79, 1], [81, 1], [79, 1], [76, 1], [74, 1], [76, 1], [79, 2],
  [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [74, 1], [72, 2],
];
const BEAT_SECONDS = 0.15;

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let melodyIndex = 0;
  let nextNoteTime = 0;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, start, duration, type, volume, slideTo) {
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function noiseBurst(start, duration, volume, fromFreq, toFreq) {
    if (!context) return;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(fromFreq, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), start + duration);
    filter.Q.value = 1.2;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  /** The turkey's signature sound: a fast descending gobble. */
  function gobble() {
    if (!ensure()) return;
    const now = context.currentTime;
    for (let i = 0; i < 5; i += 1) {
      tone(340 - i * 38, now + i * 0.07, 0.09, 'square', 0.16);
    }
    tone(180, now + 0.36, 0.16, 'sawtooth', 0.1, 120);
  }

  /** Air rushing past: a knife whizzing by or a dash. */
  function whoosh() {
    if (!ensure()) return;
    noiseBurst(context.currentTime, 0.22, 0.25, 2400, 300);
  }

  /** Two-tone farmer alarm when the turkey is SPOTTED. */
  function alarm() {
    if (!ensure()) return;
    const now = context.currentTime;
    tone(660, now, 0.14, 'square', 0.2);
    tone(520, now + 0.16, 0.14, 'square', 0.2);
    tone(660, now + 0.32, 0.2, 'square', 0.22);
  }

  /** The boss chef's shout: a low brass-like blast before he charges. */
  function chefShout() {
    if (!ensure()) return;
    const now = context.currentTime;
    tone(196, now, 0.3, 'sawtooth', 0.24, 130);
    tone(147, now + 0.05, 0.3, 'sawtooth', 0.2, 98);
  }

  function hit() {
    if (!ensure()) return;
    const now = context.currentTime;
    tone(220, now, 0.18, 'sawtooth', 0.28, 70);
    noiseBurst(now, 0.15, 0.2, 900, 200);
  }

  function pickup() {
    if (!ensure()) return;
    const now = context.currentTime;
    tone(880, now, 0.09, 'sine', 0.2);
    tone(1318, now + 0.08, 0.14, 'sine', 0.2);
  }

  function power() {
    if (!ensure()) return;
    const now = context.currentTime;
    [523, 659, 784, 1046].forEach((freq, i) => tone(freq, now + i * 0.07, 0.16, 'triangle', 0.22));
  }

  function jump() {
    if (!ensure()) return;
    tone(300, context.currentTime, 0.14, 'sine', 0.14, 620);
  }

  function win() {
    if (!ensure()) return;
    const now = context.currentTime;
    [72, 76, 79, 84, 88].forEach((midi, i) => tone(midiToFreq(midi), now + i * 0.12, 0.3, 'triangle', 0.24));
  }

  function lose() {
    if (!ensure()) return;
    const now = context.currentTime;
    [64, 60, 57, 52].forEach((midi, i) => tone(midiToFreq(midi), now + i * 0.16, 0.34, 'sawtooth', 0.16));
  }

  function scheduleMusic() {
    if (!context || muted) return;
    while (nextNoteTime < context.currentTime + 0.35) {
      const [midi, beats] = MELODY[melodyIndex % MELODY.length];
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'triangle';
      osc.frequency.value = midiToFreq(midi);
      gain.gain.setValueAtTime(0, nextNoteTime);
      gain.gain.linearRampToValueAtTime(0.9, nextNoteTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, nextNoteTime + BEAT_SECONDS * beats * 0.95);
      osc.connect(gain);
      gain.connect(musicGain);
      osc.start(nextNoteTime);
      osc.stop(nextNoteTime + BEAT_SECONDS * beats);
      // A soft bass note under every bar.
      if (melodyIndex % 7 === 0) {
        const bass = context.createOscillator();
        const bassGain = context.createGain();
        bass.type = 'sine';
        bass.frequency.value = midiToFreq(midi - 24);
        bassGain.gain.setValueAtTime(0, nextNoteTime);
        bassGain.gain.linearRampToValueAtTime(0.7, nextNoteTime + 0.03);
        bassGain.gain.exponentialRampToValueAtTime(0.001, nextNoteTime + BEAT_SECONDS * 7 * 0.9);
        bass.connect(bassGain);
        bassGain.connect(musicGain);
        bass.start(nextNoteTime);
        bass.stop(nextNoteTime + BEAT_SECONDS * 7);
      }
      nextNoteTime += BEAT_SECONDS * beats;
      melodyIndex += 1;
    }
  }

  function startMusic() {
    if (!ensure()) return;
    if (musicTimer) return;
    nextNoteTime = context.currentTime + 0.1;
    melodyIndex = 0;
    musicTimer = window.setInterval(scheduleMusic, 120);
  }

  function stopMusic() {
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  return {
    ensure, gobble, whoosh, alarm, chefShout, hit, pickup, power, jump, win, lose,
    startMusic, stopMusic, toggleMute,
    isMuted() { return muted; },
  };
}
