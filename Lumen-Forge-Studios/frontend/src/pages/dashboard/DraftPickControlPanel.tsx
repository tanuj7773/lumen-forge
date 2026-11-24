import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Square, Radio, Plus, X, Upload, RefreshCw, Shuffle } from 'lucide-react'
import api from '../../api/client'

/* ============================================================
   TYPES â€” mirrors the team_data shape read by
   render_cs_char_pick_overlay() in renderer.py
   ============================================================ */

interface DraftPlayer {
  playerName: string
  character: string
  role: string
  ability: string   // emoji OR an uploaded icon URL â€” overlay auto-detects
  image: string      // uploaded character art URL, '' until uploaded
}

interface DraftBan {
  character: string
  image: string
}

interface DraftTeam {
  name: string
  flagCode: string   // ISO-2, e.g. 'th', 'vn', 'in'
  ban: DraftBan
  players: DraftPlayer[]  // up to 4
}

interface DraftState {
  mode: 'draft'
  leftTeam: DraftTeam
  rightTeam: DraftTeam
  centerTitle: string
  firstPickSide: 'left' | 'right'
  draftState: 'pick' | 'lockswap'
  activeSide: 'left' | 'right'
  timer: number
  visible?: boolean
}

const ROLE_OPTIONS = ['Sniper', 'Bomber', 'Rusher', 'Support']
const FLAG_OPTIONS = [
  { code: 'th', label: 'Thailand' }, { code: 'vn', label: 'Vietnam' },
  { code: 'in', label: 'India' }, { code: 'id', label: 'Indonesia' },
  { code: 'ph', label: 'Philippines' }, { code: 'my', label: 'Malaysia' },
  { code: 'sg', label: 'Singapore' }, { code: 'br', label: 'Brazil' },
  { code: 'mx', label: 'Mexico' }, { code: 'us', label: 'United States' },
]

const MAX_PLAYERS = 4

const emptyPlayer = (): DraftPlayer => ({ playerName: '', character: '', role: 'Rusher', ability: '', image: '' })

const emptyTeam = (name: string, flagCode: string): DraftTeam => ({
  name, flagCode,
  ban: { character: '', image: '' },
  players: [emptyPlayer(), emptyPlayer(), emptyPlayer(), emptyPlayer()],
})

const DEFAULT_STATE: DraftState = {
  mode: 'draft',
  leftTeam: emptyTeam('TEAM A', 'th'),
  rightTeam: emptyTeam('TEAM B', 'vn'),
  centerTitle: 'SEMI FINALS 1',
  firstPickSide: 'left',
  draftState: 'pick',
  activeSide: 'right',
  timer: 30,
  visible: false,
}

// Your saved character roster (grows over time as you upload art â€”
// stored per-session here for simplicity; move to an account-level
// endpoint later if you want it shared across all draft sessions).
interface RosterEntry { name: string; role: string; image: string; ability: string }

export default function DraftPickControlPanel({ sessionId }: { sessionId: string }) {
  const [state, setState] = useState<DraftState>(DEFAULT_STATE)
  const [live, setLive] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'pending' | 'synced' | 'error'>('idle')
  const [roster, setRoster] = useState<RosterEntry[]>([])

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isFirstLoad = useRef(true)
  const skipNextPush = useRef(false)
  const banFileRefs = useRef<Record<'left' | 'right', HTMLInputElement | null>>({ left: null, right: null })
  const charFileRefs = useRef<Record<string, HTMLInputElement | null>>({}) // key: `${side}-${idx}`

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/sessions/${sessionId}`)
        const td = res.data?.team_data
        if (td?.leftTeam && td?.rightTeam) {
          setState({ ...DEFAULT_STATE, ...td })
        }
        setLive(!!td?.visible)
        const savedRoster = res.data?.character_roster as RosterEntry[] | undefined
        if (savedRoster?.length) setRoster(savedRoster)
      } catch (err) {
        console.error(err)
      }
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  const pushUpdate = useCallback(async (next: DraftState) => {
    setSyncStatus('pending')
    try {
      await api.patch(`/sessions/${sessionId}/team-data`, { team_data: next })
      setSyncStatus('synced')
    } catch (err) {
      console.error(err)
      setSyncStatus('error')
    }
  }, [sessionId])

  // Debounced auto-sync for ordinary edits (text fields, timer, toggles).
  // Add/remove player bypasses this and pushes immediately instead â€” see
  // addPlayer/removePlayer below â€” because an upload can follow within
  // the same second and needs the backend's player array already correct.
  useEffect(() => {
    if (isFirstLoad.current) { isFirstLoad.current = false; return }
    if (skipNextPush.current) { skipNextPush.current = false; return }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => pushUpdate(state), 500)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const toggleLive = async () => {
    if (toggling) return
    const nextVisible = !live
    setToggling(true)
    try {
      await api.post(`/sessions/${sessionId}/visibility`, { visible: nextVisible })
      setLive(nextVisible)
    } catch (err) {
      console.error(err)
      alert(`Failed to ${nextVisible ? 'start' : 'close'} the overlay.`)
    } finally {
      setToggling(false)
    }
  }

  const updateTeam = (side: 'leftTeam' | 'rightTeam', patch: Partial<DraftTeam>) => {
    setState(prev => ({ ...prev, [side]: { ...prev[side], ...patch } }))
  }

  const updateBan = (side: 'leftTeam' | 'rightTeam', patch: Partial<DraftBan>) => {
    setState(prev => ({ ...prev, [side]: { ...prev[side], ban: { ...prev[side].ban, ...patch } } }))
  }

  const updatePlayer = (side: 'leftTeam' | 'rightTeam', idx: number, patch: Partial<DraftPlayer>) => {
    setState(prev => {
      const players = [...prev[side].players]
      players[idx] = { ...players[idx], ...patch }
      return { ...prev, [side]: { ...prev[side], players } }
    })
  }

  // Add a new empty player slot to a team, up to MAX_PLAYERS.
  // Pushes to the backend IMMEDIATELY (not on the 500ms debounce) so that
  // if the user clicks Upload on this new slot right away, the backend's
  // team_data.leftTeam/rightTeam.players array already has that index â€”
  // otherwise /uploads/character-art can 400 on a stale player_idx check.
  const addPlayer = (side: 'leftTeam' | 'rightTeam') => {
    setState(prev => {
      if (prev[side].players.length >= MAX_PLAYERS) return prev
      const next = { ...prev, [side]: { ...prev[side], players: [...prev[side].players, emptyPlayer()] } }
      if (debounceRef.current) clearTimeout(debounceRef.current)
      skipNextPush.current = true   // the state-change effect should not ALSO push this
      pushUpdate(next)
      return next
    })
  }

  // Remove a player slot from a team by index, and re-key any file input
  // refs for that side so they don't point at stale indices after the
  // shift. Also pushes immediately, same reasoning as addPlayer above â€”
  // a quick re-upload on a shifted index must hit a backend that already
  // agrees on the new array length/order.
  const removePlayer = (side: 'leftTeam' | 'rightTeam', idx: number) => {
    setState(prev => {
      const players = prev[side].players.filter((_, i) => i !== idx)
      const next = { ...prev, [side]: { ...prev[side], players } }
      if (debounceRef.current) clearTimeout(debounceRef.current)
      skipNextPush.current = true
      pushUpdate(next)
      return next
    })
    const sideKey = side === 'leftTeam' ? 'left' : 'right'
    Object.keys(charFileRefs.current)
      .filter(key => key.startsWith(`${sideKey}-`))
      .forEach(key => { delete charFileRefs.current[key] })
  }

  // Applying a saved roster entry fills character/role/image/ability in one click
  const applyRosterEntry = (side: 'leftTeam' | 'rightTeam', idx: number, entry: RosterEntry) => {
    updatePlayer(side, idx, { character: entry.name, role: entry.role, image: entry.image, ability: entry.ability })
  }

  // --- Uploads: character art for a BAN card ---
  const uploadBanArt = async (side: 'leftTeam' | 'rightTeam', file: File | undefined) => {
    if (!file) return
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('session_id', sessionId)
      formData.append('slot', `${side}-ban`)
      const res = await api.post('/uploads/character-art', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      updateBan(side, { image: res.data.url })
    } catch (err) {
      console.error(err)
      alert('Upload failed. Try again.')
    }
  }

  // --- Uploads: character splash art for a player card ---
  const uploadCharArt = async (side: 'leftTeam' | 'rightTeam', idx: number, file: File | undefined) => {
    if (!file) return
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('session_id', sessionId)
      formData.append('slot', `${side}-${idx}`)
      const res = await api.post('/uploads/character-art', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      updatePlayer(side, idx, { image: res.data.url })
      // Also offer to save this into the roster for reuse next match
      const charName = state[side].players[idx].character || 'Unnamed'
      setRoster(prev => {
        const existing = prev.findIndex(r => r.name.toLowerCase() === charName.toLowerCase())
        const entry: RosterEntry = { name: charName, role: state[side].players[idx].role, image: res.data.url, ability: state[side].players[idx].ability }
        if (existing >= 0) {
          const copy = [...prev]; copy[existing] = entry; return copy
        }
        return [...prev, entry]
      })
    } catch (err) {
      console.error(err)
      alert('Upload failed. Try again.')
    }
  }

  const saveRoster = async () => {
    try {
      await api.patch(`/sessions/${sessionId}/character-roster`, { character_roster: roster })
      alert('Roster saved â€” reusable for future matches on this session.')
    } catch (err) {
      console.error(err)
      alert('Could not save roster.')
    }
  }

  const swapSides = () => {
    setState(prev => ({
      ...prev,
      leftTeam: prev.rightTeam,
      rightTeam: prev.leftTeam,
      firstPickSide: prev.firstPickSide === 'left' ? 'right' : 'left',
      activeSide: prev.activeSide === 'left' ? 'right' : 'left',
    }))
  }

  return (
    <div>
      {/* Start / Close */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 800,
            letterSpacing: '0.1em', textTransform: 'uppercase', color: live ? '#22C55E' : 'var(--text-muted)',
            background: live ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.04)',
            border: `1px solid ${live ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`, borderRadius: '999px', padding: '5px 12px',
          }}>
            <Radio size={11} /> {live ? 'Live on OBS' : 'Closed'}
          </span>
          <SyncIndicator status={syncStatus} onRetry={() => pushUpdate(state)} />
        </div>
        <button
          onClick={toggleLive}
          disabled={toggling}
          className="btn btn-sm"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: live ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.15)',
            border: `1px solid ${live ? 'rgba(239,68,68,0.35)' : 'rgba(34,197,94,0.4)'}`,
            color: live ? '#EF4444' : '#22C55E', fontWeight: 700, padding: '0.5rem 1.1rem',
          }}
        >
          {live ? <Square size={13} /> : <Play size={13} />}
          {toggling ? 'Please wait...' : live ? 'Close Overlay' : 'Start Overlay'}
        </button>
      </div>

      {/* Match / center info */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="Match title">
            <input className="input" value={state.centerTitle}
              onChange={e => setState(p => ({ ...p, centerTitle: e.target.value }))}
              style={{ width: 220 }} />
          </Field>
          <Field label="First pick">
            <select className="input" value={state.firstPickSide}
              onChange={e => setState(p => ({ ...p, firstPickSide: e.target.value as 'left' | 'right' }))}>
              <option value="left">{state.leftTeam.name || 'Left team'}</option>
              <option value="right">{state.rightTeam.name || 'Right team'}</option>
            </select>
          </Field>
          <button onClick={swapSides} className="btn btn-outline btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Shuffle size={13} /> Swap Sides
          </button>
        </div>
      </div>

      {/* Timer / draft state */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem' }}>
          Draft State
        </label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="Timer (seconds)">
            <input type="number" className="input" value={state.timer} min={0} max={99}
              onChange={e => setState(p => ({ ...p, timer: Number(e.target.value) || 0 }))}
              style={{ width: 90 }} />
          </Field>
          <Field label="State">
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {(['pick', 'lockswap'] as const).map(s => (
                <button key={s} onClick={() => setState(p => ({ ...p, draftState: s }))}
                  className="btn btn-sm"
                  style={{
                    background: state.draftState === s ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${state.draftState === s ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: state.draftState === s ? '#8B5CF6' : 'var(--text-muted)', textTransform: 'uppercase',
                  }}>
                  {s === 'pick' ? 'Pick' : 'Lock/Swap'}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Active side (arrow)">
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {(['left', 'right'] as const).map(s => (
                <button key={s} onClick={() => setState(p => ({ ...p, activeSide: s }))}
                  className="btn btn-sm"
                  style={{
                    background: state.activeSide === s ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${state.activeSide === s ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: state.activeSide === s ? '#8B5CF6' : 'var(--text-muted)',
                  }}>
                  {s === 'left' ? (state.leftTeam.name || 'Left') : (state.rightTeam.name || 'Right')}
                </button>
              ))}
            </div>
          </Field>
        </div>
        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
          Setting the timer restarts the overlay's countdown from that number. The overlay keeps counting down
          locally between edits, so you don't need to update it every second.
        </p>
      </div>

      {/* Team editors */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        <TeamEditor
          label="Left Team (Red)"
          accent="#D52F35"
          side="left"
          team={state.leftTeam}
          onTeamChange={patch => updateTeam('leftTeam', patch)}
          onBanChange={patch => updateBan('leftTeam', patch)}
          onPlayerChange={(idx, patch) => updatePlayer('leftTeam', idx, patch)}
          onAddPlayer={() => addPlayer('leftTeam')}
          onRemovePlayer={idx => removePlayer('leftTeam', idx)}
          onBanFile={file => uploadBanArt('leftTeam', file)}
          onCharFile={(idx, file) => uploadCharArt('leftTeam', idx, file)}
          banFileRefs={banFileRefs}
          charFileRefs={charFileRefs}
          roster={roster}
          onApplyRoster={(idx, entry) => applyRosterEntry('leftTeam', idx, entry)}
        />
        <TeamEditor
          label="Right Team (Gold)"
          accent="#F5D447"
          side="right"
          team={state.rightTeam}
          onTeamChange={patch => updateTeam('rightTeam', patch)}
          onBanChange={patch => updateBan('rightTeam', patch)}
          onPlayerChange={(idx, patch) => updatePlayer('rightTeam', idx, patch)}
          onAddPlayer={() => addPlayer('rightTeam')}
          onRemovePlayer={idx => removePlayer('rightTeam', idx)}
          onBanFile={file => uploadBanArt('rightTeam', file)}
          onCharFile={(idx, file) => uploadCharArt('rightTeam', idx, file)}
          banFileRefs={banFileRefs}
          charFileRefs={charFileRefs}
          roster={roster}
          onApplyRoster={(idx, entry) => applyRosterEntry('rightTeam', idx, entry)}
        />
      </div>

      {roster.length > 0 && (
        <div className="glass-card" style={{ padding: '1rem', marginTop: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {roster.length} character{roster.length === 1 ? '' : 's'} saved to this session's roster â€” reuse them via the dropdown on any player card.
          </span>
          <button onClick={saveRoster} className="btn btn-outline btn-sm">Save Roster</button>
        </div>
      )}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{label}</span>
      {children}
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

function TeamEditor({
  label, accent, side, team, onTeamChange, onBanChange, onPlayerChange, onAddPlayer, onRemovePlayer,
  onBanFile, onCharFile, banFileRefs, charFileRefs, roster, onApplyRoster,
}: {
  label: string
  accent: string
  side: 'left' | 'right'
  team: DraftTeam
  onTeamChange: (patch: Partial<DraftTeam>) => void
  onBanChange: (patch: Partial<DraftBan>) => void
  onPlayerChange: (idx: number, patch: Partial<DraftPlayer>) => void
  onAddPlayer: () => void
  onRemovePlayer: (idx: number) => void
  onBanFile: (file: File | undefined) => void
  onCharFile: (idx: number, file: File | undefined) => void
  banFileRefs: React.MutableRefObject<Record<'left' | 'right', HTMLInputElement | null>>
  charFileRefs: React.MutableRefObject<Record<string, HTMLInputElement | null>>
  roster: RosterEntry[]
  onApplyRoster: (idx: number, entry: RosterEntry) => void
}) {
  return (
    <div className="glass-card" style={{ padding: '1.1rem' }}>
      <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: accent, marginBottom: '0.75rem', letterSpacing: '0.03em' }}>{label}</h3>

      <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '0.75rem' }}>
        <Field label="Team name">
          <input className="input" value={team.name} onChange={e => onTeamChange({ name: e.target.value })} style={{ width: 180, fontSize: '0.85rem' }} />
        </Field>
        <Field label="Country">
          <select className="input" value={team.flagCode} onChange={e => onTeamChange({ flagCode: e.target.value })} style={{ fontSize: '0.85rem' }}>
            {FLAG_OPTIONS.map(f => <option key={f.code} value={f.code}>{f.label}</option>)}
          </select>
        </Field>
      </div>

      {/* BAN slot */}
      <div style={{ border: '1px dashed var(--border)', borderRadius: 8, padding: '0.6rem', marginBottom: '0.75rem' }}>
        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Ban slot</span>
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem', alignItems: 'center' }}>
          <input className="input" placeholder="Character name" value={team.ban.character}
            onChange={e => onBanChange({ character: e.target.value })} style={{ flex: 1, fontSize: '0.82rem' }} />
          <input type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }}
            ref={el => { banFileRefs.current[side] = el }} onChange={e => onBanFile(e.target.files?.[0])} />
          <button onClick={() => banFileRefs.current[side]?.click()} className="btn btn-ghost btn-sm" style={{ width: 32, height: 32, padding: 0 }} title="Upload art">
            <Upload size={13} />
          </button>
          {team.ban.image && <img src={team.ban.image} alt="" style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: 4 }} />}
        </div>
      </div>

      {/* Player slots */}
      {team.players.map((p, idx) => (
        <div key={idx} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '0.6rem', marginBottom: '0.5rem', position: 'relative' }}>
          <button
            onClick={() => onRemovePlayer(idx)}
            className="btn btn-ghost btn-sm"
            title="Remove player"
            style={{
              position: 'absolute', top: 6, right: 6, width: 22, height: 22, padding: 0,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-muted)', borderRadius: 4,
            }}
          >
            <X size={13} />
          </button>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.4rem', paddingRight: '1.6rem' }}>
            <input className="input" placeholder={`Player ${idx + 1} name (e.g. AG.DEW)`} value={p.playerName}
              onChange={e => onPlayerChange(idx, { playerName: e.target.value })} style={{ flex: 1, fontSize: '0.82rem' }} />
            <select className="input" value={p.role} onChange={e => onPlayerChange(idx, { role: e.target.value })} style={{ width: 110, fontSize: '0.82rem' }}>
              {ROLE_OPTIONS.map(r => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input className="input" placeholder="Character name" value={p.character}
              onChange={e => onPlayerChange(idx, { character: e.target.value })} style={{ flex: 1, fontSize: '0.82rem' }} />
            {roster.length > 0 && (
              <select className="input" style={{ width: 130, fontSize: '0.78rem' }} defaultValue=""
                onChange={e => {
                  const entry = roster.find(r => r.name === e.target.value)
                  if (entry) onApplyRoster(idx, entry)
                }}>
                <option value="" disabled>From roster...</option>
                {roster.map(r => <option key={r.name} value={r.name}>{r.name}</option>)}
              </select>
            )}
            <input type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }}
              ref={el => { charFileRefs.current[`${side}-${idx}`] = el }} onChange={e => onCharFile(idx, e.target.files?.[0])} />
            <button onClick={() => charFileRefs.current[`${side}-${idx}`]?.click()} className="btn btn-ghost btn-sm" style={{ width: 32, height: 32, padding: 0, flexShrink: 0 }} title="Upload character art">
              <Upload size={13} />
            </button>
            {p.image && <img src={p.image} alt="" style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: 4, flexShrink: 0 }} />}
          </div>
        </div>
      ))}

      {team.players.length < MAX_PLAYERS && (
        <button
          onClick={onAddPlayer}
          className="btn btn-outline btn-sm"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: '100%', justifyContent: 'center', marginTop: '0.25rem' }}
        >
          <Plus size={13} /> Add Player
        </button>
      )}
    </div>
  )
}
