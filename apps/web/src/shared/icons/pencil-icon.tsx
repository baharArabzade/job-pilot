/** A pencil. Takes its colour from the text colour around it (currentColor); size it with CSS. */
export function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="m4 17.25 9.8-9.8 2.75 2.75-9.8 9.8H4v-2.75Zm11.2-11.2 1.6-1.6a1 1 0 0 1 1.4 0l1.35 1.35a1 1 0 0 1 0 1.4l-1.6 1.6-2.75-2.75Z"
      />
    </svg>
  )
}
