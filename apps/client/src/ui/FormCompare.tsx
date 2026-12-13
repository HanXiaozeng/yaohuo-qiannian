import type { FormSpec, ShellPoint } from '../game/types.ts'

interface Props {
  spec: FormSpec
  points: ShellPoint[] | null
  height: number
}

const W = 190
const H = 240

export default function FormCompare({ spec, points, height }: Props) {
  const maxR = points ? Math.max(...points.map((p) => p.ro), 0.001) : 1

  const targetPath = spec.profile
    .map(([t, r], i) => {
      const x = W / 2 + r * W * 0.4
      const y = H - 12 - t * (H - 26)
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  const currentPath = points
    ? points
        .map((p, i) => {
          const x = W / 2 + (p.ro / maxR) * W * 0.4
          const y = H - 12 - p.t * (H - 26)
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
        })
        .join(' ')
    : ''

  const mirrorTarget = spec.profile
    .map(([t, r], i) => {
      const x = W / 2 - r * W * 0.4
      const y = H - 12 - t * (H - 26)
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  const mirrorCurrent = points
    ? points
        .map((p, i) => {
          const x = W / 2 - (p.ro / maxR) * W * 0.4
          const y = H - 12 - p.t * (H - 26)
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
        })
        .join(' ')
    : ''

  return (
    <div className="form-compare">
      <svg viewBox={`0 0 ${W} ${H}`} className="form-svg">
        <line x1={W / 2} y1={8} x2={W / 2} y2={H - 6} stroke="rgba(201,162,39,0.18)" strokeDasharray="3 5" />
        <line x1={20} y1={H - 12} x2={W - 20} y2={H - 12} stroke="rgba(201,162,39,0.35)" />
        <path d={targetPath} fill="none" stroke="rgba(201,162,39,0.55)" strokeWidth="1.4" strokeDasharray="5 4" />
        <path d={mirrorTarget} fill="none" stroke="rgba(201,162,39,0.55)" strokeWidth="1.4" strokeDasharray="5 4" />
        {currentPath && (
          <>
            <path d={currentPath} fill="none" stroke="#f2e8d2" strokeWidth="2" />
            <path d={mirrorCurrent} fill="none" stroke="#f2e8d2" strokeWidth="2" />
          </>
        )}
      </svg>
      <div className="form-legend">
        <span>
          <i className="swatch target" /> 器型谱
        </span>
        <span>
          <i className="swatch current" /> 你的坯
        </span>
      </div>
      <div className="form-height">
        <span>{spec.height[0]}–{spec.height[1]} cm</span>
        <b>{height.toFixed(1)} cm</b>
      </div>
    </div>
  )
}
