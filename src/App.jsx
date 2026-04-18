import { useState } from 'react'
import { useBooks } from './hooks/useBooks'
import { useCheckIn } from './hooks/useCheckIn'
import StatsBar from './components/StatsBar'
import BookList from './components/BookList'
import CheckInModal from './components/CheckInModal'
import StatsDetail from './components/StatsDetail'
import ManagePage from './components/ManagePage'

const TABS = [
  { key: 'zh', label: '中文书', emoji: '📚' },
  { key: 'en', label: '英文书', emoji: '📖' },
]

export default function App() {
  const [tab, setTab] = useState('zh')
  const [page, setPage] = useState('home') // home | stats | manage
  const [checkInBook, setCheckInBook] = useState(null)

  const booksHook = useBooks()
  const checkInHook = useCheckIn()

  const { enBooks, zhBooks, finishedCount, loading } = booksHook
  const { streak, calendarData } = checkInHook

  const currentBooks = tab === 'zh' ? zhBooks : enBooks

  const startDate = new Date('2026-04-18')
  const endDate = new Date('2026-06-16')
  const today = new Date()
  const daysLeft = Math.max(0, Math.ceil((endDate - today) / 86400000))

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--color-bg)]">
        <div className="text-center animate-bounce-soft">
          <div className="text-6xl mb-4">📚</div>
          <div className="text-lg text-[var(--color-text-secondary)]">加载中...</div>
        </div>
      </div>
    )
  }

  if (page === 'stats') {
    return (
      <StatsDetail
        booksHook={booksHook}
        checkInHook={checkInHook}
        daysLeft={daysLeft}
        onBack={() => setPage('home')}
      />
    )
  }

  if (page === 'manage') {
    return (
      <ManagePage
        booksHook={booksHook}
        language={tab}
        onBack={() => setPage('home')}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex flex-col">
      {/* Top stats bar */}
      <StatsBar
        streak={streak}
        daysLeft={daysLeft}
        finishedCount={finishedCount}
        total={40}
        onTap={() => setPage('stats')}
      />

      {/* Book list */}
      <div className="flex-1 overflow-y-auto pb-20">
        <BookList
          books={currentBooks}
          onBookTap={setCheckInBook}
          onManage={() => setPage('manage')}
        />
      </div>

      {/* Bottom tabs */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-lg border-t border-[var(--color-border)] pb-safe z-40">
        <div className="flex">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 flex flex-col items-center py-2.5 transition-all ${
                tab === t.key
                  ? 'text-[var(--color-candy-purple)] scale-105'
                  : 'text-[var(--color-text-secondary)]'
              }`}
            >
              <span className="text-2xl">{t.emoji}</span>
              <span className="text-xs font-semibold mt-0.5">{t.label}</span>
              {tab === t.key && (
                <div className="w-6 h-1 rounded-full bg-[var(--color-candy-purple)] mt-1" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Check-in modal */}
      {checkInBook && (
        <CheckInModal
          book={checkInBook}
          onClose={() => setCheckInBook(null)}
          onCheckIn={async (bookId, newPage) => {
            const book = booksHook.books.find(b => b.id === bookId)
            if (!book) return
            const pagesRead = newPage - book.current_page
            if (pagesRead > 0) {
              await checkInHook.addCheckIn(bookId, pagesRead)
            }
            await booksHook.updateProgress(bookId, newPage)
            setCheckInBook(null)
          }}
        />
      )}
    </div>
  )
}
