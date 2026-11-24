import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Square, Radio, Upload, RefreshCw, ArrowLeftRight, Undo2, Skull, Scissors, Bomb, Timer as TimerIcon } from 'lucide-react'
import api from '../../api/client'

/* ============================================================
   TYPES â€” mirrors the combined shape consumed by
   render_top_scoreboard() + render_cs_round_overlay() in renderer.py

   One team_data object drives BOTH overlays. `rounds` is the single
   source of truth: round wins/method history, current round, and the
   round-strip's score are all DERIVED from it. `left_team.score` /
   `right_team.score` are a SEPARATE manually-controlled counter â€” the
   BO5 map/series score, not round wins.
   ============================================================ */

type Side = 'left' | 'right'
type RoundMethod = 'elimination' | 'defuse' | 'explosion' | 'time'
type TeamSide = 'T' | 'CT'

interface RoundResult {
  winner: Side
  side: TeamSide     // which side (T/CT) the WINNING team was playing that round
  method: RoundMethod
}

interface CsTeam {
  name: string              // short tag, e.g. "HEV"
  full_name: string         // e.g. "HEAVY" â€” used for logo placeholder initials
  flag_url: string | null
  logo_url: string | null
  side: TeamSide            // current T/CT side â€” swaps at halftime
  score: number             // MAP/SERIES score (BO5 games won), not round wins
  players_alive: boolean[]  // exactly 4 entries
}

interface CsMatchState {
  mode: 'cs_live'
  game_number: number
  bo_format: string
  tournament_stage: string
  tournament_logo_url: string | null
  max_rounds: number
  rounds_per_half: number
  overtime: boolean
  left_team: CsTeam
  right_team: CsTeam
  rounds: RoundResult[]
  top_bar_visible: boolean
  round_strip_visible: boolean
}

const emptyTeam = (name: string, full_name: string, side: TeamSide): CsTeam => ({
  name, full_name, side,
  flag_url: null, logo_url: null,
  score: 0,
  players_alive: [true, true, true, true],
})

const DEFAULT_STATE: CsMatchState = {
  mode: 'cs_live',
  game_number: 1,
  bo_format: 'BO5',
  tournament_stage: 'GROUP STAGE',
  tournament_logo_url: null,
  max_rounds: 11,
  rounds_per_half: 6,
  overtime: false,
  left_team: emptyTeam('TEAM A', 'TEAM A', 'T'),
  right_team: emptyTeam('TEAM B', 'TEAM B', 'CT'),
  rounds: [],
  top_bar_visible: false,
  round_strip_visible: false,
}

const METHOD_OPTIONS: { value: RoundMethod; label: string; icon: typeof Skull }[] = [
  { value: 'elimination', label: 'Elimination', icon: Skull },
  { value: 'defuse', label: 'Defuse', icon: Scissors },
  { value: 'explosion', label: 'Explosion', icon: Bomb },
  { value: 'time', label: 'Time out', icon: TimerIcon },
]

export default function CsLiveScoreboardControlPanel({ sessionId }: { sessionId: string }) {
  const [state, setState] = useState<CsMatchState>(DEFAULT_STATE)
  const [selectedMethod, setSelectedMethod] = useState<RoundMethod>('elimination')
  const [togglingTopBar, setTogglingTopBar] = useState(false)
  const [togglingStrip, setTogglingStrip] = useState(false)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'pending' | 'synced' | 'error'>('idle')

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isFirstLoad = useRef(true)
  const skipNextPush = useRef(false)
  const logoFileRefs = useRef<Record<Side, HTMLInputElement | null>>({ left: null, right: null })
  const flagFileRefs = useRef<Record<Side, HTMLInputElement | null>>({ left: null, right: null })

  // ---------- load ----------
  // NOTE: this panel's data lives under team_data.cs_live â€” namespaced so
  // it can coexist with DraftPickControlPanel's team_data.draft on the
  // same Clash Squad session without either one wiping the other out.
  // The backend's PATCH /team-data does a shallow top-level merge, so as
  // long as each panel only ever sends its own key, the sibling key is
  // left untouched automatically â€” no need to read-modify-write the full
  // team_data object here.
  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/sessions/${sessionId}`)
        const cs = res.data?.team_data?.cs_live
        if (cs?.mode === 'cs_live') {
          setState({ ...DEFAULT_STATE, ...cs })
        }
      } catch (err) {
        console.error(err)
      }
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  // ---------- push (debounced) ----------
  const pushUpdate = useCallback(async (next: CsMatchState) => {
    setSyncStatus('pending')
    try {
      await api.patch(`/sessions/${sessionId}/team-data`, { team_data: { cs_live: next } })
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
    debounceRef.current = setTimeout(() => pushUpdate(state), 500)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  // ---------- derived values (read-only, computed from rounds[]) ----------
  const currentRound = state.rounds.length + 1
  const roundScoreLeft = state.rounds.filter(r => r.winner === 'left').length
  const roundScoreRight = state.rounds.filter(r => r.winner === 'right').length

  // ---------- visibility toggles â€” each overlay is its own OBS browser source ----------
  // NOTE: assumes /sessions/{id}/visibility accepts an `overlay` key so the two
  // sources can be shown/hidden independently. Flag this to the backend if that
  // param doesn't exist yet â€” worst case, wire both to the same call for now.
  const toggleTopBar = async () => {
    if (togglingTopBar) return
    const next = !state.top_bar_visible
    setTogglingTopBar(true)
    try {
      await api.post(`/sessions/${sessionId}/visibility`, { overlay: 'top_bar', visible: next })
      setState(p => ({ ...p, top_bar_visible: next }))
    } catch (err) {
      console.error(err)
      alert(`Failed to ${next ? 'start' : 'close'} the top scoreboard.`)
    } finally {
      setTogglingTopBar(false)
    }
  }

  const toggleRoundStrip = async () => {
    if (togglingStrip) return
    const next = !state.round_strip_visible
    setTogglingStrip(true)
    try {
      await api.post(`/sessions/${sessionId}/visibility`, { overlay: 'round_strip', visible: next })
      setState(p => ({ ...p, round_strip_visible: next }))
    } catch (err) {
      console.error(err)
      alert(`Failed to ${next ? 'start' : 'close'} the round strip.`)
    } finally {
      setTogglingStrip(false)
    }
  }

  // ---------- round tracking ----------
  const recordRound = (winner: Side, method: RoundMethod) => {
    const winningTeam = winner === 'left' ? state.left_team : state.right_team
    setState(prev => ({
      ...prev,
      rounds: [...prev.rounds, { winner, side: winningTeam.side, method }],
    }))
  }

  const undoLastRound = () => {
    setState(prev => ({ ...prev, rounds: prev.rounds.slice(0, -1) }))
  }

  // Swap T/CT sides â€” typically clicked once at halftime. Does NOT touch
  // team names/logos/positions on screen, only which side tag each shows.
  const swapSides = () => {
    setState(prev => ({
      ...prev,
      left_team: { ...prev.left_team, side: prev.right_team.side },
      right_team: { ...prev.right_team, side: prev.left_team.side },
    }))
  }

  // ---------- field helpers ----------
  const updateTeam = (side: Side, patch: Partial<CsTeam>) => {
    const key = side === 'left' ? 'left_team' : 'right_team'
    setState(prev => ({ ...prev, [key]: { ...prev[key], ...patch } }))
  }

  const togglePlayerAlive = (side: Side, idx: number) => {
    const key = side === 'left' ? 'left_team' : 'right_team'
    setState(prev => {
      const players = [...prev[key].players_alive]
      players[idx] = !players[idx]
      return { ...prev, [key]: { ...prev[key], players_alive: players } }
    })
  }

  const adjustMapScore = (side: Side, delta: number) => {
    const key = side === 'left' ? 'left_team' : 'right_team'
    setState(prev => ({
      ...prev,
      [key]: { ...prev[key], score: Math.max(0, prev[key].score + delta) },
    }))
  }

  // ---------- uploads (reuses the existing /uploads/team-logo endpoint) ----------
  const uploadLogo = async (side: Side, file: File | undefined) => {
    if (!file) return
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('session_id', sessionId)
      formData.append('team_index', side === 'left' ? '0' : '1')
      const res = await api.post('/uploads/team-logo', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      updateTeam(side, { logo_url: res.data.url })
    } catch (err) {
      console.error(err)
      alert('Logo upload failed. Try again.')
    }
  }

  // Reuses the same upload endpoint with a distinct `slot` value for flags â€”
  // confirm with the backend that /uploads/team-logo accepts arbitrary slot
  // names, or add a dedicated /uploads/team-flag route if not.
  const uploadFlag = async (side: Side, file: File | undefined) => {
    if (!file) return
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('session_id', sessionId)
      formData.append('slot', `${side}-flag`)
      const res = await api.post('/uploads/team-logo', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      updateTeam(side, { flag_url: res.data.url })
    } catch (err) {
      console.error(err)
      alert('Flag upload failed. Try again.')
    }
  }

  return (
    <div>
      {/* Overlay Start/Close â€” two independent sources */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'space-between' }}>
        <OverlayToggle
          label="Top Scoreboard"
          live={state.top_bar_visible}
          toggling={togglingTopBar}
          onToggle={toggleTopBar}
        />
        <OverlayToggle
          label="Round History Strip"
          live={state.round_strip_visible}
          toggling={togglingStrip}
          onToggle={toggleRoundStrip}
        />
        <SyncIndicator status={syncStatus} onRetry={() => pushUpdate(state)} />
      </div>

      {/* Match info */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <label style={sectionLabelStyle}>Match Info</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="Game #">
            <input type="number" className="input" min={1} value={state.game_number}
              onChange={e => setState(p => ({ ...p, game_number: Number(e.target.value) || 1 }))}
              style={{ width: 70 }} />
          </Field>
          <Field label="Format">
            <select className="input" value={state.bo_format}
              onChange={e => setState(p => ({ ...p, bo_format: e.target.value }))} style={{ width: 90 }}>
              {['BO1', 'BO3', 'BO5', 'BO7'].map(f => <option key={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Tournament stage">
            <input className="input" value={state.tournament_stage}
              onChange={e => setState(p => ({ ...p, tournament_stage: e.target.value }))}
              style={{ width: 220 }} />
          </Field>
          <Field label="Max rounds (this map)">
            <input type="number" className="input" min={1} value={state.max_rounds}
              onChange={e => setState(p => ({ ...p, max_rounds: Number(e.target.value) || 1 }))}
              style={{ width: 90 }} />
          </Field>
          <Field label="Rounds per half">
            <input type="number" className="input" min={1} value={state.rounds_per_half}
              onChange={e => setState(p => ({ ...p, rounds_per_half: Number(e.target.value) || 1 }))}
              style={{ width: 90 }} />
          </Field>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-muted)', paddingBottom: 8 }}>
            <input type="checkbox" checked={state.overtime}
              onChange={e => setState(p => ({ ...p, overtime: e.target.checked }))} />
            Overtime
          </label>
        </div>
        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
          Round number ({currentRound}/{state.max_rounds}) and round-win score ({roundScoreLeft}â€“{roundScoreRight})
          are calculated automatically from the round log below â€” you never enter those directly.
        </p>
      </div>

      {/* Round tracking â€” the single source of truth */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <label style={{ ...sectionLabelStyle, marginBottom: 0 }}>
            Live Round Tracking â€” Round {currentRound} of {state.max_rounds}
          </label>
          <button onClick={swapSides} className="btn btn-outline btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ArrowLeftRight size={13} /> Swap Sides (Halftime)
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.9rem', flexWrap: 'wrap' }}>
          {METHOD_OPTIONS.map(m => {
            const Icon = m.icon
            return (
              <button key={m.value} onClick={() => setSelectedMethod(m.value)}
                className="btn btn-sm"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  background: selectedMethod === m.value ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${selectedMethod === m.value ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
                  color: selectedMethod === m.value ? '#8B5CF6' : 'var(--text-muted)',
                }}>
                <Icon size={13} /> {m.label}
              </button>
            )
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <button onClick={() => recordRound('left', selectedMethod)} className="btn"
            style={{ background: 'rgba(228,160,52,0.15)', border: '1px solid rgba(228,160,52,0.4)', color: '#E4A034', fontWeight: 700, padding: '0.75rem' }}>
            {state.left_team.name || 'Left'} wins round ({state.left_team.side})
          </button>
          <button onClick={() => recordRound('right', selectedMethod)} className="btn"
            style={{ background: 'rgba(79,168,228,0.15)', border: '1px solid rgba(79,168,228,0.4)', color: '#4FA8E4', fontWeight: 700, padding: '0.75rem' }}>
            {state.right_team.name || 'Right'} wins round ({state.right_team.side})
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.9rem' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {state.rounds.length} round{state.rounds.length === 1 ? '' : 's'} logged this map.
          </span>
          <button onClick={undoLastRound} disabled={state.rounds.length === 0} className="btn btn-ghost btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, opacity: state.rounds.length === 0 ? 0.4 : 1 }}>
            <Undo2 size={13} /> Undo Last Round
          </button>
        </div>
      </div>

      {/* Map/series score â€” separate from round wins */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <label style={sectionLabelStyle}>Map / Series Score ({state.bo_format} games won)</label>
        <div style={{ display: 'flex', gap: '2rem' }}>
          <MapScoreStepper label={state.left_team.name || 'Left'} value={state.left_team.score} onChange={d => adjustMapScore('left', d)} />
          <MapScoreStepper label={state.right_team.name || 'Right'} value={state.right_team.score} onChange={d => adjustMapScore('right', d)} />
        </div>
      </div>

      {/* Team editors */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        <TeamEditor
          side="left" accent="#E4A034" team={state.left_team}
          onChange={patch => updateTeam('left', patch)}
          onTogglePlayer={idx => togglePlayerAlive('left', idx)}
          onLogoFile={file => uploadLogo('left', file)}
          onFlagFile={file => uploadFlag('left', file)}
          logoFileRefs={logoFileRefs} flagFileRefs={flagFileRefs}
        />
        <TeamEditor
          side="right" accent="#4FA8E4" team={state.right_team}
          onChange={patch => updateTeam('right', patch)}
          onTogglePlayer={idx => togglePlayerAlive('right', idx)}
          onLogoFile={file => uploadLogo('right', file)}
          onFlagFile={file => uploadFlag('right', file)}
          logoFileRefs={logoFileRefs} flagFileRefs={flagFileRefs}
        />
      </div>
    </div>
  )
}

const sectionLabelStyle: React.CSSProperties = {
  fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600,
  letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem',
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{label}</span>
      {children}
    </div>
  )
}

function OverlayToggle({ label, live, toggling, onToggle }: { label: string; live: boolean; toggling: boolean; onToggle: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
      <span style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 800,
        letterSpacing: '0.1em', textTransform: 'uppercase', color: live ? '#22C55E' : 'var(--text-muted)',
        background: live ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.04)',
        border: `1px solid ${live ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`, borderRadius: '999px', padding: '5px 12px',
      }}>
        <Radio size={11} /> {label}
      </span>
      <button onClick={onToggle} disabled={toggling} className="btn btn-sm"
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          background: live ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.15)',
          border: `1px solid ${live ? 'rgba(239,68,68,0.35)' : 'rgba(34,197,94,0.4)'}`,
          color: live ? '#EF4444' : '#22C55E', fontWeight: 700, padding: '0.4rem 0.9rem',
        }}>
        {live ? <Square size={13} /> : <Play size={13} />}
        {toggling ? '...' : live ? 'Close' : 'Start'}
      </button>
    </div>
  )
}

function SyncIndicator({ status, onRetry }: { status: 'idle' | 'pending' | 'synced' | 'error'; onRetry: () => void }) {
  if (status === 'idle') return null
  if (status === 'error') {
    return (
      <button onClick={onRetry} className="btn btn-ghost btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: '#EF4444', padding: '2px 6px' }}>
        <RefreshCw size={11} /> Sync failed â€” Retry
      </button>
    )
  }
  const config = { pending: { text: 'Syncing...', color: '#F59E0B' }, synced: { text: 'Synced', color: '#22C55E' } }[status]
  return <span style={{ fontSize: '0.75rem', color: config.color, fontWeight: 600 }}>{config.text}</span>
}

function MapScoreStepper({ label, value, onChange }: { label: string; value: number; onChange: (delta: number) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: 80 }}>{label}</span>
      <button onClick={() => onChange(-1)} disabled={value <= 0} className="btn btn-ghost btn-sm" style={{ width: 30, height: 30, padding: 0 }}>âˆ’</button>
      <span style={{ fontSize: '1.3rem', fontWeight: 800, minWidth: 30, textAlign: 'center', color: '#F4D23C' }}>{value}</span>
      <button onClick={() => onChange(1)} className="btn btn-ghost btn-sm" style={{ width: 30, height: 30, padding: 0 }}>+</button>
    </div>
  )
}

function TeamEditor({
  side, accent, team, onChange, onTogglePlayer, onLogoFile, onFlagFile, logoFileRefs, flagFileRefs,
}: {
  side: Side
  accent: string
  team: CsTeam
  onChange: (patch: Partial<CsTeam>) => void
  onTogglePlayer: (idx: number) => void
  onLogoFile: (file: File | undefined) => void
  onFlagFile: (file: File | undefined) => void
  logoFileRefs: React.MutableRefObject<Record<Side, HTMLInputElement | null>>
  flagFileRefs: React.MutableRefObject<Record<Side, HTMLInputElement | null>>
}) {
  return (
    <div className="glass-card" style={{ padding: '1.1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
        <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: accent, letterSpacing: '0.03em' }}>
          {side === 'left' ? 'Left Team' : 'Right Team'}
        </h3>
        <span style={{
          fontSize: '0.68rem', fontWeight: 700, padding: '2px 8px', borderRadius: 4,
          background: team.side === 'T' ? 'rgba(228,160,52,0.15)' : 'rgba(79,168,228,0.15)',
          color: team.side === 'T' ? '#E4A034' : '#4FA8E4',
        }}>
          {team.side}
        </span>
      </div>

      <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '0.75rem' }}>
        <Field label="Short tag (overlay)">
          <input className="input" value={team.name} onChange={e => onChange({ name: e.target.value })} style={{ width: 110, fontSize: '0.85rem' }} placeholder="HEV" />
        </Field>
        <Field label="Full name">
          <input className="input" value={team.full_name} onChange={e => onChange({ full_name: e.target.value })} style={{ width: 150, fontSize: '0.85rem' }} placeholder="HEAVY" />
        </Field>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.9rem', alignItems: 'center' }}>
        <UploadSlot label="Logo" imageUrl={team.logo_url}
          onClick={() => logoFileRefs.current[side]?.click()}
          inputRef={el => { logoFileRefs.current[side] = el }}
          onFile={onLogoFile} />
        <UploadSlot label="Flag" imageUrl={team.flag_url}
          onClick={() => flagFileRefs.current[side]?.click()}
          inputRef={el => { flagFileRefs.current[side] = el }}
          onFile={onFlagFile} />
      </div>

      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', display: 'block', marginBottom: '0.4rem' }}>
        Players Alive
      </span>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        {team.players_alive.map((alive, idx) => (
          <button key={idx} onClick={() => onTogglePlayer(idx)}
            title={`Player ${idx + 1}: ${alive ? 'alive' : 'eliminated'} â€” click to toggle`}
            style={{
              width: 40, height: 40, borderRadius: 6, fontWeight: 700, fontSize: '0.8rem',
              border: `2px solid ${alive ? '#FFFFFF' : '#E4141F'}`,
              background: alive ? 'transparent' : '#E4141F',
              color: alive ? '#FFFFFF' : '#FFFFFF',
              cursor: 'pointer',
            }}>
            {idx + 1}
          </button>
        ))}
      </div>
    </div>
  )
}

function UploadSlot({
  label, imageUrl, onClick, inputRef, onFile,
}: {
  label: string
  imageUrl: string | null
  onClick: () => void
  inputRef: (el: HTMLInputElement | null) => void
  onFile: (file: File | undefined) => void
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <input type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }}
        ref={inputRef} onChange={e => onFile(e.target.files?.[0])} />
      <div onClick={onClick} title={`Upload ${label.toLowerCase()}`}
        style={{
          width: 44, height: 44, borderRadius: 8, cursor: 'pointer',
          border: '1px solid var(--border)', background: 'var(--bg-elevated)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
        }}>
        {imageUrl ? <img src={imageUrl} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Upload size={15} style={{ color: 'var(--text-muted)' }} />}
      </div>
      <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>{label}</span>
    </div>
  )
}
