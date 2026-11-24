import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Square, Radio, RefreshCw, Upload, ArrowLeftRight, Undo2 } from 'lucide-react'
import api from '../../api/client'

/* ============================================================
   TYPES â€” mirrors team_data.map_ban read by render_map_ban_overlay()
   ============================================================ */

interface MapEntry { name: string; image: string }
interface TeamInfo { name: string; logo: string | null }

interface MapBanState {
  mode: 'map_ban'
  matchNumber: number
  teamA: TeamInfo
  teamB: TeamInfo
  firstBanSide: 'A' | 'B'
  currentBanStep: number // 0-6
  maps: MapEntry[]       // length 7, pool order == ban order
  deciderPickTeam: 'A' | 'B'
  deciderDefTeam: 'A' | 'B'
  visible?: boolean
}

type Side = 'A' | 'B'

// Static catalog â€” no upload flow needed, just name + hosted image URL.
const MAP_CATALOG: MapEntry[] = [
  { name: 'SUMMIT', image: 'https://cdn.phototourl.com/free/2026-09-09-008bc9ed-4d38-4485-bd1e-48c119a7717c.png' },
  { name: 'SPLIT', image: 'https://cdn.phototourl.com/free/2026-09-09-81b0ee62-947e-4b14-a34f-84228a95f064.webp' },
  { name: 'HAVEN', image: 'https://cdn.phototourl.com/free/2026-09-09-6c1f0528-8cde-4d9e-99f8-c8dd51f29b86.webp' },
  { name: 'ASCENT', image: 'https://cdn.phototourl.com/free/2026-09-09-8faf4b5d-812a-4271-99ee-a73ba7da7e2b.webp' },
  { name: 'LOTUS', image: 'https://cdn.phototourl.com/free/2026-09-09-6844a1e3-6eb8-48e2-9b23-2fc4ff2c0ffa.webp' },
  { name: 'SUNSET', image: 'https://cdn.phototourl.com/free/2026-09-09-74c57fa1-90f3-47e2-b36a-f943051bb14f.webp' },
  { name: 'ABYSS', image: 'https://cdn.phototourl.com/free/2026-09-09-01f7012e-71a4-43cf-8e86-ddd8fc297b03.webp' },
]

const emptyMap = (): MapEntry => ({ name: '', image: '' })

const DEFAULT_STATE: MapBanState = {
  mode: 'map_ban',
  matchNumber: 1,
  teamA: { name: 'TEAM A', logo: null },
  teamB: { name: 'TEAM B', logo: null },
  firstBanSide: 'A',
  currentBanStep: 0,
  maps: Array.from({ length: 7 }, emptyMap),
  deciderPickTeam: 'A',
  deciderDefTeam: 'B',
  visible: false,
}

const banSideForSlot = (i: number, firstBanSide: Side): Side => {
  const even = i % 2 === 0
  return even ? firstBanSide : (firstBanSide === 'A' ? 'B' : 'A')
}

export default function MapBanControlPanel({ sessionId }: { sessionId: string }) {
  const [state, setState] = useState<MapBanState>(DEFAULT_STATE)
  const [live, setLive] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'pending' | 'synced' | 'error'>('idle')

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isFirstLoad = useRef(true)
  const skipNextPush = useRef(false)
  const logoFileRefs = useRef<Record<Side, HTMLInputElement | null>>({ A: null, B: null })

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/sessions/${sessionId}`)
        const mb = res.data?.team_data?.map_ban
        if (mb?.mode === 'map_ban') {
          setState({ ...DEFAULT_STATE, ...mb })
        }
        setLive(!!mb?.visible)
      } catch (err) {
        console.error(err)
      }
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  const pushUpdate = useCallback(async (next: MapBanState) => {
    setSyncStatus('pending')
    try {
      await api.patch(`/sessions/${sessionId}/team-data`, { team_data: { map_ban: next } })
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

  const toggleLive = async () => {
    if (toggling) return
    const next = !live
    setToggling(true)
    try {
      await api.post(`/sessions/${sessionId}/visibility`, { overlay: 'map_ban', visible: next })
      setLive(next)
    } catch (err) {
      console.error(err)
      alert(`Failed to ${next ? 'start' : 'close'} the overlay.`)
    } finally {
      setToggling(false)
    }
  }

  const updateTeam = (side: Side, patch: Partial<TeamInfo>) => {
    const key = side === 'A' ? 'teamA' : 'teamB'
    setState(prev => ({ ...prev, [key]: { ...prev[key], ...patch } }))
  }

  const uploadLogo = async (side: Side, file: File | undefined) => {
    if (!file) return
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('session_id', sessionId)
      formData.append('team_index', side === 'A' ? '0' : '1')
      const res = await api.post('/uploads/team-logo', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      updateTeam(side, { logo: res.data.url })
    } catch (err) {
      console.error(err)
      alert('Logo upload failed. Try again.')
    }
  }

  // Assign a catalog map to a pool slot. Slots already used elsewhere in
  // the pool are excluded from each dropdown's options (see availableMapsFor).
  const setSlotMap = (idx: number, mapName: string) => {
    const entry = MAP_CATALOG.find(m => m.name === mapName)
    setState(prev => {
      const maps = [...prev.maps]
      maps[idx] = entry ? { name: entry.name, image: entry.image } : emptyMap()
      return { ...prev, maps }
    })
  }

  const availableMapsFor = (idx: number) => {
    const usedElsewhere = new Set(state.maps.filter((_, i) => i !== idx).map(m => m.name).filter(Boolean))
    return MAP_CATALOG.filter(m => !usedElsewhere.has(m.name))
  }

  // Bans the NEXT pending slot only â€” strict sequential order, never
  // whichever card the operator clicks. Pushes immediately (not on the
  // 500ms debounce) so the overlay's staggered reveal feels responsive.
  const banNextSlot = () => {
    const step = state.currentBanStep
    if (step >= 6) return
    if (!state.maps[step]?.name) {
      alert(`Assign a map to slot ${step + 1} before banning it.`)
      return
    }
    setState(prev => {
      const next = { ...prev, currentBanStep: prev.currentBanStep + 1 }
      if (debounceRef.current) clearTimeout(debounceRef.current)
      skipNextPush.current = true
      pushUpdate(next)
      return next
    })
  }

  const undoLastBan = () => {
    setState(prev => {
      const next = { ...prev, currentBanStep: Math.max(0, prev.currentBanStep - 1) }
      if (debounceRef.current) clearTimeout(debounceRef.current)
      skipNextPush.current = true
      pushUpdate(next)
      return next
    })
  }

  const swapFirstBanSide = () => {
    setState(prev => ({ ...prev, firstBanSide: prev.firstBanSide === 'A' ? 'B' : 'A' }))
  }

  const allBansDone = state.currentBanStep >= 6
  const nextBanSide = !allBansDone ? banSideForSlot(state.currentBanStep, state.firstBanSide) : null
  const decider = state.maps[6]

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

      {/* Match info */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <label style={sectionLabelStyle}>Match Info</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="Match #">
            <input type="number" className="input" min={1} value={state.matchNumber}
              onChange={e => setState(p => ({ ...p, matchNumber: Number(e.target.value) || 1 }))}
              style={{ width: 80 }} />
          </Field>
          <Field label="First ban side">
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: '#8B5CF6', fontWeight: 700 }}>
                {state.firstBanSide === 'A' ? (state.teamA.name || 'Team A') : (state.teamB.name || 'Team B')}
              </span>
              <button onClick={swapFirstBanSide} className="btn btn-outline btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ArrowLeftRight size={13} /> Swap
              </button>
            </div>
          </Field>
        </div>
      </div>

      {/* Team editors */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.25rem' }}>
        <TeamCard side="A" accent="#4747A7" team={state.teamA} onChange={patch => updateTeam('A', patch)}
          onLogoFile={file => uploadLogo('A', file)} logoFileRefs={logoFileRefs} />
        <TeamCard side="B" accent="#4747A7" team={state.teamB} onChange={patch => updateTeam('B', patch)}
          onLogoFile={file => uploadLogo('B', file)} logoFileRefs={logoFileRefs} />
      </div>

      {/* Map pool + sequential banning */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <label style={{ ...sectionLabelStyle, marginBottom: 0 }}>Map Pool â€” Ban Order 1 â†’ 7</label>
          {!allBansDone ? (
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Next: <strong style={{ color: '#8B5CF6' }}>
                {nextBanSide === 'A' ? (state.teamA.name || 'Team A') : (state.teamB.name || 'Team B')}
              </strong> bans slot {state.currentBanStep + 1}
            </span>
          ) : (
            <span style={{ fontSize: '0.8rem', color: '#22C55E', fontWeight: 700 }}>All bans complete â€” decider active</span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {state.maps.map((m, idx) => {
            const isDecider = idx === 6
            const banned = !isDecider && idx < state.currentBanStep
            const isNext = !isDecider && idx === state.currentBanStep
            const bannedBy = !isDecider ? banSideForSlot(idx, state.firstBanSide) : null

            return (
              <div key={idx} style={{
                display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 0.6rem',
                borderRadius: 8, border: '1px solid var(--border)',
                background: isDecider ? 'rgba(255,75,75,0.06)' : banned ? 'rgba(71,71,167,0.1)' : 'transparent',
              }}>
                <span style={{ width: 26, fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Syne, sans-serif' }}>
                  #{idx + 1}
                </span>
                <select
                  className="input"
                  value={m.name}
                  onChange={e => setSlotMap(idx, e.target.value)}
                  disabled={banned}
                  style={{ width: 160, fontSize: '0.82rem' }}
                >
                  <option value="">Select map...</option>
                  {availableMapsFor(idx).map(opt => <option key={opt.name} value={opt.name}>{opt.name}</option>)}
                </select>

                <div style={{ flex: 1, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {isDecider ? (
                    'Decider map'
                  ) : banned ? (
                    <span style={{ color: '#8B5CF6', fontWeight: 700 }}>
                      Banned by {bannedBy === 'A' ? (state.teamA.name || 'Team A') : (state.teamB.name || 'Team B')}
                    </span>
                  ) : (
                    `Will be banned by ${bannedBy === 'A' ? (state.teamA.name || 'Team A') : (state.teamB.name || 'Team B')}`
                  )}
                </div>

                {isNext && (
                  <button onClick={banNextSlot} className="btn btn-sm" style={{
                    background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#EF4444', fontWeight: 700,
                  }}>
                    Ban This Map
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
          <button onClick={undoLastBan} disabled={state.currentBanStep === 0} className="btn btn-ghost btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, opacity: state.currentBanStep === 0 ? 0.4 : 1 }}>
            <Undo2 size={13} /> Undo Last Ban
          </button>
        </div>
      </div>

      {/* Decider settings */}
      <div className="glass-card" style={{ padding: '1.25rem', opacity: allBansDone ? 1 : 0.5, pointerEvents: allBansDone ? 'auto' : 'none' }}>
        <label style={sectionLabelStyle}>Decider â€” {decider?.name || 'Map 7'}</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <Field label="Pick team">
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {(['A', 'B'] as Side[]).map(s => (
                <button key={s} onClick={() => setState(p => ({ ...p, deciderPickTeam: s }))}
                  className="btn btn-sm"
                  style={{
                    background: state.deciderPickTeam === s ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${state.deciderPickTeam === s ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: state.deciderPickTeam === s ? '#8B5CF6' : 'var(--text-muted)',
                  }}>
                  {s === 'A' ? (state.teamA.name || 'Team A') : (state.teamB.name || 'Team B')}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Defend team">
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {(['A', 'B'] as Side[]).map(s => (
                <button key={s} onClick={() => setState(p => ({ ...p, deciderDefTeam: s }))}
                  className="btn btn-sm"
                  style={{
                    background: state.deciderDefTeam === s ? 'rgba(255,75,75,0.1)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${state.deciderDefTeam === s ? 'rgba(255,75,75,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: state.deciderDefTeam === s ? '#FF4B4B' : 'var(--text-muted)',
                  }}>
                  {s === 'A' ? (state.teamA.name || 'Team A') : (state.teamB.name || 'Team B')}
                </button>
              ))}
            </div>
          </Field>
        </div>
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

function TeamCard({
  side, accent, team, onChange, onLogoFile, logoFileRefs,
}: {
  side: Side
  accent: string
  team: TeamInfo
  onChange: (patch: Partial<TeamInfo>) => void
  onLogoFile: (file: File | undefined) => void
  logoFileRefs: React.MutableRefObject<Record<Side, HTMLInputElement | null>>
}) {
  return (
    <div className="glass-card" style={{ padding: '1.1rem' }}>
      <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: accent, marginBottom: '0.75rem' }}>
        {side === 'A' ? 'Team A' : 'Team B'}
      </h3>
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
        <input type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }}
          ref={el => { logoFileRefs.current[side] = el }} onChange={e => onLogoFile(e.target.files?.[0])} />
        <div
          onClick={() => logoFileRefs.current[side]?.click()}
          title="Upload logo"
          style={{
            width: 44, height: 44, borderRadius: 8, cursor: 'pointer', flexShrink: 0,
            border: '1px solid var(--border)', background: 'var(--bg-elevated)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
          }}
        >
          {team.logo ? <img src={team.logo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Upload size={15} style={{ color: 'var(--text-muted)' }} />}
        </div>
        <input className="input" value={team.name} onChange={e => onChange({ name: e.target.value })}
          placeholder={side === 'A' ? 'Team A' : 'Team B'} style={{ flex: 1, fontSize: '0.85rem' }} />
      </div>
    </div>
  )
}
