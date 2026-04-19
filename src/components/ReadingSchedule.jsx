import { isWeekend, formatMinutes, minutesPerPage } from '../lib/readingCalc'

export default function ReadingSchedule({ books, daysLeft, settings }) {
  const wdMin = settings.weekday_minutes || 30
  const weMin = settings.weekend_minutes || 180

  const unfinishedZh = books
    .filter(b => b.language === 'zh' && b.owned && b.status !== 'finished')
    .sort((a, b) => a.sort_order - b.sort_order)
  const unfinishedEn = books
    .filter(b => b.language === 'en' && b.owned && b.status !== 'finished')
    .sort((a, b) => a.sort_order - b.sort_order)

  // Calculate total minutes needed for each language
  const zhMinutes = unfinishedZh.reduce((s, b) => s + (b.total_pages - b.current_page) * minutesPerPage(b, settings), 0)
  const enMinutes = unfinishedEn.reduce((s, b) => s + (b.total_pages - b.current_page) * minutesPerPage(b, settings), 0)
  const totalMinutes = zhMinutes + enMinutes

  if (totalMinutes <= 0) return null

  // Split reading time between zh and en proportionally
  const zhRatio = totalMinutes > 0 ? zhMinutes / totalMinutes : 0.5

  const zhSchedule = buildTrack(unfinishedZh, wdMin * zhRatio, weMin * zhRatio, settings)
  const enSchedule = buildTrack(unfinishedEn, wdMin * (1 - zhRatio), weMin * (1 - zhRatio), settings)

  const allEnd = [
    ...zhSchedule.map(s => s.endDate),
    ...enSchedule.map(s => s.endDate),
  ].sort((a, b) => b - a)
  const lastDate = allEnd[0]

  // Display info
  const zhWdPages = unfinishedZh.length > 0 ? Math.round(wdMin * zhRatio / minutesPerPage(unfinishedZh[0], settings)) : 0
  const enWdPages = unfinishedEn.length > 0 ? Math.round(wdMin * (1 - zhRatio) / minutesPerPage(unfinishedEn[0], settings)) : 0
  const zhWePages = unfinishedZh.length > 0 ? Math.round(weMin * zhRatio / minutesPerPage(unfinishedZh[0], settings)) : 0
  const enWePages = unfinishedEn.length > 0 ? Math.round(weMin * (1 - zhRatio) / minutesPerPage(unfinishedEn[0], settings)) : 0

  return (
    <div className="bg-white rounded-2xl p-6 border border-[var(--color-border)]">
      <div className="flex items-center justify-between mb-1">
        <h3 className="font-semibold text-sm">未来安排</h3>
      </div>
      <div className="text-xs text-[var(--color-text-secondary)] mb-4">
        工作日 中{zhWdPages}+英{enWdPages}页 · 周末 中{zhWePages}+英{enWePages}页 · 工作日 {wdMin}分 · 周末 {formatMinutes(weMin)}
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

// Simulate day by day - each book has its own reading speed
function buildTrack(books, weekdayMinutes, weekendMinutes, settings) {
  if ((weekdayMinutes <= 0 && weekendMinutes <= 0) || books.length === 0) return []

  const today = new Date()
  const queue = books
    .filter(b => (b.total_pages - b.current_page) > 0)
    .map(b => ({
      ...b,
      remaining: b.total_pages - b.current_page,
      mpp: minutesPerPage(b, settings),
    }))

  if (queue.length === 0) return []

  const schedule = []
  let bookIdx = 0
  let day = 0
  let startDay = 0

  while (bookIdx < queue.length && day < 300) {
    const book = queue[bookIdx]
    const date = new Date(today)
    date.setDate(date.getDate() + day)
    const dailyMinutes = isWeekend(date) ? weekendMinutes : weekdayMinutes
    // Convert today's available minutes to pages for this specific book
    const dailyPages = dailyMinutes > 0 ? Math.floor(dailyMinutes / book.mpp) : 0

    if (dailyPages <= 0) { day++; continue }

    if (!book._started) {
      book._started = true
      startDay = day
    }

    if (book.remaining <= dailyPages || (book.remaining - dailyPages > 0 && book.remaining - dailyPages < MERGE_THRESHOLD)) {
      const leftoverMinutes = (dailyPages - book.remaining) * book.mpp
      book.remaining = 0

      const endDate = new Date(today)
      endDate.setDate(endDate.getDate() + day)
      const sDate = new Date(today)
      sDate.setDate(sDate.getDate() + startDay)
      const days = day - startDay + 1

      schedule.push({
        id: book.id, title: book.title, language: book.language,
        totalPages: book.total_pages, startPage: book.current_page,
        startDate: sDate, endDate, days,
      })

      bookIdx++

      // Give leftover time to next book
      if (leftoverMinutes > 0 && bookIdx < queue.length) {
        const nextBook = queue[bookIdx]
        nextBook._started = true
        startDay = day
        const leftoverPages = Math.floor(leftoverMinutes / nextBook.mpp)
        nextBook.remaining -= Math.min(leftoverPages, nextBook.remaining)
        if (nextBook.remaining <= 0) bookIdx++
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
