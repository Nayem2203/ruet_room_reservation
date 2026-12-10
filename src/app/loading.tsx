export default function RootLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="h-8 w-56 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]" />
      <div className="h-4 w-80 rounded-lg bg-[var(--surface-subtle)]" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-44 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]"
          />
        ))}
      </div>
    </div>
  )
}
