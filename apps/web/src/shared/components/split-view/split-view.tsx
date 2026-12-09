import type { ReactNode } from 'react'
import './split-view.css'

/**
 * Two panes side by side that fill the height they are given: `main` takes the room that is left,
 * `aside` is a fixed-width column on the right that scrolls on its own. Use it inside a flush Modal
 * (no padding) or any box with a height. On a narrow screen the aside goes under the main pane.
 *
 * Example: a PDF on the left (`main`), the list of CVs on the right (`aside`).
 */
export function SplitView({ main, aside }: { main: ReactNode; aside: ReactNode }) {
  return (
    <div className="ds-split">
      <div className="ds-split__main">{main}</div>
      <div className="ds-split__aside">{aside}</div>
    </div>
  )
}
