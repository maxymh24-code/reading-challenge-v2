export default function ProgressRing({ value, max, label, color, size = 80 }) {
  const pct = max > 0 ? value / max : 0
  const r = (size - 8) / 2
  const circumference = 2 * Math.PI * r
  const offset = circumference * (1 - pct)

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#F1E8DE"
          strokeWidth="6"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="text-center -mt-[calc(var(--size)/2+10px)]" style={{ '--size': `${size}px`, marginTop: `-${size / 2 + 12}px` }}>
        <div className="text-base font-bold">{value}/{max}</div>
      </div>
      <div className="text-xs text-[var(--color-text-secondary)] mt-3">{label}</div>
    </div>
  )
}
