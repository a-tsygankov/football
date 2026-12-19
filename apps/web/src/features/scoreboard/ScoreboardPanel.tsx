import { useMemo, useState } from 'react'
import {
  GamerTeamKey,
  type MatchHistoryResponse,
  type MatchHistoryScope,
  type RoomScoreboardResponse,
} from '@fc26/shared'
import { GamerIdentity } from '../../components/GamerPanel.jsx'
import { GamerTeamIdentity } from '../../components/GamerTeamPanel.jsx'
import { InlineNotice } from '../../components/InlineNotice.jsx'
import { Panel } from '../../components/Panel.jsx'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  formatPercent,
  formatSignedNumber,
  sortGamerScoreboardRows,
  sortTeamScoreboardRows,
} from '../../utils/scoreboard.js'
import { MatchHistoryList } from './MatchHistoryList.jsx'

/**
 * The same figures as the one-line summary, as a labelled grid. Hidden unless
 * a host stylesheet (the Clubhouse preview) opts in and hides the line instead.
 */
function ScoreStats({ row }: {
  row: { stats: { wins: number; draws: number; losses: number; gamesPlayed: number }; winRate: number; goalDiff: number }
}) {
  const items = [
    ['W-D-L', row.stats.wins + '-' + row.stats.draws + '-' + row.stats.losses],
    ['Games', String(row.stats.gamesPlayed)],
    ['Win rate', formatPercent(row.winRate)],
    ['Goal diff', formatSignedNumber(row.goalDiff)],
  ] as const
  return (
    <dl className="score-stats" style={{ display: 'none' }}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ScoreboardPanel({
  scoreboard,
  onLoadMatchHistory,
  onVoidGame,
}: {
  scoreboard: RoomScoreboardResponse | null
  onLoadMatchHistory: (scope: MatchHistoryScope) => Promise<MatchHistoryResponse>
  /** Admin "delete game" callback. Pass undefined to hide the delete UI. */
  onVoidGame?: (gameNightId: string, gameId: string) => Promise<void>
}) {
  const [scoreboardView, setScoreboardView] = useState<'gamers' | 'teams' | 'all'>(
    'gamers',
  )
  const [includeTeamGamesInGamerBoard, setIncludeTeamGamesInGamerBoard] = useState(true)
  // Which row is expanded into a match-history drill-down. Tracked per view so
  // switching between Gamers/Teams collapses any open panel naturally.
  const [expandedGamerId, setExpandedGamerId] = useState<string | null>(null)
  const [expandedTeamKey, setExpandedTeamKey] = useState<string | null>(null)

  const selectedGamerRows = includeTeamGamesInGamerBoard
    ? (scoreboard?.gamerRows ?? [])
    : (scoreboard?.gamerRowsWithoutTeamGames ?? [])
  const sortedGamerRows = useMemo(
    () => sortGamerScoreboardRows(selectedGamerRows),
    [selectedGamerRows],
  )
  const sortedGamerTeamRows = useMemo(
    () => sortTeamScoreboardRows(scoreboard?.gamerTeamRows ?? []),
    [scoreboard?.gamerTeamRows],
  )

  return (
    <section id="fc26-scoreboard-section" style={{ marginTop: 18 }}>
      <Panel
        title="Scoreboard"
        subtitle="Best gamers and gamer teams. Pair standings only count results earned together."
      >
        <Tabs
          value={scoreboardView}
          onValueChange={(next) => setScoreboardView(next as 'gamers' | 'teams' | 'all')}
        >
          <TabsList>
            <TabsTrigger value="gamers">Gamers</TabsTrigger>
            <TabsTrigger value="teams">Gamer teams</TabsTrigger>
            <TabsTrigger value="all">All games</TabsTrigger>
          </TabsList>

          <TabsContent value="gamers">
            <div className="mb-3.5 flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Counting</span>
              <Button
                variant="secondary"
                size="sm"
                aria-pressed={includeTeamGamesInGamerBoard}
                onClick={() => setIncludeTeamGamesInGamerBoard((prev) => !prev)}
              >
                {includeTeamGamesInGamerBoard ? 'solo + team games' : 'solo games only'}
              </Button>
            </div>
            <p style={{ margin: '0 0 14px', fontSize: 13, opacity: 0.72 }}>
              {includeTeamGamesInGamerBoard
                ? 'Individual standings include both solo and team games.'
                : 'Individual standings count only 1 vs 1 results.'}
            </p>
            {sortedGamerRows.length === 0 ? (
              <InlineNotice
                tone="info"
                message={
                  includeTeamGamesInGamerBoard
                    ? 'Record the first finished game to populate the gamer scoreboard.'
                    : 'No solo-only results yet. Finish a 1 vs 1 game to populate this board.'
                }
              />
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {sortedGamerRows.map((row, index) => {
                  const expanded = expandedGamerId === row.gamer.id
                  return (
                    <article
                      key={row.gamer.id}
                      style={{
                        borderRadius: 18,
                        padding: 14,
                        background: '#ffffff',
                        border: `1px solid ${expanded ? '#86efac' : '#d1fae5'}`,
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() =>
                          setExpandedGamerId(expanded ? null : row.gamer.id)
                        }
                        style={{
                          all: 'unset',
                          cursor: 'pointer',
                          display: 'grid',
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                          }}
                        >
                          <GamerIdentity
                            gamer={row.gamer}
                            size={46}
                            subtitle={`#${index + 1}`}
                            nameStyle={{ fontSize: 18 }}
                          />
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: 12, opacity: 0.62 }}>Points</div>
                            <strong style={{ fontSize: 18 }}>{row.points}</strong>
                          </div>
                        </div>
                        <ScoreStats row={row} />
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }} aria-label="Recent form, newest first">
                          <span style={{ fontSize: 12, marginRight: 4 }}>Last 5</span>
                          {Array.from({ length: 5 }, (_, i) => {
                            const result = row.recentForm?.[i]
                            return <span key={i} title={result === 'W' ? 'Win' : result === 'D' ? 'Draw' : result === 'L' ? 'Loss' : 'No match'} style={{
                              display: 'inline-grid', placeItems: 'center', width: 23, height: 23, borderRadius: 5, fontSize: 12, fontWeight: 700,
                              color: result ? '#fff' : '#64748b', background: result === 'W' ? '#166534' : result === 'L' ? '#b91c1c' : result === 'D' ? '#64748b' : '#e2e8f0',
                            }}>{result ?? '–'}</span>
                          })}
                        </div>
                        <div className="score-line" style={{ fontSize: 14, opacity: 0.76 }}>
                          {row.points} pts • {row.stats.wins}-{row.stats.draws}-{row.stats.losses} •{' '}
                          {row.stats.gamesPlayed} games • Win rate {formatPercent(row.winRate)} • GD{' '}
                          {formatSignedNumber(row.goalDiff)}
                        </div>
                        <div style={{ fontSize: 12, color: '#15803d', fontWeight: 600 }}>
                          {expanded ? 'Hide recent matches ▲' : 'Show recent matches ▼'}
                        </div>
                      </button>
                      {expanded ? (
                        <MatchHistoryList
                          scope={{ type: 'gamer', gamerId: row.gamer.id }}
                          onLoad={onLoadMatchHistory}
                          onVoidGame={onVoidGame}
                        />
                      ) : null}
                    </article>
                  )
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="all">
          <div style={{ display: 'grid', gap: 8 }}>
            <p style={{ margin: '0 0 6px', fontSize: 13, opacity: 0.72 }}>
              Most recent games across the room (up to 20).
            </p>
            <MatchHistoryList
              scope={{ type: 'all' }}
              onLoad={onLoadMatchHistory}
              onVoidGame={onVoidGame}
            />
          </div>
          </TabsContent>

          <TabsContent value="teams">
            {sortedGamerTeamRows.length === 0 ? (
          <InlineNotice
            tone="info"
            message="No two-gamer team results yet. Team standings appear once pairs finish games together."
          />
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {sortedGamerTeamRows.map((row, index) => {
              const expanded = expandedTeamKey === row.gamerTeamKey
              return (
                <article
                  key={row.gamerTeamKey}
                  style={{
                    borderRadius: 18,
                    padding: 14,
                    background: '#ffffff',
                    border: `1px solid ${expanded ? '#86efac' : '#d1fae5'}`,
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() =>
                      setExpandedTeamKey(expanded ? null : row.gamerTeamKey)
                    }
                    style={{ all: 'unset', cursor: 'pointer', display: 'grid', gap: 8 }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <GamerTeamIdentity
                        members={row.members}
                        size={48}
                        subtitle={`#${index + 1}`}
                        nameStyle={{ fontSize: 18 }}
                      />
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 12, opacity: 0.62 }}>Points</div>
                        <strong style={{ fontSize: 18 }}>{row.points}</strong>
                      </div>
                    </div>
                    <ScoreStats row={row} />
                    <div className="score-line" style={{ fontSize: 14, opacity: 0.76 }}>
                      {row.stats.wins}-{row.stats.draws}-{row.stats.losses} • {row.stats.gamesPlayed}{' '}
                      games • Win rate {formatPercent(row.winRate)} • GD {formatSignedNumber(row.goalDiff)}
                    </div>
                    <div style={{ fontSize: 12, color: '#15803d', fontWeight: 600 }}>
                      {expanded ? 'Hide recent matches ▲' : 'Show recent matches ▼'}
                    </div>
                  </button>
                  {expanded ? (
                    <MatchHistoryList
                      scope={{
                        type: 'gamerTeam',
                        gamerTeamKey: GamerTeamKey(row.gamerTeamKey),
                      }}
                      onLoad={onLoadMatchHistory}
                      onVoidGame={onVoidGame}
                    />
                  ) : null}
                </article>
              )
            })}
          </div>
            )}
          </TabsContent>
        </Tabs>
      </Panel>
    </section>
  )
}
