/** A page with a plus: "nothing here yet, add one". Fixed colours, so it reads on white. */
export function DocumentEmptyIllustration({ size = 112 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" focusable="false">
      <ellipse cx="60" cy="108" rx="34" ry="5" fill="#e6eaef" />
      <path d="M32 14h38l22 22v66a6 6 0 0 1-6 6H32a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6Z" fill="#eef2f6" stroke="#c5ced8" strokeWidth="2" />
      <path d="M70 14v16a6 6 0 0 0 6 6h16" fill="#fff" stroke="#c5ced8" strokeWidth="2" strokeLinejoin="round" />
      <rect x="38" y="50" width="38" height="5" rx="2.5" fill="#d9dee5" />
      <rect x="38" y="62" width="30" height="5" rx="2.5" fill="#d9dee5" />
      <rect x="38" y="74" width="34" height="5" rx="2.5" fill="#d9dee5" />
      <circle cx="86" cy="86" r="19" fill="#2f5d8c" />
      <path d="M86 77v18M77 86h18" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}
