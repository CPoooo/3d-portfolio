/** A baseball: a circle with its two stitch seams. Drawn here, not from an icon set. */
export function BallIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" className={className} aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M6.2 5.2c2.3 1.9 3.3 4.2 3.3 6.8s-1 4.9-3.3 6.8" />
      <path d="M17.8 5.2c-2.3 1.9-3.3 4.2-3.3 6.8s1 4.9 3.3 6.8" />
      <path d="M8.6 8.3l1.3-.5M9.4 11.2h1.4M8.6 15.7l1.3.5M15.4 8.3l-1.3-.5M14.6 11.2h-1.4M15.4 15.7l-1.3.5" strokeWidth={1.4} />
    </svg>
  )
}
