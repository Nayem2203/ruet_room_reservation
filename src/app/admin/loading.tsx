export default function AdminLoading() {
  return (
    <div className="space-y-6">
      <div className="h-9 w-64 rounded-lg bg-slate-200/70 dark:bg-slate-800/70" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-lg bg-slate-200/50 dark:bg-slate-800/50"
          />
        ))}
      </div>
      <div className="h-72 rounded-lg bg-slate-200/50 dark:bg-slate-800/50" />
    </div>
  )
}
