// Holidays that count as weekend (extra reading time)
const HOLIDAYS = [
  '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04',
]

export function isWeekend(date) {
  const day = date.getDay()
  if (day === 0 || day === 6) return true
  const dateStr = date.toISOString().split('T')[0]
  return HOLIDAYS.includes(dateStr)
}

// Calculate different daily page targets for weekdays vs weekends
export function calcDailyPages(remainingPages, daysLeft, weekdayMin, weekendMin) {
  if (daysLeft <= 0 || remainingPages <= 0) return { weekdayPages: 0, weekendPages: 0 }
  const today = new Date()
  let wdCount = 0, weCount = 0
  for (let i = 0; i < daysLeft; i++) {
    const d = new Date(today)
    d.setDate(d.getDate() + i)
    if (isWeekend(d)) weCount++
    else wdCount++
  }
  const totalUnits = wdCount * weekdayMin + weCount * weekendMin
  if (totalUnits <= 0) return { weekdayPages: Math.ceil(remainingPages / daysLeft), weekendPages: Math.ceil(remainingPages / daysLeft) }
  const perMin = remainingPages / totalUnits
  return {
    weekdayPages: Math.ceil(perMin * weekdayMin),
    weekendPages: Math.ceil(perMin * weekendMin),
  }
}

export function formatMinutes(min) {
  if (min < 60) return `${min} 分钟`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m > 0 ? `${h} 小时 ${m} 分钟` : `${h} 小时`
}

export default function DailyGoal({ books, todayPages, todayCheckIns = [], daysLeft, settings, onCheckIn }) {
  const weekdayMin = settings.weekday_minutes
  const weekendMin = settings.weekend_minutes

  // Use start-of-day remaining: add back today's already-read pages so target stays stable
  const todayReadMap = {}
  for (const c of todayCheckIns) {
    todayReadMap[c.book_id] = (todayReadMap[c.book_id] || 0) + c.pages_read
  }
  // Include books finished TODAY (they have todayReadMap entries but status='finished')
  const remainingPages = books
    .filter(b => b.owned && (b.status !== 'finished' || todayReadMap[b.id]))
    .reduce((sum, b) => sum + (b.total_pages - b.current_page) + (todayReadMap[b.id] || 0), 0)

  const today = new Date()
  const todayIsWeekend = isWeekend(today)
  const todayMinutes = todayIsWeekend ? weekendMin : weekdayMin

  // Count weekday vs weekend days remaining, then split pages proportionally by reading time
  let weekdayCount = 0, weekendCount = 0
  for (let i = 0; i < daysLeft; i++) {
    const d = new Date(today)
    d.setDate(d.getDate() + i)
    if (isWeekend(d)) weekendCount++
    else weekdayCount++
  }
  // Total weighted "time units": weekdays * weekdayMin + weekends * weekendMin
  const totalTimeUnits = weekdayCount * weekdayMin + weekendCount * weekendMin
  // Pages per minute of reading time
  const pagesPerMin = totalTimeUnits > 0 ? remainingPages / totalTimeUnits : 0
  // Today's target based on today's reading time
  const dailyTarget = daysLeft > 0 ? Math.ceil(pagesPerMin * todayMinutes) : 0

  const pct = dailyTarget > 0 ? Math.min(100, Math.round((todayPages / dailyTarget) * 100)) : 0
  const remaining = Math.max(0, dailyTarget - todayPages)
  const exceeded = todayPages > dailyTarget
  const completed = todayPages >= dailyTarget && dailyTarget > 0

  const remainingMinutes = Math.max(0, Math.round(todayMinutes * (1 - todayPages / Math.max(dailyTarget, 1))))

  const getMessage = () => {
    if (dailyTarget === 0) return { text: '所有书都读完啦！🏆', tone: 'gold' }
    if (todayPages === 0) return { text: `今天目标 ${dailyTarget} 页，开始阅读吧！`, tone: 'neutral' }
    if (exceeded) return { text: `超额完成 ${todayPages - dailyTarget} 页！太棒了！🎉`, tone: 'success' }
    if (completed) return { text: '今日目标达成！继续保持！✨', tone: 'success' }
    if (pct >= 70) return { text: `还差 ${remaining} 页就达标了！加油！💪`, tone: 'warm' }
    if (pct >= 30) return { text: `已完成一半，继续加油！📖`, tone: 'neutral' }
    return { text: `还需读 ${remaining} 页，快翻开书吧！📚`, tone: 'neutral' }
  }

  const msg = getMessage()

  const toneStyles = {
    gold: 'from-amber-400 to-yellow-500',
    success: 'from-emerald-400 to-green-500',
    warm: 'from-orange-400 to-amber-500',
    neutral: 'from-[var(--color-candy-blue)] to-[var(--color-candy-cyan)]',
  }

  return (
    <div className="mx-4 mt-3 max-w-lg sm:mx-auto">
      <div className={`rounded-2xl p-4 bg-gradient-to-r ${toneStyles[msg.tone]} text-white shadow-sm animate-slide-up`}>
        {/* Top row */}
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold">今日阅读</span>
          <span className="text-sm font-bold">{todayPages} / {dailyTarget} 页</span>
        </div>

        {/* Progress bar */}
        <div className="h-2.5 rounded-full bg-white/30 overflow-hidden mb-2">
          <div
            className="h-full rounded-full bg-white transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Time + message row */}
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">{msg.text}</div>
          <div className="text-xs text-white/80 whitespace-nowrap ml-2">
            {completed || exceeded
              ? `${todayIsWeekend ? '周末' : '工作日'} ${formatMinutes(todayMinutes)}`
              : `还需 ${formatMinutes(remainingMinutes)}`
            }
          </div>
        </div>

        {/* Check-in button */}
        {onCheckIn && (
          <button
            onClick={onCheckIn}
            className="mt-3 w-full py-2.5 rounded-xl bg-white/20 backdrop-blur text-white text-sm font-bold active:bg-white/30 transition-colors"
          >
            ✏️ 打卡
          </button>
        )}
      </div>
    </div>
  )
}
