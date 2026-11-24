import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Square, Radio, Upload, RefreshCw, X, Zap, Copy, Check, ExternalLink } from 'lucide-react'
import api from '../../api/client'

/* ============================================================
   VALORANT PACK â€” one control page, eight overlays.

   Same pattern as MatchPackControlPanel: each tab owns ONE namespaced
   key in team_data and only ever PATCHes its own key (the backend merge
   is shallow, so tabs never wipe each other).

   Keys == overlay keys == ?overlay= values in valorant_pack_renderer.py:
     lineups | next_matches | agent_select | upper_bracket | map_veto | lineup_details | champion | hud

   Every panel stays mounted (hidden when inactive) so a pending debounced
   push is never lost on tab switch. Each tab has its own OBS URL:
     <overlay_url>?overlay=<key>
   ============================================================ */

type SyncStatus = 'idle' | 'pending' | 'synced' | 'error'

const TABS = [
  { key: 'lineups', label: 'Lineups' },
  { key: 'next_matches', label: 'Next Matches' },
  { key: 'agent_select', label: 'Agent Selection' },
  { key: 'upper_bracket', label: 'Upper Bracket' },
  { key: 'map_veto', label: 'Map Veto' },
  { key: 'lineup_details', label: 'Team Details' },
  { key: 'champion', label: 'Champion' },
  { key: 'hud', label: 'HUD' },
] as const
type TabKey = typeof TABS[number]['key']

/* ---------------- shared styles ---------------- */

const sectionLabelStyle: React.CSSProperties = {
  fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600,
  letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem',
}
const cardStyle: React.CSSProperties = { padding: '1.25rem', marginBottom: '1.25rem' }
const tabBtnStyle = (active: boolean): React.CSSProperties => ({
  background: active ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
  border: `1px solid ${active ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
  color: active ? '#8B5CF6' : 'var(--text-muted)',
  fontWeight: 700, padding: '0.5rem 1.1rem',
})
const rowStyle: React.CSSProperties = { display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }
const checkStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-muted)', paddingBottom: 8 }

/* ---------------- shared hooks / helpers ---------------- */

// Loads team_data[key] once, then debounce-pushes ONLY user edits (update()).
// Loading never triggers a push, so opening the page can't overwrite anything.
function useSlice<T extends object>(sessionId: string, key: string, defaults: T) {
  const [state, setState] = useState<T>(defaults)
  const [sync, setSync] = useState<SyncStatus>('idle')
  const dirty = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const defaultsRef = useRef(defaults)

  useEffect(() => {
    let cancelled = false
    api.get(`/sessions/${sessionId}`)
      .then(res => {
        if (cancelled) return
        const slice = res.data?.team_data?.[key]
        if (slice) setState({ ...defaultsRef.current, ...slice })
      })
      .catch(err => console.error(err))
    return () => { cancelled = true }
  }, [sessionId, key])

  const push = useCallback(async (next: T) => {
    setSync('pending')
    try {
      await api.patch(`/sessions/${sessionId}/team-data`, { team_data: { [key]: next } })
      setSync('synced')
    } catch (err) {
      console.error(err)
      setSync('error')
    }
  }, [sessionId, key])

  useEffect(() => {
    if (!dirty.current) return
    dirty.current = false
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => push(state), 500)
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [state, push])

  const update = useCallback((fn: (prev: T) => T) => {
    dirty.current = true
    setState(fn)
  }, [])
  const set = useCallback((patch: Partial<T>) => update(p => ({ ...p, ...patch })), [update])

  return { state, update, set, sync, retry: () => push(state) }
}

async function uploadImage(sessionId: string, slot: string, file: File): Promise<string> {
  const validTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif']
  const hasValidExt = /\.(png|jpe?g|webp|svg|gif)$/i.test(file.name)
  if (!validTypes.includes(file.type) && !hasValidExt) {
    throw new Error('Please select an image (PNG, JPEG, WEBP, SVG, or GIF).')
  }
  if (file.size > 15 * 1024 * 1024) throw new Error('Image must be under 15MB.')
  const fd = new FormData()
  fd.append('file', file)
  fd.append('session_id', sessionId)
  fd.append('slot', slot)
  // Reuses the Match Pack upload-only endpoint: saves the file, returns its URL.
  const res = await api.post('/uploads/match-pack-image', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
  return (res.data.url || res.data.file_url) as string
}

const _num = (v: string) => (v === '' ? 0 : Number(v) || 0)
const arr = <T,>(list: T[] | undefined, n: number, fallback: () => T): T[] =>
  Array.from({ length: n }, (_, i) => list?.[i] ?? fallback())
const patchAt = <T,>(list: T[], i: number, patch: Partial<T>): T[] =>
  list.map((x, idx) => (idx === i ? { ...x, ...patch } : x))

/* ---------------- shared UI ---------------- */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{label}</span>
      {children}
    </div>
  )
}

function TextField({ label, value, onChange, width = 200, placeholder, disabled }: { label: string; value: string; onChange: (v: string) => void; width?: number; placeholder?: string; disabled?: boolean }) {
  return (
    <Field label={label}>
      <input className="input" value={value ?? ''} placeholder={placeholder} disabled={disabled} onChange={e => onChange(e.target.value)} style={{ width, fontSize: '0.85rem', opacity: disabled ? 0.6 : 1 }} />
    </Field>
  )
}

function NumField({ label, value, onChange, width = 90, step = 1, min = 0, max }: { label: string; value: number; onChange: (v: number) => void; width?: number; step?: number; min?: number; max?: number }) {
  return (
    <Field label={label}>
      <input type="number" className="input" min={min} max={max} step={step} value={value ?? 0}
        onChange={e => onChange(e.target.value === '' ? 0 : Number(e.target.value) || 0)} style={{ width, fontSize: '0.85rem' }} />
    </Field>
  )
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(value || '') ? value : '#000000'} onChange={e => onChange(e.target.value)}
          style={{ width: 38, height: 32, padding: 0, border: '1px solid var(--border)', background: 'none', borderRadius: 6, cursor: 'pointer' }} />
        <input className="input" value={value ?? ''} onChange={e => onChange(e.target.value)} style={{ width: 90, fontSize: '0.8rem', fontFamily: 'monospace' }} />
      </div>
    </Field>
  )
}

function SyncIndicator({ status, onRetry }: { status: SyncStatus; onRetry: () => void }) {
  if (status === 'idle') return null
  if (status === 'error') {
    return (
      <button onClick={onRetry} className="btn btn-ghost btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: '#EF4444', padding: '2px 6px' }}>
        <RefreshCw size={11} /> Sync failed â€” Retry
      </button>
    )
  }
  const c = { pending: { text: 'Syncing...', color: '#F59E0B' }, synced: { text: 'Synced', color: '#22C55E' } }[status]
  return <span style={{ fontSize: '0.75rem', color: c.color, fontWeight: 600 }}>{c.text}</span>
}

// Start / Close for one overlay (its own OBS browser source).
function OverlayBar({ sessionId, overlay, label, visible, onVisible, sync, onRetry }: {
  sessionId: string; overlay: string; label: string; visible: boolean
  onVisible: (v: boolean) => void; sync: SyncStatus; onRetry: () => void
}) {
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    if (busy) return
    const next = !visible
    setBusy(true)
    try {
      await api.post(`/sessions/${sessionId}/visibility`, { overlay, visible: next })
      onVisible(next)
    } catch (err) {
      console.error(err)
      alert(`Failed to ${next ? 'start' : 'close'} ${label}.`)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="glass-card" style={{ ...cardStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase',
          color: visible ? '#22C55E' : 'var(--text-muted)', background: visible ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.04)',
          border: `1px solid ${visible ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`, borderRadius: 999, padding: '5px 12px',
        }}>
          <Radio size={11} /> {label} â€” {visible ? 'Live on OBS' : 'Closed'}
        </span>
        <SyncIndicator status={sync} onRetry={onRetry} />
      </div>
      <button onClick={toggle} disabled={busy} className="btn btn-sm"
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          background: visible ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.15)',
          border: `1px solid ${visible ? 'rgba(239,68,68,0.35)' : 'rgba(34,197,94,0.4)'}`,
          color: visible ? '#EF4444' : '#22C55E', fontWeight: 700, padding: '0.5rem 1.1rem', opacity: busy ? 0.6 : 1,
        }}>
        {visible ? <Square size={13} /> : <Play size={13} />}
        {busy ? 'Please wait...' : visible ? 'Close' : 'Start'}
      </button>
    </div>
  )
}

function ImageSlot({ sessionId, slot, label, url, onUrl, size = 52 }: {
  sessionId: string; slot: string; label?: string; url: string | null | undefined
  onUrl: (u: string | null) => void; size?: number
}) {
  const ref = useRef<HTMLInputElement | null>(null)
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState(false)

  const resolvedUrl = url?.replace(/^https?:\/\/(localhost|127\.0\.0\.1):8000/, '')

  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setLoadError(false)
    try {
      onUrl(await uploadImage(sessionId, slot, file))
    } catch (err) {
      console.error(err)
      alert(err instanceof Error ? err.message : 'Upload failed. Try again.')
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  const promptUrl = () => {
    const entered = window.prompt('Enter or paste image URL (e.g. team logo, player art):', url || '')
    if (entered !== null) {
      setLoadError(false)
      onUrl(entered.trim() || null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" style={{ display: 'none' }} ref={ref} onChange={e => pick(e.target.files?.[0])} />
      <div
        onClick={() => ref.current?.click()}
        onContextMenu={(e) => {
          e.preventDefault()
          promptUrl()
        }}
        title={url ? 'Click to replace (Right-click to paste URL)' : 'Click to upload (Right-click to paste URL)'}
        style={{
          width: size, height: size, borderRadius: 8, cursor: 'pointer', position: 'relative', overflow: 'visible',
          border: '1px solid var(--border)', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
        {busy ? <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>...</span>
          : resolvedUrl && !loadError ? (
            <img
              src={resolvedUrl}
              alt=""
              onError={() => setLoadError(true)}
              style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 8 }}
            />
          ) : (
            <Upload size={14} style={{ color: loadError ? '#EF4444' : 'var(--text-muted)' }} />
          )}
        {url && !busy && (
          <button onClick={e => { e.stopPropagation(); onUrl(null) }} title="Remove image"
            style={{ position: 'absolute', top: -5, right: -5, width: 15, height: 15, borderRadius: '50%', background: '#EF4444', border: 'none', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
            <X size={9} />
          </button>
        )}
      </div>
      {label && <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textAlign: 'center' }}>{label}</span>}
    </div>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>{children}</p>
}

// OBS browser-source URL for the active overlay tab (?overlay=<key>)
function ObsUrlBar({ url, size }: { url: string; size: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="glass-card" style={cardStyle}>
      <label style={sectionLabelStyle}>OBS Overlay URL</label>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{
          flex: 1, minWidth: 180, background: 'var(--bg-elevated)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)', padding: '0.6rem 0.9rem', fontSize: '0.8rem', color: 'var(--text-muted)',
          fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {url}
        </div>
        <button onClick={copy} className="btn btn-outline btn-sm" style={{ flexShrink: 0, gap: 6 }}>
          {copied ? <><Check size={13} /> Copied!</> : <><Copy size={13} /> Copy</>}
        </button>
        <a href={url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" title="Open preview">
          <ExternalLink size={14} />
        </a>
      </div>
      <Note>Add as an OBS Browser Source, 1920 Ã— 1080 ({size}). Each tab has its own URL, so add one source per overlay.</Note>
    </div>
  )
}

/* ============================================================
   1. LINEUPS â€” STARTING TEAM LINEUP
   ============================================================ */

interface LineupPlayer { name: string; image_url: string | null }
interface LineupsState { visible: boolean; heading1: string; heading2: string; players: LineupPlayer[] }
const LINEUPS_DEFAULT: LineupsState = {
  visible: false, heading1: 'STARTING TEAM', heading2: 'LINEUP',
  players: Array.from({ length: 5 }, (_, i) => ({ name: `PLAYER ${i + 1}`, image_url: null })),
}

function LineupsPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<LineupsState>(sessionId, 'lineups', LINEUPS_DEFAULT)
  const players = arr(state.players, 5, () => ({ name: '', image_url: null as string | null }))
  const setPlayer = (i: number, patch: Partial<LineupPlayer>) => set({ players: patchAt(players, i, patch) })
  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="lineups" label="Lineups" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Heading (two lines)</label>
        <div style={rowStyle}>
          <TextField label="Line 1" value={state.heading1} onChange={v => set({ heading1: v })} width={200} />
          <TextField label="Line 2" value={state.heading2} onChange={v => set({ heading2: v })} width={160} />
        </div>
      </div>
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Players (5)</label>
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
          {players.map((p, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
              <ImageSlot sessionId={sessionId} slot={`lineup-player-${i}`} label={`Player ${i + 1}`} url={p.image_url} onUrl={u => setPlayer(i, { image_url: u })} size={76} />
              <TextField label="Name" value={p.name} onChange={v => setPlayer(i, { name: v })} width={140} />
            </div>
          ))}
        </div>
        <Note><Zap size={10} style={{ display: 'inline', color: '#8B5CF6', marginRight: 4 }} />Names that are too long are cut with an ellipsis so they never touch the next slot. Edits update live with no animation.</Note>
      </div>
    </div>
  )
}

/* ============================================================
   2. NEXT MATCHES â€” UPCOMING MATCHES
   ============================================================ */

interface Side { name: string; logo_url: string | null }
interface Game { label: string; a: Side; b: Side }
interface NextMatchesState { visible: boolean; games: Game[] }
const mkGame = (label: string): Game => ({ label, a: { name: 'NSE', logo_url: null }, b: { name: 'GODL', logo_url: null } })
const NEXT_DEFAULT: NextMatchesState = { visible: false, games: [mkGame('GAME 1'), mkGame('GAME 2')] }

function NextMatchesPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<NextMatchesState>(sessionId, 'next_matches', NEXT_DEFAULT)
  const games = arr(state.games, 2, () => mkGame(''))
  const setGame = (i: number, patch: Partial<Game>) => set({ games: patchAt(games, i, patch) })
  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="next_matches" label="Next Matches" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      {games.map((g, gi) => (
        <div key={gi} className="glass-card" style={cardStyle}>
          <label style={sectionLabelStyle}>{gi === 0 ? 'Left matchup' : 'Right matchup'}</label>
          <div style={rowStyle}>
            <TextField label="Game label" value={g.label} onChange={v => setGame(gi, { label: v })} width={110} />
            <ImageSlot sessionId={sessionId} slot={`next-g${gi}-a`} label="Team A logo" url={g.a.logo_url} onUrl={u => setGame(gi, { a: { ...g.a, logo_url: u } })} size={52} />
            <TextField label="Team A" value={g.a.name} onChange={v => setGame(gi, { a: { ...g.a, name: v } })} width={150} />
            <span style={{ paddingBottom: 12, fontWeight: 700, color: 'var(--text-muted)' }}>VS</span>
            <TextField label="Team B" value={g.b.name} onChange={v => setGame(gi, { b: { ...g.b, name: v } })} width={150} />
            <ImageSlot sessionId={sessionId} slot={`next-g${gi}-b`} label="Team B logo" url={g.b.logo_url} onUrl={u => setGame(gi, { b: { ...g.b, logo_url: u } })} size={52} />
          </div>
        </div>
      ))}
      <Note>The centre "UPCOMING MATCHES" title is fixed. Long team names are cut with an ellipsis inside a fixed width.</Note>
    </div>
  )
}

/* ============================================================
   3. AGENT SELECTION â€” 5 + map + 5 cards, light blink
   ============================================================ */

interface AgentSlot { agent: string; player: string; image_url: string | null; blink: boolean }
interface TeamHead { name: string; logo_url: string | null; side: string }
interface BlinkCfg { intensity: number; fade_in: number; peak: number; fade_out: number; pause: number; sweep: number }
interface AgentState {
  visible: boolean; event_logo_url: string | null; event_text: string
  left: TeamHead; right: TeamHead
  left_agents: AgentSlot[]; right_agents: AgentSlot[]
  map: { name: string; image_url: string | null }
  blink_cfg: BlinkCfg
}
const slot = (agent = '', blink = false): AgentSlot => ({ agent, player: '', image_url: null, blink })
const AGENT_DEFAULT: AgentState = {
  visible: false, event_logo_url: null, event_text: 'VALORANT CHAMPIONS',
  left: { name: '100T', logo_url: null, side: 'DEF' },
  right: { name: 'NRG', logo_url: null, side: 'ATK' },
  left_agents: [slot('OMEN', true), slot('CYPHER'), slot('NEON'), slot('PHOENIX'), slot('CHAMBER')],
  right_agents: [slot('SOVA'), slot(), slot(), slot(), slot()],
  map: { name: 'HAVEN', image_url: null },
  blink_cfg: { intensity: 0.8, fade_in: 300, peak: 200, fade_out: 450, pause: 2200, sweep: 950 },
}

function AgentRow({ sessionId, side, list, onChange }: { sessionId: string; side: 'left' | 'right'; list: AgentSlot[]; onChange: (l: AgentSlot[]) => void }) {
  const slots = arr(list, 5, () => slot())
  const setSlot = (i: number, patch: Partial<AgentSlot>) => onChange(patchAt(slots, i, patch))
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(150px, 1fr))', gap: '0.75rem' }}>
      {slots.map((s, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0.7rem', borderRadius: 8, background: 'var(--bg-elevated)', border: `1px solid ${s.blink ? 'rgba(79,209,255,0.45)' : 'var(--border)'}` }}>
          <ImageSlot sessionId={sessionId} slot={`agent-${side}-${i}`} label={`Agent ${i + 1}`} url={s.image_url} onUrl={u => setSlot(i, { image_url: u })} size={64} />
          <TextField label="Agent" value={s.agent} onChange={v => setSlot(i, { agent: v })} width={130} />
          <TextField label="Player (optional)" value={s.player} onChange={v => setSlot(i, { player: v })} width={130} />
          <label style={{ ...checkStyle, paddingBottom: 0 }}>
            <input type="checkbox" checked={s.blink} onChange={e => setSlot(i, { blink: e.target.checked })} /> Light blink
          </label>
        </div>
      ))}
    </div>
  )
}

function TeamHeadEditor({ sessionId, slotName, title, head, onChange }: { sessionId: string; slotName: string; title: string; head: TeamHead; onChange: (h: TeamHead) => void }) {
  return (
    <div>
      <span style={{ ...sectionLabelStyle, marginBottom: '0.5rem' }}>{title}</span>
      <div style={rowStyle}>
        <ImageSlot sessionId={sessionId} slot={slotName} label="Logo" url={head.logo_url} onUrl={u => onChange({ ...head, logo_url: u })} size={52} />
        <TextField label="Team" value={head.name} onChange={v => onChange({ ...head, name: v })} width={130} />
        <TextField label="Side" value={head.side} onChange={v => onChange({ ...head, side: v })} width={70} />
      </div>
    </div>
  )
}

function AgentPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<AgentState>(sessionId, 'agent_select', AGENT_DEFAULT)
  const cfg = { ...AGENT_DEFAULT.blink_cfg, ...(state.blink_cfg || {}) }
  const setCfg = (patch: Partial<BlinkCfg>) => set({ blink_cfg: { ...cfg, ...patch } })
  const left = state.left ?? AGENT_DEFAULT.left
  const right = state.right ?? AGENT_DEFAULT.right
  const map = state.map ?? AGENT_DEFAULT.map
  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="agent_select" label="Agent Selection" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Light Blink â€” adjustable, loops until you approve it</label>
        <div style={rowStyle}>
          <NumField label="Intensity (0â€“1)" value={cfg.intensity} onChange={v => setCfg({ intensity: Math.max(0, Math.min(1, v)) })} step={0.05} max={1} width={110} />
          <NumField label="Fade in (ms)" value={cfg.fade_in} onChange={v => setCfg({ fade_in: v })} step={50} width={100} />
          <NumField label="Peak (ms)" value={cfg.peak} onChange={v => setCfg({ peak: v })} step={50} width={100} />
          <NumField label="Fade out (ms)" value={cfg.fade_out} onChange={v => setCfg({ fade_out: v })} step={50} width={100} />
          <NumField label="Pause (ms)" value={cfg.pause} onChange={v => setCfg({ pause: v })} step={100} width={100} />
          <NumField label="Sweep (ms)" value={cfg.sweep} onChange={v => setCfg({ sweep: v })} step={50} width={100} />
        </div>
        <Note>Enable "Light blink" on any card below (only the first left card is on by default). Cycle = fade in + peak + fade out + pause. Changes show on the OBS URL / preview within a moment, no Start/Close needed once live.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Header</label>
        <div style={{ display: 'flex', gap: '2.5rem', flexWrap: 'wrap' }}>
          <TeamHeadEditor sessionId={sessionId} slotName="agent-left-logo" title="Left team (defense)" head={left} onChange={h => set({ left: h })} />
          <div>
            <span style={{ ...sectionLabelStyle, marginBottom: '0.5rem' }}>Centre â€” tournament</span>
            <div style={rowStyle}>
              <ImageSlot sessionId={sessionId} slot="agent-event-logo" label="Event logo" url={state.event_logo_url} onUrl={u => set({ event_logo_url: u })} size={52} />
              <TextField label="Event text" value={state.event_text} onChange={v => set({ event_text: v })} width={200} />
            </div>
          </div>
          <TeamHeadEditor sessionId={sessionId} slotName="agent-right-logo" title="Right team (attack)" head={right} onChange={h => set({ right: h })} />
        </div>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Left team agents</label>
        <AgentRow sessionId={sessionId} side="left" list={state.left_agents} onChange={l => set({ left_agents: l })} />
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Centre map card</label>
        <div style={rowStyle}>
          <ImageSlot sessionId={sessionId} slot="agent-map" label="Map art" url={map.image_url} onUrl={u => set({ map: { ...map, image_url: u } })} size={76} />
          <TextField label="Map name" value={map.name} onChange={v => set({ map: { ...map, name: v } })} width={180} />
        </div>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Right team agents</label>
        <AgentRow sessionId={sessionId} side="right" list={state.right_agents} onChange={l => set({ right_agents: l })} />
      </div>
    </div>
  )
}

/* ============================================================
   4. UPPER BRACKET â€” 16 teams, 4 rounds
   ============================================================ */

type Win = 0 | 1 | null
interface BracketState {
  visible: boolean; title: string; rounds: string[]; teams: string[]
  winners: { r1: Win[]; r2: Win[]; r3: Win[]; r4: Win[] }
}
const BRACKET_DEFAULT: BracketState = {
  visible: false, title: 'ONLINE QUALIFIERS UPPER BRACKETS',
  rounds: ['ROUND 1', 'ROUND 2', 'ROUND 3', 'ROUND 4'],
  teams: Array.from({ length: 16 }, (_, i) => `TEAM ${i + 1}`),
  winners: { r1: Array(8).fill(null), r2: Array(4).fill(null), r3: Array(2).fill(null), r4: [null] },
}

// Same placeholder/winner rules as the renderer, so the selectors show real names.
function bracketLines(s: BracketState): string[][][] {
  const nm = (i: number) => (s.teams?.[i] || '').trim() || `TEAM ${i + 1}`
  const pre = ['', 'TEAM', 'R3', 'R4']
  const out: string[][][] = [Array.from({ length: 8 }, (_, i) => [nm(2 * i), nm(2 * i + 1)])]
  for (let k = 1; k < 4; k++) {
    const n = 8 >> k
    const prevW = (s.winners?.[`r${k}` as 'r1'] || [])
    out.push(Array.from({ length: n }, (_, j) => [0, 1].map(q => {
      const f = 2 * j + q
      const w = prevW[f]
      return w === 0 || w === 1 ? out[k - 1][f][w] : `${pre[k]} ${2 * f + 1}/${2 * f + 2}`
    })))
  }
  return out
}

function BracketPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<BracketState>(sessionId, 'upper_bracket', BRACKET_DEFAULT)
  const teams = arr(state.teams, 16, () => '')
  const rounds = arr(state.rounds, 4, () => '')
  const winners = { ...BRACKET_DEFAULT.winners, ...(state.winners || {}) }
  const lines = bracketLines({ ...state, teams })

  const setTeam = (i: number, v: string) => set({ teams: teams.map((t, idx) => (idx === i ? v : t)) })
  const setRound = (i: number, v: string) => set({ rounds: rounds.map((t, idx) => (idx === i ? v : t)) })
  const setWinner = (rk: 'r1' | 'r2' | 'r3' | 'r4', i: number, v: Win) => {
    const list = [...(winners[rk] || [])]
    while (list.length <= i) list.push(null)
    list[i] = v
    set({ winners: { ...winners, [rk]: list } })
  }
  const WinnerSelect = ({ rk, i, k }: { rk: 'r1' | 'r2' | 'r3' | 'r4'; i: number; k: number }) => (
    <select className="input" value={(winners[rk] || [])[i] ?? -1}
      onChange={e => { const v = Number(e.target.value); setWinner(rk, i, v === 0 || v === 1 ? v : null) }}
      style={{ width: 150, fontSize: '0.8rem' }}>
      <option value={-1}>â€” winner â€”</option>
      <option value={0}>{lines[k][i][0]}</option>
      <option value={1}>{lines[k][i][1]}</option>
    </select>
  )

  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="upper_bracket" label="Upper Bracket" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Title & Round Names</label>
        <div style={rowStyle}>
          <TextField label="Title" value={state.title} onChange={v => set({ title: v })} width={340} />
          {rounds.map((r, i) => <TextField key={i} label={`Round ${i + 1}`} value={r} onChange={v => setRound(i, v)} width={110} />)}
        </div>
      </div>
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Round 1 â€” 8 matches</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.6rem 1.25rem' }}>
          {Array.from({ length: 8 }, (_, m) => (
            <div key={m} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '0.5rem', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
              <span style={{ width: 22, fontSize: '0.72rem', color: 'var(--text-muted)' }}>M{m + 1}</span>
              <input className="input" value={teams[2 * m]} placeholder={`Team ${2 * m + 1}`} onChange={e => setTeam(2 * m, e.target.value)} style={{ flex: 1, minWidth: 0, fontSize: '0.82rem', padding: '0.35rem 0.5rem' }} />
              <input className="input" value={teams[2 * m + 1]} placeholder={`Team ${2 * m + 2}`} onChange={e => setTeam(2 * m + 1, e.target.value)} style={{ flex: 1, minWidth: 0, fontSize: '0.82rem', padding: '0.35rem 0.5rem' }} />
              <WinnerSelect rk="r1" i={m} k={0} />
            </div>
          ))}
        </div>
        <Note>Picking a winner fills the next-round box and highlights that line. Nothing advances on its own; leave "â€” winner â€”" to show the placeholder.</Note>
      </div>
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Later rounds â€” pick winners</label>
        <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
          {([['r2', 1, 'Round 2', 4], ['r3', 2, 'Round 3', 2], ['r4', 3, 'Round 4', 1]] as const).map(([rk, k, name, n]) => (
            <div key={rk} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>{name}</span>
              {Array.from({ length: n }, (_, i) => (
                <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={{ width: 22, fontSize: '0.72rem', color: 'var(--text-muted)' }}>M{i + 1}</span>
                  <WinnerSelect rk={rk} i={i} k={k} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <Note>The footnote "*NOTE - GRAND FINALS WILL BE THERE AFTER UPPER BRACKET" is fixed. The graphic is drawn on a 1281 Ã— 722 stage and scaled to 1920 Ã— 1080.</Note>
      </div>
    </div>
  )
}

/* ============================================================
   5. MAP VETO â€” BO3 / BO5 veto logic (overlay design unchanged)

   Pick a FORMAT (BO3 or BO5), fill the 7-map pool, press "Start veto".
   Then, step by step, choose a MAP from the dropdown and press Confirm.
   The panel works out whose turn it is, whether it is a ban or a pick, writes
   the card state / action label for that card, and fills the last remaining
   map in as the DECIDER automatically. Cards 1â€“7 are the 7 veto steps in order.

     BO3: A ban Â· B ban Â· A pick Â· B pick Â· A ban Â· B ban Â· decider
     BO5: A ban Â· B ban Â· A pick Â· B pick Â· A pick Â· B pick Â· decider

   After a pick the OTHER team chooses the starting side (ATTACK / DEFENSE).

   DECIDER FIX: the overlay draws the plain "decider" card state as an empty
   diamond (no map art / name). So the auto-filled decider is sent in the same
   layout as a pick: map art + map name + a "DECIDER" chip, with "DECIDER MAP"
   in the label box. Flip DECIDER_AS_PICK to false to send the raw 'decider'
   state again (e.g. once the renderer draws the remaining map itself).
   ============================================================ */

type CardState = 'default' | 'banned' | 'picked' | 'decider'
type VetoFormat = 'bo3' | 'bo5'
type VetoSide = '' | 'ATTACK' | 'DEFENSE'
type VetoTeam = 'A' | 'B'
interface MapCard { state: CardState; map_name: string; image_url: string | null; action: string; side: string }
interface PoolMap { name: string; image_url: string | null }
interface VetoEntry { map: string; side: VetoSide }
interface VetoState {
  visible: boolean; title: string; team_a: Side; team_b: Side; cards: MapCard[]
  format: VetoFormat; started: boolean; pool: PoolMap[]; log: VetoEntry[]
}
interface StepDef { team: VetoTeam | null; type: 'ban' | 'pick' | 'decider' }

const DECIDER_AS_PICK = true

const FORMATS: Record<VetoFormat, StepDef[]> = {
  bo3: [
    { team: 'A', type: 'ban' }, { team: 'B', type: 'ban' },
    { team: 'A', type: 'pick' }, { team: 'B', type: 'pick' },
    { team: 'A', type: 'ban' }, { team: 'B', type: 'ban' },
    { team: null, type: 'decider' },
  ],
  bo5: [
    { team: 'A', type: 'ban' }, { team: 'B', type: 'ban' },
    { team: 'A', type: 'pick' }, { team: 'B', type: 'pick' },
    { team: 'A', type: 'pick' }, { team: 'B', type: 'pick' },
    { team: null, type: 'decider' },
  ],
}

const mc = (state: CardState, map_name: string, action: string): MapCard => ({ state, map_name, image_url: null, action, side: '' })
const blankCards = (): MapCard[] => Array.from({ length: 7 }, () => mc('default', '', ''))
const VETO_DEFAULT: VetoState = {
  visible: false, title: 'MAP SELECTION',
  team_a: { name: 'TEAM A', logo_url: null }, team_b: { name: 'TEAM B', logo_url: null },
  cards: [
    mc('banned', 'ASCENT', 'TEAM A VETO MAP'), mc('banned', 'SPLIT', 'TEAM B VETO MAP'),
    mc('picked', 'HAVEN', 'TEAM A PICKS'), mc('picked', 'LOTUS', 'TEAM B PICKS'),
    mc('banned', 'SUNSET', 'TEAM A VETO MAP'), mc('banned', 'ICEBOX', 'TEAM B VETO MAP'),
    mc('decider', '', 'DECIDER MAP'),
  ],
  format: 'bo3', started: false,
  pool: ['ASCENT', 'BIND', 'HAVEN', 'ICEBOX', 'LOTUS', 'SPLIT', 'SUNSET'].map(name => ({ name, image_url: null })),
  log: [],
}

const poolOf = (s: VetoState): PoolMap[] => arr<PoolMap>(s.pool, 7, () => ({ name: '', image_url: null }))
const poolNames = (s: VetoState): string[] => poolOf(s).map(p => (p.name || '').trim()).filter(Boolean)
const poolValid = (s: VetoState): boolean => {
  const n = poolNames(s)
  return n.length === 7 && new Set(n.map(x => x.toUpperCase())).size === 7
}
const vetoTeamName = (s: VetoState, t: VetoTeam | null): string =>
  t === 'B' ? ((s.team_b?.name || '').trim() || 'TEAM B') : ((s.team_a?.name || '').trim() || 'TEAM A')

// The 7 overlay cards, derived from the format + the veto log. Steps not yet played stay blank.
function buildCards(s: VetoState): MapCard[] {
  const steps = FORMATS[s.format === 'bo5' ? 'bo5' : 'bo3']
  const log = s.log || []
  const pool = poolOf(s)
  return Array.from({ length: 7 }, (_, i) => {
    const st = steps[i]
    const e = log[i]
    if (!e) return mc('default', '', '')
    const img = pool.find(p => (p.name || '').trim() === e.map)?.image_url ?? null
    if (st.type === 'ban') {
      return { state: 'banned' as CardState, map_name: e.map, image_url: img, action: `${vetoTeamName(s, st.team)} VETO MAP`, side: '' }
    }
    if (st.type === 'pick') {
      const other: VetoTeam = st.team === 'A' ? 'B' : 'A'
      return {
        state: 'picked' as CardState, map_name: e.map, image_url: img, action: `${vetoTeamName(s, st.team)} PICKS`,
        side: e.side ? `${vetoTeamName(s, other)} STARTS ${e.side}` : '',
      }
    }
    // DECIDER â€” the last remaining map. Sent picked-style so the overlay actually shows its art + name.
    if (DECIDER_AS_PICK) {
      return { state: 'picked' as CardState, map_name: e.map, image_url: img, action: 'DECIDER', side: 'DECIDER MAP' }
    }
    return { state: 'decider' as CardState, map_name: e.map, image_url: img, action: 'DECIDER MAP', side: '' }
  })
}
const rebuild = (n: VetoState): VetoState => (n.started ? { ...n, cards: buildCards(n) } : n)

function MapVetoPanel({ sessionId }: { sessionId: string }) {
  const { state, update, set, sync, retry } = useSlice<VetoState>(sessionId, 'map_veto', VETO_DEFAULT)
  const [selMap, setSelMap] = useState('')
  const [selSide, setSelSide] = useState<VetoSide>('')

  const cards = arr(state.cards, 7, () => mc('default', '', ''))
  const a = state.team_a ?? VETO_DEFAULT.team_a
  const b = state.team_b ?? VETO_DEFAULT.team_b
  const format: VetoFormat = state.format === 'bo5' ? 'bo5' : 'bo3'
  const steps = FORMATS[format]
  const log = state.log || []
  const started = !!state.started
  const pool = poolOf(state)
  const valid = poolValid(state)
  const used = new Set(log.map(e => e.map))
  const remaining = poolNames(state).filter(n => !used.has(n))
  const curIdx = log.length
  const awaiting = started && curIdx < 6        // step 7 (decider) is automatic
  const complete = started && curIdx >= 7
  const curStep = steps[Math.min(curIdx, 6)]
  const mapChoice = remaining.includes(selMap) ? selMap : ''
  const nameOf = (t: VetoTeam | null) => vetoTeamName(state, t)

  const setCard = (i: number, patch: Partial<MapCard>) => set({ cards: patchAt(cards, i, patch) })
  // any edit that changes names / art / log goes through here so the cards stay in sync
  const commit = (patch: Partial<VetoState>) => update(prev => rebuild({ ...prev, ...patch }))
  const setPool = (i: number, patch: Partial<PoolMap>) =>
    update(prev => rebuild({ ...prev, pool: patchAt(poolOf(prev), i, patch) }))

  const startVeto = () => {
    if (!valid) return
    setSelMap(''); setSelSide('')
    update(prev => rebuild({ ...prev, started: true, log: [] }))
  }
  const resetVeto = () => {
    setSelMap(''); setSelSide('')
    update(prev => ({ ...prev, started: false, log: [], cards: blankCards() }))
  }
  const confirmStep = () => {
    if (!awaiting || !mapChoice) return
    const map = mapChoice
    const side = curStep.type === 'pick' ? selSide : ''
    setSelMap(''); setSelSide('')
    update(prev => {
      if (!prev.started) return prev
      const fmt = FORMATS[prev.format === 'bo5' ? 'bo5' : 'bo3']
      const cur = prev.log || []
      if (cur.length >= 6 || cur.some(e => e.map === map)) return prev
      let next: VetoEntry[] = [...cur, { map, side: fmt[cur.length].type === 'pick' ? side : '' }]
      if (next.length === 6) {
        // last map standing becomes the decider automatically
        const taken = new Set(next.map(e => e.map))
        const left = poolNames(prev).filter(n => !taken.has(n))
        if (left.length === 1) next = [...next, { map: left[0], side: '' }]
      }
      return rebuild({ ...prev, log: next })
    })
  }
  const undoStep = () => {
    if (!started || log.length === 0) return
    setSelMap(''); setSelSide('')
    update(prev => {
      const cur = prev.log || []
      const drop = cur.length >= 7 ? 2 : 1   // the decider is automatic, so undo it together with the step before it
      return rebuild({ ...prev, log: cur.slice(0, Math.max(0, cur.length - drop)) })
    })
  }
  const setEntrySide = (i: number, side: VetoSide) =>
    update(prev => rebuild({ ...prev, log: (prev.log || []).map((e, idx) => (idx === i ? { ...e, side } : e)) }))

  const stepLabel = (i: number) => {
    const st = steps[i]
    return st.type === 'decider' ? 'DECIDER' : `${nameOf(st.team)} â€” ${st.type === 'ban' ? 'BAN' : 'PICK'}`
  }
  // maps in play order (picks first, decider last) for the summary line
  const playOrder = steps
    .map((st, i) => ({ st, e: log[i] }))
    .filter(x => x.st.type !== 'ban' && x.e)
    .map(x => x.e!.map)

  const primaryBtn = (enabled: boolean): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, padding: '0.5rem 1.1rem',
    background: enabled ? 'rgba(34,197,94,0.15)' : 'rgba(255,255,255,0.04)',
    border: `1px solid ${enabled ? 'rgba(34,197,94,0.4)' : 'var(--border)'}`,
    color: enabled ? '#22C55E' : 'var(--text-muted)', opacity: enabled ? 1 : 0.6,
  })

  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="map_veto" label="Map Veto" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Header</label>
        <div style={rowStyle}>
          <TextField label="Title" value={state.title} onChange={v => set({ title: v })} width={170} />
          <ImageSlot sessionId={sessionId} slot="veto-team-a" label="Team A logo" url={a.logo_url} onUrl={u => commit({ team_a: { ...a, logo_url: u } })} size={48} />
          <TextField label="Team A" value={a.name} onChange={v => commit({ team_a: { ...a, name: v } })} width={150} />
          <span style={{ paddingBottom: 12, fontWeight: 700, color: 'var(--text-muted)' }}>VS</span>
          <TextField label="Team B" value={b.name} onChange={v => commit({ team_b: { ...b, name: v } })} width={150} />
          <ImageSlot sessionId={sessionId} slot="veto-team-b" label="Team B logo" url={b.logo_url} onUrl={u => commit({ team_b: { ...b, logo_url: u } })} size={48} />
        </div>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Map pool (7) â€” the maps the veto chooses from</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          {pool.map((p, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
              <ImageSlot sessionId={sessionId} slot={`veto-pool-${i}`} label="Art" url={p.image_url} onUrl={u => setPool(i, { image_url: u })} size={44} />
              <TextField label={`Map ${i + 1}`} value={p.name} onChange={v => setPool(i, { name: v })} width={120} disabled={started} />
            </div>
          ))}
        </div>
        <Note>Upload each map's art once here; it is used automatically on whichever card that map lands on. Map names are locked while a veto is running (Reset veto to change them).</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Veto control â€” choose the format, start, then pick a map for each step</label>
        <div style={rowStyle}>
          <Field label="Format">
            <select className="input" value={format} disabled={started}
              onChange={e => set({ format: e.target.value === 'bo5' ? 'bo5' : 'bo3' })}
              style={{ width: 160, fontSize: '0.85rem', opacity: started ? 0.6 : 1 }}>
              <option value="bo3">BO3 â€” Best of 3</option>
              <option value="bo5">BO5 â€” Best of 5</option>
            </select>
          </Field>
          <Field label={awaiting ? `Step ${curIdx + 1} â€” ${stepLabel(curIdx)}` : 'Map'}>
            <select className="input" value={mapChoice} disabled={!awaiting}
              onChange={e => setSelMap(e.target.value)}
              style={{ width: 230, fontSize: '0.85rem', opacity: awaiting ? 1 : 0.6 }}>
              <option value="">{awaiting ? 'â€” choose map â€”' : started ? 'â€” veto complete â€”' : 'â€” start the veto first â€”'}</option>
              {remaining.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </Field>
          {awaiting && curStep.type === 'pick' && (
            <Field label={`${nameOf(curStep.team === 'A' ? 'B' : 'A')} chooses starting side`}>
              <select className="input" value={selSide} onChange={e => setSelSide(e.target.value as VetoSide)} style={{ width: 200, fontSize: '0.85rem' }}>
                <option value="">â€” decide later â€”</option>
                <option value="ATTACK">ATTACK</option>
                <option value="DEFENSE">DEFENSE</option>
              </select>
            </Field>
          )}
          {!started ? (
            <button onClick={startVeto} disabled={!valid} className="btn btn-sm" style={primaryBtn(valid)}>
              <Play size={13} /> Start veto
            </button>
          ) : (
            <button onClick={confirmStep} disabled={!awaiting || !mapChoice} className="btn btn-sm" style={primaryBtn(awaiting && !!mapChoice)}>
              <Check size={13} /> Confirm {awaiting ? (curStep.type === 'ban' ? 'ban' : 'pick') : 'step'}
            </button>
          )}
          <button onClick={undoStep} disabled={!started || log.length === 0} className="btn btn-outline btn-sm" style={{ gap: 6, opacity: started && log.length > 0 ? 1 : 0.5 }}>
            <RefreshCw size={12} /> Undo last
          </button>
          <button onClick={resetVeto} disabled={!started && log.length === 0} className="btn btn-outline btn-sm" style={{ gap: 6, opacity: started || log.length > 0 ? 1 : 0.5 }}>
            <X size={12} /> Reset veto
          </button>
        </div>

        <div style={{ marginTop: '0.9rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          {!started && !valid && <span style={{ color: '#F59E0B' }}>The map pool needs 7 different map names before the veto can start.</span>}
          {!started && valid && <span>{format === 'bo3' ? 'BO3: ban, ban, pick, pick, ban, ban, decider.' : 'BO5: ban, ban, pick, pick, pick, pick, decider.'} Press Start veto to begin.</span>}
          {awaiting && <span>Step {curIdx + 1} of 7 â€” <b>{stepLabel(curIdx)}</b>. {remaining.length} maps left.</span>}
          {complete && <span>Veto complete. Maps in play order: <b>{playOrder.map((m, i) => `Map ${i + 1} ${m}`).join(' Â· ')}</b></span>}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.9rem' }}>
          {steps.map((st, i) => {
            const e = log[i]
            const isCur = awaiting && i === curIdx
            const other: VetoTeam = st.team === 'A' ? 'B' : 'A'
            return (
              <div key={i} style={{
                display: 'flex', gap: '0.7rem', alignItems: 'center', flexWrap: 'wrap', padding: '0.5rem 0.75rem', borderRadius: 8,
                background: 'var(--bg-elevated)', border: `1px solid ${isCur ? 'rgba(79,209,255,0.55)' : 'var(--border)'}`, opacity: started && !e && !isCur ? 0.6 : 1,
              }}>
                <span style={{ width: 22, fontSize: '0.75rem', color: 'var(--text-muted)' }}>#{i + 1}</span>
                <span style={{ width: 210, fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{stepLabel(i)}</span>
                <span style={{ minWidth: 110, fontSize: '0.85rem', fontWeight: 700, color: e ? '#8B5CF6' : 'var(--text-muted)' }}>{e ? e.map : st.type === 'decider' ? 'automatic' : 'â€”'}</span>
                {e && st.type === 'pick' && (
                  <select className="input" value={e.side} onChange={ev => setEntrySide(i, ev.target.value as VetoSide)} style={{ width: 230, fontSize: '0.8rem' }}>
                    <option value="">{nameOf(other)} side â€” not chosen</option>
                    <option value="ATTACK">{nameOf(other)} STARTS ATTACK</option>
                    <option value="DEFENSE">{nameOf(other)} STARTS DEFENSE</option>
                  </select>
                )}
              </div>
            )
          })}
        </div>
        <Note>Banned maps are darkened, picked maps show the pick chip plus the starting side, and the last remaining map is filled in as the decider by itself (shown with its art, name and a DECIDER chip). Team names and map art update the cards live. Undo last also removes the automatic decider.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Map cards (7) â€” filled automatically while a veto is running; manual fine-tuning below</label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {cards.map((c, i) => (
            <div key={i} style={{ display: 'flex', gap: '0.7rem', alignItems: 'flex-end', flexWrap: 'wrap', padding: '0.6rem 0.75rem', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
              <span style={{ width: 22, fontSize: '0.75rem', color: 'var(--text-muted)', paddingBottom: 8 }}>#{i + 1}</span>
              <Field label="State">
                <select className="input" value={c.state} onChange={e => setCard(i, { state: e.target.value as CardState })} style={{ width: 110, fontSize: '0.85rem' }}>
                  <option value="default">Default</option>
                  <option value="banned">Banned</option>
                  <option value="picked">Picked</option>
                  <option value="decider">Decider</option>
                </select>
              </Field>
              <ImageSlot sessionId={sessionId} slot={`veto-map-${i}`} label="Map art" url={c.image_url} onUrl={u => setCard(i, { image_url: u })} size={44} />
              <TextField label="Map name" value={c.map_name} onChange={v => setCard(i, { map_name: v })} width={130} />
              <TextField label="Action label" value={c.action} onChange={v => setCard(i, { action: v })} width={190} placeholder="TEAM A VETO MAP" />
              <TextField label="Side label (picked)" value={c.side} onChange={v => setCard(i, { side: v })} width={170} placeholder="optional" />
            </div>
          ))}
        </div>
        <Note>While a veto is running the veto control above owns these cards, so a manual edit here is replaced by the next veto action. Reset veto to go back to fully manual cards.</Note>
      </div>
    </div>
  )
}

/* ============================================================
   6. TEAM DETAILS â€” TEAM LINEUP (5 character cards + team banner)
   ============================================================ */

interface LDPlayer { name: string; image_url: string | null }
interface LDCfg {
  entrance_on: boolean; idle_on: boolean; reduced_motion: boolean
  entrance_ms: number; sweep_ms: number; fade_ms: number; intensity: number
  idle_interval_ms: number; center_emphasis: number; banner_ms: number
}
interface LDState { visible: boolean; team_name: string; team_logo_url: string | null; players: LDPlayer[]; cfg: LDCfg }

// The five supplied card artworks, in the required order:
// Left corner â†’ Left second â†’ Center â†’ Right second â†’ Right corner
const LD_ART = [
  'https://cdn.phototourl.com/member/2026-10-21-3563d6ad-c223-4f57-98d1-ae8aaeacf107.png',
  'https://cdn.phototourl.com/member/2026-10-21-49d90204-cb8d-4f30-bf5d-fc87fca53d8b.png',
  'https://cdn.phototourl.com/member/2026-10-21-903bafbc-9c03-4b0e-8ae8-cc35c65f9ae0.png',
  'https://cdn.phototourl.com/member/2026-10-21-57ae1e43-ac6c-45dd-ae14-583473ebe21b.png',
  'https://cdn.phototourl.com/member/2026-10-21-a6b3fd77-40e0-4444-a008-4830e12644fb.png',
]
const LD_CARD_NAMES = ['Left corner', 'Left second', 'Center', 'Right second', 'Right corner']

const LD_CFG_DEFAULT: LDCfg = {
  entrance_on: true, idle_on: true, reduced_motion: false,
  entrance_ms: 1000, sweep_ms: 600, fade_ms: 380, intensity: 0.9,
  idle_interval_ms: 2200, center_emphasis: 1, banner_ms: 700,
}
const LD_DEFAULT: LDState = {
  visible: false, team_name: 'GODLIKE', team_logo_url: null,
  players: LD_ART.map((u, i) => ({ name: `PLAYER ${i + 1}`, image_url: u })),
  cfg: LD_CFG_DEFAULT,
}

function LineupDetailsPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<LDState>(sessionId, 'lineup_details', LD_DEFAULT)
  const players = arr(state.players, 5, () => ({ name: '', image_url: null as string | null }))
  const cfg = { ...LD_CFG_DEFAULT, ...(state.cfg || {}) }
  const setPlayer = (i: number, patch: Partial<LDPlayer>) => set({ players: patchAt(players, i, patch) })
  const setCfg = (patch: Partial<LDCfg>) => set({ cfg: { ...cfg, ...patch } })
  const resetArt = () => set({ players: players.map((p, i) => ({ ...p, image_url: LD_ART[i] })) })

  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="lineup_details" label="Team Details" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Team banner (bottom centre)</label>
        <div style={rowStyle}>
          <ImageSlot sessionId={sessionId} slot="lineup-details-logo" label="Team logo" url={state.team_logo_url} onUrl={u => set({ team_logo_url: u })} size={64} />
          <TextField label="Team name" value={state.team_name} onChange={v => set({ team_name: v })} width={260} />
        </div>
        <Note>The "TEAM LINEUP" heading is fixed. Upload the team logo here; it is never stretched or redrawn. The four corner brackets are fixed geometry.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Character cards (5) â€” left to right</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(150px, 1fr))', gap: '0.75rem' }}>
          {players.map((p, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', padding: '0.7rem', borderRadius: 8, background: 'var(--bg-elevated)', border: `1px solid ${i === 2 ? 'rgba(79,209,255,0.45)' : 'var(--border)'}` }}>
              <ImageSlot sessionId={sessionId} slot={`lineup-details-card-${i}`} label={LD_CARD_NAMES[i]} url={p.image_url} onUrl={u => setPlayer(i, { image_url: u })} size={76} />
              <TextField label="Player name" value={p.name} onChange={v => setPlayer(i, { name: v })} width={130} />
            </div>
          ))}
        </div>
        <div style={{ marginTop: '0.75rem' }}>
          <button onClick={resetArt} className="btn btn-outline btn-sm" style={{ gap: 6 }}><RefreshCw size={12} /> Restore the 5 supplied card images</button>
        </div>
        <Note><Zap size={10} style={{ display: 'inline', color: '#8B5CF6', marginRight: 4 }} />The centre card sits highest, as in the reference. The supplied PNGs are the full card designs, shown uncropped. The name strip only appears when a name is filled in, and long names are cut with an ellipsis. If an image fails to load, the card keeps its frame and shows a placeholder.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Animation</label>
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <label style={checkStyle}><input type="checkbox" checked={cfg.entrance_on} onChange={e => setCfg({ entrance_on: e.target.checked })} /> Entrance animation</label>
          <label style={checkStyle}><input type="checkbox" checked={cfg.idle_on} onChange={e => setCfg({ idle_on: e.target.checked })} /> Idle light sweep (loops)</label>
          <label style={checkStyle}><input type="checkbox" checked={cfg.reduced_motion} onChange={e => setCfg({ reduced_motion: e.target.checked })} /> Reduced motion (testing)</label>
        </div>
        <div style={rowStyle}>
          <NumField label="Entrance (ms)" value={cfg.entrance_ms} onChange={v => setCfg({ entrance_ms: Math.max(300, Math.min(3000, v)) })} step={50} width={110} min={300} max={3000} />
          <NumField label="Banner reveal (ms)" value={cfg.banner_ms} onChange={v => setCfg({ banner_ms: Math.max(200, Math.min(2000, v)) })} step={50} width={120} min={200} max={2000} />
          <NumField label="Sweep speed (ms)" value={cfg.sweep_ms} onChange={v => setCfg({ sweep_ms: Math.max(200, Math.min(1500, v)) })} step={50} width={120} min={200} max={1500} />
          <NumField label="Fade out (ms)" value={cfg.fade_ms} onChange={v => setCfg({ fade_ms: Math.max(100, Math.min(1000, v)) })} step={50} width={110} min={100} max={1000} />
          <NumField label="Idle interval (ms)" value={cfg.idle_interval_ms} onChange={v => setCfg({ idle_interval_ms: Math.max(500, Math.min(10000, v)) })} step={100} width={130} min={500} max={10000} />
          <NumField label="Highlight (0â€“1)" value={cfg.intensity} onChange={v => setCfg({ intensity: Math.max(0, Math.min(1, v)) })} step={0.05} max={1} width={110} />
          <NumField label="Centre emphasis (0â€“2)" value={cfg.center_emphasis} onChange={v => setCfg({ center_emphasis: Math.max(0, Math.min(2, v)) })} step={0.1} max={2} width={140} />
        </div>
        <Note>Sweeps are staggered: centre card first, then the inner cards, then the outer cards. Entrance changes apply the next time you press Start. Sweep, intensity and idle changes show on a live overlay within a moment.</Note>
      </div>
    </div>
  )
}

/* ============================================================
   7. CHAMPION â€” celebration (5 character cards + trophy banner + confetti)
   Same layout as Team Details, gold celebration style, transparent canvas.
   ============================================================ */

interface CHPlayer { name: string; image_url: string | null }
interface CHCfg {
  entrance_on: boolean; idle_on: boolean; reduced_motion: boolean; confetti_on: boolean
  entrance_ms: number; sweep_ms: number; fade_ms: number; intensity: number
  idle_interval_ms: number; center_emphasis: number; banner_ms: number; confetti_count: number
}
interface CHState {
  visible: boolean; headline: string; event_name: string
  team_name: string; team_logo_url: string | null; players: CHPlayer[]; cfg: CHCfg
}

// Same five card artworks as Team Details (Left corner â†’ Left second â†’ Center â†’ Right second â†’ Right corner)
const CH_CFG_DEFAULT: CHCfg = {
  entrance_on: true, idle_on: true, reduced_motion: false, confetti_on: true,
  entrance_ms: 1200, sweep_ms: 700, fade_ms: 380, intensity: 1,
  idle_interval_ms: 1800, center_emphasis: 1, banner_ms: 800, confetti_count: 70,
}
const CH_DEFAULT: CHState = {
  visible: false, headline: 'CHAMPIONS', event_name: 'VALORANT CHAMPIONSHIP',
  team_name: 'GODLIKE', team_logo_url: null,
  players: LD_ART.map((u, i) => ({ name: `PLAYER ${i + 1}`, image_url: u })),
  cfg: CH_CFG_DEFAULT,
}

function ChampionPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<CHState>(sessionId, 'champion', CH_DEFAULT)
  const players = arr(state.players, 5, () => ({ name: '', image_url: null as string | null }))
  const cfg = { ...CH_CFG_DEFAULT, ...(state.cfg || {}) }
  const setPlayer = (i: number, patch: Partial<CHPlayer>) => set({ players: patchAt(players, i, patch) })
  const setCfg = (patch: Partial<CHCfg>) => set({ cfg: { ...cfg, ...patch } })
  const resetArt = () => set({ players: players.map((p, i) => ({ ...p, image_url: LD_ART[i] })) })

  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="champion" label="Champion" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Headline & event</label>
        <div style={rowStyle}>
          <TextField label="Headline (top)" value={state.headline} onChange={v => set({ headline: v })} width={240} placeholder="CHAMPIONS" />
          <TextField label="Event name (under headline)" value={state.event_name} onChange={v => set({ event_name: v })} width={320} placeholder="VALORANT CHAMPIONSHIP" />
        </div>
        <Note>Leave the event name empty to hide that line. The gold crown above the centre card is fixed.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Champion team banner (bottom centre)</label>
        <div style={rowStyle}>
          <ImageSlot sessionId={sessionId} slot="champion-logo" label="Team logo" url={state.team_logo_url} onUrl={u => set({ team_logo_url: u })} size={64} />
          <TextField label="Team name" value={state.team_name} onChange={v => set({ team_name: v })} width={260} />
        </div>
        <Note>The gold trophy icon and the four corner brackets are fixed. The team logo is never stretched or redrawn.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Champion roster (5) â€” left to right</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(150px, 1fr))', gap: '0.75rem' }}>
          {players.map((p, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', padding: '0.7rem', borderRadius: 8, background: 'var(--bg-elevated)', border: `1px solid ${i === 2 ? 'rgba(245,197,66,0.55)' : 'var(--border)'}` }}>
              <ImageSlot sessionId={sessionId} slot={`champion-card-${i}`} label={LD_CARD_NAMES[i]} url={p.image_url} onUrl={u => setPlayer(i, { image_url: u })} size={76} />
              <TextField label="Player name" value={p.name} onChange={v => setPlayer(i, { name: v })} width={130} />
            </div>
          ))}
        </div>
        <div style={{ marginTop: '0.75rem' }}>
          <button onClick={resetArt} className="btn btn-outline btn-sm" style={{ gap: 6 }}><RefreshCw size={12} /> Restore the 5 supplied card images</button>
        </div>
        <Note><Zap size={10} style={{ display: 'inline', color: '#F5C542', marginRight: 4 }} />The centre card sits highest and gets the gold frame, like Team Details. Long names are cut with an ellipsis. If an image fails to load, the card keeps its frame and shows a placeholder.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Celebration & animation</label>
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <label style={checkStyle}><input type="checkbox" checked={cfg.entrance_on} onChange={e => setCfg({ entrance_on: e.target.checked })} /> Entrance animation</label>
          <label style={checkStyle}><input type="checkbox" checked={cfg.confetti_on} onChange={e => setCfg({ confetti_on: e.target.checked })} /> Confetti</label>
          <label style={checkStyle}><input type="checkbox" checked={cfg.idle_on} onChange={e => setCfg({ idle_on: e.target.checked })} /> Loop sweep + confetti (off = plays once)</label>
          <label style={checkStyle}><input type="checkbox" checked={cfg.reduced_motion} onChange={e => setCfg({ reduced_motion: e.target.checked })} /> Reduced motion (testing)</label>
        </div>
        <div style={rowStyle}>
          <NumField label="Confetti pieces (0â€“160)" value={cfg.confetti_count} onChange={v => setCfg({ confetti_count: Math.max(0, Math.min(160, Math.round(v))) })} step={10} width={150} min={0} max={160} />
          <NumField label="Entrance (ms)" value={cfg.entrance_ms} onChange={v => setCfg({ entrance_ms: Math.max(300, Math.min(3000, v)) })} step={50} width={110} min={300} max={3000} />
          <NumField label="Banner reveal (ms)" value={cfg.banner_ms} onChange={v => setCfg({ banner_ms: Math.max(200, Math.min(2000, v)) })} step={50} width={120} min={200} max={2000} />
          <NumField label="Sweep speed (ms)" value={cfg.sweep_ms} onChange={v => setCfg({ sweep_ms: Math.max(200, Math.min(1500, v)) })} step={50} width={120} min={200} max={1500} />
          <NumField label="Fade out (ms)" value={cfg.fade_ms} onChange={v => setCfg({ fade_ms: Math.max(100, Math.min(1000, v)) })} step={50} width={110} min={100} max={1000} />
          <NumField label="Idle interval (ms)" value={cfg.idle_interval_ms} onChange={v => setCfg({ idle_interval_ms: Math.max(500, Math.min(10000, v)) })} step={100} width={130} min={500} max={10000} />
          <NumField label="Highlight (0â€“1)" value={cfg.intensity} onChange={v => setCfg({ intensity: Math.max(0, Math.min(1, v)) })} step={0.05} max={1} width={110} />
          <NumField label="Centre emphasis (0â€“2)" value={cfg.center_emphasis} onChange={v => setCfg({ center_emphasis: Math.max(0, Math.min(2, v)) })} step={0.1} max={2} width={140} />
        </div>
        <Note>The canvas is fully transparent: no background, only the headline, cards, banner and confetti. Sweeps are staggered centre first, then inner, then outer cards. Entrance and confetti-count changes apply the next time you press Start; sweep, intensity and idle changes show on a live overlay within a moment.</Note>
      </div>
    </div>
  )
}

/* ============================================================
   8. HUD â€” top team banners + centre BO piece + bottom-left logo box
   Full transparent 1920x1080 canvas. Every text, logo and colour is editable.
   ============================================================ */

interface HudColors { main: string; dark: string; box: string; text: string; center_text: string }
interface HudState {
  visible: boolean
  left: { name: string; logo_url: string | null }
  right: { name: string; logo_url: string | null }
  center: { text: string; logo_l_url: string | null; logo_r_url: string | null }
  bottom: { show: boolean; divider: boolean; logo_a_url: string | null; logo_b_url: string | null }
  colors: HudColors
}
const HUD_COLORS_DEFAULT: HudColors = { main: '#33DDC4', dark: '#1E9C8A', box: '#1B7A6B', text: '#FFFFFF', center_text: '#FFFFFF' }
const HUD_DEFAULT: HudState = {
  visible: false,
  left: { name: 'TARN', logo_url: null },
  right: { name: 'PP', logo_url: null },
  center: { text: 'BO1', logo_l_url: null, logo_r_url: null },
  bottom: { show: true, divider: true, logo_a_url: null, logo_b_url: null },
  colors: HUD_COLORS_DEFAULT,
}

function HudPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<HudState>(sessionId, 'hud', HUD_DEFAULT)
  const left = { ...HUD_DEFAULT.left, ...(state.left || {}) }
  const right = { ...HUD_DEFAULT.right, ...(state.right || {}) }
  const center = { ...HUD_DEFAULT.center, ...(state.center || {}) }
  const bottom = { ...HUD_DEFAULT.bottom, ...(state.bottom || {}) }
  const colors = { ...HUD_COLORS_DEFAULT, ...(state.colors || {}) }
  const setColor = (patch: Partial<HudColors>) => set({ colors: { ...colors, ...patch } })

  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="hud" label="HUD" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Top banners â€” left & right team</label>
        <div style={{ display: 'flex', gap: '2.5rem', flexWrap: 'wrap' }}>
          <div>
            <span style={{ ...sectionLabelStyle, marginBottom: '0.5rem' }}>Left team</span>
            <div style={rowStyle}>
              <ImageSlot sessionId={sessionId} slot="hud-left-logo" label="Logo" url={left.logo_url} onUrl={u => set({ left: { ...left, logo_url: u } })} size={64} />
              <TextField label="Short name" value={left.name} onChange={v => set({ left: { ...left, name: v } })} width={160} placeholder="TARN" />
            </div>
          </div>
          <div>
            <span style={{ ...sectionLabelStyle, marginBottom: '0.5rem' }}>Right team</span>
            <div style={rowStyle}>
              <TextField label="Short name" value={right.name} onChange={v => set({ right: { ...right, name: v } })} width={160} placeholder="PP" />
              <ImageSlot sessionId={sessionId} slot="hud-right-logo" label="Logo" url={right.logo_url} onUrl={u => set({ right: { ...right, logo_url: u } })} size={64} />
            </div>
          </div>
        </div>
        <Note>Long names are cut with an ellipsis inside the banner. Logos fill the square slot.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Top centre â€” match format</label>
        <div style={rowStyle}>
          <ImageSlot sessionId={sessionId} slot="hud-center-left" label="Left logo" url={center.logo_l_url} onUrl={u => set({ center: { ...center, logo_l_url: u } })} size={52} />
          <TextField label="Format text" value={center.text} onChange={v => set({ center: { ...center, text: v } })} width={120} placeholder="BO1" />
          <ImageSlot sessionId={sessionId} slot="hud-center-right" label="Right logo" url={center.logo_r_url} onUrl={u => set({ center: { ...center, logo_r_url: u } })} size={52} />
        </div>
        <Note>Empty logo slots show the built-in V mark (left) and helmet (right). Upload to replace them.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Bottom-left logo box</label>
        <div style={rowStyle}>
          <ImageSlot sessionId={sessionId} slot="hud-bottom-a" label="Logo 1 (left)" url={bottom.logo_a_url} onUrl={u => set({ bottom: { ...bottom, logo_a_url: u } })} size={76} />
          <ImageSlot sessionId={sessionId} slot="hud-bottom-b" label="Logo 2 (right)" url={bottom.logo_b_url} onUrl={u => set({ bottom: { ...bottom, logo_b_url: u } })} size={76} />
          <label style={checkStyle}><input type="checkbox" checked={bottom.show} onChange={e => set({ bottom: { ...bottom, show: e.target.checked } })} /> Show box</label>
          <label style={checkStyle}><input type="checkbox" checked={bottom.divider} onChange={e => set({ bottom: { ...bottom, divider: e.target.checked } })} /> Divider line</label>
        </div>
        <Note>Logos are fitted inside the box, never stretched. Use white or transparent PNGs for best results on the teal.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Colours</label>
        <div style={rowStyle}>
          <ColorField label="Main teal" value={colors.main} onChange={v => setColor({ main: v })} />
          <ColorField label="Dark teal (wedges)" value={colors.dark} onChange={v => setColor({ dark: v })} />
          <ColorField label="Bottom box" value={colors.box} onChange={v => setColor({ box: v })} />
          <ColorField label="Team text" value={colors.text} onChange={v => setColor({ text: v })} />
          <ColorField label="Centre text" value={colors.center_text} onChange={v => setColor({ center_text: v })} />
          <button onClick={() => setColor(HUD_COLORS_DEFAULT)} className="btn btn-outline btn-sm" style={{ gap: 6, marginBottom: 2 }}><RefreshCw size={12} /> Reset colours</button>
        </div>
        <Note>Text and logo edits update live with no animation. Start/Close plays the slide in/out.</Note>
      </div>
    </div>
  )
}

/* ============================================================
   MAIN â€” tabs (same pattern as the Match Pack tabs)
   ============================================================ */

const OBS_SIZE: Record<TabKey, string> = {
  lineups: 'strip at X100 Y860, 1725 Ã— 145',
  next_matches: 'strip at X100 Y860, 1725 Ã— 145',
  agent_select: 'bottom strip, 1920 Ã— 300',
  upper_bracket: '1281 Ã— 722 stage, scaled to fit',
  map_veto: 'panel at X212 Y670, 1498 Ã— 359',
  lineup_details: 'full transparent canvas, 1920 Ã— 1080',
  champion: 'full transparent canvas, 1920 Ã— 1080',
  hud: 'full transparent canvas, 1920 Ã— 1080',
}

export default function ValorantPackControlPanel({ sessionId, overlayBaseUrl }: { sessionId: string; overlayBaseUrl: string }) {
  const [tab, setTab] = useState<TabKey>('lineups')
  const show = (k: TabKey): React.CSSProperties => ({ display: tab === k ? 'block' : 'none' })
  const overlayUrl = (key: string) => `${overlayBaseUrl}${overlayBaseUrl.includes('?') ? '&' : '?'}overlay=${key}`
  return (
    <div>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className="btn btn-sm" style={tabBtnStyle(tab === t.key)}>{t.label}</button>
        ))}
      </div>

      <ObsUrlBar url={overlayUrl(tab)} size={OBS_SIZE[tab]} />

      <div style={show('lineups')}><LineupsPanel sessionId={sessionId} /></div>
      <div style={show('next_matches')}><NextMatchesPanel sessionId={sessionId} /></div>
      <div style={show('agent_select')}><AgentPanel sessionId={sessionId} /></div>
      <div style={show('upper_bracket')}><BracketPanel sessionId={sessionId} /></div>
      <div style={show('map_veto')}><MapVetoPanel sessionId={sessionId} /></div>
      <div style={show('lineup_details')}><LineupDetailsPanel sessionId={sessionId} /></div>
      <div style={show('champion')}><ChampionPanel sessionId={sessionId} /></div>
      <div style={show('hud')}><HudPanel sessionId={sessionId} /></div>
    </div>
  )
}
