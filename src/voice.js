// The caller's voice: the browser reads each clue aloud (the Web Speech API), like the caller at a fiesta singing out
// the next card. Math between dollar signs is read as plain text. Sounds are made in the browser (no audio files).

const VOICE_KEY = 'bnCallerVoice'
const SOUND_KEY = 'bnSound'

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window
export function voiceOn() {
  try { return localStorage.getItem(VOICE_KEY) !== 'off' } catch { return true }
}
export function setVoiceOn(on) {
  try { localStorage.setItem(VOICE_KEY, on ? 'on' : 'off') } catch { /* storage blocked */ }
  if (!on && canSpeak()) window.speechSynthesis.cancel()
}

export function sayClue(text) {
  if (!canSpeak() || !voiceOn() || !text) return
  window.speechSynthesis.cancel()
  const plain = text.replace(/\$([^$]+)\$/g, '$1').replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1 over $2').replace(/[\\{}^_]/g, ' ')
  const u = new SpeechSynthesisUtterance(plain)
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang?.startsWith('en'))
  u.voice = voices.find((v) => /Natural|Google US|Samantha|Aria|Jenny/i.test(v.name)) ?? voices[0] ?? null
  u.rate = 0.95
  window.speechSynthesis.speak(u)
}

let audio = null
function context() {
  const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
  if (!Ctx) return null
  if (!audio) audio = new Ctx()
  if (audio.state === 'suspended') audio.resume().catch(() => {})
  return audio
}
export function soundOn() {
  try { return localStorage.getItem(SOUND_KEY) !== 'off' } catch { return true }
}
export function setSoundOn(on) {
  try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off') } catch { /* storage blocked */ }
}
function tone(ctx, from, start, length, type = 'triangle', volume = 0.12) {
  const t = ctx.currentTime + start
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + length + 0.05)
}
// A card turned over: a quick two-note flourish
export function playCard() {
  const ctx = soundOn() && context()
  if (!ctx) return
  tone(ctx, 660, 0, 0.12)
  tone(ctx, 990, 0.08, 0.18)
}
// A bean dropped (on a phone): a soft click
export function playBean() {
  const ctx = context()
  if (!ctx) return
  tone(ctx, 220, 0, 0.06, 'square', 0.05)
}
// ¡Buena!: a little fanfare
export function playBuena() {
  const ctx = soundOn() && context()
  if (!ctx) return
  ;[523, 659, 784, 1047].forEach((f, i) => tone(ctx, f, i * 0.11, 0.25, 'triangle', 0.14))
  tone(ctx, 1047, 0.5, 0.5, 'sine', 0.1)
}
// Out (a bean on an uncalled card): a low buzz
export function playOut() {
  const ctx = context()
  if (!ctx) return
  tone(ctx, 140, 0, 0.35, 'sawtooth', 0.06)
}
