export interface Pt {
  x: number
  y: number
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** Jagged bolt between two points (midpoint displacement). */
export function boltPath(a: Pt, b: Pt, displace: number, detail = 6): Pt[] {
  let pts: Pt[] = [a, b]
  let d = displace
  for (let level = 0; level < detail; level++) {
    const next: Pt[] = [pts[0]]
    for (let k = 0; k < pts.length - 1; k++) {
      const p = pts[k]
      const q = pts[k + 1]
      const dx = q.x - p.x
      const dy = q.y - p.y
      const len = Math.hypot(dx, dy) || 1
      const off = rand(-d, d)
      next.push({ x: (p.x + q.x) / 2 + (-dy / len) * off, y: (p.y + q.y) / 2 + (dx / len) * off }, q)
    }
    pts = next
    d *= 0.55
  }
  return pts
}

/** Main bolt plus forked branches, as a list of polylines. */
export function forkedBolt(a: Pt, b: Pt, displace: number, branches: number, detail = 6): Pt[][] {
  const main = boltPath(a, b, displace, detail)
  const out = [main]
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const dir = Math.atan2(b.y - a.y, b.x - a.x)
  for (let i = 0; i < branches; i++) {
    const start = main[Math.floor(rand(0.1, 0.8) * main.length)]
    const ang = dir + rand(-0.9, 0.9)
    const l = len * rand(0.12, 0.38)
    const end = { x: start.x + Math.cos(ang) * l, y: start.y + Math.sin(ang) * l }
    out.push(boltPath(start, end, displace * 0.45, Math.max(3, detail - 2)))
  }
  return out
}

function stroke(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.stroke()
}

/** Three passes (wide glow → colored body → white-hot core). Additive blending. */
export function drawBolt(
  ctx: CanvasRenderingContext2D,
  paths: Pt[][],
  color: string,
  width: number,
  alpha: number,
) {
  if (alpha <= 0.01) return
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = color
  paths.forEach((pts, i) => {
    const w = i === 0 ? width : width * 0.55
    ctx.globalAlpha = alpha * 0.16
    ctx.lineWidth = w * 5
    stroke(ctx, pts)
    ctx.globalAlpha = alpha * 0.55
    ctx.lineWidth = w * 1.9
    stroke(ctx, pts)
  })
  ctx.strokeStyle = '#ffffff'
  paths.forEach((pts, i) => {
    ctx.globalAlpha = alpha * (i === 0 ? 0.95 : 0.7)
    ctx.lineWidth = (i === 0 ? width : width * 0.55) * 0.6
    stroke(ctx, pts)
  })
  ctx.globalAlpha = 1
}
