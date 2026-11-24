import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Copy, Check, ExternalLink, Clock, Plus, Minus, Trash2, Zap, Upload, X, RefreshCw, Play, Square, Radio, RotateCcw, Download, Move } from 'lucide-react'
import api from '../../api/client'
import OverlayLayoutEditor, { type OverlayLayout } from './OverlayLayoutEditor'
import AutomatedCapture from './AutomatedCapture'
import DraftPickControlPanel from './DraftPickControlPanel'
import CsLiveScoreboardControlPanel from './CsLiveScoreboardControlPanel'
import MapBanControlPanel from './MapBanControlPanel'
import TrioAuxOverlaysPanel from './TrioAuxOverlaysPanel'
import JuxKraftonAuxOverlaysPanel from './JuxKraftonAuxOverlaysPanel'
import MatchPackControlPanel from './MatchPackControlPanel'
import ValorantPackControlPanel from './ValorantPackControlPanel'

const TIER_COLORS = { silver: '#C0C0C0', gold: '#FFD700', platinum: '#8B5CF6' }

const ANIMATIONS = [
  { value: 'slide', label: 'Slide', hint: 'Leaderboard slides in/out from the side' },
  { value: 'fade', label: 'Fade', hint: 'Leaderboard fades in/out' },
  { value: 'pop', label: 'Pop', hint: 'Leaderboard pops/bounces in, shrinks out' },
]

const CANONICAL_COLUMNS = ['rank', 'team', 'alive', 'kills', 'total', 'overall'] as const
type ColumnKey = typeof CANONICAL_COLUMNS[number]
const COLUMN_LABELS: Record<ColumnKey, string> = {
  rank: 'Rank', team: 'Team', alive: 'Alive', kills: 'Kills', total: 'Total Points', overall: 'Overall Points',
}

const DEFAULT_PLACEMENT_ROWS = [
  { rank: 1, points: 12 }, { rank: 2, points: 9 }, { rank: 3, points: 8 },
  { rank: 4, points: 7 }, { rank: 5, points: 6 }, { rank: 6, points: 5 },
  { rank: 7, points: 4 }, { rank: 8, points: 3 }, { rank: 9, points: 2 },
  { rank: 10, points: 1 }, { rank: 11, points: 1 }, { rank: 12, points: 1 },
]

// Default range-shorthand text shown for a fresh solo session. Editable
// freely — parsed into `placement` (exact ranks) + `placement_ranges`
// (everything else) on every change.
const DEFAULT_SOLO_RANGE_TEXT = '1=12, 2=9, 3=8, 4=7, 5=6, 6=5, 7=4, 8=3, 9=2, 10=1, 11-70=0'

type SessionMode = 'squad' | 'solo'

interface Team {
  team: string
  logo?: string
  alive: number
  elims: number
  players?: string[]
  manual_points?: number | null
  kill_points?: number
  placement_points?: number
  total_points?: number
  auto_total_points?: number
  overall_points?: number
  elimination_order?: number | null
  cumulative_points?: number
}

interface PlacementRow { rank: number; points: number }
interface PlacementRange { from: number; to: number; points: number }
interface PointRules {
  placement: Record<string, number>
  placement_ranges?: PlacementRange[]
  per_kill: number
}

interface SessionData {
  id: string
  template_id: number
  template_name: string
  tier: string
  status: string
  expires_at: string | null
  overlay_url: string
  team_data: {
    mode?: SessionMode
    animation?: string
    visible?: boolean
    teams?: Team[]
    point_rules?: PointRules
    visible_columns?: string[]
    match_number?: number
    match_history?: any[]
    layout?: OverlayLayout
  }
}

function Countdown({ expiresAt }: { expiresAt: string }) {
  const diff = new Date(expiresAt).getTime() - Date.now()
  if (diff <= 0) return <span style={{ color: '#EF4444', fontSize: '0.85rem' }}>Expired</span>
  const h = Math.floor(diff / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: h < 1 ? '#F59E0B' : '#22C55E', fontSize: '0.85rem', fontFamily: 'Syne, sans-serif' }}>
      <Clock size={13} /> {h}h {m}m remaining
    </span>
  )
}

const emptyTeam = (n: number): Team => ({ team: `Team ${n}`, logo: '', alive: 4, elims: 0, cumulative_points: 0 })
const emptyPlayer = (n: number): Team => ({ team: `Player ${n}`, logo: '', alive: 1, elims: 0, cumulative_points: 0 })

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val))

// Parses "1=12, 2=9, 4-10=1, 11-70=0" into an exact-rank map plus a list
// of ranges. Silently skips malformed segments instead of throwing, since
// this runs on every keystroke.
function parsePlacementRangeText(input: string): { placement: Record<string, number>; placement_ranges: PlacementRange[] } {
  const placement: Record<string, number> = {}
  const placement_ranges: PlacementRange[] = []

  input.split(',').map(s => s.trim()).filter(Boolean).forEach(part => {
    const eqIdx = part.indexOf('=')
    if (eqIdx === -1) return
    const rankPart = part.slice(0, eqIdx).trim()
    const points = Number(part.slice(eqIdx + 1).trim())
    if (Number.isNaN(points)) return

    if (rankPart.includes('-')) {
      const [fromStr, toStr] = rankPart.split('-').map(s => s.trim())
      const from = Number(fromStr)
      const to = Number(toStr)
      if (!Number.isNaN(from) && !Number.isNaN(to) && from <= to) {
        placement_ranges.push({ from, to, points })
      }
    } else {
      const rank = Number(rankPart)
      if (!Number.isNaN(rank)) placement[String(rank)] = points
    }
  })

  return { placement, placement_ranges }
}

// Inverse of parsePlacementRangeText — used to populate the textbox when
// loading a session that already has point_rules saved.
function stringifyPlacementRules(placement: Record<string, number>, ranges: PlacementRange[]): string {
  const exactParts = Object.entries(placement)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([rank, points]) => `${rank}=${points}`)
  const rangeParts = ranges.map(r => `${r.from}-${r.to}=${r.points}`)
  const combined = [...exactParts, ...rangeParts].join(', ')
  return combined || DEFAULT_SOLO_RANGE_TEXT
}

// Small +/- stepper for quick live-match adjustments (alive count, elim count)
function Stepper({
  value, min, max, onChange, activeColor,
}: {
  value: number
  min: number
  max: number
  onChange: (next: number) => void
  activeColor: string
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
      <button
        type="button"
        onClick={() => onChange(clamp(value - 1, min, max))}
        disabled={value <= min}
        style={{
          width: 26, height: 26, borderRadius: 6, flexShrink: 0,
          border: '1px solid var(--border)', background: 'var(--bg-elevated)',
          color: value <= min ? 'var(--text-muted)' : '#F1F5F9',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: value <= min ? 'not-allowed' : 'pointer', padding: 0,
          opacity: value <= min ? 0.4 : 1,
        }}
      >
        <Minus size={12} />
      </button>
      <span style={{
        width: 26, textAlign: 'center', fontSize: '0.9rem', fontWeight: 700,
        fontFamily: 'Syne, sans-serif', color: activeColor, flexShrink: 0,
      }}>
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(clamp(value + 1, min, max))}
        disabled={value >= max}
        style={{
          width: 26, height: 26, borderRadius: 6, flexShrink: 0,
          border: '1px solid var(--border)', background: 'var(--bg-elevated)',
          color: value >= max ? 'var(--text-muted)' : '#F1F5F9',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: value >= max ? 'not-allowed' : 'pointer', padding: 0,
          opacity: value >= max ? 0.4 : 1,
        }}
      >
        <Plus size={12} />
      </button>
    </div>
  )
}

export default function SessionControlPage() {
  const { id } = useParams<{ id: string }>()

  const [session, setSession] = useState<SessionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [teams, setTeams] = useState<Team[]>([])
  const [animation, setAnimation] = useState('slide')
  const [copied, setCopied] = useState(false)

  // squad = existing 4-life team overlay. solo = 1-life player overlay,
  // top 12 by overall points. Set once when the session is created;
  // changing it here just changes how THIS control page behaves — it's
  // sent along with every team-data push so the backend resets the right
  // alive-count on "New Match".
  const [mode, setMode] = useState<SessionMode>('squad')

  const [csTab, setCsTab] = useState<'draft' | 'live'>('draft')

  // Whether the overlay is currently showing on stream. This is SEPARATE
  // from data sync — editing teams never changes this, only Start/Close do.
  const [live, setLive] = useState(false)
  const [toggling, setToggling] = useState(false)

  // â”€â”€ Points system state â”€â”€
  const [placementRows, setPlacementRows] = useState<PlacementRow[]>(DEFAULT_PLACEMENT_ROWS)
  const [rangeText, setRangeText] = useState(DEFAULT_SOLO_RANGE_TEXT)
  const [perKill, setPerKill] = useState(1)
  const [visibleColumns, setVisibleColumns] = useState<string[]>([...CANONICAL_COLUMNS])

  // â”€â”€ Match tracking state â”€â”€
  const [matchNumber, setMatchNumber] = useState(1)
  const [matchHistoryCount, setMatchHistoryCount] = useState(0)
  const [startingNewMatch, setStartingNewMatch] = useState(false)

  // â”€â”€ Overlay position/resize ("Adjust Overlay") state â”€â”€
  const [layout, setLayout] = useState<OverlayLayout | undefined>(undefined)
  const [showLayoutEditor, setShowLayoutEditor] = useState(false)

  // â”€â”€ Per-team roster expand/collapse (squad mode only) â”€â”€
  const [expandedTeam, setExpandedTeam] = useState<number | null>(null)

  const [syncStatus, setSyncStatus] = useState<'idle' | 'pending' | 'synced' | 'error'>('idle')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isFirstLoad = useRef(true)
  const skipNextPush = useRef(false)
  const lastPayloadRef = useRef<{ teams: Team[]; animation: string; pointRules: PointRules; visibleColumns: string[]; mode: SessionMode } | null>(null)

  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null)
  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({})

  // Draft-pick sessions (cs_char_pick) are fully owned by DraftPickControlPanel —
  // this page's own team-data state must never load or push for them. Checked
  // via a ref (not state) so the load/push effects below can bail out
  // synchronously without waiting on a re-render.
  const isDraftPickSession = useRef(false)

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await api.get(`/sessions/${id}`)
        const found = res.data as SessionData
        setSession(found)

        // Bail out immediately for draft-pick sessions — don't hydrate any
        // of the squad/solo team-data state, so the push effect below has
        // nothing stale to sync back and overwrite DraftPickControlPanel's data with.
        if (found.template_name === 'CLASH SQUAD OVERLAY') {
          isDraftPickSession.current = true
          setLoading(false)
          return
        }

        if (found.template_id === 12 || found.template_id === 13) {
          isDraftPickSession.current = true  // stops this page from loading/pushing squad data for match pack
          setLoading(false)
          return
        }

        const loadedMode: SessionMode = found.team_data?.mode || 'squad'
        setMode(loadedMode)
        setTeams(
          found.team_data?.teams?.length
            ? found.team_data.teams
            : loadedMode === 'solo'
              ? [emptyPlayer(1), emptyPlayer(2)]
              : [emptyTeam(1), emptyTeam(2)]
        )
        setAnimation(found.team_data?.animation || 'slide')
        setLive(!!found.team_data?.visible)
        setMatchNumber(found.team_data?.match_number || 1)
        setMatchHistoryCount(found.team_data?.match_history?.length || 0)
        setLayout(found.team_data?.layout)

        const pr = found.team_data?.point_rules
        if (pr?.placement || pr?.placement_ranges?.length) {
          if (loadedMode === 'solo') {
            setRangeText(stringifyPlacementRules(pr.placement || {}, pr.placement_ranges || []))
          } else {
            const rows = Object.entries(pr.placement || {})
              .map(([rank, points]) => ({ rank: Number(rank), points: Number(points) }))
              .sort((a, b) => a.rank - b.rank)
            setPlacementRows(rows.length ? rows : DEFAULT_PLACEMENT_ROWS)
          }
          setPerKill(pr.per_kill ?? 1)
        }
        if (found.team_data?.visible_columns?.length) {
          setVisibleColumns(found.team_data.visible_columns)
        }
      } catch (err) {
        console.error(err)
        setError('Could not load this session.')
      } finally {
        setLoading(false)
      }
    }
    if (id) load()
  }, [id])

  const buildPointRules = useCallback((): PointRules => {
    if (mode === 'solo') {
      const { placement, placement_ranges } = parsePlacementRangeText(rangeText)
      return { placement, placement_ranges, per_kill: perKill }
    }
    const placement: Record<string, number> = {}
    placementRows.forEach(r => { placement[String(r.rank)] = r.points })
    return { placement, per_kill: perKill }
  }, [mode, placementRows, rangeText, perKill])

  // Auto-push TEAM DATA (+ points system + columns + mode) to OBS, debounced
  // ~600ms after the last edit. Silent update on the overlay — never plays
  // an animation, and never changes whether the overlay is shown or hidden.
  const pushUpdate = useCallback(async (
    nextTeams: Team[],
    nextAnimation: string,
    nextPointRules: PointRules,
    nextVisibleColumns: string[],
    nextMode: SessionMode,
  ) => {
    if (!id) return
    const orderedColumns = CANONICAL_COLUMNS.filter(c => nextVisibleColumns.includes(c))
    lastPayloadRef.current = { teams: nextTeams, animation: nextAnimation, pointRules: nextPointRules, visibleColumns: orderedColumns, mode: nextMode }
    setSyncStatus('pending')
    try {
      const res = await api.patch(`/sessions/${id}/team-data`, {
        team_data: {
          mode: nextMode,
          animation: nextAnimation,
          teams: nextTeams,
          point_rules: nextPointRules,
          visible_columns: orderedColumns,
        },
      })
      setSyncStatus('synced')
      // Reflect computed fields (kill_points/placement_points/total_points)
      // back into the team rows without triggering another push cycle.
      const updatedTeams = res.data?.team_data?.teams
      if (updatedTeams) {
        skipNextPush.current = true
        setTeams(updatedTeams)
      }
    } catch (err) {
      console.error(err)
      setSyncStatus('error')
    }
  }, [id])

  const retrySync = () => {
    if (lastPayloadRef.current) {
      pushUpdate(lastPayloadRef.current.teams, lastPayloadRef.current.animation, lastPayloadRef.current.pointRules, lastPayloadRef.current.visibleColumns, lastPayloadRef.current.mode)
    } else {
      pushUpdate(teams, animation, buildPointRules(), visibleColumns, mode)
    }
  }

  useEffect(() => {
    // Draft-pick sessions never push team-data from this page — see
    // isDraftPickSession comment above the load effect.
    if (isDraftPickSession.current) return
    if (isFirstLoad.current) {
      isFirstLoad.current = false
      return
    }
    if (skipNextPush.current) {
      skipNextPush.current = false
      return
    }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      pushUpdate(teams, animation, buildPointRules(), visibleColumns, mode)
    }, 600)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teams, animation, placementRows, rangeText, perKill, visibleColumns, mode, pushUpdate])

  // Start / Close — the ONLY actions that trigger the overlay's in/out animation.
  const toggleLive = async () => {
    if (!id || toggling) return
    const nextVisible = !live
    setToggling(true)
    try {
      await api.post(`/sessions/${id}/visibility`, { visible: nextVisible })
      setLive(nextVisible)
    } catch (err) {
      console.error(err)
      alert(`Failed to ${nextVisible ? 'start' : 'close'} the overlay. Try again.`)
    } finally {
      setToggling(false)
    }
  }

  // New Match — archives current points into cumulative_points, resets
  // alive/elims/manual overrides so the next match starts clean (alive
  // resets to 1 for solo, 4 for squad — handled server-side via `mode`).
  // This never touches Start/Close visibility.
  const startNewMatch = async () => {
    if (!id || startingNewMatch) return
    const confirmed = window.confirm(
      `Start Match ${matchNumber + 1}? This archives current points into the Overall total and resets Alive/Kills for all ${mode === 'solo' ? 'players' : 'teams'}. This cannot be undone.`
    )
    if (!confirmed) return

    setStartingNewMatch(true)
    try {
      const res = await api.post(`/sessions/${id}/new-match`)
      const updated = res.data.team_data
      skipNextPush.current = true
      setTeams(updated.teams)
      setMatchNumber(updated.match_number)
      setMatchHistoryCount(updated.match_history?.length || 0)
    } catch (err) {
      console.error(err)
      alert('Failed to start new match. Try again.')
    } finally {
      setStartingNewMatch(false)
    }
  }

  const exportCsv = async () => {
    if (!id) return
    try {
      const res = await api.get(`/sessions/${id}/export-csv`, {
        responseType: 'blob',
      })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `session_${id}_points.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      console.error(err)
      alert('Failed to export CSV. Please try again.')
    }
  }

  const updateTeam = (i: number, field: keyof Team, value: string) => {
    const aliveMax = mode === 'solo' ? 1 : 4
    setTeams(prev => prev.map((t, idx) => {
      if (idx !== i) return t
      if (field === 'alive') return { ...t, alive: clamp(Number(value) || 0, 0, aliveMax) }
      if (field === 'elims') return { ...t, elims: clamp(Number(value) || 0, 0, 99) }
      return { ...t, [field]: value }
    }))
  }

  // Direct numeric setters for the stepper buttons (no string parsing needed)
  const setTeamNumber = (i: number, field: 'alive' | 'elims', next: number) => {
    setTeams(prev => prev.map((t, idx) => (idx === i ? { ...t, [field]: next } : t)))
  }

  const updateManualPoints = (i: number, value: string) => {
    setTeams(prev => prev.map((t, idx) => {
      if (idx !== i) return t
      return { ...t, manual_points: value === '' ? null : Number(value) }
    }))
  }

  const addTeam = () => {
    setTeams(prev => [...prev, mode === 'solo' ? emptyPlayer(prev.length + 1) : emptyTeam(prev.length + 1)])
  }

  const removeTeam = (i: number) => {
    setTeams(prev => prev.filter((_, idx) => idx !== i))
  }

  const copyUrl = () => {
    if (!session) return
    navigator.clipboard.writeText(session.overlay_url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // --- Logo upload ---
  const triggerLogoUpload = (i: number) => {
    fileInputRefs.current[i]?.click()
  }

  const handleLogoSelected = async (i: number, file: File | undefined) => {
    if (!file || !id) return

    const validTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif']
    const hasValidExt = /\.(png|jpe?g|webp|svg|gif)$/i.test(file.name)
    if (!validTypes.includes(file.type) && !hasValidExt) {
      alert('Please select an image file (PNG, JPEG, WEBP, SVG, or GIF).')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      alert('Logo must be under 10MB.')
      return
    }

    setUploadingIndex(i)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('session_id', id)
      formData.append('team_index', String(i))

      const res = await api.post('/uploads/team-logo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const url = (res.data.url || res.data.file_url) as string
      updateTeam(i, 'logo', url)
    } catch (err: any) {
      console.error(err)
      alert(err.response?.data?.detail || 'Logo upload failed. Try again.')
    } finally {
      setUploadingIndex(null)
    }
  }

  const promptLogoUrl = (i: number) => {
    const current = teams[i]?.logo || ''
    const entered = window.prompt('Enter or paste logo image URL (e.g. https://.../logo.png):', current)
    if (entered !== null) {
      updateTeam(i, 'logo', entered.trim())
    }
  }

  const removeLogo = (i: number) => {
    updateTeam(i, 'logo', '')
  }

  // --- Player roster editing (squad mode, per-team dropdown panel) ---
  const updatePlayerName = (teamIdx: number, playerIdx: number, name: string) => {
    setTeams(prev => prev.map((t, i) => {
      if (i !== teamIdx) return t
      const players = [...(t.players || [])]
      players[playerIdx] = name
      return { ...t, players }
    }))
  }

  const addPlayer = (teamIdx: number) => {
    setTeams(prev => prev.map((t, i) => {
      if (i !== teamIdx) return t
      const players = [...(t.players || [])]
      if (players.length >= 4) return t
      players.push('')
      return { ...t, players }
    }))
  }

  const removePlayer = (teamIdx: number, playerIdx: number) => {
    setTeams(prev => prev.map((t, i) => {
      if (i !== teamIdx) return t
      return { ...t, players: (t.players || []).filter((_, pi) => pi !== playerIdx) }
    }))
  }

  // --- Points table editing (squad mode, per-row) ---
  const addPlacementRow = () => {
    setPlacementRows(prev => {
      const nextRank = prev.length ? Math.max(...prev.map(r => r.rank)) + 1 : 1
      return [...prev, { rank: nextRank, points: 0 }]
    })
  }

  const updatePlacementRow = (idx: number, field: 'rank' | 'points', value: string) => {
    setPlacementRows(prev => prev.map((r, i) => (i === idx ? { ...r, [field]: Number(value) || 0 } : r)))
  }

  const removePlacementRow = (idx: number) => {
    setPlacementRows(prev => prev.filter((_, i) => i !== idx))
  }

  const toggleColumn = (key: string) => {
    setVisibleColumns(prev => prev.includes(key) ? prev.filter(c => c !== key) : [...prev, key])
  }

  // Switching mode changes the alive-max semantics (4 lives vs 1 life),
  // so clamp all existing rows to the new max rather than leaving stale
  // values (e.g. a squad's alive=3 doesn't make sense once switched to solo).
  const handleModeChange = (next: SessionMode) => {
    setMode(next)
    const nextMax = next === 'solo' ? 1 : 4
    setTeams(prev => prev.map(t => ({ ...t, alive: clamp(t.alive, 0, nextMax) })))
  }

  if (loading) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading session...
      </div>
    )
  }

  if (error || !session) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{error || 'Session not found.'}</p>
        <Link to="/dashboard" style={{ color: 'var(--accent-violet)', fontSize: '0.9rem' }}>â† Back to Sessions</Link>
      </div>
    )
  }


  if (session.template_name === 'CLASH SQUAD OVERLAY') {
    return (
      <div>
        <Link to="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem', textDecoration: 'none' }}>
          <ArrowLeft size={15} /> Back to Sessions
        </Link>
        <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>{session.template_name}</h1>

        {/* Draft/Ban happens before the match; Live Scoreboard runs during it.
            Both write to the same session — switching tabs never clears data,
            it just changes which panel is on screen. */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
          <button
            onClick={() => setCsTab('draft')}
            className="btn btn-sm"
            style={{
              background: csTab === 'draft' ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${csTab === 'draft' ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
              color: csTab === 'draft' ? '#8B5CF6' : 'var(--text-muted)',
              fontWeight: 700, padding: '0.5rem 1.1rem',
            }}
          >
            Draft / Ban
          </button>
          <button
            onClick={() => setCsTab('live')}
            className="btn btn-sm"
            style={{
              background: csTab === 'live' ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${csTab === 'live' ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
              color: csTab === 'live' ? '#8B5CF6' : 'var(--text-muted)',
              fontWeight: 700, padding: '0.5rem 1.1rem',
            }}
          >
            Live Scoreboard
          </button>
        </div>

        {csTab === 'draft'
          ? <DraftPickControlPanel sessionId={session.id} />
          : <CsLiveScoreboardControlPanel sessionId={session.id} />}
      </div>
    )
  }

  if (session.template_id === 8) {
    return (
      <div>
        <Link to="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem', textDecoration: 'none' }}>
          <ArrowLeft size={15} /> Back to Sessions
        </Link>
        <h1 style={{ fontSize: '1.5rem', marginBottom: '1.5rem' }}>{session.template_name}</h1>
        <MapBanControlPanel sessionId={session.id} />
      </div>
    )
  }

    if (session.template_id === 12) {
      return (
        <div>
          <Link to="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem', textDecoration: 'none' }}>
            <ArrowLeft size={15} /> Back to Sessions
          </Link>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>{session.template_name}</h1>
          <MatchPackControlPanel sessionId={session.id} overlayBaseUrl={session.overlay_url} />
        </div>
      )
    }

    if (session.template_id === 13) {
      return (
        <div>
          <Link to="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem', textDecoration: 'none' }}>
            <ArrowLeft size={15} /> Back to Sessions
          </Link>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>{session.template_name}</h1>
          <ValorantPackControlPanel sessionId={session.id} overlayBaseUrl={session.overlay_url} />
        </div>
      )
    }

  const tierColor = TIER_COLORS[session.tier as keyof typeof TIER_COLORS] ?? '#8B5CF6'
  const isActive = session.status === 'active'
  const aliveMax = mode === 'solo' ? 1 : 4
  const entityLabel = mode === 'solo' ? 'Players' : 'Teams'

  return (
    <div>
      <Link to="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem', textDecoration: 'none' }}>
        <ArrowLeft size={15} /> Back to Sessions
      </Link>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.4rem' }}>
            <span style={{ fontFamily: 'Syne, sans-serif', fontSize: '0.65rem', color: tierColor, letterSpacing: '0.1em', textTransform: 'uppercase', background: `${tierColor}15`, border: `1px solid ${tierColor}30`, borderRadius: '999px', padding: '2px 10px' }}>
              {session.tier}
            </span>
            <span style={{
              fontSize: '0.68rem', fontFamily: 'Inter, sans-serif', fontWeight: 700,
              borderRadius: '999px', padding: '2px 10px', letterSpacing: '0.08em', textTransform: 'uppercase',
              background: isActive ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
              color: isActive ? '#22C55E' : '#EF4444',
            }}>
              {session.status}
            </span>
            {isActive && (
              <span style={{
                fontSize: '0.68rem', fontFamily: 'Syne, sans-serif', fontWeight: 700,
                borderRadius: '999px', padding: '2px 10px', letterSpacing: '0.06em',
                background: 'rgba(139,92,246,0.1)', color: '#8B5CF6', border: '1px solid rgba(139,92,246,0.25)',
              }}>
                MATCH {matchNumber}
              </span>
            )}
          </div>
          <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: '1.65rem', fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.02em' }}>{session.template_name}</h1>
        </div>
        {isActive && session.expires_at && <Countdown expiresAt={session.expires_at} />}
        {isActive && !session.expires_at && (
          <span style={{ fontSize: '0.85rem', color: '#8B5CF6', fontFamily: 'Syne, sans-serif' }}>∞ Permanent</span>
        )}
      </div>

      {/* OBS URL */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: '0.5rem' }}>
          OBS Overlay URL
        </label>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 180, background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '0.6rem 0.9rem', fontSize: '0.8rem', color: 'var(--text-muted)', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {session.overlay_url}
          </div>
          <button onClick={copyUrl} className="btn btn-outline btn-sm" style={{ flexShrink: 0, gap: 6 }}>
            {copied ? <><Check size={13} /> Copied!</> : <><Copy size={13} /> Copy</>}
          </button>
          <a href={session.overlay_url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
            <ExternalLink size={14} />
          </a>
          {isActive && (
            <button
              onClick={() => setShowLayoutEditor(true)}
              className="btn btn-outline btn-sm"
              style={{ flexShrink: 0, gap: 6 }}
              title="Move or resize the leaderboard and elimination popup without touching OBS"
            >
              <Move size={13} /> Adjust Overlay
            </button>
          )}
        </div>
      </div>

      {isActive && session.template_id === 10 && (
        <TrioAuxOverlaysPanel sessionId={session.id} overlayBaseUrl={session.overlay_url} teams={teams} />
      )}

      {isActive && session.template_id === 11 && (
        <JuxKraftonAuxOverlaysPanel sessionId={session.id} overlayBaseUrl={session.overlay_url} teams={teams} />
      )}

      {isActive && (
        <>
          {/* Mode toggle — squad (4-life teams) vs solo (1-life players, top 12) */}
          <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem' }}>
              Tournament Mode
            </label>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              {(['squad', 'solo'] as SessionMode[]).map(m => (
                <button
                  key={m}
                  onClick={() => handleModeChange(m)}
                  className="btn btn-sm"
                  style={{
                    background: mode === m ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${mode === m ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: mode === m ? '#8B5CF6' : 'var(--text-muted)',
                    textTransform: 'capitalize',
                  }}
                >
                  {m === 'squad' ? 'Squad (4-life teams)' : 'Solo (1-life players, top 12)'}
                </button>
              ))}
            </div>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
              Solo mode adds every registered player to the roster below, but the overlay only ever shows the
              current top 12 by overall points — the rest stay tracked in the dashboard and CSV export.
            </p>
          </div>

          {/* Start / Close — the on-stream visibility control */}
          <div
            className="glass-card"
            style={{
              padding: '1.25rem', marginBottom: '1.25rem',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem',
              border: live ? '1px solid rgba(34,197,94,0.35)' : undefined,
              background: live ? 'rgba(34,197,94,0.04)' : undefined,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                fontSize: '0.72rem', fontFamily: 'Inter, sans-serif', fontWeight: 800,
                letterSpacing: '0.1em', textTransform: 'uppercase',
                color: live ? '#22C55E' : 'var(--text-muted)',
                background: live ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${live ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`,
                borderRadius: '999px', padding: '5px 12px',
              }}>
                <Radio size={11} style={live ? { animation: 'pc-pulse 1.6s ease-in-out infinite' } : undefined} />
                {live ? 'Live on OBS' : 'Closed'}
              </span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {live ? 'Your leaderboard is visible on stream right now.' : 'Overlay is hidden — click Start to reveal it on stream.'}
              </span>
            </div>

            <button
              onClick={toggleLive}
              disabled={toggling}
              className="btn btn-sm"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: live ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.15)',
                border: `1px solid ${live ? 'rgba(239,68,68,0.35)' : 'rgba(34,197,94,0.4)'}`,
                color: live ? '#EF4444' : '#22C55E',
                fontWeight: 700, padding: '0.5rem 1.1rem',
                opacity: toggling ? 0.6 : 1,
                cursor: toggling ? 'wait' : 'pointer',
              }}
            >
              {live ? <Square size={13} /> : <Play size={13} />}
              {toggling ? 'Please wait...' : live ? 'Close Overlay' : 'Start Overlay'}
            </button>

            <style>{`
              @keyframes pc-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
            `}</style>
          </div>

          {/* Match management — New Match + CSV export */}
          <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: '0.3rem' }}>
                Multi-Match Series
              </label>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Currently on Match {matchNumber}
                {matchHistoryCount > 0 && ` · ${matchHistoryCount} match${matchHistoryCount === 1 ? '' : 'es'} archived`}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button
                onClick={exportCsv}
                className="btn btn-outline btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                title="Download per-match and overall points as CSV"
              >
                <Download size={13} /> Export CSV
              </button>
              <button
                onClick={startNewMatch}
                disabled={startingNewMatch}
                className="btn btn-sm"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  background: 'rgba(112,40,232,0.18)', border: '1px solid rgba(139,92,246,0.4)',
                  color: '#8B5CF6', fontWeight: 700,
                  opacity: startingNewMatch ? 0.6 : 1,
                  cursor: startingNewMatch ? 'wait' : 'pointer',
                }}
                title="Archives current points into Overall totals, resets Alive/Kills for the next match"
              >
                <RotateCcw size={13} /> {startingNewMatch ? 'Starting...' : `Start Match ${matchNumber + 1}`}
              </button>
            </div>
          </div>

          {/* Animation picker */}
          <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem' }}>
              Start / Close Animation
            </label>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              {ANIMATIONS.map(a => (
                <button
                  key={a.value}
                  onClick={() => setAnimation(a.value)}
                  className="btn btn-sm"
                  style={{
                    background: animation === a.value ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${animation === a.value ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: animation === a.value ? '#8B5CF6' : 'var(--text-muted)',
                  }}
                  title={a.hint}
                >
                  {a.label}
                </button>
              ))}
            </div>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
              This plays once when you click <strong>Start</strong> (in) and <strong>Close</strong> (out) — team edits below never trigger it.
            </p>
          </div>

          {/* Points System */}
          <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem' }}>
              Points System
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Points per kill</span>
              <input
                type="number"
                className="input"
                value={perKill}
                onChange={(e) => setPerKill(Number(e.target.value) || 0)}
                style={{ width: 70, fontSize: '0.85rem', padding: '0.4rem 0.6rem' }}
              />
            </div>

            {mode === 'solo' ? (
              <>
                <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.4rem' }}>
                  Placement points — comma-separated, "rank=points" or "range=points"
                </label>
                <textarea
                  className="input"
                  value={rangeText}
                  onChange={(e) => setRangeText(e.target.value)}
                  rows={3}
                  placeholder="1=12, 2=9, 3=8, 4-10=1, 11-70=0"
                  style={{ width: '100%', fontSize: '0.85rem', padding: '0.6rem 0.75rem', fontFamily: 'monospace', resize: 'vertical' }}
                />
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.6rem' }}>
                  Single ranks and ranges can be mixed freely, e.g. <code>1=12, 2=9, 4-10=1, 11-70=0</code>.
                  Any rank not covered by a single value or a range scores 0. Last matching rule for a rank wins if it appears twice.
                </p>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.75rem' }}>
                  <div style={{ display: 'flex', gap: '8px', fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    <span style={{ width: 80 }}>Placement</span>
                    <span style={{ width: 80 }}>Points</span>
                  </div>
                  {placementRows.map((row, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <input
                        type="number"
                        className="input"
                        value={row.rank}
                        onChange={(e) => updatePlacementRow(idx, 'rank', e.target.value)}
                        style={{ width: 80, fontSize: '0.8rem', padding: '0.4rem 0.6rem' }}
                      />
                      <input
                        type="number"
                        className="input"
                        value={row.points}
                        onChange={(e) => updatePlacementRow(idx, 'points', e.target.value)}
                        style={{ width: 80, fontSize: '0.8rem', padding: '0.4rem 0.6rem' }}
                      />
                      <button
                        onClick={() => removePlacementRow(idx)}
                        className="btn btn-ghost btn-sm"
                        style={{ color: '#EF4444', width: 28, height: 28, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        title="Remove row"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>

                <button onClick={addPlacementRow} className="btn btn-outline btn-sm">
                  <Plus size={13} /> Add Placement Row
                </button>

                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
                  Any placement rank not listed above scores 0 placement points. Works for any team count (4, 12, 16, etc).
                </p>
              </>
            )}
          </div>

          {/* Column visibility */}
          <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem' }}>
              Overlay Columns
            </label>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              {CANONICAL_COLUMNS.map(col => (
                <label key={col} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={visibleColumns.includes(col)}
                    onChange={() => toggleColumn(col)}
                  />
                  {COLUMN_LABELS[col]}
                </label>
              ))}
            </div>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
              Toggling a column updates the overlay live — no animation, works while the overlay is on stream.
              Sort order follows Total (if shown), otherwise Kills.
            </p>
          </div>

          {/* Team / player editor */}
          <div className="glass-card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                {entityLabel} ({teams.length})
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <SyncIndicator status={syncStatus} onRetry={retrySync} />
                <button onClick={addTeam} className="btn btn-outline btn-sm">
                  <Plus size={13} /> Add {mode === 'solo' ? 'Player' : 'Team'}
                </button>
              </div>
            </div>

            {/* Horizontal scroll wrapper for small screens */}
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%', paddingBottom: '0.5rem' }}>
              <div style={{ minWidth: '580px' }}>
                {/* Column labels */}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', padding: '0 0 0.5rem', marginLeft: '62px' }}>
                  <span style={{ flex: 1 }} />
                  <span style={{ width: 92, textAlign: 'center', fontSize: '0.65rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{mode === 'solo' ? 'Status' : 'Alive'}</span>
                  <span style={{ width: 92, textAlign: 'center', fontSize: '0.65rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>Elims</span>
                  <span style={{ width: 100, textAlign: 'center', fontSize: '0.65rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>Manual Pts</span>
                  <span style={{ width: 90, textAlign: 'center', fontSize: '0.65rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>Overall</span>
                  <span style={{ width: 32 }} />
                </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {teams.map((team, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span style={{ width: 20, fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'Syne, sans-serif', flexShrink: 0 }}>#{i + 1}</span>

                  {/* Logo upload */}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    style={{ display: 'none' }}
                    ref={(el) => { fileInputRefs.current[i] = el }}
                    onChange={(e) => handleLogoSelected(i, e.target.files?.[0])}
                  />
                  <div
                    onClick={() => triggerLogoUpload(i)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      promptLogoUrl(i)
                    }}
                    title={team.logo ? 'Click to change logo (Right-click to enter URL)' : 'Click to upload logo (Right-click to enter URL)'}
                    style={{
                      width: 34, height: 34, borderRadius: 8, flexShrink: 0, cursor: 'pointer',
                      border: '1px solid var(--border)', background: 'var(--bg-elevated)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative',
                    }}
                  >
                    {uploadingIndex === i ? (
                      <span style={{ fontSize: '0.55rem', color: 'var(--text-muted)' }}>...</span>
                    ) : team.logo ? (
                      <>
                        <img
                          src={team.logo.replace(/^https?:\/\/(localhost|127\.0\.0\.1):8000/, '')}
                          alt=""
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none'
                          }}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                        <button
                          onClick={(e) => { e.stopPropagation(); removeLogo(i) }}
                          title="Remove logo"
                          style={{
                            position: 'absolute', top: -4, right: -4, width: 14, height: 14, borderRadius: '50%',
                            background: '#EF4444', border: 'none', color: '#fff', display: 'flex',
                            alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0,
                          }}
                        >
                          <X size={9} />
                        </button>
                      </>
                    ) : (
                      <Upload size={13} style={{ color: 'var(--text-muted)' }} />
                    )}
                  </div>

                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <input
                      className="input" value={team.team}
                      onChange={(e) => updateTeam(i, 'team', e.target.value)}
                      placeholder={mode === 'solo' ? `Player ${i + 1}` : `Team ${i + 1}`}
                      style={{ flex: 1, fontSize: '0.85rem', padding: '0.5rem 0.75rem' }}
                    />
                    {mode === 'squad' && (
                      <button
                        type="button"
                        onClick={() => setExpandedTeam(expandedTeam === i ? null : i)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '0.4rem', flexShrink: 0 }}
                        title="Edit player roster"
                      >
                        {expandedTeam === i ? '▲' : '▼'}
                      </button>
                    )}
                  </div>

                  {/* Alive stepper — max 1 for solo (single life), max 4 for squad */}
                  <div style={{ width: 92, display: 'flex', justifyContent: 'center' }}>
                    <Stepper
                      value={team.alive}
                      min={0}
                      max={aliveMax}
                      onChange={(next) => setTeamNumber(i, 'alive', next)}
                      activeColor={team.alive === 0 ? '#EF4444' : '#34D399'}
                    />
                  </div>

                  {/* Elims stepper (0-99) */}
                  <div style={{ width: 92, display: 'flex', justifyContent: 'center' }}>
                    <Stepper
                      value={team.elims}
                      min={0}
                      max={99}
                      onChange={(next) => setTeamNumber(i, 'elims', next)}
                      activeColor="#FB923C"
                    />
                  </div>

                  {/* Manual points override */}
                  <div style={{ width: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                    <input
                      type="number"
                      className="input"
                      placeholder="Auto"
                      value={team.manual_points ?? ''}
                      onChange={(e) => updateManualPoints(i, e.target.value)}
                      style={{ width: 80, fontSize: '0.8rem', padding: '0.35rem 0.5rem', textAlign: 'center' }}
                      title="Overrides auto-calculated Total Points for this row, this match only"
                    />
                    {team.auto_total_points !== undefined && (
                      <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>auto: {team.auto_total_points}</span>
                    )}
                  </div>

                  {/* Overall (cumulative across matches) — read-only */}
                  <div style={{ width: 90, textAlign: 'center' }}>
                    <span style={{ fontSize: '0.9rem', fontWeight: 700, fontFamily: 'Syne, sans-serif', color: '#8B5CF6' }}>
                      {(team.cumulative_points || 0) + (team.total_points || 0)}
                    </span>
                  </div>

                  <button
                    onClick={() => removeTeam(i)}
                    className="btn btn-ghost btn-sm"
                    style={{
                      color: '#EF4444', flexShrink: 0,
                      width: 32, height: 32, padding: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxSizing: 'border-box',
                    }}
                    title={`Remove ${mode === 'solo' ? 'player' : 'team'}`}
                    disabled={teams.length <= 1}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {expandedTeam === i && mode === 'squad' && (
                  <div style={{
                    marginLeft: '62px', padding: '0.75rem', background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)', borderRadius: 8,
                    display: 'flex', flexDirection: 'column', gap: '6px',
                  }}>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Player Roster
                    </span>
                    {(team.players || []).map((name, pi) => (
                      <div key={pi} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <input
                          className="input"
                          value={name}
                          onChange={(e) => updatePlayerName(i, pi, e.target.value)}
                          placeholder={`Player ${pi + 1}`}
                          style={{ flex: 1, fontSize: '0.8rem', padding: '0.4rem 0.6rem' }}
                        />
                        <button
                          onClick={() => removePlayer(i, pi)}
                          className="btn btn-ghost btn-sm"
                          style={{ color: '#EF4444', width: 26, height: 26, padding: 0 }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                    {(team.players || []).length < 4 && (
                      <button onClick={() => addPlayer(i)} className="btn btn-outline btn-sm" style={{ alignSelf: 'flex-start' }}>
                        <Plus size={12} /> Add Player
                      </button>
                    )}
                  </div>
                )}
              </div>
              ))}
            </div>
              </div>
            </div>

            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.9rem' }}>
              <Zap size={10} style={{ display: 'inline', color: '#8B5CF6', marginRight: 4 }} />
              Edits sync instantly — no animation, no matter how often you tap + / −. Only Start/Close animate the overlay.
              "Overall" = archived points from past matches + this match's current total.
              {mode === 'solo' && ' Only the top 12 by Overall are shown on the overlay itself.'}
            </p>
          </div>
        </>
      )}
      {isActive && (
        <AutomatedCapture
          sessionId={session.id}
          onTeamsUpdated={(teamData) => {
            // Merge OCR-applied team_data back into page state so the manual
            // controls stay in sync — identical to what a manual push response does.
            const updatedTeams = (teamData as { teams?: Team[] }).teams
            if (updatedTeams) {
              skipNextPush.current = true
              setTeams(updatedTeams)
            }
          }}
        />
      )}

      {!isActive && (
        <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          This session has expired and can no longer be edited.
        </div>
      )}

      {showLayoutEditor && session && (
        <OverlayLayoutEditor
          sessionId={session.id}
          overlayUrl={session.overlay_url}
          initialLayout={layout}
          onClose={() => setShowLayoutEditor(false)}
        />
      )}
    </div>
  )
}

function SyncIndicator({ status, onRetry }: { status: 'idle' | 'pending' | 'synced' | 'error'; onRetry: () => void }) {
  if (status === 'idle') return null
  if (status === 'error') {
    return (
      <button
        onClick={onRetry}
        className="btn btn-ghost btn-sm"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: '#EF4444', fontFamily: 'Inter, sans-serif', fontWeight: 600, padding: '2px 6px' }}
        title="Click to retry"
      >
        <RefreshCw size={11} /> Sync failed — Retry
      </button>
    )
  }
  const config = {
    pending: { text: 'Syncing...', color: '#F59E0B' },
    synced: { text: 'Synced', color: '#22C55E' },
  }[status]
  return (
    <span style={{ fontSize: '0.75rem', color: config.color, fontFamily: 'Inter, sans-serif', fontWeight: 600 }}>
      {config.text}
    </span>
  )
}
