import { expect, it } from 'vitest'
import { displayText } from './lettering'

it('changes the case of what is drawn', () => {
  const text = 'the LONG way home,\ndon’t stop: élan 2nd-best'
  expect(displayText({ text, letterCase: 'typed' })).toBe(text)
  expect(displayText({ text, letterCase: 'upper' })).toBe(
    'THE LONG WAY HOME,\nDON’T STOP: ÉLAN 2ND-BEST',
  )
  expect(displayText({ text, letterCase: 'lower' })).toBe(
    'the long way home,\ndon’t stop: élan 2nd-best',
  )
  expect(displayText({ text, letterCase: 'title' })).toBe(
    'The Long Way Home,\nDon’t Stop: Élan 2nd-Best',
  )
})
