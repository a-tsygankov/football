import type { TieBreak } from '@fc26/shared'
import { useEffect, useState } from 'react'
import {
  type AnalysePhotoResponse,
  type Club,
  CLUB_NAME_ALIASES,
} from '@fc26/shared'
import { Field } from '../../components/Field.jsx'
import { inputStyle, secondaryButtonStyle } from '../../styles/controls.js'
import { PhotoResultPreview } from './PhotoResultPreview.jsx'

interface TeamContext {
  name: string
  aliases: string[]
}

function buildTeamContext(club: Club | null): TeamContext | null {
  if (!club) return null
  const aliases: string[] = []
  // Check if this club's name appears as an alias value (i.e. it was
  // canonicalised from an EA fake name). If so, include the original EA
  // name as an alias so the AI can match either form.
  for (const [eaName, alias] of Object.entries(CLUB_NAME_ALIASES)) {
    if (alias.name === club.name) {
      aliases.push(eaName)
    }
  }
  // Also add the short name if it differs from the full name
  if (club.shortName && club.shortName !== club.name) {
    aliases.push(club.shortName)
  }
  return { name: club.name, aliases }
}

function namesMatch(recognised: string, candidate: string): boolean {
  const r = recognised.trim().toLowerCase()
  const c = candidate.trim().toLowerCase()
  if (!r || !c) return false
  if (r === c) return true
  // Generous substring match so "Real Madrid" hits "Real Madrid CF" and vice
  // versa. ≥3 chars guards against 2-letter accidental hits inside long names.
  if (r.length >= 3 && c.includes(r)) return true
  if (c.length >= 3 && r.includes(c)) return true
  return false
}

/**
 * True when the OCR-recognised name lines up with the club picked before the
 * game (or there's nothing to compare). False means the photo disagrees with
 * the selection — the caller should use the recognised name and drop the
 * pre-selected clubId on the recorded event.
 */
function recognisedMatchesSelected(recognised: string | null, club: Club | null): boolean {
  if (!recognised || !club) return true
  if (namesMatch(recognised, club.name)) return true
  if (club.shortName && namesMatch(recognised, club.shortName)) return true
  for (const [eaName, alias] of Object.entries(CLUB_NAME_ALIASES)) {
    if (alias.name !== club.name) continue
    if (namesMatch(recognised, eaName)) return true
    if (namesMatch(recognised, alias.shortName)) return true
  }
  return false
}

export function TvPhotoCapture({
  homeClub,
  awayClub,
  onAnalysePhoto,
  onAcceptResult,
  onInterruptGame,
  onOpen,
}: {
  homeClub: Club | null
  awayClub: Club | null
  onAnalysePhoto: (
    image: string,
    homeTeam?: TeamContext | null,
    awayTeam?: TeamContext | null,
  ) => Promise<AnalysePhotoResponse>
  onAcceptResult: (
    result: 'home' | 'away' | 'draw',
    homeScore: number,
    awayScore: number,
    model?: string,
    homeClubName?: string | null,
    awayClubName?: string | null,
    /**
     * Override clubId for the recorded event. `null` clears the side (used
     * when the recognised name disagrees with the selected club); `undefined`
     * leaves the active game's selection in place.
     */
    homeClubIdOverride?: number | null,
    awayClubIdOverride?: number | null,
    tieBreak?: TieBreak,
  ) => void
  onInterruptGame: () => void
  /** Fired when the capture opens, before a photo is taken. */
  onOpen?: () => void
}) {
  const [scorePhoto, setScorePhoto] = useState<File | null>(null)
  const [scorePhotoUrl, setScorePhotoUrl] = useState<string | null>(null)
  const [analysisResult, setAnalysisResult] = useState<AnalysePhotoResponse | null>(null)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  // Estimated analysis progress (null = not running). Gemini doesn't stream
  // progress, so this is a smooth asymptote toward 90% that jumps to 100%
  // once the response actually arrives — good enough to communicate "working".
  const [progress, setProgress] = useState<number | null>(null)

  useEffect(() => {
    if (!scorePhoto) {
      setScorePhotoUrl(null)
      return
    }
    const nextUrl = URL.createObjectURL(scorePhoto)
    setScorePhotoUrl(nextUrl)
    return () => {
      URL.revokeObjectURL(nextUrl)
    }
  }, [scorePhoto])

  // Drive the fake progress: tick toward 90% while we're waiting. Once the
  // response arrives `runAnalysis` jumps to 100% and a delayed reset clears
  // the bar.
  useEffect(() => {
    if (progress === null || progress >= 90) return
    const id = setInterval(() => {
      setProgress((p) => {
        if (p === null || p >= 90) return p
        return Math.min(90, p + Math.max(1.5, (90 - p) * 0.08))
      })
    }, 200)
    return () => clearInterval(id)
  }, [progress])

  async function runAnalysis(file: File): Promise<void> {
    setAnalysisError(null)
    setAnalysisResult(null)
    setProgress(5)
    try {
      const { scaleImageForAnalysis } = await import('../../lib/image.js')
      const base64 = await scaleImageForAnalysis(file)
      const homeTeam = buildTeamContext(homeClub)
      const awayTeam = buildTeamContext(awayClub)
      const result = await onAnalysePhoto(base64, homeTeam, awayTeam)
      setAnalysisResult(result)
      setProgress(100)
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : String(err))
    } finally {
      // Brief pause at 100% before clearing so the user sees the bar finish.
      setTimeout(() => setProgress(null), 400)
    }
  }

  function handleSelectFile(file: File | null): void {
    setAnalysisResult(null)
    setAnalysisError(null)
    setScorePhoto(file)
    if (file) void runAnalysis(file)
  }

  function handleAccept(): void {
    if (!analysisResult || analysisResult.error) return
    const { homeScore, awayScore } = analysisResult

    if (homeScore == null || awayScore == null) return

    let result: 'home' | 'away' | 'draw'
    if (analysisResult.result) {
      result = analysisResult.result
    } else {
      if (homeScore > awayScore) result = 'home'
      else if (awayScore > homeScore) result = 'away'
      else result = 'draw'
    }

    // If the photo's recognised team name disagrees with the club picked
    // before the game (case-insensitive, full / short / EA-alias aware), clear
    // that side's clubId on the recorded event so the recognised name becomes
    // the only label. Sides where recognition matches (or wasn't attempted)
    // keep their selected club.
    const homeMatches = recognisedMatchesSelected(analysisResult.homeTeam, homeClub)
    const awayMatches = recognisedMatchesSelected(analysisResult.awayTeam, awayClub)
    const homeClubIdOverride = homeMatches ? undefined : null
    const awayClubIdOverride = awayMatches ? undefined : null

    onAcceptResult(
      result,
      homeScore,
      awayScore,
      analysisResult.model,
      analysisResult.homeTeam,
      analysisResult.awayTeam,
      homeClubIdOverride,
      awayClubIdOverride,
      analysisResult.tieBreak,
    )
    resetState()
  }

  function handleInterrupt(): void {
    onInterruptGame()
    resetState()
  }

  function handleClosePreview(): void {
    setAnalysisResult(null)
  }

  function resetState(): void {
    setScorePhoto(null)
    setAnalysisResult(null)
    setAnalysisError(null)
    setProgress(null)
  }

  const analysing = progress !== null && progress < 100
  const progressValue = progress ?? 0

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <Field label="TV photo">
        <div style={{ display: 'grid', gap: 10 }}>
          <input
            type="file"
            accept="image/*"
            // Hint to mobile browsers that this input wants the rear camera.
            // Without `capture`, Android Chrome / WebView typically opens the
            // gallery first instead of the camera, so users couldn't actually
            // take a TV photo. iOS already offered a "Take Photo" sheet, but
            // `capture="environment"` makes both platforms go straight to the
            // camera which is the common case for snapping a TV score.
            capture="environment"
            // Opening the camera means a result is imminent — close the
            // betting book before the score can be seen. The lock route is
            // idempotent, so firing on every open is safe.
            onClick={() => onOpen?.()}
            onChange={(event) => {
              handleSelectFile(event.target.files?.[0] ?? null)
            }}
            style={inputStyle}
          />
          {scorePhotoUrl ? (
            <div style={{ display: 'grid', gap: 8 }}>
              <img
                src={scorePhotoUrl}
                alt="Captured TV score"
                style={{
                  width: '100%',
                  maxHeight: 220,
                  objectFit: 'cover',
                  borderRadius: 16,
                  border: '1px solid #d1fae5',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 13, opacity: 0.72 }}>
                  {scorePhoto?.name ?? 'TV photo ready'}
                </span>
                <button
                  type="button"
                  onClick={resetState}
                  style={secondaryButtonStyle}
                >
                  Remove photo
                </button>
              </div>
              {progress !== null ? (
                <div
                  role="progressbar"
                  aria-label="Analysing photo"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progressValue)}
                  style={{
                    height: 8,
                    borderRadius: 999,
                    background: '#e2e8f0',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.round(progressValue)}%`,
                      background: '#15803d',
                      transition: 'width 200ms ease',
                    }}
                  />
                </div>
              ) : null}
              {analysing ? (
                <span style={{ fontSize: 12, opacity: 0.7 }}>
                  Analysing photo… {Math.round(progressValue)}%
                </span>
              ) : null}
            </div>
          ) : (
            <span style={{ fontSize: 13, opacity: 0.72 }}>
              Optional. Pick a TV photo and analysis starts automatically.
            </span>
          )}
        </div>
      </Field>

      {analysisError ? (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 14,
            background: '#fffbeb',
            border: '1px solid #fcd34d',
            fontSize: 13,
            color: '#92400e',
          }}
        >
          Photo analysis failed: {analysisError}
        </div>
      ) : null}

      {analysisResult ? (
        <PhotoResultPreview
          result={analysisResult}
          homeClub={homeClub}
          awayClub={awayClub}
          onAccept={handleAccept}
          onInterrupt={handleInterrupt}
          onClose={handleClosePreview}
        />
      ) : null}
    </div>
  )
}
