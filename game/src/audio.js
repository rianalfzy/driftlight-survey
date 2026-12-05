// Tiny WebAudio cues, created on first user gesture.
let audio = null;

function tone(freq, dur, type = 'sine', gain = 0.05) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch {
    // Sound is decoration; the survey flies on without it.
  }
}

export function blip(freq = 440) { tone(freq, 0.16, 'sine', 0.04); }
export function chime() { tone(740, 0.35, 'sine', 0.05); setTimeout(() => tone(1108, 0.4, 'sine', 0.04), 110); }
export function thud() { tone(82, 0.3, 'triangle', 0.09); }
