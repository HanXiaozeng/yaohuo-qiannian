import type { FormSpec, ShellPoint } from '../game/types.ts'

interface Props {
  spec: FormSpec
  points: ShellPoint[] | null
}

const W = 108
const H = 96

/** iPhone 上器型页的实时小预览：金色虚线是器型谱，亮线是你的坯。 */
export default function FormMini({ spec, points }: Props) {
  const maxR = points ? Math.max(...points.map((p) => p.ro), 0.001) : 1
  const left = (r: number, t: number) => `${(W / 2 + r * W * 0.4).toFixed(1)},${(H - 8 - t * (H - 16)).toFixed(1)}`
  const right = (r: number, t: number) => `${(W / 2 - r * W * 0.4).toFixed(1)},${(H - 8 - t * (H - 16)).toFixed(1)}`
  const path = (fn: (r: number, t: number) => string) =>
    spec.profile.map(([t, r], i) => `${i === 0 ? 'M' : 'L'}${fn(r, t)}`).join(' ')
  const current = (fn: (r: number, t: number) => string) =>
    points
      ? points.map((p, i) => `${i === 0 ? 'M' : 'L'}${fn(p.ro / maxR, p.t)}`).join(' ')
      : ''

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="form-mini-svg" aria-hidden="true">
      <line x1={W / 2} y1={4} x2={W / 2} y2={H - 4} className="mini-center" />
      <line x1={18} y1={H - 8} x2={W - 18} y2={H - 8} className="mini-floor" />
      <path d={path(left)} className="mini-target" />
      <path d={path(right)} className="mini-target" />
      {points && (
        <>
          <path d={current(left)} className="mini-current" />
          <path d={current(right)} className="mini-current" />
        </>
      )}
    </svg>
  )
}
