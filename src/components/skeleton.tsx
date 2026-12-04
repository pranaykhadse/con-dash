export function Skeleton({ cards = 3, rows = 6 }: { cards?: number; rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-8 w-56" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: Math.max(cards, 1) + 1 }).map((_, i) => <div key={i} className="skeleton h-24" />)}
      </div>
      <div className="card space-y-3 p-4">
        {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton h-6" style={{ width: `${95 - (i % 3) * 12}%` }} />)}
      </div>
    </div>
  );
}
