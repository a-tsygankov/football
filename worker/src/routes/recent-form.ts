import type { GameRecordedEvent } from '@fc26/shared'

export type FormResult = 'W' | 'D' | 'L'
export function recentForm(events: ReadonlyArray<{ payload: GameRecordedEvent }>, soloOnly = false): Map<string, FormResult[]> {
  const result = new Map<string, FormResult[]>()
  const sorted = [...events].sort((a,b) => b.payload.occurredAt - a.payload.occurredAt)
  for (const { payload } of sorted) {
    if (soloOnly && (payload.home.gamerIds.length !== 1 || payload.away.gamerIds.length !== 1)) continue
    for (const side of ['home','away'] as const) {
      for (const id of payload[side].gamerIds) {
        const form = result.get(id) ?? []
        if (form.length >= 5) continue
        form.push(payload.result === 'draw' ? 'D' : payload.result === side ? 'W' : 'L')
        result.set(id, form)
      }
    }
  }
  return result
}
