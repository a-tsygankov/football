import { useRef, useState } from 'react'
import type { Gamer, CurrentGame } from '@fc26/shared'
import * as Switch from '@radix-ui/react-switch'

export function LiveAvailability({ gamers, game, busy, toggle }: {
  gamers: ReadonlyArray<Gamer>
  game: CurrentGame
  busy: boolean
  toggle: (gamer: Gamer) => Promise<void>
}) {
  const playing = new Set([...game.homeGamerIds, ...game.awayGamerIds])
  const waiting = gamers.filter(gamer => !playing.has(gamer.id))
  const lock = useRef(false)
  const [pending, setPending] = useState<string | null>(null)
  if (!waiting.length) return null
  async function change(gamer: Gamer) {
    if (busy || lock.current) return
    lock.current = true
    setPending(gamer.id)
    try { await toggle(gamer) } finally { lock.current = false; setPending(null) }
  }
  return <section className="live-availability" aria-label="Gamer availability">
    <h3>Available for next match</h3>
    <p>Change availability while the current match continues. Current lineup and existing wagers stay unchanged.</p>
    {waiting.map(gamer => <div className="live-availability-row" key={gamer.id}>
      <strong>{gamer.name}</strong>
      <Switch.Root className="pro-toggle" checked={gamer.active} aria-label={gamer.name + ' availability'}
        disabled={busy || pending !== null} onCheckedChange={() => void change(gamer)}>
        <span className="pro-track" aria-hidden="true"><Switch.Thumb className="pro-thumb" /></span>
        {pending === gamer.id ? 'Saving…' : gamer.active ? 'Active' : 'Inactive'}
      </Switch.Root>
    </div>)}
  </section>
}
