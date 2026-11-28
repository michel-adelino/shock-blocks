import { bus } from '../game/events'
import { readStore, writeStore } from '../game/storage'

/** Every sound is synthesized with Web Audio, so there are no asset files. */

const MUTE_KEY = 'electro-block:muted'
const MASTER = 0.32

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null
let muted = readStore(MUTE_KEY) === '1'

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext }

function ensure(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : MASTER
    const comp = ctx.createDynamicsCompressor()
    master.connect(comp).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export const isMuted = () => muted

export function setMuted(value: boolean) {
  muted = value
  writeStore(MUTE_KEY, value ? '1' : '0')
  if (master) master.gain.value = value ? 0 : MASTER
}

interface ToneOpts {
  type?: OscillatorType
  gain?: number
  slideTo?: number
  delay?: number
}

function tone(freq: number, dur: number, { type = 'sine', gain = 0.3, slideTo, delay = 0 }: ToneOpts = {}) {
  const c = ensure()
  if (!c || !master || muted) return
  const t = c.currentTime + delay
  const osc = c.createOscillator()
  const env = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(gain, t + 0.008)
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(env).connect(master)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

interface NoiseOpts {
  filter?: BiquadFilterType
  freq?: number
  sweepTo?: number
  q?: number
  gain?: number
  delay?: number
}

function hiss(dur: number, { filter = 'bandpass', freq = 3000, sweepTo, q = 1, gain = 0.3, delay = 0 }: NoiseOpts = {}) {
  const c = ensure()
  if (!c || !master || !noise || muted) return
  const t = c.currentTime + delay
  const src = c.createBufferSource()
  src.buffer = noise
  src.loop = true
  const bq = c.createBiquadFilter()
  bq.type = filter
  bq.frequency.setValueAtTime(freq, t)
  if (sweepTo) bq.frequency.exponentialRampToValueAtTime(sweepTo, t + dur)
  bq.Q.value = q
  const env = c.createGain()
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(gain, t + 0.006)
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(bq).connect(env).connect(master)
  src.start(t, Math.random() * 0.5)
  src.stop(t + dur + 0.05)
}

function crackle(count: number, spread: number, gain = 0.18) {
  for (let i = 0; i < count; i++) {
    hiss(0.025 + Math.random() * 0.03, { freq: 4000 + Math.random() * 5000, q: 2, gain, delay: Math.random() * spread })
  }
}

export const sfx = {
  pickup: () => tone(540, 0.06, { type: 'triangle', gain: 0.12, slideTo: 820 }),
  cancel: () => tone(420, 0.08, { type: 'triangle', gain: 0.08, slideTo: 260 }),
  place: (soft = false) => {
    tone(190, 0.09, { type: 'square', gain: soft ? 0.03 : 0.1, slideTo: 95 })
    hiss(0.04, { freq: 5200, gain: soft ? 0.03 : 0.08 })
  },
  invalid: () => tone(110, 0.16, { type: 'sawtooth', gain: 0.1, slideTo: 70 }),
  zap: (lines: number, soft = false) => {
    const g = soft ? 0.35 : 1
    hiss(0.28 + lines * 0.06, { freq: 7000, sweepTo: 700, q: 0.8, gain: 0.32 * g })
    tone(1500, 0.24, { type: 'sawtooth', gain: 0.11 * g, slideTo: 110 })
    crackle(4 + lines * 3, 0.3, 0.14 * g)
  },
  combo: (n: number) => {
    const base = 440 * Math.pow(2, (Math.min(n, 8) - 1) / 6)
    ;[1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, 0.14, { type: 'triangle', gain: 0.1, delay: i * 0.055 }))
  },
  thunder: (soft = false) => {
    const g = soft ? 0.5 : 1
    hiss(1.0, { filter: 'lowpass', freq: 1400, sweepTo: 90, gain: 0.5 * g })
    tone(72, 0.7, { type: 'sawtooth', gain: 0.18 * g, slideTo: 38 })
    crackle(10, 0.45, 0.16 * g)
  },
  shock: () => {
    hiss(0.7, { freq: 2500, sweepTo: 300, q: 0.6, gain: 0.45 })
    tone(220, 0.5, { type: 'square', gain: 0.12, slideTo: 40 })
    crackle(16, 0.6, 0.18)
  },
  beep: (go: boolean) => tone(go ? 988 : 523, go ? 0.35 : 0.14, { type: 'square', gain: 0.1 }),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.14, delay: i * 0.09 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, { type: 'sawtooth', gain: 0.07, delay: i * 0.14 })),
}

/** Wire game events to sounds. Returns an unsubscribe function. */
export function installAudio() {
  const unlock = () => ensure()
  window.addEventListener('pointerdown', unlock)

  const off = bus.on((e) => {
    switch (e.type) {
      case 'pickup':
        return sfx.pickup()
      case 'drop-cancel':
        return sfx.cancel()
      case 'invalid':
        return sfx.invalid()
      case 'place':
        return sfx.place(e.side === 'red')
      case 'clear':
        sfx.zap(e.lines, e.side === 'red')
        if (e.side === 'blue' && e.combo >= 2) sfx.combo(e.combo)
        return
      case 'attack':
        return sfx.thunder(e.to === 'red')
      case 'short-circuit':
      case 'overload':
        return sfx.shock()
      case 'countdown':
        return sfx.beep(e.value === 0)
      case 'game-over':
        return e.outcome === 'win' ? sfx.win() : e.outcome === 'draw' ? undefined : sfx.lose()
      default:
        return
    }
  })

  return () => {
    window.removeEventListener('pointerdown', unlock)
    off()
  }
}
