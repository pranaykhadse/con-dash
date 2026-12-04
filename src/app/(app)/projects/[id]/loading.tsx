export default function Loading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" />)}</div>
      <div className="card space-y-3 p-4">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-6" style={{ width: `${95 - (i % 3) * 12}%` }} />)}</div>
    </div>
  );
}
