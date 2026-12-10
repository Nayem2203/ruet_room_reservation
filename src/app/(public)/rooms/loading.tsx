export default function RoomsLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex justify-between items-center">
        <div className="h-9 w-40 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]" />
        <div className="h-9 w-44 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]" />
      </div>
      <div className="h-28 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-52 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]"
          />
        ))}
      </div>
    </div>
  )
}
