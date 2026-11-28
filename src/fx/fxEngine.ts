import { bus } from '../game/events'
import type { GameEvent } from '../game/events'
import { SIZE } from '../game/types'
import type { ColoredCell, Side } from '../game/types'
import { getAnchor } from './anchors'
import type { AnchorName } from './anchors'
import { boltPath, drawBolt, forkedBolt } from './lightning'
import type { Pt } from './lightning'
import { BLOCK_HEX, SIDE_COLOR } from './palette'

interface BoltOpts {
  color: string
  width: number
  displace: number
  branches: number
  life: number
  delay: number
  /** ms between re-rolling the jagged path (the flicker). */
  regen: number
  detail: number
  /** Sparks to burst at the end point when the bolt appears. */
  burst: number
}

interface Bolt extends BoltOpts {
  a: Pt
  b: Pt
  age: number
  since: number
  started: boolean
  paths: Pt[][]
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  color: string
  size: number
}

interface SideBolt {
  paths: Pt[][]
  next: number
  alpha: number
  /** 0..1 extra intensity from recent combos/attacks; decays over time. */
  boost: number
}

type Ev<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>

const SIDES: Side[] = ['blue', 'red']
const MAX_BOLTS = 140
const MAX_SPARKS = 900
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const boardAnchor = (s: Side): AnchorName => (s === 'blue' ? 'board-blue' : 'board-red')
const trayAnchor = (s: Side): AnchorName => (s === 'blue' ? 'tray-blue' : 'tray-red')
const center = (r: DOMRect): Pt => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })

/**
 * Full-screen canvas effects: ambient blue/red side lightning, shock arcs on line clears,
 * attack bolts between boards, storms and sparks. Driven purely by game events.
 */
export class FxEngine {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private w = 0
  private h = 0
  private bolts: Bolt[] = []
  private sparks: Spark[] = []
  private flash = { color: '#ffffff', alpha: 0 }
  private shake = 0
  private shaking = false
  private sides: Record<Side, SideBolt> = {
    blue: { paths: [], next: 0, alpha: 1, boost: 0.4 },
    red: { paths: [], next: 0, alpha: 1, boost: 0.4 },
  }
  private raf = 0
  private last = 0
  private unsubscribe: () => void

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D not available')
    this.ctx = ctx
    this.resize()
    window.addEventListener('resize', this.resize)
    this.unsubscribe = bus.on(this.onEvent)
    this.raf = requestAnimationFrame(this.frame)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.resize)
    this.unsubscribe()
    const el = getAnchor('frame')
    if (el) el.style.transform = ''
  }

  private resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    this.w = window.innerWidth
    this.h = window.innerHeight
    this.canvas.width = Math.round(this.w * dpr)
    this.canvas.height = Math.round(this.h * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  // ---------- geometry ----------

  private frameRect(): DOMRect {
    return getAnchor('frame')?.getBoundingClientRect() ?? new DOMRect(0, 0, this.w, this.h)
  }

  private boardRect(side: Side): DOMRect | null {
    return getAnchor(boardAnchor(side))?.getBoundingClientRect() ?? null
  }

  private cellPt(rect: DOMRect, r: number, c: number): Pt {
    const cs = rect.width / SIZE
    return { x: rect.left + (c + 0.5) * cs, y: rect.top + (r + 0.5) * cs }
  }

  // ---------- spawners ----------

  private addBolt(a: Pt, b: Pt, opts: Partial<BoltOpts>) {
    if (this.bolts.length >= MAX_BOLTS) this.bolts.shift()
    this.bolts.push({
      color: '#ffffff',
      width: 2,
      displace: 30,
      branches: 2,
      life: 420,
      delay: 0,
      regen: 50,
      detail: 6,
      burst: 0,
      ...opts,
      a,
      b,
      age: 0,
      since: Infinity,
      started: false,
      paths: [],
    })
  }

  private addSparks(x: number, y: number, color: string, n: number, speed = 1) {
    for (let i = 0; i < n; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift()
      const ang = rand(0, Math.PI * 2)
      const sp = rand(90, 430) * speed
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - rand(0, 140) * speed,
        age: 0,
        life: rand(280, 680),
        color,
        size: rand(1.2, 2.8),
      })
    }
  }

  private flashOn(color: string, alpha: number) {
    if (alpha >= this.flash.alpha * 0.6) this.flash = { color, alpha: Math.max(alpha, this.flash.alpha) }
  }

  private bump(amount: number) {
    this.shake = Math.min(16, this.shake + amount)
  }

  private vibrate(pattern: number | number[]) {
    if ('vibrate' in navigator) navigator.vibrate(pattern)
  }

  // ---------- event handlers ----------

  private onEvent = (e: GameEvent) => {
    switch (e.type) {
      case 'place':
        return this.onPlace(e)
      case 'clear':
        return this.onClear(e)
      case 'attack':
        return this.onAttack(e)
      case 'short-circuit':
        return this.onBlast(e.side, e.cells, '#ffe45c')
      case 'overload':
        return this.onBlast(e.side, e.cells, SIDE_COLOR.red)
      case 'storm':
        return this.onStorm(e.side)
      case 'strike':
        return this.onStrike(e)
      default:
        return
    }
  }

  private onPlace(e: Ev<'place'>) {
    const rect = this.boardRect(e.side)
    if (!rect) return
    const cs = rect.width / SIZE
    for (const cell of e.cells) {
      const p = this.cellPt(rect, cell.r, cell.c)
      this.addSparks(p.x, p.y + cs * 0.3, '#bfeaff', 2, 0.3)
    }
  }

  private onClear(e: Ev<'clear'>) {
    const rect = this.boardRect(e.side)
    if (!rect) return
    const cs = rect.width / SIZE
    const mini = rect.width < 240
    const color = SIDE_COLOR[e.side]
    const main = { color, width: mini ? 1.3 : 2.5, displace: cs * 0.55, branches: 3, life: 470, regen: 45 }
    const core = { color: '#ffffff', width: mini ? 0.8 : 1.4, displace: cs * 0.4, branches: 1, life: 380, delay: 45, regen: 38 }

    for (const r of e.rows) {
      const y = rect.top + (r + 0.5) * cs
      const a = { x: rect.left + cs * 0.08, y }
      const b = { x: rect.right - cs * 0.08, y }
      this.addBolt(a, b, main)
      this.addBolt(b, a, core)
    }
    for (const c of e.cols) {
      const x = rect.left + (c + 0.5) * cs
      const a = { x, y: rect.top + cs * 0.08 }
      const b = { x, y: rect.bottom - cs * 0.08 }
      this.addBolt(a, b, main)
      this.addBolt(b, a, core)
    }
    for (const cell of e.cells) {
      const p = this.cellPt(rect, cell.r, cell.c)
      this.addSparks(p.x, p.y, BLOCK_HEX[cell.color], mini ? 3 : 7, mini ? 0.45 : 1)
      if (!mini) this.addSparks(p.x, p.y, '#ffffff', 2, 0.7)
    }

    this.bump(mini ? 1.2 : 2 + e.lines * 2.5)
    const s = this.sides[e.side]
    s.boost = Math.min(1, s.boost + 0.35 + 0.12 * e.combo)
    if (!mini && e.lines >= 2) this.flashOn(color, 0.07 * e.lines)
    if (e.side === 'blue') this.vibrate(15 + 12 * e.lines)
  }

  private onAttack(e: Ev<'attack'>) {
    const fr = this.frameRect()
    const fromBoard = this.boardRect(e.from)
    const toBoard = this.boardRect(e.to)
    const origin = {
      x: e.from === 'blue' ? fr.left + 3 : fr.right - 3,
      y: fromBoard ? fromBoard.top + fromBoard.height / 2 : fr.top + fr.height / 2,
    }
    const color = SIDE_COLOR[e.from]

    let targets: Pt[] = []
    if (e.cells.length && toBoard) targets = e.cells.map((c) => this.cellPt(toBoard, c.r, c.c))
    else if (e.slot !== undefined) {
      const slotEl = getAnchor(trayAnchor(e.to))?.children[e.slot]
      if (slotEl) targets = [center(slotEl.getBoundingClientRect())]
    }
    if (!targets.length && toBoard) targets = [center(toBoard)]

    targets.forEach((t, k) => {
      const dist = Math.hypot(t.x - origin.x, t.y - origin.y)
      this.addBolt(origin, t, {
        color,
        width: 3,
        displace: dist * 0.13,
        branches: 3,
        life: 540,
        delay: k * 45,
        regen: 50,
        detail: 7,
        burst: 12,
      })
    })
    // A second, thinner strand along the attacker's own edge.
    this.addBolt({ x: origin.x, y: fr.top }, { x: origin.x, y: fr.bottom }, { color, width: 2, displace: 30, branches: 4, life: 420 })

    this.sides[e.from].boost = 1
    this.bump(e.kind === 'overload' ? 11 : 6)
    this.flashOn(color, e.kind === 'overload' ? 0.22 : 0.1)
    if (e.to === 'blue') this.vibrate([30, 40, 30])
  }

  private onBlast(side: Side, cells: ColoredCell[], color: string) {
    const rect = this.boardRect(side)
    if (!rect) return
    const cs = rect.width / SIZE
    const pts = cells.map((c) => ({ ...this.cellPt(rect, c.r, c.c), color: BLOCK_HEX[c.color] }))
    pts.sort(() => Math.random() - 0.5)
    for (let i = 0; i < Math.min(pts.length - 1, 16); i++) {
      this.addBolt(pts[i], pts[i + 1], { color, width: 2, displace: cs * 0.9, branches: 1, life: 640, delay: i * 35, regen: 40 })
    }
    for (const p of pts) this.addSparks(p.x, p.y, p.color, 8, 1.1)
    const fr = this.frameRect()
    const mid = center(rect)
    this.addBolt({ x: fr.left + 3, y: mid.y }, mid, { color: SIDE_COLOR.blue, width: 2.6, displace: 40, life: 520, burst: 10 })
    this.addBolt({ x: fr.right - 3, y: mid.y }, mid, { color: SIDE_COLOR.red, width: 2.6, displace: 40, life: 520, delay: 60 })
    this.bump(12)
    this.flashOn(color, 0.28)
    if (side === 'blue') this.vibrate([60, 40, 90])
  }

  private onStorm(side: Side) {
    const fr = this.frameRect()
    const color = SIDE_COLOR[side]
    for (let i = 0; i < 8; i++) {
      const x = fr.left + rand(0.05, 0.95) * fr.width
      const a = { x, y: fr.top - 10 }
      const b = { x: x + rand(-90, 90), y: fr.top + fr.height * rand(0.35, 0.95) }
      this.addBolt(a, b, {
        color,
        width: 3.4,
        displace: 70,
        branches: 5,
        life: 360,
        delay: i * 85 + rand(0, 60),
        regen: 40,
        detail: 7,
        burst: 16,
      })
    }
    this.sides[side].boost = 1
    this.flashOn('#ffffff', 0.3)
    this.bump(8)
  }

  private onStrike(e: Ev<'strike'>) {
    const fr = this.frameRect()
    const color = SIDE_COLOR[e.side]
    this.addBolt({ x: e.x + rand(-80, 80), y: fr.top - 8 }, { x: e.x, y: e.y }, {
      color,
      width: 2.6,
      displace: 42,
      branches: 3,
      life: 330,
      regen: 40,
      burst: 14,
    })
    this.flashOn(color, 0.06)
    const s = this.sides[e.side]
    s.boost = Math.max(s.boost, 0.6)
  }

  // ---------- frame loop ----------

  private frame = (t: number) => {
    const dt = this.last ? Math.min(50, t - this.last) : 16
    this.last = t
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.w, this.h)
    ctx.globalCompositeOperation = 'lighter'
    const fr = this.frameRect()
    this.drawSides(t, dt, fr)
    this.drawBolts(dt)
    this.drawSparks(dt)
    this.drawFlash(dt, fr)
    ctx.globalCompositeOperation = 'source-over'
    this.applyShake(dt)
    this.raf = requestAnimationFrame(this.frame)
  }

  /** Path of the phone frame (rounded on desktop, where the frame is narrower than the window). */
  private framePath(fr: DOMRect) {
    const ctx = this.ctx
    ctx.beginPath()
    const radius = fr.width < this.w - 4 ? 38 : 0
    if (radius && typeof ctx.roundRect === 'function') ctx.roundRect(fr.left, fr.top, fr.width, fr.height, radius)
    else ctx.rect(fr.left, fr.top, fr.width, fr.height)
  }

  /** Ambient blue lightning on the left edge, red on the right. Intensity follows combos/attacks. */
  private drawSides(t: number, dt: number, fr: DOMRect) {
    const ctx = this.ctx
    const intensityOf = (side: Side) => 0.3 + 0.7 * this.sides[side].boost
    const edgeX = (side: Side) => (side === 'blue' ? fr.left + 2 : fr.right - 2)

    // Soft glow bands, clipped to the frame.
    ctx.save()
    this.framePath(fr)
    ctx.clip()
    for (const side of SIDES) {
      const s = this.sides[side]
      s.boost = Math.max(0, s.boost - dt / 1500)
      const intensity = intensityOf(side)
      const inward = side === 'blue' ? 1 : -1
      const x = edgeX(side)
      const color = SIDE_COLOR[side]
      const band = 46 + 50 * intensity
      const grad = ctx.createLinearGradient(x, 0, x + inward * band, 0)
      grad.addColorStop(0, color)
      grad.addColorStop(1, `${color}00`)
      ctx.globalAlpha = 0.16 + 0.22 * intensity
      ctx.fillStyle = grad
      ctx.fillRect(Math.min(x, x + inward * band), fr.top, band, fr.height)
    }
    ctx.restore()
    ctx.globalAlpha = 1

    // The bolts themselves may crackle past the frame edge.
    for (const side of SIDES) {
      const s = this.sides[side]
      const intensity = intensityOf(side)
      const inward = side === 'blue' ? 1 : -1
      const x = edgeX(side)
      const color = SIDE_COLOR[side]

      if (t >= s.next) {
        s.next = t + rand(45, 130) * (1.25 - s.boost * 0.7)
        const paths: Pt[][] = []
        const strands = s.boost > 0.45 ? 2 : 1
        for (let k = 0; k < strands; k++) {
          const y1 = fr.top + rand(-30, fr.height * 0.22)
          const y2 = fr.bottom - rand(-30, fr.height * 0.22)
          paths.push(boltPath({ x, y: y1 }, { x, y: y2 }, 18 + 30 * intensity, 7))
        }
        const main = paths[0]
        const forks = 1 + Math.floor(intensity * 4)
        for (let i = 0; i < forks; i++) {
          const p = main[Math.floor(Math.random() * main.length)]
          const end = { x: p.x + inward * rand(18, 30 + 70 * intensity), y: p.y + rand(-60, 60) }
          paths.push(boltPath(p, end, 8 + 12 * intensity, 4))
        }
        s.paths = paths
        s.alpha = Math.random() < 0.07 ? 0.2 : rand(0.6, 1)
      }
      drawBolt(ctx, s.paths, color, 1.3 + 1.7 * intensity, s.alpha * (0.45 + 0.55 * intensity))
    }
  }

  private drawBolts(dt: number) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i]
      if (b.delay > 0) {
        b.delay -= dt
        continue
      }
      if (!b.started) {
        b.started = true
        if (b.burst) {
          this.addSparks(b.b.x, b.b.y, b.color, b.burst, 1)
          this.addSparks(b.b.x, b.b.y, '#ffffff', Math.ceil(b.burst / 3), 0.6)
        }
      }
      b.age += dt
      if (b.age >= b.life) {
        this.bolts.splice(i, 1)
        continue
      }
      b.since += dt
      if (b.since >= b.regen) {
        b.since = 0
        b.paths = forkedBolt(b.a, b.b, b.displace, b.branches, b.detail)
      }
      const k = 1 - b.age / b.life
      drawBolt(this.ctx, b.paths, b.color, b.width * (0.6 + 0.4 * k), Math.pow(k, 0.6) * rand(0.7, 1))
    }
  }

  private drawSparks(dt: number) {
    const ctx = this.ctx
    const s = dt / 1000
    const drag = Math.pow(0.4, s)
    ctx.lineCap = 'round'
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i]
      p.age += dt
      if (p.age >= p.life) {
        this.sparks.splice(i, 1)
        continue
      }
      p.vy += 900 * s
      p.vx *= drag
      p.vy *= drag
      p.x += p.vx * s
      p.y += p.vy * s
      const k = 1 - p.age / p.life
      ctx.globalAlpha = k
      ctx.strokeStyle = p.color
      ctx.lineWidth = p.size * (0.5 + 0.5 * k)
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  private drawFlash(dt: number, fr: DOMRect) {
    if (this.flash.alpha < 0.01) return
    const ctx = this.ctx
    ctx.globalAlpha = this.flash.alpha
    ctx.fillStyle = this.flash.color
    this.framePath(fr)
    ctx.fill()
    ctx.globalAlpha = 1
    this.flash.alpha *= Math.exp(-dt / 110)
  }

  private applyShake(dt: number) {
    const el = getAnchor('frame')
    if (!el) return
    if (this.shake > 0.25) {
      const m = this.shake
      el.style.transform = `translate3d(${rand(-m, m).toFixed(1)}px, ${(rand(-m, m) * 0.7).toFixed(1)}px, 0)`
      this.shaking = true
      this.shake *= Math.exp(-dt / 85)
    } else if (this.shaking) {
      el.style.transform = ''
      this.shaking = false
      this.shake = 0
    }
  }
}
