import { useState, useEffect, useRef, useCallback } from 'react'
import { Copy, Check, ExternalLink, Play, Square, Radio, RefreshCw } from 'lucide-react'
import api from '../../api/client'

/* ============================================================
   JUxKRAFTON (template_id 11) auxiliary overlay controls:
   Zone Shrink (config on the MAIN Live Status overlay),
   Elimination Pop-up and Win Prediction (own OBS sources).

   `teams` is passed down from SessionControlPage's own team
   state â€” this component only reads it. It owns only the
   win_prediction / elim_popup / zone_shrink CONFIG, pushed through
   the same generic team-data PATCH endpoint.

   `visible` is deliberately NOT kept in config state: Start/Close
   owns it (via /visibility), so config pushes never carry a stale
   copy that could flip a live overlay off.
   ============================================================ */

interface Team {
  team: string
  logo?: string
  alive: number
  elims: number
}

interface WinPrediction {
  mode: 'auto' | 'manual'
  manual_team_ids: string[]
  kill_weight: number
}

interface ElimPopup {
  manual_trigger: { team_id: string; nonce: number } | null
}

interface ZoneShrink {
  enabled: boolean
  team_ids: string[]
}

const DEFAULT_WIN_PREDICTION: WinPrediction = { mode: 'auto', manual_team_ids: [], kill_weight: 0 }
const DEFAULT_ELIM_POPUP: ElimPopup = { manual_trigger: null }
const DEFAULT_ZONE_SHRINK: ZoneShrink = { enabled: false, team_ids: [] }

function SyncIndicator({ status, onRetry }: { status: 'idle' | 'pending' | 'synced' | 'error'; onRetry: () => void }) {
  if (status === 'idle') return null
  if (status === 'error') {
    return (
      <button onClick={onRetry} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: '#EF4444', background: 'none', border: 'none', cursor: 'pointer' }}>
        <RefreshCw size={11} /> Sync failed â€” Retry
      </button>
    )
  }
  const cfg = { pending: { text: 'Syncing...', color: '#F59E0B' }, synced: { text: 'Synced', color: '#22C55E' } }[status]
  return <span style={{ fontSize: '0.75rem', color: cfg.color, fontWeight: 600 }}>{cfg.text}</span>
}

function OverlayUrlRow({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: '0.75rem' }}>
      <div style={{ flex: 1, minWidth: 180, background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {url}
      </div>
      <button onClick={copy} className="btn btn-outline btn-sm" style={{ flexShrink: 0, gap: 6 }}>
        {copied ? <><Check size={12} /> Copied!</> : <><Copy size={12} /> Copy</>}
      </button>
      <a href={url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
        <ExternalLink size={13} />
      </a>
    </div>
  )
}

export default function JuxKraftonAuxOverlaysPanel({ sessionId, overlayBaseUrl, teams }: {
  sessionId: string
  overlayBaseUrl: string   // session.overlay_url, e.g. https://api.pulsecast.in/overlay/<id>
  teams: Team[]
}) {
  const [winPrediction, setWinPrediction] = useState<WinPrediction>(DEFAULT_WIN_PREDICTION)
  const [elimPopup, setElimPopup] = useState<ElimPopup>(DEFAULT_ELIM_POPUP)
  const [zoneShrink, setZoneShrink] = useState<ZoneShrink>(DEFAULT_ZONE_SHRINK)
  const [wpLive, setWpLive] = useState(false)
  const [epLive, setEpLive] = useState(false)
  const [wpToggling, setWpToggling] = useState(false)
  const [epToggling, setEpToggling] = useState(false)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'pending' | 'synced' | 'error'>('idle')
  const [manualElimTeamId, setManualElimTeamId] = useState('')

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isFirstLoad = useRef(true)
  const skipNextPush = useRef(false)

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/sessions/${sessionId}`)
        const td = res.data?.team_data
        let hydrated = false
        if (td?.win_prediction) {
          const { visible, ...cfg } = td.win_prediction
          setWinPrediction({ ...DEFAULT_WIN_PREDICTION, ...cfg })
          setWpLive(!!visible)
          hydrated = true
        }
        if (td?.elim_popup) {
          const { visible, ...cfg } = td.elim_popup
          setElimPopup({ ...DEFAULT_ELIM_POPUP, ...cfg })
          setEpLive(!!visible)
          hydrated = true
        }
        if (td?.zone_shrink) {
          setZoneShrink({ ...DEFAULT_ZONE_SHRINK, ...td.zone_shrink })
          hydrated = true
        }
        // Loading saved config must not echo straight back to the server.
        if (hydrated) skipNextPush.current = true
      } catch (err) {
        console.error(err)
      }
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  // Config-only push â€” rides the SAME generic team-data endpoint SessionControlPage
  // already uses. Never touches teams[] or the visible flags.
  const pushConfig = useCallback(async (nextWp: WinPrediction, nextEp: ElimPopup, nextZone: ZoneShrink) => {
    setSyncStatus('pending')
    try {
      await api.patch(`/sessions/${sessionId}/team-data`, {
        team_data: { win_prediction: nextWp, elim_popup: nextEp, zone_shrink: nextZone },
      })
      setSyncStatus('synced')
    } catch (err) {
      console.error(err)
      setSyncStatus('error')
    }
  }, [sessionId])

  useEffect(() => {
    if (isFirstLoad.current) { isFirstLoad.current = false; return }
    if (skipNextPush.current) { skipNextPush.current = false; return }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => pushConfig(winPrediction, elimPopup, zoneShrink), 400)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winPrediction, elimPopup, zoneShrink])

  const toggleWinPrediction = async () => {
    if (wpToggling) return
    const next = !wpLive
    setWpToggling(true)
    try {
      await api.post(`/sessions/${sessionId}/visibility`, { visible: next, overlay: 'win_prediction' })
      setWpLive(next)
    } catch (err) {
      console.error(err)
      alert(`Failed to ${next ? 'start' : 'close'} Win Prediction.`)
    } finally {
      setWpToggling(false)
    }
  }

  const toggleElimPopup = async () => {
    if (epToggling) return
    const next = !epLive
    setEpToggling(true)
    try {
      await api.post(`/sessions/${sessionId}/visibility`, { visible: next, overlay: 'elim_popup' })
      setEpLive(next)
    } catch (err) {
      console.error(err)
      alert(`Failed to ${next ? 'start' : 'close'} the Elimination Pop-up.`)
    } finally {
      setEpToggling(false)
    }
  }

  const fireManualElimination = () => {
    if (!manualElimTeamId) return
    setElimPopup({ manual_trigger: { team_id: manualElimTeamId, nonce: Date.now() } })
  }

  const toggleManualWinTeam = (teamName: string) => {
    setWinPrediction(prev => {
      const current = prev.manual_team_ids
      const next = current.includes(teamName)
        ? current.filter(t => t !== teamName)
        : current.length < 4 ? [...current, teamName] : current
      return { ...prev, manual_team_ids: next }
    })
  }

  // â”€â”€ Zone Shrink â”€â”€
  const toggleZoneEnabled = () => setZoneShrink(prev => ({ ...prev, enabled: !prev.enabled }))

  const toggleZoneTeam = (teamName: string) => {
    setZoneShrink(prev => ({
      ...prev,
      team_ids: prev.team_ids.includes(teamName)
        ? prev.team_ids.filter(t => t !== teamName)
        : [...prev.team_ids, teamName],
    }))
  }

  const selectAllAliveInZone = () =>
    setZoneShrink(prev => ({ ...prev, team_ids: teams.filter(t => t.alive > 0).map(t => t.team) }))

  const clearZoneTeams = () => setZoneShrink(prev => ({ ...prev, team_ids: [] }))

  const winPredictionUrl = `${overlayBaseUrl}/win-prediction`
  const elimPopupUrl = `${overlayBaseUrl}/elim-popup`

  const pill = (live: boolean) => ({
    display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.68rem', fontWeight: 800,
    letterSpacing: '0.1em', textTransform: 'uppercase' as const, color: live ? '#22C55E' : 'var(--text-muted)',
    background: live ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.04)',
    border: `1px solid ${live ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`, borderRadius: '999px', padding: '4px 10px',
  })

  const startCloseBtn = (live: boolean) => ({
    display: 'inline-flex', alignItems: 'center', gap: 6,
    background: live ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.15)',
    border: `1px solid ${live ? 'rgba(239,68,68,0.35)' : 'rgba(34,197,94,0.4)'}`,
    color: live ? '#EF4444' : '#22C55E', fontWeight: 700, padding: '0.45rem 1rem',
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          Auxiliary Overlays
        </span>
        <SyncIndicator status={syncStatus} onRetry={() => pushConfig(winPrediction, elimPopup, zoneShrink)} />
      </div>

      {/* â”€â”€ Zone Shrink (drives the MAIN Live Status overlay) â”€â”€â”€â”€â”€ */}
      <div className="glass-card" style={{ padding: '1.25rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
          <input type="checkbox" checked={zoneShrink.enabled} onChange={toggleZoneEnabled} />
          <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Zone Shrink</span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {zoneShrink.enabled
              ? `On â€” ${zoneShrink.team_ids.length} team${zoneShrink.team_ids.length === 1 ? '' : 's'} highlighted on Live Status`
              : 'Off â€” no highlight on stream'}
          </span>
        </label>

        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0.75rem 0 0.6rem' }}>
          Tap a team to mark it as inside the zone. Marked teams get the blue gradient on the Live Status overlay while Zone Shrink is on.
          Switching it on also plays the ZONE pop-up once.
        </p>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          {teams.map(t => {
            const inZone = zoneShrink.team_ids.includes(t.team)
            return (
              <button
                key={t.team}
                onClick={() => toggleZoneTeam(t.team)}
                className="btn btn-sm"
                style={{
                  background: inZone ? 'linear-gradient(90deg, #3F55D4, #8D9BE8)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${inZone ? 'rgba(111,127,226,0.8)' : 'rgba(255,255,255,0.08)'}`,
                  color: inZone ? '#fff' : 'var(--text-muted)',
                  fontWeight: inZone ? 700 : 500,
                  opacity: t.alive === 0 ? 0.5 : 1,
                }}
                title={t.alive === 0 ? 'Eliminated' : `${t.alive} alive`}
              >
                {t.team}
              </button>
            )
          })}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={selectAllAliveInZone} className="btn btn-outline btn-sm">Mark all alive</button>
          <button onClick={clearZoneTeams} className="btn btn-ghost btn-sm" disabled={zoneShrink.team_ids.length === 0}>Clear</button>
        </div>
      </div>

      {/* â”€â”€ Elimination Pop-up â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="glass-card" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Elimination Pop-up</span>
            <span style={pill(epLive)}>
              <Radio size={10} /> {epLive ? 'Live on OBS' : 'Closed'}
            </span>
          </div>
          <button onClick={toggleElimPopup} disabled={epToggling} className="btn btn-sm" style={startCloseBtn(epLive)}>
            {epLive ? <Square size={12} /> : <Play size={12} />}
            {epToggling ? 'Please wait...' : epLive ? 'Close' : 'Start'}
          </button>
        </div>

        <OverlayUrlRow url={elimPopupUrl} />

        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0.9rem 0 0.6rem' }}>
          Auto-fires when a team's Alive count hits 0 in the Teams list below â€” but only while this section is Live.
          If automation misses it, trigger manually here (uses that team's current name, logo and kill count):
        </p>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <select className="input" value={manualElimTeamId} onChange={e => setManualElimTeamId(e.target.value)} style={{ flex: 1, fontSize: '0.85rem' }}>
            <option value="">Select a teamâ€¦</option>
            {teams.map(t => <option key={t.team} value={t.team}>{t.team} ({t.elims} kills)</option>)}
          </select>
          <button onClick={fireManualElimination} disabled={!manualElimTeamId || !epLive} className="btn btn-sm" style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.4)', color: '#F59E0B', fontWeight: 700, padding: '0.5rem 1rem' }} title={!epLive ? 'Start this section first' : ''}>
            Trigger Pop-up
          </button>
        </div>
      </div>

      {/* â”€â”€ Win Prediction â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="glass-card" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Winning Prediction</span>
            <span style={pill(wpLive)}>
              <Radio size={10} /> {wpLive ? 'Live on OBS' : 'Closed'}
            </span>
          </div>
          <button onClick={toggleWinPrediction} disabled={wpToggling} className="btn btn-sm" style={startCloseBtn(wpLive)}>
            {wpLive ? <Square size={12} /> : <Play size={12} />}
            {wpToggling ? 'Please wait...' : wpLive ? 'Close' : 'Start'}
          </button>
        </div>

        <OverlayUrlRow url={winPredictionUrl} />

        <div style={{ display: 'flex', gap: '0.5rem', margin: '0.9rem 0 0.75rem' }}>
          {(['auto', 'manual'] as const).map(m => (
            <button key={m} onClick={() => setWinPrediction(prev => ({ ...prev, mode: m }))} className="btn btn-sm" style={{
              background: winPrediction.mode === m ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${winPrediction.mode === m ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
              color: winPrediction.mode === m ? '#8B5CF6' : 'var(--text-muted)', textTransform: 'capitalize',
            }}>
              {m === 'auto' ? 'Auto (top 4 alive)' : 'Manual pick'}
            </button>
          ))}
        </div>

        {winPrediction.mode === 'manual' && (
          <div style={{ marginBottom: '0.75rem' }}>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              Pick up to 4 teams to feature ({winPrediction.manual_team_ids.length}/4 selected):
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {teams.map(t => {
                const selected = winPrediction.manual_team_ids.includes(t.team)
                return (
                  <button key={t.team} onClick={() => toggleManualWinTeam(t.team)} className="btn btn-sm" style={{
                    background: selected ? 'rgba(255,242,0,0.12)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${selected ? 'rgba(255,242,0,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: selected ? '#FFF200' : 'var(--text-muted)',
                  }}>
                    {t.team}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          Win % is proportional to each featured team's Alive count (from the Teams list below). Only updates on-stream while this section is Live.
        </p>
      </div>
    </div>
  )
}
