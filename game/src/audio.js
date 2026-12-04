// Starlight Survey — sound, synthesised live with WebAudio: no audio files, no network.
// One clear job: a scan ping, a discovery chime, a survey arpeggio, a hull thud and a
// low thrust hum whose volume follows the burn. Created lazily on the first gesture.

export function createAudio() {
  return { ctx: null, master: null, hum: null, humGain: null, muted: false };
}

/** Build the AudioContext after a user gesture (browsers refuse it before one). */
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio.ctx = new Ctx();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.35;
  audio.master.connect(audio.ctx.destination);
  const buffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate * 1, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = audio.ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 240;
  audio.humGain = audio.ctx.createGain();
  audio.humGain.gain.value = 0;
  noise.connect(filter);
  filter.connect(audio.humGain);
  audio.humGain.connect(audio.master);
  noise.start();
  audio.hum = noise;
}

/** A short tone: frequency glides from `from` to `to` over `seconds`. */
function tone(audio, from, to, seconds, type, volume, delay) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + (delay || 0);
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

/** Play the sound for a world event name (see world.js stepWorld). */
export function playEvent(audio, name) {
  if (!audio.ctx) return;
  switch (name) {
    case 'scan':
      tone(audio, 880, 1760, 0.35, 'sine', 0.5, 0);
      tone(audio, 1320, 1320, 0.18, 'sine', 0.25, 0.05);
      break;
    case 'scan-empty':
      tone(audio, 320, 220, 0.25, 'sine', 0.3, 0);
      break;
    case 'survey-start':
      tone(audio, 440, 660, 0.3, 'triangle', 0.3, 0);
      break;
    case 'survey-done':
      [523, 659, 784, 1046].forEach((f, i) => tone(audio, f, f, 0.4, 'triangle', 0.35, i * 0.09));
      break;
    case 'anomaly':
      tone(audio, 660, 990, 0.3, 'sine', 0.4, 0);
      tone(audio, 990, 1320, 0.4, 'sine', 0.35, 0.12);
      break;
    case 'depot':
      tone(audio, 392, 392, 0.2, 'triangle', 0.4, 0);
      tone(audio, 523, 523, 0.3, 'triangle', 0.4, 0.1);
      break;
    case 'refuel-tick':
      tone(audio, 1200, 1200, 0.06, 'sine', 0.12, 0);
      break;
    case 'hit':
      tone(audio, 160, 60, 0.3, 'sawtooth', 0.5, 0);
      break;
    case 'win':
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(audio, f, f, 0.5, 'triangle', 0.35, i * 0.12));
      break;
    case 'lose':
      [392, 330, 262, 196].forEach((f, i) => tone(audio, f, f * 0.9, 0.5, 'sine', 0.3, i * 0.16));
      break;
    default:
      break;
  }
}

/** The thrust hum follows the burn: call every frame with 0..1. */
export function setThrustHum(audio, level) {
  if (!audio.ctx || !audio.humGain) return;
  const target = audio.muted ? 0 : level * 0.14;
  audio.humGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
}

/** Mute or unmute everything (M key). Returns the new muted state. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.35;
  return audio.muted;
}
