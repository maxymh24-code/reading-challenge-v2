import { useState } from 'react'
import { isWeekend, formatMinutes, calcDailyPages } from './DailyGoal'

export default function CheckInCalendar({ data, checkIns = [], books = [], daysLeft, settings }) {
  const [selectedDate, setSelectedDate] = useState(null)

  const today = new Date()
  const startDate = new Date('2026-04-18')

  // Build today's read map for start-of-day calculations
  const todayStr = today.toISOString().split('T')[0]
  const todayCheckInsList = checkIns.filter(c => c.date === todayStr)
  const todayReadMap = {}
  for (const c of todayCheckInsList) {
    todayReadMap[c.book_id] = (todayReadMap[c.book_id] || 0) + c.pages_read
  }

  // Build future schedule map (date -> books planned)
  const scheduleMap = buildScheduleMap(books, daysLeft, settings, todayCheckInsList)

  // Generate weeks
  const weeks = []
  const current = new Date(startDate)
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

  // Get detail for selected date
  const getDateDetail = (dateStr) => {
    const d = new Date(dateStr)
    const todayStr = today.toISOString().split('T')[0]
    const isToday = dateStr === todayStr
    const isPast = dateStr < todayStr
    const dayCheckIns = checkIns.filter(c => c.date === dateStr)
    const planned = scheduleMap[dateStr] || []

    // Format date display
    const weekDay = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]
    const label = `${d.getMonth() + 1}月${d.getDate()}日 周${weekDay}`
    const weekend = isWeekend(d)
    const minutes = weekend ? settings?.weekend_minutes || 150 : settings?.weekday_minutes || 30

    // Calculate today's target and per-book plan directly (not from schedule simulation)
    let dailyTarget = 0
    let todayBookPlan = []
    if (isToday && daysLeft > 0 && settings) {
      // Use start-of-day remaining for stable calculation
      // Include books finished TODAY (status='finished' but have today's check-ins)
      const allUnfinished = books.filter(b => b.owned && (b.status !== 'finished' || todayReadMap[b.id]))
      const startOfDayRemaining = allUnfinished.reduce(
        (sum, b) => sum + (b.total_pages - b.current_page) + (todayReadMap[b.id] || 0), 0
      )
      const { weekdayPages, weekendPages } = calcDailyPages(
        startOfDayRemaining, daysLeft, settings.weekday_minutes, settings.weekend_minutes
      )
      dailyTarget = weekend ? weekendPages : weekdayPages

      // Calculate per-book plan: split target between zh/en proportionally, then iterate books
      const zhAll = allUnfinished.filter(b => b.language === 'zh').sort((a, b) => a.sort_order - b.sort_order)
      const enAll = allUnfinished.filter(b => b.language === 'en').sort((a, b) => a.sort_order - b.sort_order)
      const zhRem = zhAll.reduce((s, b) => s + (b.total_pages - b.current_page) + (todayReadMap[b.id] || 0), 0)
      const enRem = enAll.reduce((s, b) => s + (b.total_pages - b.current_page) + (todayReadMap[b.id] || 0), 0)
      const totalRem = zhRem + enRem
      const zhTarget = totalRem > 0 ? Math.round(dailyTarget * zhRem / totalRem) : 0
      const enTarget = Math.max(0, dailyTarget - zhTarget)

      // Assign pages to books in order until target is filled
      const assignBooks = (trackBooks, target) => {
        let remaining = target
        for (const b of trackBooks) {
          if (remaining <= 0) break
          const bookRem = (b.total_pages - b.current_page) + (todayReadMap[b.id] || 0)
          if (bookRem <= 0) continue
          const assign = Math.min(remaining, bookRem)
          todayBookPlan.push({
            title: b.title, language: b.language, bookId: b.id,
            pages: assign,
          })
          remaining -= assign
        }
      }
      assignBooks(zhAll, zhTarget)
      assignBooks(enAll, enTarget)
    }

    return { isPast, isToday, dayCheckIns, planned, label, minutes, weekend, dailyTarget, todayBookPlan }
  }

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
            {week.map((day, di) => {
              const dayNum = new Date(day.date).getDate()
              return (
                <button
                  key={di}
                  onClick={() => setSelectedDate(selectedDate === day.date ? null : day.date)}
                  className={`flex-1 aspect-square rounded-sm transition-all flex items-center justify-center text-[10px] font-medium ${
                    day.isFuture
                      ? 'bg-gray-50 text-gray-400 active:bg-gray-100'
                      : `heat-${getHeatLevel(day.pages)} ${day.pages > 0 ? 'text-white' : 'text-gray-400'} active:opacity-70`
                  } ${day.isToday ? 'ring-2 ring-[var(--color-candy-purple)] ring-offset-1' : ''
                  } ${selectedDate === day.date ? 'ring-2 ring-[var(--color-candy-orange)] ring-offset-1' : ''}`}
                >
                  {dayNum}
                </button>
              )
            })}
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

      {/* Selected date detail */}
      {selectedDate && (
        <DateDetail
          detail={getDateDetail(selectedDate)}
          books={books}
          totalPages={data[selectedDate] || 0}
        />
      )}
    </div>
  )
}

function DateDetail({ detail, books, totalPages }) {
  const { isPast, isToday, dayCheckIns, planned, label, minutes, weekend, dailyTarget, todayBookPlan } = detail
  const todayRemaining = Math.max(0, dailyTarget - totalPages)

  return (
    <div className="mt-3 p-3 rounded-xl bg-gray-50 animate-slide-up">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold">{label}{isToday ? ' (今天)' : ''}</span>
        <span className="text-xs text-[var(--color-text-secondary)]">
          {weekend ? '周末' : '工作日'} · {formatMinutes(minutes)}
        </span>
      </div>

      {/* Today: show plan, progress, and check-ins */}
      {isToday ? (
        <div className="space-y-2">
          {/* Today's progress summary */}
          {dailyTarget > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold">已读 {totalPages} 页 / 目标 {dailyTarget} 页</span>
                <span className={totalPages >= dailyTarget ? 'text-emerald-500 font-bold' : 'text-[var(--color-text-secondary)]'}>
                  {totalPages >= dailyTarget ? '已达标!' : `还差 ${todayRemaining} 页`}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-gray-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${totalPages >= dailyTarget ? 'bg-emerald-400' : 'bg-[var(--color-candy-purple)]'}`}
                  style={{ width: `${Math.min(100, Math.round(totalPages / dailyTarget * 100))}%` }}
                />
              </div>
            </div>
          )}
          {/* Today's plan with per-book progress */}
          {todayBookPlan.length > 0 && (
            <div>
              <div className="text-[10px] text-[var(--color-text-secondary)] font-semibold mb-1">今日计划</div>
              <div className="space-y-1.5">
                {todayBookPlan.map((p, i) => {
                  const bookCheckIns = dayCheckIns.filter(c => c.book_id === p.bookId)
                  const readToday = bookCheckIns.reduce((s, c) => s + c.pages_read, 0)
                  const remaining = Math.max(0, p.pages - readToday)
                  const done = readToday >= p.pages

                  return (
                    <div key={i}>
                      <div className="flex items-center gap-2 text-xs">
                        <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          p.language === 'zh' ? 'bg-pink-400' : 'bg-blue-400'
                        }`} />
                        <span className="flex-1 truncate">{p.title}</span>
                        <span className={done ? 'font-medium text-emerald-500' : 'text-[var(--color-text-secondary)]'}>
                          {done ? `✓ ${readToday}页` : `${readToday}/${p.pages}页 差${remaining}页`}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          {/* Today's check-ins */}
          {dayCheckIns.length > 0 && (
            <div>
              <div className="text-[10px] text-[var(--color-text-secondary)] font-semibold mb-1">已完成</div>
              <div className="space-y-1">
                {dayCheckIns.map((c, i) => {
                  const book = books.find(b => b.id === c.book_id)
                  return (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                      <span className="flex-1 truncate">{book?.title || '未知书籍'}</span>
                      <span className="font-medium text-emerald-600">+{c.pages_read} 页</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          {planned.length === 0 && dayCheckIns.length === 0 && (
            <div className="text-xs text-[var(--color-text-secondary)]">暂无安排</div>
          )}
        </div>
      ) : isPast ? (
        // Past: show actual check-ins
        dayCheckIns.length > 0 ? (
          <div className="space-y-1.5">
            {dayCheckIns.map((c, i) => {
              const book = books.find(b => b.id === c.book_id)
              return (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span className="flex-1 truncate">{book?.title || '未知书籍'}</span>
                  <span className="font-medium text-emerald-600">+{c.pages_read} 页</span>
                </div>
              )
            })}
            <div className="text-xs text-[var(--color-text-secondary)] pt-1 border-t border-gray-200">
              合计 {totalPages} 页
            </div>
          </div>
        ) : (
          <div className="text-xs text-[var(--color-text-secondary)]">当天无打卡记录</div>
        )
      ) : (
        // Future: show planned books
        planned.length > 0 ? (
          <div className="space-y-1.5">
            {planned.map((p, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  p.language === 'zh' ? 'bg-pink-400' : 'bg-blue-400'
                }`} />
                <span className="flex-1 truncate">{p.title}</span>
                <span className="text-[var(--color-text-secondary)]">~{p.pages} 页</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-[var(--color-text-secondary)]">暂无安排</div>
        )
      )}
    </div>
  )
}

// Build a map of date -> [{ title, pages, language }] for future days
// Chinese and English books run in parallel, each day has both
function buildScheduleMap(books, daysLeft, settings, todayCheckIns = []) {
  if (!daysLeft || !settings) return {}

  const weekdayMin = settings.weekday_minutes
  const weekendMin = settings.weekend_minutes

  // Build a map of book_id -> pages read today, to restore start-of-day position
  const todayReadMap = {}
  for (const c of todayCheckIns) {
    todayReadMap[c.book_id] = (todayReadMap[c.book_id] || 0) + c.pages_read
  }

  // Include books finished today for start-of-day calculations
  const zhBooks = books
    .filter(b => b.language === 'zh' && b.owned && (b.status !== 'finished' || todayReadMap[b.id]))
    .sort((a, b) => a.sort_order - b.sort_order)
  const enBooks = books
    .filter(b => b.language === 'en' && b.owned && (b.status !== 'finished' || todayReadMap[b.id]))
    .sort((a, b) => a.sort_order - b.sort_order)

  // Use start-of-day remaining (add back today's check-ins)
  const zhRemaining = zhBooks.reduce((s, b) => s + (b.total_pages - b.current_page) + (todayReadMap[b.id] || 0), 0)
  const enRemaining = enBooks.reduce((s, b) => s + (b.total_pages - b.current_page) + (todayReadMap[b.id] || 0), 0)
  const totalRemaining = zhRemaining + enRemaining

  const { weekdayPages: wdTotal, weekendPages: weTotal } = calcDailyPages(totalRemaining, daysLeft, weekdayMin, weekendMin)
  if (wdTotal <= 0 && weTotal <= 0) return {}

  const zhRatio = totalRemaining > 0 ? zhRemaining / totalRemaining : 0

  const map = {}
  const today = new Date()
  const MERGE_THRESHOLD = 15

  // Simulate day by day with weekday/weekend aware pages
  const addTrack = (trackBooks, wdPages, wePages) => {
    if (wdPages <= 0 && wePages <= 0) return
    const queue = trackBooks
      .filter(b => {
        const todayRead = todayReadMap[b.id] || 0
        return (b.total_pages - b.current_page + todayRead) > 0
      })
      .map(b => {
        const todayRead = todayReadMap[b.id] || 0
        return { ...b, remaining: b.total_pages - b.current_page + todayRead }
      })

    let bookIdx = 0
    let day = 0

    while (bookIdx < queue.length && day < 300) {
      const date = new Date(today)
      date.setDate(date.getDate() + day)
      const dateStr = date.toISOString().split('T')[0]
      const dailyPages = isWeekend(date) ? wePages : wdPages

      if (dailyPages <= 0) { day++; continue }

      const book = queue[bookIdx]
      if (!map[dateStr]) map[dateStr] = []

      // If book has fewer pages left than daily target, just finish it and give rest to next book
      if (book.remaining <= dailyPages || (book.remaining - dailyPages > 0 && book.remaining - dailyPages < MERGE_THRESHOLD)) {
        const actualRead = book.remaining
        map[dateStr].push({ title: book.title, pages: actualRead, language: book.language })
        const leftover = dailyPages - actualRead
        book.remaining = 0
        bookIdx++

        // Give leftover pages to next book
        if (leftover > 0 && bookIdx < queue.length) {
          const nextBook = queue[bookIdx]
          const nextRead = Math.min(leftover, nextBook.remaining)
          nextBook.remaining -= nextRead
          map[dateStr].push({ title: nextBook.title, pages: nextRead, language: nextBook.language })
          if (nextBook.remaining <= 0) bookIdx++
        }
      } else {
        book.remaining -= dailyPages
        map[dateStr].push({ title: book.title, pages: dailyPages, language: book.language })
      }

      day++
    }
  }

  const zhWd = Math.max(1, Math.round(wdTotal * zhRatio))
  const enWd = Math.max(0, wdTotal - zhWd)
  const zhWe = Math.max(1, Math.round(weTotal * zhRatio))
  const enWe = Math.max(0, weTotal - zhWe)

  addTrack(zhBooks, zhWd, zhWe)
  addTrack(enBooks, enWd, enWe)

  return map
}
