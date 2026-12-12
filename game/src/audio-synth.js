// All sound is synthesised with WebAudio: soft steps, a brass key chime,
// a heavy gold door, wisp static and a small exit fanfare. No audio files.
let context = null;
let master = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function unlockAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();
  master = context.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(context.destination);
  startLanternHum();
}

function tone(frequency, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
  if (!context || muted) return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain);
  gain.connect(master);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.03);
}

function noiseBurst(seconds, volume, filterFrequency) {
  if (!context || muted) return;
  const frames = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, frames, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFrequency;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
}

function startLanternHum() {
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = 110;
  gain.gain.value = 0.012;
  const lfo = context.createOscillator();
  const lfoGain = context.createGain();
  lfo.frequency.value = 0.13;
  lfoGain.gain.value = 0.006;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  oscillator.connect(gain);
  gain.connect(master);
  oscillator.start();
  lfo.start();
}

export function playEvent(event) {
  if (!context || muted) return;
  if (event === 'step') tone(190 + Math.random() * 30, 0.05, 'triangle', 0.025);
  else if (event === 'bump') { tone(82, 0.11, 'sine', 0.14, 55); noiseBurst(0.07, 0.05, 420); }
  else if (event === 'locked') { tone(220, 0.09, 'square', 0.045); tone(174, 0.13, 'square', 0.045, null, 0.08); }
  else if (event === 'key') { tone(1318, 0.16, 'sine', 0.13); tone(1760, 0.24, 'sine', 0.11, null, 0.09); }
  else if (event === 'door') { tone(98, 0.5, 'sawtooth', 0.07, 65); noiseBurst(0.42, 0.08, 300); tone(659, 0.3, 'sine', 0.08, null, 0.32); }
  else if (event === 'ember') tone(1046, 0.14, 'sine', 0.09, 1568);
  else if (event === 'flask') tone(523, 0.18, 'sine', 0.09, 784);
  else if (event === 'trap') { noiseBurst(0.22, 0.16, 1800); tone(392, 0.2, 'sawtooth', 0.07, 147); }
  else if (event === 'wisp') tone(1568, 0.34, 'sine', 0.12, 311);
  else if (event === 'exit') {
    [523, 659, 784, 1046].forEach((note, index) => tone(note, 0.42, 'triangle', 0.13, null, index * 0.13));
  }
}
