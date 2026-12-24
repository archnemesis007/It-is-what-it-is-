import type { TextElement } from './types'

/** The text as it is drawn. What was typed is kept, so that changing the case can be undone. */
export function displayText({
  text,
  letterCase,
}: Pick<TextElement, 'text' | 'letterCase'>): string {
  switch (letterCase) {
    case 'typed':
      return text
    case 'upper':
      return text.toUpperCase()
    case 'lower':
      return text.toLowerCase()
    case 'title':
      return text.toLowerCase().replace(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’]*/gu, (word) => {
        const [first = ''] = word
        return first.toUpperCase() + word.slice(first.length)
      })
  }
}
