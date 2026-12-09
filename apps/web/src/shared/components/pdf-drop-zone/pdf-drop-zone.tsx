import { useState } from 'react'

/**
 * The one place a PDF is chosen: used when adding a CV and, later, when updating
 * a CV's PDF. Drag a file onto it or click to browse. It only hands the file up;
 * the rules (PDF only, 5 MB) live with the caller and the API.
 */
export function PdfDropZone({ onFile }: { onFile: (file: File) => void }) {
  const [over, setOver] = useState(false)

  return (
    <label
      className={`dropzone${over ? ' over' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        const file = event.dataTransfer.files[0]
        if (file) onFile(file)
      }}
    >
      <span>Drop a PDF here, or click to choose one</span>
      <small>PDF only, up to 5 MB</small>
      <input
        type="file"
        accept="application/pdf,.pdf"
        aria-label="CV PDF file"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          event.target.value = ''
        }}
      />
    </label>
  )
}
