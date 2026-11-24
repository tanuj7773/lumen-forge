import { useState, useRef, useCallback, useEffect } from 'react'
import { Move, X, RotateCcw } from 'lucide-react'
import api from '../../api/client'

interface LayoutPoint { x: number; y: number; scale: number }
export interface OverlayLayout { board: LayoutPoint; elim_popup: LayoutPoint }

export const DEFAULT_LAYOUT: OverlayLayout = {
  board: { x: 0, y: 0, scale: 1 },
  elim_popup: { x: 0, y: 0, scale: 1 },
}

const CANVAS_W = 1920
const CANVAS_H = 1080
const PREVIEW_W = 640
const PREVIEW_H = 360
const PREVIEW_SCALE = PREVIEW_W / CANVAS_W

// Starting anchor for each handle â€” mirrors the CSS anchors baked into
// the overlay template (right-aligned board, centered popup). This is
// only for placing the drag handle correctly; the overlay itself owns
// the true anchor rule.
const ANCHORS: Record<keyof OverlayLayout, { x: number; y: number }> = {
  board: { x: CANVAS_W - 544, y: CANVAS_H * 0.27 },
  elim_popup: { x: (CANVAS_W - 460) / 2, y: (CANVAS_H - 118) / 2 },
}

interface Props {
  sessionId: string
  overlayUrl: string
  initialLayout?: OverlayLayout
  onClose: () => void
}

export default function OverlayLayoutEditor({ sessionId, overlayUrl, initialLayout, onClose }: Props) {
  const [layout, setLayout] = useState<OverlayLayout>(initialLayout || DEFAULT_LAYOUT)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'pending' | 'synced' | 'error'>('idle')
  const dragRef = useRef<{ key: keyof OverlayLayout; startX: number; startY: number; origX: number; origY: number } | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const pushLayout = useCallback((next: OverlayLayout) => {
    setSyncStatus('pending')
    api.patch(`/sessions/${sessionId}/layout`, { layout: next })
      .then(() => setSyncStatus('synced'))
      .catch((err) => { console.error(err); setSyncStatus('error') })
  }, [sessionId])

  const scheduleLayoutPush = useCallback((next: OverlayLayout) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => pushLayout(next), 300)
  }, [pushLayout])

  const onPointerDown = (key: keyof OverlayLayout) => (e: React.PointerEvent) => {
    e.preventDefault()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    dragRef.current = { key, startX: e.clientX, startY: e.clientY, origX: layout[key].x, origY: layout[key].y }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current
    if (!drag) return
    const dx = (e.clientX - drag.startX) / PREVIEW_SCALE
    const dy = (e.clientY - drag.startY) / PREVIEW_SCALE
    setLayout(prev => {
      const next = { ...prev, [drag.key]: { ...prev[drag.key], x: drag.origX + dx, y: drag.origY + dy } }
      scheduleLayoutPush(next)
      return next
    })
  }

  const onPointerUp = () => { dragRef.current = null }

  const resetLayout = () => { setLayout(DEFAULT_LAYOUT); pushLayout(DEFAULT_LAYOUT) }

  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current) }, [])

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="glass-card" style={{ padding: '1.25rem', width: PREVIEW_W + 48 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Move size={15} style={{ color: '#8B5CF6' }} />
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Adjust Overlay Position</span>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-sm" style={{ padding: 4 }}><X size={16} /></button>
        </div>

        <div
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          style={{ position: 'relative', width: PREVIEW_W, height: PREVIEW_H, background: '#000', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)' }}
        >
          <iframe
            src={overlayUrl}
            title="Overlay preview"
            style={{ width: CANVAS_W, height: CANVAS_H, border: 'none', transform: `scale(${PREVIEW_SCALE})`, transformOrigin: 'top left', pointerEvents: 'none' }}
          />
          {(Object.keys(layout) as (keyof OverlayLayout)[]).map(key => {
            const anchor = ANCHORS[key]
            const point = layout[key]
            return (
              <div
                key={key}
                onPointerDown={onPointerDown(key)}
                title={key === 'board' ? 'Drag leaderboard' : 'Drag elimination popup'}
                style={{
                  position: 'absolute',
                  left: (anchor.x + point.x) * PREVIEW_SCALE,
                  top: (anchor.y + point.y) * PREVIEW_SCALE,
                  width: key === 'board' ? 90 : 60, height: key === 'board' ? 40 : 24,
                  border: '2px dashed #4FD1FF', borderRadius: 4, background: 'rgba(79,209,255,0.15)', cursor: 'grab',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.55rem', color: '#8B5CF6', fontWeight: 700, textTransform: 'uppercase',
                  userSelect: 'none', touchAction: 'none',
                }}
              >
                {key === 'board' ? 'Board' : 'Popup'}
              </div>
            )
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.75rem' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Drag the boxes â€” changes apply live on stream instantly.</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {syncStatus === 'pending' && <span style={{ fontSize: '0.72rem', color: '#F59E0B' }}>Saving...</span>}
            {syncStatus === 'synced' && <span style={{ fontSize: '0.72rem', color: '#22C55E' }}>Saved</span>}
            {syncStatus === 'error' && <span style={{ fontSize: '0.72rem', color: '#EF4444' }}>Save failed</span>}
            <button onClick={resetLayout} className="btn btn-outline btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <RotateCcw size={12} /> Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
