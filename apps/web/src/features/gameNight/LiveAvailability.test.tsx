import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Gamer, CurrentGame } from '@fc26/shared'
import { LiveAvailability } from './LiveAvailability.js'

const gamers = [
  { id: 'ann', name: 'Ann', active: true },
  { id: 'bob', name: 'Bob', active: true },
  { id: 'cara', name: 'Cara', active: true },
  { id: 'dan', name: 'Dan', active: false },
] as Gamer[]
const game = { homeGamerIds: ['ann'], awayGamerIds: ['bob'] } as CurrentGame
afterEach(cleanup)
describe('live availability', () => {
  it('only offers availability for gamers outside the current lineup', async () => {
    const toggle = vi.fn(async () => {})
    render(<LiveAvailability gamers={gamers} game={game} busy={false} toggle={toggle} />)
    expect(screen.queryByRole('switch', {name:'Ann availability'})).toBeNull()
    expect(screen.queryByRole('switch', {name:'Bob availability'})).toBeNull()
    const cara = screen.getByRole('switch', {name:'Cara availability'})
    const dan = screen.getByRole('switch', {name:'Dan availability'})
    expect(cara.getAttribute('aria-checked')).toBe('true')
    expect(dan.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(cara)
    await waitFor(() => expect(toggle).toHaveBeenCalledWith(gamers[2]))
    await waitFor(() => expect((dan as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(dan)
    await waitFor(() => expect(toggle).toHaveBeenCalledWith(gamers[3]))
  })
  it('disables changes during another save', () => {
    const toggle = vi.fn(async () => {})
    render(<LiveAvailability gamers={gamers} game={game} busy={true} toggle={toggle} />)
    fireEvent.click(screen.getByRole('switch', {name:'Cara availability'}))
    expect(toggle).not.toHaveBeenCalled()
  })
})
