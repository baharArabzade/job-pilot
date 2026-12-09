import type { ReactNode } from 'react'
import { Stack } from '../stack/stack.tsx'
import { Text } from '../text/text.tsx'
import './field-group.css'

/** Several related controls under one question ("Target Roles this CV is for"), announced together. */
export function FieldGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="ds-fieldgroup">
      <Text as="legend" variant="label" tone="muted" className="ds-fieldgroup__legend">
        {legend}
      </Text>
      <Stack gap="sm">{children}</Stack>
    </fieldset>
  )
}
