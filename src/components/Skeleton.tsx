// Placeholder pemuatan yang menyerupai bentuk konten akhirnya.
export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div className="book-grid" aria-busy="true" aria-label="Memuat">
      {Array.from({ length: count }).map((_, i) => (
        <div className="card book-card" key={i} aria-hidden="true">
          <div className="skeleton skeleton-cover" />
          <div className="skeleton skeleton-line" style={{ width: "80%" }} />
          <div className="skeleton skeleton-line" style={{ width: "55%" }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonBlock({ lines = 3 }: { lines?: number }) {
  return (
    <div className="card" aria-busy="true" aria-label="Memuat">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton skeleton-line" style={{ width: `${90 - i * 15}%` }} aria-hidden="true" />
      ))}
    </div>
  );
}
