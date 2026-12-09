import { createElement, type HTMLAttributes, type ReactNode } from 'react'
import { classNames } from '../../class-names.ts'
import './text.css'

/**
 * The type styles of the app. Pick the variant by the role the text plays, not by how big you want it:
 *
 * | variant   | size / weight          | use for                                         |
 * |-----------|------------------------|-------------------------------------------------|
 * | `display` | 28px, semibold         | the title of a whole page                       |
 * | `title`   | 18px, semibold         | the title of a modal or a card                  |
 * | `heading` | 15px, semibold         | a section heading, an empty state's headline    |
 * | `item`    | 15px, medium           | the name of a thing in a list (a CV, a Job)     |
 * | `body`    | 14px, regular          | normal reading text                             |
 * | `label`   | 13px, regular          | a field's label, a secondary line               |
 * | `caption` | 12px, regular          | help text, dates, counts                        |
 *
 * `as` is the HTML element, chosen for meaning (a heading level, a label, a paragraph); it does not
 * change the look. `tone` is the colour. Text has no margin: the parent's Stack decides the space.
 */
export type TextVariant = 'display' | 'title' | 'heading' | 'item' | 'body' | 'label' | 'caption'
export type TextTone = 'default' | 'muted' | 'quiet' | 'danger'

export function Text({
  as = 'span',
  variant = 'body',
  tone = 'default',
  truncate = false,
  className,
  children,
  ...rest
}: {
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'label' | 'legend'
  variant?: TextVariant
  tone?: TextTone
  /** One line, cut with an ellipsis when it does not fit. */
  truncate?: boolean
  /** For layout only. */
  className?: string
  children: ReactNode
} & Omit<HTMLAttributes<HTMLElement>, 'className' | 'children'> & { htmlFor?: string }) {
  return createElement(
    as,
    {
      ...rest,
      className: classNames(
        'ds-text',
        `ds-text--${variant}`,
        tone !== 'default' && `ds-text--${tone}`,
        truncate && 'ds-text--truncate',
        className,
      ),
    },
    children,
  )
}
