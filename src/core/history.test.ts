import { describe, expect, it } from 'vitest'
import { commit, createHistory, preview, redo, undo } from './history'

describe('history', () => {
  it('undoes and redoes', () => {
    const history = commit(commit(createHistory(0), 1), 2)
    expect(undo(history).present).toBe(1)
    expect(undo(undo(undo(history))).present).toBe(0)
    expect(redo(undo(history)).present).toBe(2)
  })

  it('turns a whole gesture into one step', () => {
    let history = createHistory(0)
    for (let value = 1; value <= 50; value++) history = preview(history, value)
    history = commit(history)
    expect(history.past).toEqual([0])
    expect(undo(history).present).toBe(0)
  })

  it('undoes a gesture that was never settled', () => {
    expect(undo(preview(createHistory(0), 7)).present).toBe(0)
  })

  it('records nothing when nothing changed', () => {
    expect(commit(createHistory(0)).past).toEqual([])
  })

  it('drops the redo branch after a new edit', () => {
    const history = commit(undo(commit(createHistory(0), 1)), 5)
    expect(redo(history).present).toBe(5)
  })
})
