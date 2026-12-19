import { tieBreakLabel } from '../gameNight/TieBreakFields.js'
import { useEffect, useState } from 'react'
import {
  type MatchHistoryEntry,
  type MatchHistoryResponse,
  type MatchHistoryScope,
  type MatchHistorySide,
  formatLocal,
} from '@fc26/shared'
import { resolveAssetUrl } from '../../lib/api.js'
import { InlineNotice } from '../../components/InlineNotice.jsx'

const RESULT_LABEL: Record<MatchHistoryEntry['result'], string> = {
  home: 'Home win',
  away: 'Away win',
  draw: 'Draw',
}

type Outcome = 'won' | 'lost' | 'draw'

// Green winner, red loser, dark slate for draws. Reused for the side block
// title and the score in the middle.
const OUTCOME_COLOR: Record<Outcome, string> = {
  won: '#15803d',
  lost: '#b91c1c',
  draw: '#475569',
}

function sideOutcome(result: MatchHistoryEntry['result'], side: MatchHistorySide): Outcome {
  if (result === 'draw') return 'draw'
  return side.won ? 'won' : 'lost'
}

function clubLogoSrc(clubId: number): string | undefined {
  return resolveAssetUrl(`pending:club:${clubId}`) ?? undefined
}

function SideBlock({
  side,
  align,
  outcome,
}: {
  side: MatchHistorySide
  align: 'left' | 'right'
  outcome: Outcome
}) {
  const names = side.gamers.length > 0
    ? side.gamers.map((gamer) => gamer.name).join(' + ')
    : side.gamerIds.join(' + ')
  // A real selected club has a positive id (and thus a logo). clubId 0 means no
  // club was picked before the game; show the recognised name if we have one,
  // otherwise render no club line at all (never "Club #0").
  const hasSelectedClub = side.clubId > 0
  const clubLabel = side.clubName ?? (hasSelectedClub ? `Club #${side.clubId}` : null)
  return (
    <div
      style={{
        display: 'grid',
        gap: 4,
        justifyItems: align === 'left' ? 'start' : 'end',
        textAlign: align,
        minWidth: 0,
      }}
    >
      <strong
        style={{
          fontSize: 14,
          color: OUTCOME_COLOR[outcome],
          overflowWrap: 'anywhere',
        }}
      >
        {names}
      </strong>
      {clubLabel ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexDirection: align === 'left' ? 'row' : 'row-reverse',
          }}
        >
          {hasSelectedClub ? (
            <img
              src={clubLogoSrc(side.clubId)}
              alt=""
              width={20}
              height={20}
              style={{ borderRadius: 4, objectFit: 'contain', background: '#f1f5f9' }}
            />
          ) : null}
          <span style={{ fontSize: 12, opacity: 0.74, overflowWrap: 'anywhere' }}>
            {clubLabel}
          </span>
        </div>
      ) : null}
    </div>
  )
}

function MatchCard({
  match,
  onVoidGame,
}: {
  match: MatchHistoryEntry
  onVoidGame?: (gameNightId: string, gameId: string) => Promise<void>
}) {
  const [deleting, setDeleting] = useState(false)
  async function handleDelete(): Promise<void> {
    if (!onVoidGame || deleting) return
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (!window.confirm('Delete this match from history? It will no longer count on the scoreboard.')) {
        return
      }
    }
    setDeleting(true)
    try {
      await onVoidGame(match.gameNightId, match.gameId)
    } catch (err) {
      // Surface the failure via alert — the row will refetch on next drill-down.
      if (typeof window !== 'undefined' && typeof window.alert === 'function') {
        window.alert(`Could not delete: ${err instanceof Error ? err.message : String(err)}`)
      }
      setDeleting(false)
    }
  }
  const homeScore = match.home.score
  const awayScore = match.away.score
  const hasScore = homeScore !== null && awayScore !== null
  const homeOutcome = sideOutcome(match.result, match.home)
  const awayOutcome = sideOutcome(match.result, match.away)
  // Centre column color: dark slate for draws, otherwise the default dark
  // navy — winners/losers are already coloured on the side blocks.
  const centreColor = match.result === 'draw' ? OUTCOME_COLOR.draw : '#0f172a'

  return (
    <article
      style={{
        borderRadius: 14,
        padding: 12,
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        display: 'grid',
        gap: 8,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: 11,
          opacity: 0.62,
        }}
      >
        <span>{formatLocal(match.occurredAt)}</span>
        <span>
          {match.format} • {match.tieBreak ? tieBreakLabel(match.tieBreak) : RESULT_LABEL[match.result]}
        </span>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <SideBlock side={match.home} align="left" outcome={homeOutcome} />
        {hasScore ? (
          <div
            style={{
              fontSize: 18,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              color: centreColor,
            }}
          >
            {homeScore} – {awayScore}
          </div>
        ) : (
          // The match was recorded without an exact score (e.g. winner-only or
          // legacy history that predates score capture). Make the gap explicit
          // instead of pretending the game hasn't been played yet ("vs").
          <div
            style={{
              fontSize: 11,
              fontStyle: 'italic',
              color: '#64748b',
              whiteSpace: 'nowrap',
              maxWidth: 96,
              textAlign: 'center',
            }}
          >
            Score not recorded
          </div>
        )}
        <SideBlock side={match.away} align="right" outcome={awayOutcome} />
      </div>
      {onVoidGame ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleDelete()}
            style={{
              border: '1px solid #fecaca',
              background: '#fef2f2',
              color: '#991b1b',
              borderRadius: 999,
              padding: '4px 10px',
              fontSize: 11,
              cursor: deleting ? 'default' : 'pointer',
              opacity: deleting ? 0.6 : 1,
            }}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      ) : null}
    </article>
  )
}

export function MatchHistoryList({
  scope,
  onLoad,
  onVoidGame,
}: {
  scope: MatchHistoryScope
  onLoad: (scope: MatchHistoryScope) => Promise<MatchHistoryResponse>
  /** Pass an admin "delete game" callback to expose the per-match delete UI. */
  onVoidGame?: (gameNightId: string, gameId: string) => Promise<void>
}) {
  const [state, setState] = useState<
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; matches: ReadonlyArray<MatchHistoryEntry> }
  >({ status: 'loading' })

  const scopeKey =
    scope.type === 'gamer'
      ? `gamer:${scope.gamerId}`
      : scope.type === 'gamerTeam'
        ? `team:${scope.gamerTeamKey}`
        : 'all'

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    onLoad(scope)
      .then((response) => {
        if (!cancelled) setState({ status: 'ready', matches: response.matches })
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            status: 'error',
            message: err instanceof Error ? err.message : String(err),
          })
        }
      })
    return () => {
      cancelled = true
    }
    // scopeKey captures the meaningful identity of `scope`; onLoad is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey])

  if (state.status === 'loading') {
    return <InlineNotice tone="info" message="Loading recent matches..." />
  }
  if (state.status === 'error') {
    return <InlineNotice tone="warn" message={`Could not load matches: ${state.message}`} />
  }
  if (state.matches.length === 0) {
    return <InlineNotice tone="info" message="No recorded matches yet." />
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {state.matches.map((match) => (
        <MatchCard
          key={match.eventId}
          match={match}
          onVoidGame={
            onVoidGame
              ? async (gameNightId, gameId) => {
                  await onVoidGame(gameNightId, gameId)
                  // Drop the row locally so the drill-down updates without
                  // a roundtrip; backend already marked the game voided.
                  setState((prev) =>
                    prev.status === 'ready'
                      ? {
                          ...prev,
                          matches: prev.matches.filter((m) => m.eventId !== match.eventId),
                        }
                      : prev,
                  )
                }
              : undefined
          }
        />
      ))}
    </div>
  )
}
