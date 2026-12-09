/** A page with a folded corner. Takes its colour from the text colour around it (currentColor); size it with CSS. */
export function FileIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M7 2h7l5 5v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Zm6 1.5V8h4.5L13 3.5ZM9 12v2h6v-2H9Zm0 4v2h6v-2H9Z"
      />
    </svg>
  )
}
