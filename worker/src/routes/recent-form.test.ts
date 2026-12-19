import { describe, it, expect } from 'vitest'
import type { GameRecordedEvent } from '@fc26/shared'
import { recentForm } from './recent-form.js'
function event(time: number, home: string[], away: string[], result: 'home'|'away'|'draw') {
  return { payload: { occurredAt: time, home: { gamerIds: home }, away: { gamerIds: away }, result } as GameRecordedEvent }
}
describe('recent gamer form', () => {
  it('uses five newest personal results rather than five room matches', () => {
    const events = [event(1,['a'],['b'],'home'),event(2,['a'],['b'],'away'),event(3,['a'],['b'],'draw'),event(4,['b'],['a'],'away'),event(5,['a'],['b'],'home'),event(6,['a'],['b'],'away'),event(7,['c'],['d'],'home')]
    expect(recentForm(events).get('a')).toEqual(['L','W','W','D','L'])
    expect(recentForm(events).get('b')).toEqual(['W','L','L','D','W'])
    expect(recentForm(events).get('c')).toEqual(['W'])
    expect(recentForm(events).get('unknown')).toBeUndefined()
  })
  it('counts team games for each gamer and excludes them in solo mode', () => {
    const events = [event(1,['a'],['b'],'draw'),event(2,['a','c'],['b'],'home')]
    expect(recentForm(events).get('a')).toEqual(['W','D'])
    expect(recentForm(events).get('c')).toEqual(['W'])
    expect(recentForm(events,true).get('a')).toEqual(['D'])
    expect(recentForm(events,true).get('c')).toBeUndefined()
  })
})
