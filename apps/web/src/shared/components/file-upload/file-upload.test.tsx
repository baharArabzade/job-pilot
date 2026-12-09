import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { FileUpload } from './file-upload.tsx'

afterEach(cleanup)

const pdf = (name = 'cv.pdf', size = 10) => new File([new Uint8Array(size)], name, { type: 'application/pdf' })
const MB = 1024 * 1024

function setup(props: Partial<Parameters<typeof FileUpload>[0]> = {}) {
  const onChange = vi.fn()
  const view = render(
    <FileUpload label="CV PDF file" accept="application/pdf,.pdf" fileKind="PDF" maxBytes={5 * MB} file={null} onChange={onChange} {...props} />,
  )
  return { onChange, ...view }
}

test('empty: says what to do and what is accepted', () => {
  setup()
  expect(screen.getByText('Drop a PDF here, or click to choose one')).toBeInTheDocument()
  expect(screen.getByText('PDF only, up to 5 MB')).toBeInTheDocument()
})

test('a chosen file is handed up, whether picked or dropped', () => {
  const { onChange } = setup()
  const picked = pdf('picked.pdf')
  fireEvent.change(screen.getByLabelText('CV PDF file'), { target: { files: [picked] } })
  expect(onChange).toHaveBeenLastCalledWith(picked)

  const dropped = pdf('dropped.pdf')
  fireEvent.drop(screen.getByText('Drop a PDF here, or click to choose one'), { dataTransfer: { files: [dropped] } })
  expect(onChange).toHaveBeenLastCalledWith(dropped)
})

test('refuses the wrong type and a file that is too big, in place, without telling the parent', () => {
  const { onChange } = setup()
  fireEvent.change(screen.getByLabelText('CV PDF file'), {
    target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
  })
  expect(screen.getByRole('alert')).toHaveTextContent('"notes.txt" is not a PDF. Only PDF files are accepted.')

  fireEvent.change(screen.getByLabelText('CV PDF file'), { target: { files: [pdf('huge.pdf', 6 * MB)] } })
  expect(screen.getByRole('alert')).toHaveTextContent('"huge.pdf" is too big. The limit is 5 MB.')
  expect(onChange).not.toHaveBeenCalled()
})

test('an accepted file clears an earlier refusal', () => {
  setup()
  fireEvent.change(screen.getByLabelText('CV PDF file'), {
    target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
  })
  expect(screen.getByRole('alert')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('CV PDF file'), { target: { files: [pdf()] } })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('a type can be matched by extension when the browser gives no type', () => {
  const { onChange } = setup()
  const file = new File(['%PDF'], 'scan.PDF', { type: '' })
  fireEvent.change(screen.getByLabelText('CV PDF file'), { target: { files: [file] } })
  expect(onChange).toHaveBeenCalledWith(file)
})

test('chosen: shows the name and size, and Remove clears it', () => {
  const { onChange } = setup({ file: pdf('frontend.pdf', 2048) })
  expect(screen.getByText('frontend.pdf')).toBeInTheDocument()
  expect(screen.getByText('2 KB')).toBeInTheDocument()
  expect(screen.queryByText('Drop a PDF here, or click to choose one')).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Remove frontend.pdf' }))
  expect(onChange).toHaveBeenCalledWith(null)
})

test('chosen: Replace opens the file picker', () => {
  setup({ file: pdf() })
  const click = vi.spyOn(screen.getByLabelText('CV PDF file') as HTMLInputElement, 'click')
  fireEvent.click(screen.getByRole('button', { name: 'Replace' }))
  expect(click).toHaveBeenCalled()
})
