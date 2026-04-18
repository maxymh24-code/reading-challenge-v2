import ProgressRing from './ProgressRing'
import CheckInCalendar from './CheckInCalendar'

export default function StatsDetail({ booksHook, checkInHook, daysLeft, onBack }) {
  const { finishedCount, enFinished, zhFinished, enBooks, zhBooks } = booksHook
  const { streak, calendarData, checkIns } = checkInHook

  const totalPages = checkIns.reduce((sum, c) => sum + c.pages_read, 0)

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Header */}
      <div className="bg-gradient-to-br from-[var(--color-candy-purple)] via-[var(--color-candy-blue)] to-[var(--color-candy-cyan)] p-4 pt-[max(env(safe-area-inset-top),1rem)] text-white">
        <div className="max-w-lg mx-auto">
          <button onClick={onBack} className="flex items-center gap-1 text-white/80 mb-4 active:opacity-60">
            <span className="text-xl">‹</span>
            <span className="text-sm">返回</span>
          </button>
          <h1 className="text-xl font-bold">阅读统计</h1>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Stats cards */}
        <div className="grid grid-cols-3 gap-3">
          <StatCard icon="🔥" value={streak} label="连续打卡" color="candy-orange" />
          <StatCard icon="📅" value={daysLeft} label="剩余天数" color="candy-blue" />
          <StatCard icon="📄" value={totalPages} label="已读页数" color="candy-green" />
        </div>

        {/* Progress rings */}
        <div className="bg-white rounded-2xl p-6 border border-[var(--color-border)]">
          <h3 className="font-semibold text-sm mb-4">完成进度</h3>
          <div className="flex items-center justify-around">
            <ProgressRing
              value={zhFinished}
              max={zhBooks.length}
              label="中文"
              color="var(--color-candy-pink)"
            />
            <ProgressRing
              value={finishedCount}
              max={40}
              label="总计"
              color="var(--color-candy-purple)"
              size={100}
            />
            <ProgressRing
              value={enFinished}
              max={enBooks.length}
              label="英文"
              color="var(--color-candy-blue)"
            />
          </div>
        </div>

        {/* Reading status */}
        <div className="bg-white rounded-2xl p-6 border border-[var(--color-border)]">
          <h3 className="font-semibold text-sm mb-3">阅读状态</h3>
          <div className="space-y-2">
            <StatusRow
              label="已读完"
              count={finishedCount}
              color="bg-emerald-400"
            />
            <StatusRow
              label="阅读中"
              count={booksHook.books.filter(b => b.status === 'reading').length}
              color="bg-[var(--color-candy-blue)]"
            />
            <StatusRow
              label="未开始"
              count={booksHook.books.filter(b => b.status === 'not_started').length}
              color="bg-gray-300"
            />
          </div>
        </div>

        {/* Calendar */}
        <div className="bg-white rounded-2xl p-6 border border-[var(--color-border)]">
          <h3 className="font-semibold text-sm mb-3">打卡日历</h3>
          <CheckInCalendar data={calendarData} />
        </div>

        <div className="h-8" />
      </div>
    </div>
  )
}

function StatCard({ icon, value, label, color }) {
  return (
    <div className="bg-white rounded-2xl p-4 text-center border border-[var(--color-border)] animate-pop-in">
      <div className="text-2xl mb-1">{icon}</div>
      <div className="text-xl font-bold">{value}</div>
      <div className="text-[10px] text-[var(--color-text-secondary)]">{label}</div>
    </div>
  )
}

function StatusRow({ label, count, color }) {
  return (
    <div className="flex items-center gap-2">
      <div className={`w-3 h-3 rounded-full ${color}`} />
      <span className="text-sm text-[var(--color-text-secondary)] flex-1">{label}</span>
      <span className="text-sm font-semibold">{count} 本</span>
    </div>
  )
}
