import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { useAction } from './use-action.ts'

test('returns the result and leaves no error when the action works', async () => {
  const { result } = renderHook(() => useAction())
  let value: string | undefined
  await act(async () => {
    value = await result.current.run(async () => 'done', 'fallback')
  })
  expect(value).toBe('done')
  expect(result.current.error).toBeNull()
  expect(result.current.busy).toBe(false)
})

test('shows the error message when the action fails, and the fallback when it has none', async () => {
  const { result } = renderHook(() => useAction())
  await act(async () => {
    await result.current.run(async () => Promise.reject(new Error('The API said no.')), 'fallback')
  })
  expect(result.current.error).toBe('The API said no.')

  await act(async () => {
    await result.current.run(async () => Promise.reject('weird'), 'fallback')
  })
  expect(result.current.error).toBe('fallback')
})
