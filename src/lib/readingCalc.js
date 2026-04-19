// Reading calculation engine
// All reading speed/target calculations centralized here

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

export function formatMinutes(min) {
  if (min < 60) return `${min} 分钟`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m > 0 ? `${h} 小时 ${m} 分钟` : `${h} 小时`
}

// Difficulty factor: easy books read faster, hard books slower
const DIFFICULTY_FACTOR = { 1: 0.7, 2: 1.0, 3: 1.5 }
const DEFAULT_WORDS_PER_PAGE = { zh: 250, en: 200 }

// Calculate minutes needed to read one page of a specific book
export function minutesPerPage(book, settings) {
  const speed = book.language === 'zh'
    ? (settings.zh_speed || 250)
    : (settings.en_speed || 150)
  const wordsPerPage = book.words_per_page || DEFAULT_WORDS_PER_PAGE[book.language] || 250
  const factor = DIFFICULTY_FACTOR[book.difficulty || 2] || 1.0
  return (wordsPerPage / speed) * factor
}

// Convert reading speed to "pages per 30 minutes" for display
export function pagesPerHalfHour(book, settings) {
  const mpp = minutesPerPage(book, settings)
  return mpp > 0 ? Math.round(30 / mpp) : 0
}

// Build today's read map from check-ins
export function buildTodayReadMap(todayCheckIns) {
  const map = {}
  for (const c of todayCheckIns) {
    map[c.book_id] = (map[c.book_id] || 0) + c.pages_read
  }
  return map
}

// Get books that were active at start of day (unfinished + finished today)
export function getStartOfDayBooks(books, todayReadMap) {
  return books.filter(b => b.owned && (b.status !== 'finished' || todayReadMap[b.id]))
}

// Calculate start-of-day remaining pages for a book
export function startOfDayRemaining(book, todayReadMap) {
  return (book.total_pages - book.current_page) + (todayReadMap[book.id] || 0)
}

// Count weekday/weekend days in the remaining period
export function countDayTypes(daysLeft) {
  const today = new Date()
  let weekdayCount = 0, weekendCount = 0
  for (let i = 0; i < daysLeft; i++) {
    const d = new Date(today)
    d.setDate(d.getDate() + i)
    if (isWeekend(d)) weekendCount++
    else weekdayCount++
  }
  return { weekdayCount, weekendCount }
}

// Core: calculate daily target using time-based model
// Returns { dailyTarget, bookTargets, totalMinutesNeeded, totalAvailableMinutes }
export function calcDailyTarget(books, daysLeft, settings, todayCheckIns = []) {
  if (daysLeft <= 0) return { dailyTarget: 0, bookTargets: [], totalMinutesNeeded: 0, totalAvailableMinutes: 0 }

  const todayReadMap = buildTodayReadMap(todayCheckIns)
  const activeBooks = getStartOfDayBooks(books, todayReadMap)

  // Calculate per-book minutes needed
  const bookInfos = activeBooks.map(b => {
    const remaining = startOfDayRemaining(b, todayReadMap)
    const mpp = minutesPerPage(b, settings)
    return { book: b, remaining, mpp, totalMinutes: remaining * mpp }
  }).filter(bi => bi.remaining > 0)

  const totalMinutesNeeded = bookInfos.reduce((s, bi) => s + bi.totalMinutes, 0)

  // Available time
  const { weekdayCount, weekendCount } = countDayTypes(daysLeft)
  const wdMin = settings.weekday_minutes || 30
  const weMin = settings.weekend_minutes || 180
  const totalAvailableMinutes = weekdayCount * wdMin + weekendCount * weMin

  // Today's available minutes
  const today = new Date()
  const todayIsWeekend = isWeekend(today)
  const todayMinutes = todayIsWeekend ? weMin : wdMin

  // Split today's time among books proportionally to their remaining time
  const bookTargets = []
  let dailyTarget = 0

  if (totalMinutesNeeded > 0) {
    for (const bi of bookInfos) {
      const share = bi.totalMinutes / totalMinutesNeeded
      const bookMinutesToday = todayMinutes * share
      const pages = Math.min(Math.ceil(bookMinutesToday / bi.mpp), bi.remaining)
      bookTargets.push({
        bookId: bi.book.id,
        title: bi.book.title,
        language: bi.book.language,
        pages,
        minutesPerPage: bi.mpp,
      })
      dailyTarget += pages
    }
  }

  return {
    dailyTarget,
    bookTargets,
    totalMinutesNeeded: Math.round(totalMinutesNeeded),
    totalAvailableMinutes,
    todayMinutes,
    todayIsWeekend,
  }
}

// Legacy wrapper for ReadingSchedule compatibility
export function calcDailyPages(totalMinutesNeeded, daysLeft, weekdayMin, weekendMin) {
  if (daysLeft <= 0 || totalMinutesNeeded <= 0) return { weekdayPages: 0, weekendPages: 0 }
  const { weekdayCount, weekendCount } = countDayTypes(daysLeft)
  const totalAvailable = weekdayCount * weekdayMin + weekendCount * weekendMin
  if (totalAvailable <= 0) return { weekdayPages: 0, weekendPages: 0 }
  // This returns total minutes allocated per day type, not pages
  // Consumers must convert to pages using their own minutesPerPage
  const ratio = totalMinutesNeeded / totalAvailable
  return {
    weekdayMinutes: weekdayMin,
    weekendMinutes: weekendMin,
    weekdayPages: Math.ceil(ratio * weekdayMin),  // minutes worth of reading
    weekendPages: Math.ceil(ratio * weekendMin),
  }
}
