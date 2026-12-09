export type PdfFile = {
  /** Shown in the frame. */
  url: string
  /** Name the browser saves the file under. */
  name: string
  /** Use when saving needs a different address than showing (the API adds ?download=1). */
  downloadUrl?: string
}

/**
 * Preview = seeing a PDF on screen, nothing more (see GLOSSARY.md).
 * The one plain "Download" link is part of the component, so every place that
 * shows a PDF gets it the same way. Pass `download={false}` for a file that is
 * not saved yet (the upload step).
 */
export function PdfPreview({ file, download = true }: { file: PdfFile; download?: boolean }) {
  return (
    <div className="pdfprev">
      <iframe className="pdfframe" title={`Preview of ${file.name}`} src={file.url} />
      {download && (
        <div className="pdfdl">
          <a href={file.downloadUrl ?? file.url} download={file.name}>
            Download
          </a>
        </div>
      )}
    </div>
  )
}
