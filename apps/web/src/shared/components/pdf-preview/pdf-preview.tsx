export type PdfFile = {
  /** Where the PDF is shown from. */
  url: string
  /** The file's name, used to describe the frame ("Preview of cv.pdf"). */
  name: string
}

/**
 * Preview = seeing a PDF on screen, nothing more (see GLOSSARY.md).
 * The frame is the browser's own PDF viewer, which already has zoom, search, print and
 * download in its toolbar, so this component adds no buttons of its own.
 */
export function PdfPreview({ file }: { file: PdfFile }) {
  return (
    <div className="pdfprev">
      <iframe className="pdfframe" title={`Preview of ${file.name}`} src={file.url} />
    </div>
  )
}
