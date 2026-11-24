/**
 * AutomatedCapture â€” PaddleOCR-powered screen capture panel.
 *
 * Replaces the old manual "Test OCR on Current Frame" button.
 *
 * Features
 * â”€â”€â”€â”€â”€â”€â”€â”€
 * â€¢ Screen share via getDisplayMedia()
 * â€¢ Automatic frame capture at a configurable interval (default 3 s)
 * â€¢ Frame throttle guard â€” drops the new frame if the previous request is
 *   still in flight (prevents flooding the backend)
 * â€¢ Live preview thumbnail of the cropped region sent to OCR
 * â€¢ Per-detection confidence colour coding
 * â€¢ Region preset selector (right32, right40, full, top_half)
 * â€¢ Auto-apply toggle: when enabled, confirmed OCR readings are pushed to
 *   the session's team_data automatically (same as manual operator edits)
 * â€¢ Status counters: frame rate, pending candidates, confirmed updates
 * â€¢ Stop capture gracefully clears server-side OCR state
 */

import {
  useState,
  useRef,
  useCallback,
  useEffect,
  useMemo,
} from 'react'
import {
  Monitor,
  Play,
  Pause,
  Square,
  RotateCcw,
  Zap,
  Eye,
  EyeOff,
  Settings,
  Activity,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import api from '../../api/client'

// â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type CaptureState = 'idle' | 'live' | 'paused'

type RegionPreset = 'right32' | 'right40' | 'full' | 'top_half'

interface BoundingBox {
  x: number
  y: number
  width: number
  height: number
}

interface RawDetection {
  text: string
  confidence: number
  box: BoundingBox
}

interface TeamReading {
  team: string
  matched: boolean
  /** OCR-sourced, multi-frame validated kill count */
  elims: number | null
  ocr_confidence: number
  /** CV-sourced alive/dead state (null = undetermined) */
  alive: boolean | null
  alive_source: 'cv' | 'none'
  /** Raw HSV saturation 0-255 for threshold tuning */
  cv_saturation: number
}

interface FrameResult {
  session_id: string
  region_preset: string
  teams: TeamReading[]
  raw_detections: RawDetection[]
  processing_time_ms: number
}

interface OCRChange {
  team: string
  field: 'alive' | 'elims'
  old: number
  new: number
}

// â”€â”€ Constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const REGION_LABELS: Record<RegionPreset, string> = {
  right32: 'Right 32%  (BGMI / FF default)',
  right40: 'Right 40%',
  full: 'Full screen',
  top_half: 'Top 50%',
}

const DEFAULT_INTERVAL_S = 3      // seconds between auto-captures
const MIN_INTERVAL_S = 2
const MAX_INTERVAL_S = 30

// â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function confColor(c: number): string {
  if (c >= 0.85) return '#22C55E'
  if (c >= 0.65) return '#F59E0B'
  return '#EF4444'
}

function fmtMs(ms: number | null): string {
  if (ms == null) return 'â€”'
  return `${ms.toFixed(0)} ms`
}

// â”€â”€ Props â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface Props {
  sessionId: string
  /** Called after a successful apply so the parent can refresh teams. */
  onTeamsUpdated?: (teamData: Record<string, unknown>) => void
}

// â”€â”€ Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function AutomatedCapture({ sessionId, onTeamsUpdated }: Props) {
  const [state, setState] = useState<CaptureState>('idle')
  const [error, setError] = useState<string | null>(null)

  // Settings panel
  const [showSettings, setShowSettings] = useState(false)
  const [regionPreset, setRegionPreset] = useState<RegionPreset>('right32')
  const [intervalSec, setIntervalSec] = useState(DEFAULT_INTERVAL_S)
  const [autoApply, setAutoApply] = useState(false)

  // Results
  const [lastResult, setLastResult] = useState<FrameResult | null>(null)
  const [lastApplyChanges, setLastApplyChanges] = useState<OCRChange[]>([])
  const [processingMs, setProcessingMs] = useState<number | null>(null)
  const [showRaw, setShowRaw] = useState(false)
  const [totalFrames, setTotalFrames] = useState(0)
  const [confirmedUpdates, setConfirmedUpdates] = useState(0)
  const [pendingCandidates, setPendingCandidates] = useState(0)

  // Preview thumbnail
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null)

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const inFlightRef = useRef(false)          // guard: don't overlap requests

  // â”€â”€ Region crop helper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const CROP_RATIOS: Record<RegionPreset, { x: number; w: number; y: number; h: number }> = useMemo(() => ({
    right32: { x: 0.68, y: 0.0, w: 0.32, h: 1.0 },
    right40: { x: 0.60, y: 0.0, w: 0.40, h: 1.0 },
    full:    { x: 0.00, y: 0.0, w: 1.00, h: 1.0 },
    top_half:{ x: 0.00, y: 0.0, w: 1.00, h: 0.50 },
  }), [])

  // â”€â”€ Core: capture + send one frame â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const captureAndSend = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || video.readyState < 2) return
    if (inFlightRef.current) return   // previous request still running

    // Draw full frame
    const fullW = video.videoWidth
    const fullH = video.videoHeight
    canvas.width = fullW
    canvas.height = fullH
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, fullW, fullH)

    // Crop + upscale the selected region (2Ã—)
    const r = CROP_RATIOS[regionPreset]
    const cropX = fullW * r.x
    const cropY = fullH * r.y
    const cropW = fullW * r.w
    const cropH = fullH * r.h
    const scale = 2

    const cropCanvas = document.createElement('canvas')
    cropCanvas.width = cropW * scale
    cropCanvas.height = cropH * scale
    const cropCtx = cropCanvas.getContext('2d')
    if (!cropCtx) return
    cropCtx.imageSmoothingEnabled = true
    cropCtx.drawImage(
      canvas,
      cropX, cropY, cropW, cropH,
      0, 0, cropCanvas.width, cropCanvas.height,
    )

    const dataUrl = cropCanvas.toDataURL('image/png')

    // Update preview thumbnail
    setPreviewDataUrl(dataUrl)

    inFlightRef.current = true
    setTotalFrames(n => n + 1)

    try {
      const res = await api.post<FrameResult>('/ocr/process-frame', {
        session_id: sessionId,
        image_base64: dataUrl,
        region_preset: regionPreset,
      })
      const result = res.data
      setLastResult(result)
      setProcessingMs(result.processing_time_ms)

      // Update candidate/confirm counts from status endpoint
      try {
        const statusRes = await api.get(`/ocr/status/${sessionId}`)
        setPendingCandidates(statusRes.data.pending_candidates ?? 0)
        setConfirmedUpdates(statusRes.data.confirmed_updates ?? 0)
      } catch {
        // status is best-effort
      }

      // Auto-apply confirmed updates to session
      if (autoApply) {
        try {
          const applyRes = await api.post(`/ocr/apply/${sessionId}`, {
            session_id: sessionId,
            dry_run: false,
          })
          if (applyRes.data.applied && applyRes.data.changes?.length) {
            setLastApplyChanges(applyRes.data.changes)
            setConfirmedUpdates(n => n + applyRes.data.changes.length)
            if (onTeamsUpdated && applyRes.data.team_data) {
              onTeamsUpdated(applyRes.data.team_data)
            }
          }
        } catch {
          // apply errors are non-fatal
        }
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })
        ?.response?.data?.detail
      if (msg && !msg.includes('rate limit')) {
        console.error('[OCR] process-frame error:', msg)
      }
    } finally {
      inFlightRef.current = false
    }
  }, [regionPreset, sessionId, autoApply, onTeamsUpdated, CROP_RATIOS])

  // â”€â”€ Interval management â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const startInterval = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    intervalRef.current = setInterval(captureAndSend, intervalSec * 1000)
  }, [captureAndSend, intervalSec])

  const stopInterval = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    intervalRef.current = null
  }, [])

  // Restart interval when settings change while live
  useEffect(() => {
    if (state === 'live') {
      startInterval()
    }
    return stopInterval
  }, [state, intervalSec, captureAndSend, startInterval, stopInterval])

  // â”€â”€ Screen share controls â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const start = async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 10 },
        audio: false,
      })
      streamRef.current = stream
      stream.getVideoTracks()[0].addEventListener('ended', () => stop())

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setState('live')
    } catch {
      setError('Screen share was cancelled or blocked.')
    }
  }

  const pause = () => {
    stopInterval()
    setState('paused')
  }

  const resume = () => {
    setState('live')    // useEffect above re-starts interval
  }

  const stop = useCallback(async () => {
    stopInterval()
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setState('idle')
    setPreviewDataUrl(null)
    setLastResult(null)
    setLastApplyChanges([])
    setTotalFrames(0)
    setPendingCandidates(0)
    // Clear server-side OCR state
    try { await api.delete(`/ocr/session/${sessionId}`) } catch { /* best-effort */ }
  }, [stopInterval, sessionId])

  // â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const isLive = state === 'live'
  const isPaused = state === 'paused'
  const isActive = isLive || isPaused

  return (
    <div
      className="glass-card"
      style={{
        padding: '1.25rem',
        marginBottom: '1.25rem',
        border: isLive ? '1px solid rgba(79,209,255,0.3)' : undefined,
      }}
    >
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Monitor size={15} style={{ color: '#8B5CF6', flexShrink: 0 }} />
          <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>
            {state === 'idle' && 'OCR Capture â€” not started'}
            {isLive && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{
                  width: 7, height: 7, borderRadius: '50%',
                  background: '#22C55E',
                  animation: 'pc-pulse 1.6s ease-in-out infinite',
                  display: 'inline-block',
                }} />
                OCR Live â€” capturing every {intervalSec}s
              </span>
            )}
            {isPaused && 'OCR Capture â€” paused'}
          </span>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {state === 'idle' && (
            <button
              onClick={start}
              className="btn btn-sm"
              style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.4)', color: '#22C55E' }}
            >
              <Play size={13} /> Start OCR
            </button>
          )}
          {isLive && (
            <>
              <button
                onClick={captureAndSend}
                className="btn btn-sm"
                style={{ background: 'rgba(79,209,255,0.12)', border: '1px solid rgba(79,209,255,0.35)', color: '#8B5CF6' }}
              >
                <Activity size={13} /> Capture Now
              </button>
              <button
                onClick={pause}
                className="btn btn-sm"
                style={{ background: 'rgba(251,146,60,0.12)', border: '1px solid rgba(251,146,60,0.35)', color: '#FB923C' }}
              >
                <Pause size={13} /> Pause
              </button>
            </>
          )}
          {isPaused && (
            <button
              onClick={resume}
              className="btn btn-sm"
              style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.4)', color: '#22C55E' }}
            >
              <RotateCcw size={13} /> Resume
            </button>
          )}
          {isActive && (
            <button
              onClick={stop}
              className="btn btn-sm"
              style={{ background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.35)', color: '#EF4444' }}
            >
              <Square size={13} /> Stop
            </button>
          )}
          <button
            onClick={() => setShowSettings(s => !s)}
            className="btn btn-sm btn-ghost"
            style={{ color: 'var(--text-muted)', padding: '0 8px' }}
            title="OCR settings"
          >
            <Settings size={13} />
            {showSettings ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <p style={{ color: '#EF4444', fontSize: '0.78rem', marginTop: '0.6rem' }}>{error}</p>
      )}

      {/* Settings panel */}
      {showSettings && (
        <div style={{
          marginTop: '1rem',
          padding: '1rem',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          display: 'flex', flexDirection: 'column', gap: '0.85rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', minWidth: 110 }}>
              Screen region
            </label>
            <select
              value={regionPreset}
              onChange={e => setRegionPreset(e.target.value as RegionPreset)}
              className="input"
              style={{ fontSize: '0.82rem', padding: '0.3rem 0.6rem' }}
            >
              {(Object.keys(REGION_LABELS) as RegionPreset[]).map(k => (
                <option key={k} value={k}>{REGION_LABELS[k]}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', minWidth: 110 }}>
              Interval (s)
            </label>
            <input
              type="number"
              className="input"
              value={intervalSec}
              min={MIN_INTERVAL_S}
              max={MAX_INTERVAL_S}
              onChange={e => setIntervalSec(Math.max(MIN_INTERVAL_S, Math.min(MAX_INTERVAL_S, Number(e.target.value))))}
              style={{ width: 70, fontSize: '0.82rem', padding: '0.3rem 0.5rem' }}
            />
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              ({MIN_INTERVAL_S}â€“{MAX_INTERVAL_S}s)
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', minWidth: 110 }}>
              Auto-apply
            </label>
            <button
              onClick={() => setAutoApply(v => !v)}
              className="btn btn-sm"
              style={{
                background: autoApply ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${autoApply ? 'rgba(139,92,246,0.4)' : 'var(--border)'}`,
                color: autoApply ? '#8B5CF6' : 'var(--text-muted)',
              }}
            >
              {autoApply ? <><Eye size={12} /> On</> : <><EyeOff size={12} /> Off</>}
            </button>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {autoApply
                ? 'Confirmed readings are applied automatically to your team data'
                : 'Readings are shown below; apply manually if needed'}
            </span>
          </div>
        </div>
      )}

      {/* Live stats bar */}
      {isActive && (
        <div style={{
          marginTop: '0.85rem',
          display: 'flex', gap: '1.25rem', flexWrap: 'wrap',
          fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 600,
        }}>
          <span>Frames sent: <strong style={{ color: '#F1F5F9' }}>{totalFrames}</strong></span>
          <span>Last frame: <strong style={{ color: '#F1F5F9' }}>{fmtMs(processingMs)}</strong></span>
          <span>Pending: <strong style={{ color: '#F59E0B' }}>{pendingCandidates}</strong></span>
          <span>Applied: <strong style={{ color: '#22C55E' }}>{confirmedUpdates}</strong></span>
        </div>
      )}

      {/* Preview thumbnail + detections */}
      {isActive && (previewDataUrl || lastResult) && (
        <div style={{
          marginTop: '0.85rem',
          display: 'grid',
          gridTemplateColumns: previewDataUrl ? '1fr 1fr' : '1fr',
          gap: '0.75rem',
        }}>
          {/* Thumbnail */}
          {previewDataUrl && (
            <div>
              <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '0.3rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Last cropped region sent to OCR
              </p>
              <img
                src={previewDataUrl}
                alt="OCR region preview"
                style={{
                  width: '100%', maxHeight: 200, objectFit: 'contain',
                  borderRadius: 6, border: '1px solid var(--border)',
                  background: '#000',
                }}
              />
            </div>
          )}

          {/* Structured team readings */}
          {lastResult && lastResult.teams.length > 0 && (
            <div>
              <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '0.3rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Detected teams ({lastResult.processing_time_ms.toFixed(0)} ms)
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {lastResult.teams.map((t, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      padding: '4px 8px',
                      background: t.matched ? 'rgba(34,197,94,0.06)' : 'rgba(255,255,255,0.03)',
                      border: `1px solid ${t.matched ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.06)'}`,
                      borderRadius: 6, fontSize: '0.78rem',
                    }}
                  >
                    {/* Alive/dead indicator â€” CV sourced */}
                    <span
                      style={{
                        width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                        background:
                          t.alive === true  ? '#22C55E' :
                          t.alive === false ? '#6B7280' :
                          '#4B5563',
                        boxShadow: t.alive === true ? '0 0 4px #22C55E88' : undefined,
                      }}
                      title={
                        t.alive === true  ? `ALIVE (CV sat: ${t.cv_saturation.toFixed(0)})` :
                        t.alive === false ? `ELIMINATED (CV sat: ${t.cv_saturation.toFixed(0)})` :
                        'Alive undetermined'
                      }
                    />
                    {/* Name */}
                    <span style={{
                      flex: 1, fontWeight: 700,
                      color: t.alive === false ? 'var(--text-muted)' : '#F1F5F9',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      textDecoration: t.alive === false ? 'line-through' : undefined,
                    }}>
                      {t.team || 'â€”'}
                    </span>
                    {/* Alive badge from CV */}
                    {t.alive_source === 'cv' && (
                      <span style={{
                        fontSize: '0.62rem', padding: '1px 5px',
                        borderRadius: 3,
                        background: t.alive ? 'rgba(34,197,94,0.15)' : 'rgba(107,114,128,0.2)',
                        color: t.alive ? '#22C55E' : '#9CA3AF',
                        border: `1px solid ${t.alive ? 'rgba(34,197,94,0.3)' : 'rgba(107,114,128,0.3)'}`,
                        flexShrink: 0,
                      }} title={`CV saturation: ${t.cv_saturation.toFixed(0)}`}>
                        {t.alive ? 'ALIVE' : 'ELIM'}
                      </span>
                    )}
                    {/* Kill count from OCR */}
                    {t.elims != null && (
                      <span style={{ fontSize: '0.7rem', color: '#FB923C', fontFamily: 'Syne, sans-serif', flexShrink: 0 }}>
                        â—‡{t.elims}
                      </span>
                    )}
                    {/* OCR confidence */}
                    <span style={{ fontSize: '0.62rem', color: confColor(t.ocr_confidence), flexShrink: 0 }}>
                      {(t.ocr_confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Last auto-apply summary */}
      {lastApplyChanges.length > 0 && (
        <div style={{
          marginTop: '0.75rem',
          padding: '0.6rem 0.85rem',
          background: 'rgba(34,197,94,0.06)',
          border: '1px solid rgba(34,197,94,0.2)',
          borderRadius: 8,
          fontSize: '0.75rem',
        }}>
          <span style={{ color: '#22C55E', fontWeight: 700, marginRight: 8 }}>
            <Zap size={11} style={{ display: 'inline', marginRight: 3 }} />
            {lastApplyChanges.length} change{lastApplyChanges.length > 1 ? 's' : ''} applied:
          </span>
          {lastApplyChanges.map((c, i) => (
            <span key={i} style={{ color: 'var(--text-muted)', marginRight: 6 }}>
              {c.team} {c.field} {c.old}â†’{c.new}
            </span>
          ))}
        </div>
      )}

      {/* Raw detections toggle */}
      {lastResult && lastResult.raw_detections.length > 0 && (
        <div style={{ marginTop: '0.6rem' }}>
          <button
            onClick={() => setShowRaw(v => !v)}
            className="btn btn-ghost btn-sm"
            style={{ fontSize: '0.7rem', color: 'var(--text-muted)', padding: '2px 6px' }}
          >
            {showRaw ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            {showRaw ? 'Hide' : 'Show'} {lastResult.raw_detections.length} raw detections
          </button>
          {showRaw && (
            <div style={{
              marginTop: '0.4rem',
              maxHeight: 160, overflowY: 'auto',
              display: 'flex', flexWrap: 'wrap', gap: '4px',
            }}>
              {lastResult.raw_detections.map((d, i) => (
                <span
                  key={i}
                  style={{
                    fontSize: '0.68rem', padding: '2px 6px',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    borderRadius: 4,
                    color: confColor(d.confidence),
                  }}
                  title={`confidence: ${(d.confidence * 100).toFixed(1)}%`}
                >
                  {d.text}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Hidden elements */}
      <video ref={videoRef} style={{ display: 'none' }} muted playsInline />
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <style>{`
        @keyframes pc-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
      `}</style>
    </div>
  )
}
