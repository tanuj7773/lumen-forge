import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Square, Radio, Upload, RefreshCw, Plus, Trash2, X, Zap, Timer as TimerIcon, Copy, Check, ExternalLink } from 'lucide-react'
import api from '../../api/client'

/* ============================================================
   MATCH PACK â€” one control page, ten overlays.

   Each tab owns ONE namespaced key in team_data (same pattern as
   DraftPickControlPanel -> team_data.draft and
   CsLiveScoreboardControlPanel -> team_data.cs_live). The backend's
   PATCH /team-data is a shallow top-level merge, so a tab only ever
   sends its own key and never wipes a sibling.

   Keys == overlay keys == ?overlay= values in match_pack_renderer.py:
     match_round | zone_timer | mvp | overall | per_match | wwcd | map_teams
     lineup | next_matches | agent_selection

   Every panel stays mounted (hidden when its tab is inactive) so a
   pending debounced push is never lost when you switch tabs.

   Each tab has its own OBS browser-source URL:
     <overlay_url>?overlay=<key>
   ============================================================ */

type SyncStatus = 'idle' | 'pending' | 'synced' | 'error'

const TABS = [
  { key: 'match_round', label: 'Match & Round' },
  { key: 'zone_timer', label: 'Zone Timer' },
  { key: 'mvp', label: 'MVP Stats' },
  { key: 'overall', label: 'Overall Standings' },
  { key: 'per_match', label: 'Per Match Standing' },
  { key: 'wwcd', label: 'WWCD Stats' },
  { key: 'map_teams', label: 'Map Playing Team' },
  { key: 'lineup', label: 'Starting Lineup' },
  { key: 'next_matches', label: 'Upcoming Matches' },
  { key: 'agent_selection', label: 'Agent Selection' },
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
  // Dedicated upload-only endpoint: saves the file and returns its URL
  // (the URL is then stored in this panel's own team_data slice).
  fd.append('slot', slot)
  const res = await api.post('/uploads/match-pack-image', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
  return (res.data.url || res.data.file_url) as string
}

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
const num = (v: string) => (v === '' ? 0 : Number(v) || 0)

/* ---------------- shared UI ---------------- */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{label}</span>
      {children}
    </div>
  )
}

function TextField({ label, value, onChange, width = 200, placeholder }: { label: string; value: string; onChange: (v: string) => void; width?: number; placeholder?: string }) {
  return (
    <Field label={label}>
      <input className="input" value={value ?? ''} placeholder={placeholder} onChange={e => onChange(e.target.value)} style={{ width, fontSize: '0.85rem' }} />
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
    const entered = window.prompt('Enter or paste image URL (e.g. sponsor banner, team logo):', url || '')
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
function ObsUrlBar({ url }: { url: string }) {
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
        <a href={url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
          <ExternalLink size={14} />
        </a>
      </div>
      <Note>Add as an OBS Browser Source, 1920 Ã— 1080. Each tab has its own URL, so add one source per overlay.</Note>
    </div>
  )
}

/* ============================================================
   1. MATCH AND ROUND
   ============================================================ */

interface MatchRoundState { visible: boolean; event_logo_url: string | null; label: string; title: string; map_name: string }
const MATCH_ROUND_DEFAULT: MatchRoundState = { visible: false, event_logo_url: null, label: 'GRAND FINALS', title: 'MATCH 1', map_name: 'ERANGEL' }

function MatchRoundPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<MatchRoundState>(sessionId, 'match_round', MATCH_ROUND_DEFAULT)
  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="match_round" label="Match & Round" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Match Plate (bottom-left)</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <ImageSlot sessionId={sessionId} slot="match-round-logo" label="Event logo" url={state.event_logo_url} onUrl={u => set({ event_logo_url: u })} size={64} />
          <TextField label="Top label" value={state.label} onChange={v => set({ label: v })} width={170} />
          <TextField label="Match title" value={state.title} onChange={v => set({ title: v })} width={150} />
          <TextField label="Map" value={state.map_name} onChange={v => set({ map_name: v })} width={150} />
        </div>
        <Note><Zap size={10} style={{ display: 'inline', color: '#8B5CF6', marginRight: 4 }} />Text edits update live with no animation. Start / Close plays the panel-and-bolt entrance and exit.</Note>
      </div>
    </div>
  )
}

/* ============================================================
   2. ZONE CLOSING TIMER (+ auto queue)
   ============================================================ */

interface QueueItem {
  id: string
  type: 'timer' | 'alarm'   // timer = wait N after the previous item ends; alarm = fire at a clock time
  delay_sec: number
  clock: string             // "HH:MM" (alarm)
  duration: number          // seconds the bar counts down
  label: string             // optional text override
  fire_at: number | null    // epoch ms, set when armed
}
interface ZoneState {
  visible: boolean
  label: string
  default_duration: number
  run: { id: string; at: number; duration: number; label: string } | null
  queue: QueueItem[]
}
const ZONE_DEFAULT: ZoneState = { visible: false, label: 'ZONE CLOSING IN', default_duration: 10, run: null, queue: [] }
const MAX_QUEUE = 10

const fmtClock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const fmtRemain = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function ZonePanel({ sessionId }: { sessionId: string }) {
  const { state, update, set, sync, retry } = useSlice<ZoneState>(sessionId, 'zone_timer', ZONE_DEFAULT)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])

  const triggerNow = () => {
    set({ run: { id: uid(), at: Date.now(), duration: state.default_duration || 10, label: '' } })
  }

  const setItem = (i: number, patch: Partial<QueueItem>) =>
    update(p => ({ ...p, queue: p.queue.map((q, idx) => (idx === i ? { ...q, ...patch, fire_at: null } : q)) }))
  const addItem = () => {
    if (state.queue.length >= MAX_QUEUE) return
    update(p => ({ ...p, queue: [...p.queue, { id: uid(), type: 'timer', delay_sec: 300, clock: '20:00', duration: p.default_duration || 10, label: '', fire_at: null }] }))
  }
  const removeItem = (i: number) => update(p => ({ ...p, queue: p.queue.filter((_, idx) => idx !== i) }))

  // Arm: turn every row into an absolute fire time. Timer rows chain off the end
  // of the previous row; alarm rows fire at the next occurrence of their clock time.
  const arm = () => {
    const t0 = Date.now()
    update(p => {
      let cursor = t0
      const queue = p.queue.map(q => {
        let at: number
        if (q.type === 'alarm') {
          const [h, m] = q.clock.split(':').map(Number)
          const d = new Date(t0)
          d.setHours(h || 0, m || 0, 0, 0)
          if (d.getTime() <= t0) d.setDate(d.getDate() + 1)
          at = d.getTime()
        } else {
          at = cursor + q.delay_sec * 1000
        }
        cursor = at + q.duration * 1000
        return { ...q, fire_at: at }
      })
      return { ...p, queue }
    })
  }
  const disarm = () => update(p => ({ ...p, queue: p.queue.map(q => ({ ...q, fire_at: null })) }))
  const armed = state.queue.some(q => q.fire_at)

  return (
    <div>
      <div className="glass-card" style={{ ...cardStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <TextField label="Bar text" value={state.label} onChange={v => set({ label: v })} width={200} />
          <Field label="Default seconds">
            <input type="number" min={1} className="input" value={state.default_duration} onChange={e => set({ default_duration: Math.max(1, num(e.target.value)) })} style={{ width: 90, fontSize: '0.85rem' }} />
          </Field>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <SyncIndicator status={sync} onRetry={retry} />
          <button onClick={triggerNow} className="btn btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.4)', color: '#22C55E', fontWeight: 700, padding: '0.5rem 1.1rem' }}>
            <Play size={13} /> Trigger now ({state.default_duration || 10}s)
          </button>
        </div>
      </div>

      <div className="glass-card" style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.6rem' }}>
          <label style={{ ...sectionLabelStyle, marginBottom: 0 }}>Next Timers ({state.queue.length}/{MAX_QUEUE})</label>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button onClick={addItem} disabled={state.queue.length >= MAX_QUEUE} className="btn btn-outline btn-sm"><Plus size={13} /> Add timer</button>
            {armed
              ? <button onClick={disarm} className="btn btn-sm" style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#EF4444', fontWeight: 700 }}><Square size={13} /> Disarm queue</button>
              : <button onClick={arm} disabled={!state.queue.length} className="btn btn-sm" style={{ background: 'rgba(79,209,255,0.12)', border: '1px solid rgba(79,209,255,0.35)', color: '#8B5CF6', fontWeight: 700 }}><TimerIcon size={13} /> Arm queue</button>}
          </div>
        </div>

        {state.queue.length === 0 && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No timers yet. Add one, set when it fires, then arm the queue.</p>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {state.queue.map((q, i) => {
            const done = q.fire_at !== null && now > q.fire_at + q.duration * 1000
            const running = q.fire_at !== null && now >= q.fire_at && !done
            return (
              <div key={q.id} style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-end', flexWrap: 'wrap', padding: '0.6rem 0.75rem', borderRadius: 8, background: 'var(--bg-elevated)', border: `1px solid ${running ? 'rgba(34,197,94,0.4)' : 'var(--border)'}`, opacity: done ? 0.5 : 1 }}>
                <span style={{ width: 22, fontSize: '0.75rem', color: 'var(--text-muted)', paddingBottom: 8 }}>#{i + 1}</span>
                <Field label="Type">
                  <select className="input" value={q.type} onChange={e => setItem(i, { type: e.target.value as QueueItem['type'] })} style={{ fontSize: '0.85rem', width: 110 }}>
                    <option value="timer">Timer</option>
                    <option value="alarm">Alarm</option>
                  </select>
                </Field>
                {q.type === 'timer' ? (
                  <>
                    <Field label="Minutes">
                      <input type="number" min={0} className="input" value={Math.floor(q.delay_sec / 60)} onChange={e => setItem(i, { delay_sec: num(e.target.value) * 60 + (q.delay_sec % 60) })} style={{ width: 80, fontSize: '0.85rem' }} />
                    </Field>
                    <Field label="Seconds">
                      <input type="number" min={0} max={59} className="input" value={q.delay_sec % 60} onChange={e => setItem(i, { delay_sec: Math.floor(q.delay_sec / 60) * 60 + Math.min(59, num(e.target.value)) })} style={{ width: 80, fontSize: '0.85rem' }} />
                    </Field>
                  </>
                ) : (
                  <Field label="Clock time">
                    <input type="time" className="input" value={q.clock} onChange={e => setItem(i, { clock: e.target.value })} style={{ width: 120, fontSize: '0.85rem' }} />
                  </Field>
                )}
                <Field label="Bar seconds">
                  <input type="number" min={1} className="input" value={q.duration} onChange={e => setItem(i, { duration: Math.max(1, num(e.target.value)) })} style={{ width: 90, fontSize: '0.85rem' }} />
                </Field>
                <Field label="Text (optional)">
                  <input className="input" value={q.label} placeholder={state.label} onChange={e => setItem(i, { label: e.target.value })} style={{ width: 170, fontSize: '0.85rem' }} />
                </Field>
                <span style={{ fontSize: '0.75rem', color: running ? '#22C55E' : 'var(--text-muted)', minWidth: 120, paddingBottom: 8 }}>
                  {q.fire_at === null ? 'not armed' : done ? 'done' : running ? 'running now' : `fires ${fmtClock(q.fire_at)} (in ${fmtRemain(q.fire_at - now)})`}
                </span>
                <button onClick={() => removeItem(i)} className="btn btn-ghost btn-sm" style={{ color: '#EF4444', width: 30, height: 30, padding: 0, marginBottom: 2 }} title="Remove timer"><Trash2 size={14} /></button>
              </div>
            )
          })}
        </div>
        <Note>
          <b>Timer</b> waits that long after the previous row finishes (the first one counts from when you arm). <b>Alarm</b> fires at a clock time, today or tomorrow if it has passed.
          Editing a row disarms it, so re-arm after changes. Fire times run in the OBS browser source, so keep it loaded; the OBS machine and this browser should share a clock.
        </Note>
      </div>
    </div>
  )
}

/* ============================================================
   3. MVP STATS
   ============================================================ */

interface MvpState {
  visible: boolean; title: string; match_text: string; player_name: string; team_name: string
  team_logo_url: string | null; player_image_url: string | null
  finishes: number; damage: number; knockouts: number; headshots: number; survival: string
}
const MVP_DEFAULT: MvpState = { visible: false, title: 'MVP', match_text: 'DAY 3 - MATCH 14', player_name: 'SOAXSMOKER46', team_name: 'SOA ESPORTS', team_logo_url: null, player_image_url: null, finishes: 6, damage: 842, knockouts: 9, headshots: 3, survival: '27:43' }

function MvpPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<MvpState>(sessionId, 'mvp', MVP_DEFAULT)
  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="mvp" label="MVP Stats" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>MVP Card</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <ImageSlot sessionId={sessionId} slot="mvp-player" label="Player (cutout PNG)" url={state.player_image_url} onUrl={u => set({ player_image_url: u })} size={76} />
          <ImageSlot sessionId={sessionId} slot="mvp-team-logo" label="Team logo" url={state.team_logo_url} onUrl={u => set({ team_logo_url: u })} size={56} />
          <TextField label="Big title" value={state.title} onChange={v => set({ title: v })} width={110} />
          <TextField label="Day / match" value={state.match_text} onChange={v => set({ match_text: v })} width={180} />
          <TextField label="Player name" value={state.player_name} onChange={v => set({ player_name: v })} width={200} />
          <TextField label="Team name" value={state.team_name} onChange={v => set({ team_name: v })} width={180} />
        </div>
        <Note>Use a background-removed PNG for the player so only they sit on the orange panel.</Note>
      </div>
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Player Stats</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="Finishes"><input type="number" min={0} className="input" value={state.finishes ?? 0} onChange={e => set({ finishes: num(e.target.value) })} style={{ width: 90, fontSize: '0.85rem' }} /></Field>
          <Field label="Damage"><input type="number" min={0} className="input" value={state.damage ?? 0} onChange={e => set({ damage: num(e.target.value) })} style={{ width: 90, fontSize: '0.85rem' }} /></Field>
          <Field label="Knockouts"><input type="number" min={0} className="input" value={state.knockouts ?? 0} onChange={e => set({ knockouts: num(e.target.value) })} style={{ width: 90, fontSize: '0.85rem' }} /></Field>
          <Field label="Headshots"><input type="number" min={0} className="input" value={state.headshots ?? 0} onChange={e => set({ headshots: num(e.target.value) })} style={{ width: 90, fontSize: '0.85rem' }} /></Field>
          <Field label="Surv. time (m:ss)"><input className="input" value={state.survival ?? ''} placeholder="27:43" onChange={e => set({ survival: e.target.value })} style={{ width: 110, fontSize: '0.85rem' }} /></Field>
        </div>
        <Note>Stats appear in the navy panel at the bottom-left of the MVP card. Edits update live with no animation.</Note>
      </div>
    </div>
  )
}

/* ============================================================
   4 + 5. STANDINGS (shared 16-team editor)
   ============================================================ */

// WWCD (chicken dinner) icon used in the Per Match Standing overlay.
const WWCD_ICON_URL = 'https://cdn.phototourl.com/member/2026-10-10-5311a913-1675-46ef-9bb2-589f6491734f.png'
// Black on the #1 (yellow gradient) row, white on every other row.
const chickenFilter = (isTop: boolean) => (isTop ? 'brightness(0)' : 'brightness(0) invert(1)')

interface StandingTeam { name: string; logo_url: string | null; wins?: number; chicken?: boolean; fin: number; pos: number; tot: number }
const blankTeam = (): StandingTeam => ({ name: '', logo_url: null, wins: 0, chicken: false, fin: 0, pos: 0, tot: 0 })
const padTeams = (t: StandingTeam[]) => { const out = [...t]; while (out.length < 16) out.push(blankTeam()); return out.slice(0, 16) }

function TeamsEditor({ sessionId, slotPrefix, teams, showWins, onChange, showChicken = false, topIdx = 0, onPickChicken }: {
  sessionId: string; slotPrefix: string; teams: StandingTeam[]; showWins: boolean; onChange: (t: StandingTeam[]) => void
  showChicken?: boolean; topIdx?: number; onPickChicken?: (i: number) => void
}) {
  const rows = padTeams(teams)
  const setRow = (i: number, patch: Partial<StandingTeam>) => onChange(rows.map((t, idx) => (idx === i ? { ...t, ...patch } : t)))
  const numStyle: React.CSSProperties = { width: 74, fontSize: '0.82rem', padding: '0.35rem 0.5rem', textAlign: 'center' }
  const head: React.CSSProperties = { fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', textAlign: 'center' }
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '0 0 0.4rem 34px' }}>
        <span style={{ width: 44 }} />
        <span style={{ ...head, flex: 1, textAlign: 'left' }}>Team</span>
        {showChicken && <span style={{ width: 30 }} />}
        {showWins && <span style={{ ...head, width: 74 }}>Wins</span>}
        <span style={{ ...head, width: 74 }}>Fin. pts</span>
        <span style={{ ...head, width: 74 }}>Pos. pts</span>
        <span style={{ ...head, width: 74 }}>Total</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {rows.map((t, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ width: 26, fontSize: '0.72rem', color: 'var(--text-muted)' }}>{i + 1}</span>
            <ImageSlot sessionId={sessionId} slot={`${slotPrefix}-logo-${i}`} url={t.logo_url} onUrl={u => setRow(i, { logo_url: u })} size={36} />
            <input className="input" value={t.name} placeholder={`Team ${i + 1}`} onChange={e => setRow(i, { name: e.target.value })} style={{ flex: 1, fontSize: '0.85rem', padding: '0.4rem 0.6rem' }} />
            {showChicken && (
              <div onClick={() => onPickChicken?.(i)} title="Click to set as WWCD"
                style={{
                  width: 30, height: 30, flexShrink: 0, cursor: 'pointer', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: i === topIdx ? '#F4B51B' : '#0B1946', border: '1px solid var(--border)',
                }}>
                {t.chicken && <img src={WWCD_ICON_URL} alt="" style={{ width: 20, height: 20, objectFit: 'contain', filter: chickenFilter(i === topIdx) }} />}
              </div>
            )}
            {showWins && <input type="number" min={0} className="input" value={t.wins ?? 0} onChange={e => setRow(i, { wins: num(e.target.value) })} style={numStyle} />}
            <input type="number" className="input" value={t.fin} onChange={e => { const fin = num(e.target.value); setRow(i, { fin, tot: fin + t.pos }) }} style={numStyle} />
            <input type="number" className="input" value={t.pos} onChange={e => { const pos = num(e.target.value); setRow(i, { pos, tot: t.fin + pos }) }} style={numStyle} />
            <input type="number" className="input" value={t.tot} onChange={e => setRow(i, { tot: num(e.target.value) })} style={{ ...numStyle, fontWeight: 700, color: '#F4D23C' }} />
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---- 4. OVERALL STANDINGS ---- */

interface OverallState {
  visible: boolean; title: string; day_text: string; match_text: string; auto_sort: boolean; show_wins: boolean
  players: { image_url: string | null }[]; teams: StandingTeam[]
}
const OVERALL_DEFAULT: OverallState = {
  visible: false, title: 'OVERALL STANDINGS', day_text: 'DAY 3', match_text: 'MATCH 14', auto_sort: true, show_wins: true,
  players: [0, 1, 2, 3].map(() => ({ image_url: null })),
  teams: [
    { name: 'VXT', logo_url: null, wins: 3, fin: 76, pos: 55, tot: 131 },
    { name: 'IQOO RGE', logo_url: null, wins: 1, fin: 67, pos: 50, tot: 117 },
    { name: 'GODL', logo_url: null, wins: 1, fin: 91, pos: 24, tot: 115 },
  ],
}

function OverallPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<OverallState>(sessionId, 'overall', OVERALL_DEFAULT)
  const players = [0, 1, 2, 3].map(i => state.players?.[i] ?? { image_url: null })
  const setPlayer = (i: number, url: string | null) => set({ players: players.map((p, idx) => (idx === i ? { image_url: url } : p)) })
  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="overall" label="Overall Standings" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Header</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <TextField label="Title" value={state.title} onChange={v => set({ title: v })} width={220} />
          <TextField label="Day" value={state.day_text} onChange={v => set({ day_text: v })} width={110} />
          <TextField label="Match" value={state.match_text} onChange={v => set({ match_text: v })} width={110} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-muted)', paddingBottom: 8 }}>
            <input type="checkbox" checked={state.auto_sort} onChange={e => set({ auto_sort: e.target.checked })} /> Auto-sort by total
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-muted)', paddingBottom: 8 }}>
            <input type="checkbox" checked={state.show_wins} onChange={e => set({ show_wins: e.target.checked })} /> Wins column
          </label>
        </div>
      </div>
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>#1 Team â€” Player Images (slide in one by one)</label>
        <div style={{ display: 'flex', gap: '1rem' }}>
          {players.map((p, i) => (
            <ImageSlot key={i} sessionId={sessionId} slot={`overall-player-${i}`} label={`Player ${i + 1}`} url={p.image_url} onUrl={u => setPlayer(i, u)} size={72} />
          ))}
        </div>
        <Note>The #1 logo and vertical team name come from whichever team ranks first, so they follow the table.</Note>
      </div>
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Teams (16)</label>
        <TeamsEditor sessionId={sessionId} slotPrefix="overall" teams={state.teams} showWins={state.show_wins} onChange={t => set({ teams: t })} />
        <Note>Changing Fin. or Pos. points recalculates Total; you can still overwrite Total by hand. Edits update live without animation.</Note>
      </div>
    </div>
  )
}

/* ---- 5. PER MATCH STANDING ---- */

interface PerMatchState {
  visible: boolean; title: string; day_text: string; match_text: string; event_text: string
  realme_logo_url: string | null; series_logo_url: string | null; auto_sort: boolean; show_wins: boolean; teams: StandingTeam[]
}
const PER_MATCH_SAMPLE: [string, number, number][] = [
  ['SOA', 7, 10], ['IQOO RGE', 5, 6], ['CK', 5, 4], ['FS', 6, 3], ['VXT', 3, 5], ['GEN', 5, 2], ['MDL', 7, 0], ['HADS', 5, 1],
  ['GODL', 4, 0], ['BAE', 3, 0], ['4ERX', 3, 0], ['TRS', 1, 1], ['IQOO OG', 2, 0], ['THW', 2, 0], ['IQOO SOUL', 1, 0], ['RVLY', 0, 0],
]
const PER_MATCH_DEFAULT: PerMatchState = {
  visible: false, title: 'POINTS STANDINGS', day_text: 'DAY 3', match_text: 'MATCH 14',
  event_text: 'BATTLEGROUNDS MOBILE INDIA SERIES 2025 - GRAND FINALS',
  realme_logo_url: null, series_logo_url: null, auto_sort: true, show_wins: false,
  teams: PER_MATCH_SAMPLE.map(([name, fin, pos]) => ({ name, logo_url: null, wins: 0, chicken: false, fin, pos, tot: fin + pos })),
}

function PerMatchPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<PerMatchState>(sessionId, 'per_match', PER_MATCH_DEFAULT)

  const rows = padTeams(state.teams)
  const winnerIdx = rows.findIndex(t => t.chicken)
  // Index (in the editor order) of the #1 team: the one with the yellow gradient row.
  const topIdx = state.auto_sort
    ? rows.reduce((best, t, i) => (t.tot > rows[best].tot ? i : best), 0)
    : 0
  // Only one team can hold the chicken dinner; null clears it.
  const setWinner = (idx: number | null) => set({ teams: rows.map((t, i) => ({ ...t, chicken: i === idx })) })

  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="per_match" label="Per Match Standing" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Header & Branding</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <ImageSlot sessionId={sessionId} slot="per-match-realme" label="realme logo" url={state.realme_logo_url} onUrl={u => set({ realme_logo_url: u })} size={56} />
          <ImageSlot sessionId={sessionId} slot="per-match-series" label="Series logo" url={state.series_logo_url} onUrl={u => set({ series_logo_url: u })} size={56} />
          <TextField label="Title" value={state.title} onChange={v => set({ title: v })} width={200} />
          <TextField label="Day" value={state.day_text} onChange={v => set({ day_text: v })} width={100} />
          <TextField label="Match" value={state.match_text} onChange={v => set({ match_text: v })} width={100} />
        </div>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '0.9rem' }}>
          <TextField label="Event line (bottom-left)" value={state.event_text} onChange={v => set({ event_text: v })} width={460} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-muted)', paddingBottom: 8 }}>
            <input type="checkbox" checked={state.auto_sort} onChange={e => set({ auto_sort: e.target.checked })} /> Auto-sort by total
          </label>
        </div>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>WWCD (Winner Winner Chicken Dinner)</label>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <Field label="Chicken dinner team">
            <select className="input" value={winnerIdx} onChange={e => { const v = Number(e.target.value); setWinner(v >= 0 ? v : null) }} style={{ width: 260, fontSize: '0.85rem' }}>
              <option value={-1}>â€” None â€”</option>
              {rows.map((t, i) => <option key={i} value={i}>{i + 1}. {t.name || `Team ${i + 1}`}</option>)}
            </select>
          </Field>
          {winnerIdx >= 0 && (
            <div style={{
              width: 40, height: 40, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: winnerIdx === topIdx ? '#F4B51B' : '#0B1946', border: '1px solid var(--border)',
            }}>
              <img src={WWCD_ICON_URL} alt="" style={{ width: 26, height: 26, objectFit: 'contain', filter: chickenFilter(winnerIdx === topIdx) }} />
            </div>
          )}
        </div>
        <Note>The chicken icon shows in that team's row, between the team name and Fin. pts. It is black on the #1 yellow row and white on every other row.</Note>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Teams (16)</label>
        <TeamsEditor
          sessionId={sessionId} slotPrefix="per-match" teams={state.teams} showWins={false}
          onChange={t => set({ teams: t })}
          showChicken topIdx={topIdx} onPickChicken={i => setWinner(rows[i].chicken ? null : i)}
        />
      </div>
    </div>
  )
}

/* ============================================================
   6. WWCD STATS
   ============================================================ */

interface WwcdPlayer { name: string; image_url: string | null; finishes: number; damage: number; headshots: number; survival: string }
interface WwcdState {
  visible: boolean; title: string; match_text: string; title_color: string
  team: { tag: string; logo_url: string | null; flag_url: string | null }
  players: WwcdPlayer[]
}
const wp = (name: string, finishes: number, damage: number, headshots: number, survival: string): WwcdPlayer => ({ name, image_url: null, finishes, damage, headshots, survival })
const WWCD_DEFAULT: WwcdState = {
  visible: false, title: 'WWCD TEAM STATS', match_text: 'DAY 3 - MATCH 13', title_color: '#1A1A1A',
  team: { tag: 'MTR', logo_url: null, flag_url: null },
  players: [wp('MTRXPINE', 1, 369, 0, '28:17'), wp('MTRXREX', 3, 211, 1, '28:18'), wp('MTRXITSUQ', 1, 98, 0, '26:22'), wp('MTRXAIBOSAIKYO', 0, 203, 0, '26:00')],
}

function WwcdPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<WwcdState>(sessionId, 'wwcd', WWCD_DEFAULT)
  const players = [0, 1, 2, 3].map(i => state.players?.[i] ?? wp('', 0, 0, 0, '0:00'))
  const setPlayer = (i: number, patch: Partial<WwcdPlayer>) => set({ players: players.map((p, idx) => (idx === i ? { ...p, ...patch } : p)) })
  const team = state.team ?? WWCD_DEFAULT.team
  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="wwcd" label="WWCD Stats" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Title & Winner Card</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <ImageSlot sessionId={sessionId} slot="wwcd-team-logo" label="Team logo" url={team.logo_url} onUrl={u => set({ team: { ...team, logo_url: u } })} size={60} />
          <ImageSlot sessionId={sessionId} slot="wwcd-team-flag" label="Flag (optional)" url={team.flag_url} onUrl={u => set({ team: { ...team, flag_url: u } })} size={44} />
          <TextField label="Team tag" value={team.tag} onChange={v => set({ team: { ...team, tag: v } })} width={100} />
          <TextField label="Title" value={state.title} onChange={v => set({ title: v })} width={190} />
          <TextField label="Day / match" value={state.match_text} onChange={v => set({ match_text: v })} width={170} />
          <Field label="Title color">
            <select className="input" value={state.title_color} onChange={e => set({ title_color: e.target.value })} style={{ fontSize: '0.85rem', width: 130 }}>
              <option value="#1A1A1A">Dark (light bg)</option>
              <option value="#FFFFFF">White (dark bg)</option>
            </select>
          </Field>
        </div>
        <Note>Flag is optional; with none uploaded the overlay shows a Japanese flag placeholder, so upload one if the winner isn't from Japan.</Note>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        {players.map((p, i) => (
          <div key={i} className="glass-card" style={{ padding: '1.1rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end', marginBottom: '0.75rem' }}>
              <ImageSlot sessionId={sessionId} slot={`wwcd-player-${i}`} label={`Player ${i + 1}`} url={p.image_url} onUrl={u => setPlayer(i, { image_url: u })} size={64} />
              <TextField label="Name" value={p.name} onChange={v => setPlayer(i, { name: v })} width={190} />
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <Field label="Finishes"><input type="number" min={0} className="input" value={p.finishes} onChange={e => setPlayer(i, { finishes: num(e.target.value) })} style={{ width: 80, fontSize: '0.85rem' }} /></Field>
              <Field label="Damage"><input type="number" min={0} className="input" value={p.damage} onChange={e => setPlayer(i, { damage: num(e.target.value) })} style={{ width: 90, fontSize: '0.85rem' }} /></Field>
              <Field label="Headshots"><input type="number" min={0} className="input" value={p.headshots} onChange={e => setPlayer(i, { headshots: num(e.target.value) })} style={{ width: 90, fontSize: '0.85rem' }} /></Field>
              <Field label="Survival (m:ss)"><input className="input" value={p.survival} placeholder="28:17" onChange={e => setPlayer(i, { survival: e.target.value })} style={{ width: 90, fontSize: '0.85rem' }} /></Field>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ============================================================
   7. MAP PLAYING TEAM
   ============================================================ */

interface MapTeam { name: string; logo_url: string | null }
interface MapTeamsState { visible: boolean; teams: MapTeam[] }
const MAP_TEAMS_DEFAULT: MapTeamsState = { visible: false, teams: Array.from({ length: 16 }, () => ({ name: '', logo_url: null })) }

function MapTeamsPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<MapTeamsState>(sessionId, 'map_teams', MAP_TEAMS_DEFAULT)
  const teams = Array.from({ length: 16 }, (_, i) => state.teams?.[i] ?? { name: '', logo_url: null })
  const setTeam = (i: number, patch: Partial<MapTeam>) => set({ teams: teams.map((t, idx) => (idx === i ? { ...t, ...patch } : t)) })
  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="map_teams" label="Map Playing Team" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />
      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Teams on this map (4 Ã— 4 grid, row by row)</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.9rem' }}>
          {teams.map((t, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '0.5rem', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
              <span style={{ width: 18, fontSize: '0.72rem', color: 'var(--text-muted)' }}>{i + 1}</span>
              <ImageSlot sessionId={sessionId} slot={`map-team-${i}`} url={t.logo_url} onUrl={u => setTeam(i, { logo_url: u })} size={44} />
              <input className="input" value={t.name} placeholder="Tag" onChange={e => setTeam(i, { name: e.target.value })} style={{ flex: 1, minWidth: 0, fontSize: '0.82rem', padding: '0.35rem 0.5rem' }} />
            </div>
          ))}
        </div>
        <Note>Start plays the diagonal gold wipe, then the logos pop in along the same diagonal. Logo edits while live don't re-animate.</Note>
      </div>
    </div>
  )
}

/* ============================================================
   8. STARTING TEAM LINEUP
   ============================================================ */

interface LineupPlayer { name: string; image_url: string | null }
interface LineupState { visible: boolean; title_1: string; title_2: string; players: LineupPlayer[] }

const LINEUP_DEFAULT: LineupState = {
  visible: false,
  title_1: 'STARTING TEAM',
  title_2: 'LINEUP',
  players: Array.from({ length: 5 }, (_, i) => ({ name: `PLAYER ${i + 1}`, image_url: null })),
}

function LineupPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<LineupState>(sessionId, 'lineup', LINEUP_DEFAULT)

  const players: LineupPlayer[] = Array.from(
    { length: 5 },
    (_, i): LineupPlayer => state.players?.[i] ?? { name: '', image_url: null },
  )

  const setPlayer = (i: number, patch: Partial<LineupPlayer>) =>
    set({ players: players.map((p, idx) => (idx === i ? { ...p, ...patch } : p)) })

  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="lineup" label="Starting Lineup" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Heading (two lines)</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <TextField label="Line 1" value={state.title_1} onChange={v => set({ title_1: v })} width={220} />
          <TextField label="Line 2" value={state.title_2} onChange={v => set({ title_2: v })} width={180} />
        </div>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Players (5)</label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {players.map((p, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <span style={{ width: 18, fontSize: '0.72rem', color: 'var(--text-muted)' }}>{i + 1}</span>
              <ImageSlot sessionId={sessionId} slot={`lineup-player-${i}`} url={p.image_url} onUrl={u => setPlayer(i, { image_url: u })} size={52} />
              <input
                className="input"
                value={p.name}
                placeholder={`Player ${i + 1}`}
                onChange={e => setPlayer(i, { name: e.target.value })}
                style={{ width: 260, fontSize: '0.85rem' }}
              />
            </div>
          ))}
        </div>
        <Note>
          Portraits are cropped to fill the 90 Ã— 96 box (face and upper body work best). Long names are cut with "â€¦" so
          they never touch the next slot. Edits update live with no animation.
        </Note>
      </div>
    </div>
  )
}

/* ============================================================
   9. UPCOMING MATCHES
   ============================================================ */

interface NmTeam { name: string; logo_url: string | null }
interface NmGame { label: string; team_a: NmTeam; team_b: NmTeam }
interface NextMatchesState { visible: boolean; title_1: string; title_2: string; games: NmGame[] }

const NM_GAME = (label: string): NmGame => ({
  label,
  team_a: { name: 'NSE', logo_url: null },
  team_b: { name: 'GODL', logo_url: null },
})

const NEXT_MATCHES_DEFAULT: NextMatchesState = {
  visible: false,
  title_1: 'UPCOMING',
  title_2: 'MATCHES',
  games: [NM_GAME('GAME 1'), NM_GAME('GAME 2')],
}

function NextMatchesPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<NextMatchesState>(sessionId, 'next_matches', NEXT_MATCHES_DEFAULT)

  const games: NmGame[] = [0, 1].map(i => state.games?.[i] ?? NM_GAME(`GAME ${i + 1}`))

  const setGame = (i: number, patch: Partial<NmGame>) =>
    set({ games: games.map((g, idx) => (idx === i ? { ...g, ...patch } : g)) })

  const teamRow = (gi: number, key: 'team_a' | 'team_b', title: string) => {
    const t = games[gi][key]
    return (
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <span style={{ width: 52, fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
          {title}
        </span>
        <ImageSlot
          sessionId={sessionId}
          slot={`next-g${gi + 1}-${key}`}
          url={t.logo_url}
          onUrl={u => setGame(gi, { [key]: { ...t, logo_url: u } } as Partial<NmGame>)}
          size={44}
        />
        <input
          className="input"
          value={t.name}
          placeholder="Team"
          onChange={e => setGame(gi, { [key]: { ...t, name: e.target.value } } as Partial<NmGame>)}
          style={{ width: 200, fontSize: '0.85rem' }}
        />
      </div>
    )
  }

  return (
    <div>
      <OverlayBar sessionId={sessionId} overlay="next_matches" label="Upcoming Matches" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Centre Title</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <TextField label="Small line (white)" value={state.title_1} onChange={v => set({ title_1: v })} width={180} />
          <TextField label="Big line (teal)" value={state.title_2} onChange={v => set({ title_2: v })} width={180} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        {games.map((g, gi) => (
          <div key={gi} className="glass-card" style={{ padding: '1.1rem' }}>
            <label style={sectionLabelStyle}>{gi === 0 ? 'Left matchup' : 'Right matchup'}</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <TextField label="Game label" value={g.label} onChange={v => setGame(gi, { label: v })} width={140} />
              {teamRow(gi, 'team_a', 'Team A')}
              {teamRow(gi, 'team_b', 'Team B')}
            </div>
          </div>
        ))}
      </div>

      <Note>
        Team A sits on the left of VS, Team B on the right. Logos are centred and never stretched; names wider than
        their column are squeezed to fit.
      </Note>
    </div>
  )
}

/* ============================================================
   10. AGENT SELECTION
   ============================================================ */

interface AgCard { agent: string; player: string; image_url: string | null; glow: boolean }
interface AgTeam { team_name: string; logo_url: string | null; side: string; score: number }
interface AgGlow { intensity: number; fade_in: number; peak: number; fade_out: number; pause: number; sweep: number }
interface AgMap { name: string; image_url: string | null; glow: boolean }
interface AgentSelectionState {
  visible: boolean
  event_logo_url: string | null
  event_text: string
  left: AgTeam
  right: AgTeam
  map: AgMap
  left_cards: AgCard[]
  right_cards: AgCard[]
  glow: AgGlow
}

const agCard = (agent = '', glow = false): AgCard => ({ agent, player: '', image_url: null, glow })

const AGENT_DEFAULT: AgentSelectionState = {
  visible: false,
  event_logo_url: null,
  event_text: 'VALORANT CHAMPIONS',
  left: { team_name: '100T', logo_url: null, side: 'DEF', score: 0 },
  right: { team_name: 'NRG', logo_url: null, side: 'ATK', score: 0 },
  map: { name: 'HAVEN', image_url: null, glow: false },
  left_cards: [agCard('OMEN', true), agCard('CYPHER'), agCard('NEON'), agCard('PHOENIX'), agCard('CHAMBER')],
  right_cards: [agCard('SOVA'), agCard(), agCard(), agCard(), agCard()],
  glow: { intensity: 1, fade_in: 300, peak: 200, fade_out: 450, pause: 2000, sweep: 950 },
}

const VALORANT_AGENTS = [
  'ASTRA', 'BREACH', 'BRIMSTONE', 'CHAMBER', 'CLOVE', 'CYPHER', 'DEADLOCK', 'FADE', 'GEKKO', 'HARBOR',
  'ISO', 'JETT', 'KAY/O', 'KILLJOY', 'NEON', 'OMEN', 'PHOENIX', 'RAZE', 'REYNA', 'SAGE', 'SKYE', 'SOVA',
  'TEJO', 'VETO', 'VIPER', 'VYSE', 'WAYLAY', 'YORU',
]
const VALORANT_MAPS = [
  'ABYSS', 'ASCENT', 'BIND', 'BREEZE', 'CORRODE', 'FRACTURE', 'HAVEN', 'ICEBOX', 'LOTUS', 'PEARL', 'SPLIT', 'SUNSET',
]

function AgentRows({ sessionId, prefix, cards, onChange }: {
  sessionId: string; prefix: string; cards: AgCard[]; onChange: (next: AgCard[]) => void
}) {
  const setCard = (i: number, patch: Partial<AgCard>) =>
    onChange(cards.map((c, idx) => (idx === i ? { ...c, ...patch } : c)))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {cards.map((c, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ width: 16, fontSize: '0.72rem', color: 'var(--text-muted)' }}>{i + 1}</span>
          <ImageSlot sessionId={sessionId} slot={`${prefix}-${i}`} url={c.image_url} onUrl={u => setCard(i, { image_url: u })} size={44} />
          <input
            className="input"
            list="valorant-agents"
            value={c.agent}
            placeholder="Agent"
            onChange={e => setCard(i, { agent: e.target.value.toUpperCase() })}
            style={{ width: 120, fontSize: '0.82rem', padding: '0.4rem 0.6rem' }}
          />
          <input
            className="input"
            value={c.player}
            placeholder="Player (optional)"
            onChange={e => setCard(i, { player: e.target.value })}
            style={{ flex: 1, minWidth: 0, fontSize: '0.82rem', padding: '0.4rem 0.6rem' }}
          />
          <label title="Light blink on this card" style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            <input type="checkbox" checked={!!c.glow} onChange={e => setCard(i, { glow: e.target.checked })} /> Glow
          </label>
        </div>
      ))}
    </div>
  )
}

function AgentSelectionPanel({ sessionId }: { sessionId: string }) {
  const { state, set, sync, retry } = useSlice<AgentSelectionState>(sessionId, 'agent_selection', AGENT_DEFAULT)

  const left: AgTeam = state.left ?? AGENT_DEFAULT.left
  const right: AgTeam = state.right ?? AGENT_DEFAULT.right
  const map: AgMap = state.map ?? AGENT_DEFAULT.map
  const glow: AgGlow = { ...AGENT_DEFAULT.glow, ...(state.glow ?? {}) }

  const pad5 = (c: AgCard[] | undefined): AgCard[] =>
    Array.from({ length: 5 }, (_, i): AgCard => c?.[i] ?? agCard())
  const leftCards = pad5(state.left_cards)
  const rightCards = pad5(state.right_cards)

  const teamBox = (title: string, key: 'left' | 'right', t: AgTeam, slot: string) => (
    <div className="glass-card" style={{ padding: '1.1rem' }}>
      <label style={sectionLabelStyle}>{title}</label>
      <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <ImageSlot
          sessionId={sessionId}
          slot={slot}
          label="Logo"
          url={t.logo_url}
          onUrl={u => set({ [key]: { ...t, logo_url: u } } as Partial<AgentSelectionState>)}
          size={52}
        />
        <TextField
          label="Team name"
          value={t.team_name}
          onChange={v => set({ [key]: { ...t, team_name: v } } as Partial<AgentSelectionState>)}
          width={130}
        />
        <Field label="Side">
          <select
            className="input"
            value={t.side}
            onChange={e => set({ [key]: { ...t, side: e.target.value } } as Partial<AgentSelectionState>)}
            style={{ width: 80, fontSize: '0.85rem' }}
          >
            <option value="DEF">DEF</option>
            <option value="ATK">ATK</option>
            <option value="">â€”</option>
          </select>
        </Field>
        <Field label="Dots lit">
          <select
            className="input"
            value={t.score}
            onChange={e => set({ [key]: { ...t, score: Number(e.target.value) } } as Partial<AgentSelectionState>)}
            style={{ width: 70, fontSize: '0.85rem' }}
          >
            {[0, 1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </Field>
      </div>
    </div>
  )

  const glowNum = (label: string, key: keyof AgGlow, step: number, width = 90) => (
    <Field label={label}>
      <input
        type="number"
        min={0}
        step={step}
        className="input"
        value={glow[key]}
        onChange={e => set({ glow: { ...glow, [key]: num(e.target.value) } })}
        style={{ width, fontSize: '0.85rem' }}
      />
    </Field>
  )

  return (
    <div>
      <datalist id="valorant-agents">{VALORANT_AGENTS.map(a => <option key={a} value={a} />)}</datalist>
      <datalist id="valorant-maps">{VALORANT_MAPS.map(m => <option key={m} value={m} />)}</datalist>

      <OverlayBar sessionId={sessionId} overlay="agent_selection" label="Agent Selection" visible={state.visible} onVisible={v => set({ visible: v })} sync={sync} onRetry={retry} />

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Tournament (centre of header)</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <ImageSlot sessionId={sessionId} slot="agent-event-logo" label="Event logo" url={state.event_logo_url} onUrl={u => set({ event_logo_url: u })} size={56} />
          <TextField label="Event text" value={state.event_text} onChange={v => set({ event_text: v })} width={260} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.25rem' }}>
        {teamBox('Left team', 'left', left, 'agent-left-logo')}
        {teamBox('Right team', 'right', right, 'agent-right-logo')}
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Map (centre card)</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <ImageSlot sessionId={sessionId} slot="agent-map" label="Map art" url={map.image_url} onUrl={u => set({ map: { ...map, image_url: u } })} size={64} />
          <Field label="Map name">
            <input
              className="input"
              list="valorant-maps"
              value={map.name}
              onChange={e => set({ map: { ...map, name: e.target.value.toUpperCase() } })}
              style={{ width: 180, fontSize: '0.85rem' }}
            />
          </Field>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-muted)', paddingBottom: 8 }}>
            <input type="checkbox" checked={!!map.glow} onChange={e => set({ map: { ...map, glow: e.target.checked } })} /> Light blink
          </label>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.25rem' }}>
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <label style={sectionLabelStyle}>Left agents</label>
          <AgentRows sessionId={sessionId} prefix="agent-left" cards={leftCards} onChange={c => set({ left_cards: c })} />
        </div>
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <label style={sectionLabelStyle}>Right agents</label>
          <AgentRows sessionId={sessionId} prefix="agent-right" cards={rightCards} onChange={c => set({ right_cards: c })} />
        </div>
      </div>

      <div className="glass-card" style={cardStyle}>
        <label style={sectionLabelStyle}>Light-blink tuning (applies to every card with Glow ticked)</label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          {glowNum('Intensity (0â€“1.5)', 'intensity', 0.1, 110)}
          {glowNum('Fade in (ms)', 'fade_in', 50)}
          {glowNum('Peak (ms)', 'peak', 50)}
          {glowNum('Fade out (ms)', 'fade_out', 50)}
          {glowNum('Sweep (ms)', 'sweep', 50)}
          {glowNum('Pause (ms)', 'pause', 100)}
          <button className="btn btn-outline btn-sm" onClick={() => set({ glow: AGENT_DEFAULT.glow })}>Reset</button>
        </div>
        <Note>
          <Zap size={10} style={{ display: 'inline', color: '#8B5CF6', marginRight: 4 }} />
          Only Left agent 1 blinks by default so the effect can be judged on its own. The blink loops while the overlay
          is live. Changing an agent or the map gives that card a one-off edge flash. Cards never animate their position
          on edits; only Start / Close play the entrance.
        </Note>
      </div>
    </div>
  )
}

/* ============================================================
   MAIN â€” tabs (same pattern as the Draft / Live Scoreboard tabs)
   ============================================================ */

export default function MatchPackControlPanel({ sessionId, overlayBaseUrl }: { sessionId: string; overlayBaseUrl: string }) {
  const [tab, setTab] = useState<TabKey>('match_round')
  const show = (k: TabKey): React.CSSProperties => ({ display: tab === k ? 'block' : 'none' })
  const overlayUrl = (key: string) => `${overlayBaseUrl}${overlayBaseUrl.includes('?') ? '&' : '?'}overlay=${key}`
  return (
    <div>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className="btn btn-sm" style={tabBtnStyle(tab === t.key)}>{t.label}</button>
        ))}
      </div>

      <ObsUrlBar url={overlayUrl(tab)} />

      <div style={show('match_round')}><MatchRoundPanel sessionId={sessionId} /></div>
      <div style={show('zone_timer')}><ZonePanel sessionId={sessionId} /></div>
      <div style={show('mvp')}><MvpPanel sessionId={sessionId} /></div>
      <div style={show('overall')}><OverallPanel sessionId={sessionId} /></div>
      <div style={show('per_match')}><PerMatchPanel sessionId={sessionId} /></div>
      <div style={show('wwcd')}><WwcdPanel sessionId={sessionId} /></div>
      <div style={show('map_teams')}><MapTeamsPanel sessionId={sessionId} /></div>
      <div style={show('lineup')}><LineupPanel sessionId={sessionId} /></div>
      <div style={show('next_matches')}><NextMatchesPanel sessionId={sessionId} /></div>
      <div style={show('agent_selection')}><AgentSelectionPanel sessionId={sessionId} /></div>
    </div>
  )
}
