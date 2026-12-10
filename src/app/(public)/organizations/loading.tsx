export default function OrganizationsLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex justify-between items-center">
        <div className="h-9 w-64 rounded-lg bg-slate-200/70 dark:bg-slate-800/70" />
        <div className="h-9 w-44 rounded-lg bg-slate-200/50 dark:bg-slate-800/50" />
      </div>
      <div className="h-24 rounded-lg bg-slate-200/50 dark:bg-slate-800/50" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-52 rounded-lg bg-slate-200/50 dark:bg-slate-800/50"
          />
        ))}
      </div>
    </div>
  )
}
