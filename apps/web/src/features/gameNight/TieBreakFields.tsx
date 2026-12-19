import type { TieBreak } from '@fc26/shared'

export function TieBreakFields({ value, onChange, disabled = false }: {
  value: TieBreak | undefined
  onChange: (value: TieBreak | undefined) => void
  disabled?: boolean
}) {
  return <fieldset disabled={disabled} style={{ display: 'grid', gap: 8, margin: '8px 0', padding: 8 }}>
    <legend>Tie-break</legend>
    <label>Resolution <select aria-label="Tie-break method" value={value?.method ?? ''} onChange={e => {
      const method = e.target.value as TieBreak['method'] | ''
      onChange(method ? { method, winner: value?.winner ?? 'home' } : undefined)
    }}>
      <option value="">Draw — no tie-break</option>
      <option value="golden_goal">Golden goal</option>
      <option value="silver_goal">Silver goal</option>
      <option value="penalties">Penalties</option>
    </select></label>
    {value && <label>Winner <select aria-label="Tie-break winner" value={value.winner} onChange={e => onChange({ ...value, winner: e.target.value as TieBreak['winner'], homePenalties: undefined, awayPenalties: undefined })}>
      <option value="home">Home</option><option value="away">Away</option>
    </select></label>}
    {value?.method === 'penalties' && <div style={{ display: 'flex', gap: 8 }}>
      {(['homePenalties', 'awayPenalties'] as const).map((key, i) => <label key={key} style={{ flex: 1, minWidth: 0 }}>{i ? 'Away' : 'Home'} penalties (optional)
        <input style={{ width: '100%' }} type="number" min={0} max={999} step={1} inputMode="numeric" value={value[key] ?? ''} onChange={e => onChange({ ...value, [key]: e.target.value === '' ? undefined : Number(e.target.value) })}/>
      </label>)}
    </div>}
  </fieldset>
}

export function tieBreakReady(value: TieBreak | undefined): boolean {
  if (!value) return true
  const h = value.homePenalties, a = value.awayPenalties
  if (h === undefined && a === undefined) return true
  return value.method === 'penalties' && h !== undefined && a !== undefined &&
    Number.isInteger(h) && Number.isInteger(a) && h >= 0 && a >= 0 && h <= 999 && a <= 999 &&
    h !== a && (h > a ? 'home' : 'away') === value.winner
}

export function tieBreakLabel(value: TieBreak): string {
  const method = { golden_goal: 'golden goal', silver_goal: 'silver goal', penalties: 'penalties' }[value.method]
  return (value.winner === 'home' ? 'Home' : 'Away') + ' wins on ' + method +
    (value.homePenalties !== undefined && value.awayPenalties !== undefined ? ' (' + value.homePenalties + '–' + value.awayPenalties + ')' : '')
}
