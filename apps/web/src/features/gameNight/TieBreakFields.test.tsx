import { describe, expect, it } from 'vitest'
import { tieBreakReady, tieBreakLabel } from './TieBreakFields.js'
describe('tie-break controls', () => {
  it('accepts winner-only shootouts and requires consistent paired scores', () => {
    expect(tieBreakReady({method:'penalties',winner:'away'})).toBe(true)
    expect(tieBreakReady({method:'penalties',winner:'away',homePenalties:4})).toBe(false)
    expect(tieBreakReady({method:'penalties',winner:'away',homePenalties:4,awayPenalties:4})).toBe(false)
    expect(tieBreakReady({method:'penalties',winner:'away',homePenalties:5,awayPenalties:4})).toBe(false)
    expect(tieBreakReady({method:'penalties',winner:'away',homePenalties:4,awayPenalties:5})).toBe(true)
    expect(tieBreakLabel({method:'penalties',winner:'away',homePenalties:4,awayPenalties:5})).toBe('Away wins on penalties (4–5)')
  })
})
