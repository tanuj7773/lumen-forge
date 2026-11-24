import React, { useState, useEffect, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Check, ExternalLink, Clock, ChevronRight, Sparkles, Users } from 'lucide-react'
import api from '../../api/client'

const TIER_COLORS = { silver: '#94A3B8', gold: '#F59E0B', platinum: '#8B5CF6' }

interface Team {
  team: string
  logo?: string
  alive: number
  elims: number
}

interface Session {
  id: string
  template_name: string
  tier: string
  status: string
  expires_at: string | null
  overlay_url: string
  team_data: { teams?: Team[] }
}

function Countdown({ expiresAt }: { expiresAt: string }) {
  const diff = new Date(expiresAt).getTime() - Date.now()
  if (diff <= 0) return <span style={{ color: '#EF4444', fontSize: '0.8rem' }}>Expired</span>
  const h = Math.floor(diff / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: h < 1 ? '#F59E0B' : '#22C55E', fontSize: '0.82rem', fontFamily: 'monospace' }}>
      <Clock size={12} /> {h}h {m}m remaining
    </span>
  )
}

function SessionCard({ session }: { session: Session }) {
  const [copied, setCopied] = useState(false)
  const tierColor = TIER_COLORS[session.tier as keyof typeof TIER_COLORS] ?? '#8B5CF6'
  const isActive = session.status === 'active'
  const teamCount = session.team_data?.teams?.length ?? 0

  const copyUrl = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    navigator.clipboard.writeText(session.overlay_url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const openOverlay = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    window.open(session.overlay_url, '_blank', 'noreferrer')
  }

  return (
    <Link
      to={`/dashboard/sessions/${session.id}`}
      className="dashboard-session-card"
      style={{
        padding: '1.25rem 1.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        textDecoration: 'none',
        color: 'inherit',
        opacity: isActive ? 1 : 0.7,
        transition: 'all 0.2s',
        cursor: 'pointer',
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '14px',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.5)'
        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)'
        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'
      }}
    >
      {/* Left: badges + title */}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
          <span
            style={{
              fontFamily: 'Syne, sans-serif',
              fontSize: '0.68rem',
              fontWeight: 700,
              color: tierColor,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              background: `${tierColor}18`,
              border: `1px solid ${tierColor}40`,
              borderRadius: '999px',
              padding: '2px 10px',
            }}
          >
            {session.tier}
          </span>
          <span
            style={{
              fontSize: '0.68rem',
              fontFamily: 'Inter, sans-serif',
              fontWeight: 700,
              borderRadius: '999px',
              padding: '2px 10px',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              background: isActive ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
              color: isActive ? '#22C55E' : '#EF4444',
              border: `1px solid ${isActive ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}`,
            }}
          >
            {session.status}
          </span>
          {teamCount > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: '#94A3B8' }}>
              <Users size={12} /> {teamCount} squads registered
            </span>
          )}
        </div>
        <h2
          style={{
            fontFamily: 'Syne, sans-serif',
            fontSize: '1.1rem',
            fontWeight: 700,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: '#FFFFFF',
          }}
        >
          {session.template_name}
        </h2>
      </div>

      {/* Right: countdown + quick actions + chevron */}
      <div className="dashboard-session-card-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
        {isActive && session.expires_at && <Countdown expiresAt={session.expires_at} />}
        {isActive && !session.expires_at && (
          <span style={{ fontSize: '0.8rem', color: '#A78BFA', fontWeight: 600 }}>Permanent Access</span>
        )}

        <button
          onClick={copyUrl}
          title="Copy OBS Browser Source URL"
          style={{
            padding: '0.5rem',
            borderRadius: '8px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: '#CBD5E1',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {copied ? <Check size={14} color="#22C55E" /> : <Copy size={14} />}
        </button>
        <button
          onClick={openOverlay}
          title="Open Live Overlay Preview"
          style={{
            padding: '0.5rem',
            borderRadius: '8px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: '#CBD5E1',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ExternalLink size={14} />
        </button>

        <ChevronRight size={18} style={{ color: '#64748B' }} />
      </div>
    </Link>
  )
}

export default function DashboardHome() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function loadSessions() {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get('/sessions/my')
      setSessions(res.data)
    } catch (err) {
      console.error(err)
      setError('Could not load sessions. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSessions()
  }, [])

  const activeSessions = sessions.filter((s) => s.status === 'active')
  const expiredSessions = sessions.filter((s) => s.status !== 'active')

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '2rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1
            style={{
              fontFamily: 'Syne, sans-serif',
              fontSize: '1.8rem',
              fontWeight: 700,
              marginBottom: '0.25rem',
              color: '#FFFFFF',
            }}
          >
            Broadcast Sessions
          </h1>
          <p style={{ color: '#94A3B8', fontSize: '0.88rem' }}>
            {activeSessions.length} active studio session{activeSessions.length === 1 ? '' : 's'} · {expiredSessions.length} archive
          </p>
        </div>
        <Link
          to="/templates"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '0.65rem 1.25rem',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #7028E8, #8B5CF6)',
            color: '#FFFFFF',
            fontWeight: 600,
            fontSize: '0.88rem',
            textDecoration: 'none',
            boxShadow: '0 4px 15px rgba(112,40,232,0.3)',
          }}
        >
          <Sparkles size={15} /> New Overlay Session
        </Link>
      </div>

      {loading && (
        <div style={{ textAlign: 'center', padding: '4rem 0', color: '#94A3B8' }}>
          Loading your broadcast sessions...
        </div>
      )}

      {error && !loading && (
        <div
          style={{
            padding: '1.25rem',
            borderRadius: '12px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: '#F87171',
            fontSize: '0.88rem',
          }}
        >
          {error}
        </div>
      )}

      {!loading && !error && sessions.length === 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '4.5rem 1.5rem',
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid rgba(255, 255, 255, 0.06)',
            borderRadius: '16px',
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              margin: '0 auto 1.25rem',
              background: 'rgba(112,40,232,0.15)',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#A78BFA',
            }}
          >
            <Sparkles size={28} />
          </div>
          <h2
            style={{
              fontFamily: 'Syne, sans-serif',
              fontSize: '1.4rem',
              fontWeight: 700,
              marginBottom: '0.5rem',
              color: '#FFFFFF',
            }}
          >
            No active broadcast sessions
          </h2>
          <p
            style={{
              color: '#94A3B8',
              fontSize: '0.92rem',
              maxWidth: '460px',
              margin: '0 auto 1.75rem',
              lineHeight: 1.5,
            }}
          >
            Select an esports overlay template to initialize your first live production studio and configure your OBS browser sources.
          </p>
          <Link
            to="/templates"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '0.75rem 1.5rem',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #7028E8, #8B5CF6)',
              color: '#FFFFFF',
              fontWeight: 600,
              fontSize: '0.92rem',
              textDecoration: 'none',
              boxShadow: '0 4px 15px rgba(112,40,232,0.3)',
            }}
          >
            Explore Broadcast Packages
          </Link>
        </div>
      )}

      {!loading && !error && activeSessions.length > 0 && (
        <div style={{ marginBottom: '2.5rem' }}>
          <h2
            style={{
              fontSize: '0.78rem',
              fontFamily: 'Syne, sans-serif',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#22C55E',
              marginBottom: '1rem',
            }}
          >
            Active Studios
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {activeSessions.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        </div>
      )}

      {!loading && !error && expiredSessions.length > 0 && (
        <div>
          <h2
            style={{
              fontSize: '0.78rem',
              fontFamily: 'Syne, sans-serif',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#94A3B8',
              marginBottom: '1rem',
            }}
          >
            Archived Sessions
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {expiredSessions.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 640px) {
          .dashboard-session-card {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 0.85rem !important;
            padding: 1rem !important;
          }
          .dashboard-session-card-actions {
            width: 100% !important;
            display: flex !important;
            align-items: center !important;
            justifyContent: space-between !important;
            border-top: 1px solid rgba(255, 255, 255, 0.08) !important;
            padding-top: 0.75rem !important;
          }
        }
      `}</style>
    </div>
  )
}
