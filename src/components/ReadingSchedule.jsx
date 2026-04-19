import { isWeekend, formatMinutes, calcDailyPages } from './DailyGoal'

export default function ReadingSchedule({ books, daysLeft, settings }) {
  const weekdayMin = settings.weekday_minutes
  const weekendMin = settings.weekend_minutes

  const unfinishedZh = books
    .filter(b => b.language === 'zh' && b.owned && b.status !== 'finished')
    .sort((a, b) => a.sort_order - b.sort_order)
  const unfinishedEn = books
    .filter(b => b.language === 'en' && b.owned && b.status !== 'finished')
    .sort((a, b) => a.sort_order - b.sort_order)

  const zhRemaining = unfinishedZh.reduce((s, b) => s + (b.total_pages - b.current_page), 0)
  const enRemaining = unfinishedEn.reduce((s, b) => s + (b.total_pages - b.current_page), 0)
  const totalRemaining = zhRemaining + enRemaining

  const { weekdayPages: wdTotal, weekendPages: weTotal } = calcDailyPages(totalRemaining, daysLeft, weekdayMin, weekendMin)

  // Split proportionally between zh and en
  const zhRatio = totalRemaining > 0 ? zhRemaining / totalRemaining : 0
  const zhWdDaily = Math.max(1, Math.round(wdTotal * zhRatio))
  const enWdDaily = Math.max(0, wdTotal - zhWdDaily)
  const zhWeDaily = Math.max(1, Math.round(weTotal * zhRatio))
  const enWeDaily = Math.max(0, weTotal - zhWeDaily)

  const zhSchedule = buildTrack(unfinishedZh, zhWdDaily, zhWeDaily, weekdayMin / 2, weekendMin / 2)
  const enSchedule = buildTrack(unfinishedEn, enWdDaily, enWeDaily, weekdayMin / 2, weekendMin / 2)

  if (zhSchedule.length === 0 && enSchedule.length === 0) return null

  const allEnd = [
    ...zhSchedule.map(s => s.endDate),
    ...enSchedule.map(s => s.endDate),
  ].sort((a, b) => b - a)
  const lastDate = allEnd[0]

  return (
    <div className="bg-white rounded-2xl p-6 border border-[var(--color-border)]">
      <div className="flex items-center justify-between mb-1">
        <h3 className="font-semibold text-sm">未来安排</h3>
      </div>
      <div className="text-xs text-[var(--color-text-secondary)] mb-4">
        工作日 {wdTotal} 页 · 周末 {weTotal} 页 · 工作日 {weekdayMin}分 · 周末 {formatMinutes(weekendMin)}
      </div>

      {/* Two columns: zh + en */}
      <div className="grid grid-cols-2 gap-4">
        <TrackColumn label="中文" schedule={zhSchedule} colorStart={0} />
        <TrackColumn label="英文" schedule={enSchedule} colorStart={4} />
      </div>

      {lastDate && (
        <div className="mt-4 pt-3 border-t border-[var(--color-border)] text-center">
          <span className="text-xs text-[var(--color-text-secondary)]">
            预计 {formatDate(lastDate)} 全部读完
          </span>
        </div>
      )}
    </div>
  )
}

const COLORS = [
  'var(--color-candy-pink)',
  'var(--color-candy-purple)',
  'var(--color-candy-blue)',
  'var(--color-candy-cyan)',
  'var(--color-candy-green)',
  'var(--color-candy-yellow)',
  'var(--color-candy-orange)',
  'var(--color-candy-red)',
]

function TrackColumn({ label, schedule, colorStart }) {
  if (schedule.length === 0) {
    return (
      <div>
        <div className="text-xs font-semibold text-[var(--color-text-secondary)] mb-2">{label}</div>
        <div className="text-xs text-[var(--color-text-secondary)]">全部读完!</div>
      </div>
    )
  }

  return (
    <div>
      <div className="text-xs font-semibold text-[var(--color-text-secondary)] mb-2">{label}</div>
      <div className="space-y-2">
        {schedule.map((item, i) => {
          const color = COLORS[(colorStart + i) % COLORS.length]
          const remainPages = item.totalPages - item.startPage

          return (
            <div key={item.id} className="animate-slide-up"
              style={{ animationDelay: `${i * 40}ms`, animationFillMode: 'backwards' }}>
              <div className="flex items-center gap-1.5 mb-0.5">
                <div className="w-5 h-5 rounded flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                  style={{ background: color }}>
                  {i + 1}
                </div>
                <div className="text-xs font-medium truncate">{item.title}</div>
              </div>
              <div className="text-[10px] text-[var(--color-text-secondary)] pl-[26px]">
                {remainPages}页 · {formatDate(item.startDate)}→{formatDate(item.endDate)} · {item.days}天
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const MERGE_THRESHOLD = 15 // pages

// Simulate day by day with different pages for weekdays vs weekends
function buildTrack(books, weekdayPages, weekendPages, weekdayMin, weekendMin) {
  if ((weekdayPages <= 0 && weekendPages <= 0) || books.length === 0) return []

  const today = new Date()
  const queue = books
    .filter(b => (b.total_pages - b.current_page) > 0)
    .map(b => ({ ...b, remaining: b.total_pages - b.current_page }))

  if (queue.length === 0) return []

  const schedule = []
  let bookIdx = 0
  let day = 0
  let startDay = 0

  while (bookIdx < queue.length && day < 300) {
    const book = queue[bookIdx]
    const date = new Date(today)
    date.setDate(date.getDate() + day)
    const dailyPages = isWeekend(date) ? weekendPages : weekdayPages

    if (dailyPages <= 0) { day++; continue }

    if (!book._started) {
      book._started = true
      startDay = day
    }

    // Check if book finishes today or remaining after reading < threshold
    if (book.remaining <= dailyPages || (book.remaining - dailyPages > 0 && book.remaining - dailyPages < MERGE_THRESHOLD)) {
      const leftover = dailyPages - book.remaining
      book.remaining = 0

      const endDate = new Date(today)
      endDate.setDate(endDate.getDate() + day)
      const sDate = new Date(today)
      sDate.setDate(sDate.getDate() + startDay)
      const days = day - startDay + 1

      let totalMinutes = 0
      for (let d = startDay; d <= day; d++) {
        const dd = new Date(today)
        dd.setDate(dd.getDate() + d)
        totalMinutes += isWeekend(dd) ? weekendMin : weekdayMin
      }

      schedule.push({
        id: book.id, title: book.title, language: book.language,
        totalPages: book.total_pages, startPage: book.current_page,
        startDate: sDate, endDate, days, totalMinutes,
      })

      bookIdx++

      // Give leftover pages to next book
      if (leftover > 0 && bookIdx < queue.length) {
        queue[bookIdx]._started = true
        startDay = day
        queue[bookIdx].remaining -= leftover
      }

      day++
    } else {
      book.remaining -= dailyPages
      day++
    }
  }

  return schedule
}

function formatDate(date) {
  return `${date.getMonth() + 1}/${date.getDate()}`
}
