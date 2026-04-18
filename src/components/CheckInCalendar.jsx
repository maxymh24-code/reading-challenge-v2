export default function CheckInCalendar({ data }) {
  const today = new Date()
  const startDate = new Date('2026-04-18')

  // Generate 8 weeks of dates starting from startDate
  const weeks = []
  const current = new Date(startDate)
  // Align to Monday
  current.setDate(current.getDate() - ((current.getDay() + 6) % 7))

  for (let w = 0; w < 9; w++) {
    const week = []
    for (let d = 0; d < 7; d++) {
      const dateStr = current.toISOString().split('T')[0]
      const pages = data[dateStr] || 0
      week.push({
        date: dateStr,
        pages,
        isToday: dateStr === today.toISOString().split('T')[0],
        isFuture: current > today,
      })
      current.setDate(current.getDate() + 1)
    }
    weeks.push(week)
  }

  const getHeatLevel = (pages) => {
    if (pages === 0) return 0
    if (pages < 10) return 1
    if (pages < 30) return 2
    if (pages < 60) return 3
    return 4
  }

  const dayLabels = ['一', '二', '三', '四', '五', '六', '日']

  return (
    <div>
      {/* Day labels */}
      <div className="flex gap-1 mb-1">
        <div className="w-6" />
        {dayLabels.map(d => (
          <div key={d} className="flex-1 text-center text-[10px] text-[var(--color-text-secondary)]">
            {d}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="space-y-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex gap-1">
            <div className="w-6 text-[10px] text-[var(--color-text-secondary)] flex items-center justify-end pr-1">
              {wi + 1}
            </div>
            {week.map((day, di) => (
              <div
                key={di}
                className={`flex-1 aspect-square rounded-sm ${
                  day.isFuture
                    ? 'bg-gray-50'
                    : `heat-${getHeatLevel(day.pages)}`
                } ${day.isToday ? 'ring-2 ring-[var(--color-candy-purple)] ring-offset-1' : ''}`}
                title={`${day.date}: ${day.pages}页`}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-end gap-1 mt-2">
        <span className="text-[10px] text-[var(--color-text-secondary)]">少</span>
        {[0, 1, 2, 3, 4].map(level => (
          <div key={level} className={`w-3 h-3 rounded-sm heat-${level}`} />
        ))}
        <span className="text-[10px] text-[var(--color-text-secondary)]">多</span>
      </div>
    </div>
  )
}
