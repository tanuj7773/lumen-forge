import React, { useState, useEffect, type MouseEvent } from 'react'
import { Routes, Route, Link, useLocation, useNavigate, Navigate } from 'react-router-dom'
import { LayoutDashboard, CreditCard, MessageSquare, LogOut, ChevronRight, Menu, X, Sparkles } from 'lucide-react'
import DashboardHome from './DashboardHome'
import DashboardTickets from './DashboardTickets'
import SessionControlPage from './SessionControlPage'
import api from '../../api/client'
import { useAuth } from '../../contexts/AuthContext'

const navItems = [
  { icon: LayoutDashboard, label: 'Broadcast Sessions', to: '/dashboard' },
  { icon: CreditCard, label: 'Payment History', to: '/dashboard/payments' },
  { icon: MessageSquare, label: 'Support & Tickets', to: '/dashboard/tickets' },
]

interface CurrentUser {
  name: string
  email: string
  avatar: string | null
}

export default function DashboardLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [user, setUser] = useState<CurrentUser>({ name: '', email: '', avatar: null })
  const [loadingUser, setLoadingUser] = useState(true)

  useEffect(() => setSidebarOpen(false), [location])

  useEffect(() => {
    const token =
      localStorage.getItem('lumen_token') ||
      localStorage.getItem('lf_token') ||
      localStorage.getItem('pulsecast_token')

    if (!token) {
      navigate('/login')
      return
    }

    api.get('/auth/me')
      .then((res) => {
        setUser({
          name: res.data.name,
          email: res.data.email,
          avatar: res.data.avatar_url,
        })
      })
      .catch((err) => {
        console.error('Failed to load current user', err)
        navigate('/login')
      })
      .finally(() => setLoadingUser(false))
  }, [navigate])

  const handleSignOut = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    logout()
    navigate('/login')
  }

  const initial = user.name ? user.name[0].toUpperCase() : 'L'

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: '#08080D', paddingTop: '68px', color: '#F1F5F9' }}>
      {/* Sidebar */}
      <aside
        style={{
          width: '250px',
          flexShrink: 0,
          background: 'rgba(10, 10, 16, 0.98)',
          backdropFilter: 'blur(16px)',
          borderRight: '1px solid #24212D',
          display: 'flex',
          flexDirection: 'column',
          position: 'fixed',
          top: '68px',
          left: 0,
          bottom: 0,
          zIndex: 50,
          transform: sidebarOpen ? 'translateX(0)' : undefined,
        }}
        className={`dashboard-sidebar ${sidebarOpen ? 'open' : ''}`}
      >
        {/* Brand Bar in Sidebar */}
        <div style={{ padding: '1.25rem 1.25rem 0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #24212D' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src="/logo-mark.png"
              alt="Lumen Forge"
              style={{
                width: 30,
                height: 30,
                objectFit: 'contain',
                filter: 'drop-shadow(0 0 10px rgba(112,40,232,0.5))',
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontFamily: 'Syne, sans-serif',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  letterSpacing: '0.04em',
                  color: '#FFFFFF',
                  lineHeight: 1.1,
                }}
              >
                OPERATOR STUDIO
              </span>
              <span
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 600,
                  fontSize: '0.62rem',
                  letterSpacing: '0.12em',
                  color: '#8B5CF6',
                  textTransform: 'uppercase',
                  lineHeight: 1.1,
                  marginTop: '3px',
                }}
              >
                Production Deck
              </span>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="dashboard-sidebar-close"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94A3B8',
              cursor: 'pointer',
              padding: '4px',
              display: 'none',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* User info */}
        <div style={{ padding: '0.9rem 1.25rem', borderBottom: '1px solid #24212D' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                referrerPolicy="no-referrer"
                onError={() => setUser((prev) => ({ ...prev, avatar: null }))}
                style={{ width: 36, height: 36, borderRadius: '50%', flexShrink: 0, objectFit: 'cover', border: '1px solid rgba(139,92,246,0.4)' }}
              />
            ) : (
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #7028E8, #8B5CF6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'Syne, sans-serif',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  color: '#FFFFFF',
                  flexShrink: 0,
                  boxShadow: '0 0 12px rgba(112,40,232,0.35)',
                }}
              >
                {initial}
              </div>
            )}
            <div style={{ overflow: 'hidden' }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: '0.86rem',
                  color: '#F8FAFC',
                  fontFamily: 'Inter, sans-serif',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {loadingUser ? 'Loading...' : user.name || 'Studio Producer'}
              </div>
              <div
                style={{
                  fontSize: '0.72rem',
                  color: '#94A3B8',
                  fontFamily: 'Inter, sans-serif',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {loadingUser ? '' : user.email}
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {navItems.map(({ icon: Icon, label, to }) => {
            const active = location.pathname === to
            return (
              <Link
                key={to}
                to={to}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.7rem 0.85rem',
                  borderRadius: '10px',
                  background: active ? 'rgba(112,40,232,0.16)' : 'transparent',
                  color: active ? '#C4B5FD' : '#94A3B8',
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  letterSpacing: '0.01em',
                  textDecoration: 'none',
                  transition: 'all 0.15s',
                  border: active ? '1px solid rgba(139,92,246,0.3)' : '1px solid transparent',
                }}
                onMouseEnter={(e) => {
                  if (!active) {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.04)'
                    e.currentTarget.style.color = '#F1F5F9'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    e.currentTarget.style.background = 'transparent'
                    e.currentTarget.style.color = '#94A3B8'
                  }
                }}
              >
                <Icon size={16} />
                {label}
                {active && <ChevronRight size={14} style={{ marginLeft: 'auto', color: '#A78BFA' }} />}
              </Link>
            )
          })}
        </nav>

        {/* Bottom actions */}
        <div
          style={{
            padding: '1rem 0.75rem',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <a
            href="#signout"
            onClick={handleSignOut}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '8px',
              color: '#64748B',
              fontSize: '0.87rem',
              fontFamily: 'Inter, sans-serif',
              fontWeight: 600,
              transition: 'color 0.15s',
              textDecoration: 'none',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#EF4444')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#64748B')}
          >
            <LogOut size={15} /> Sign Out
          </a>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 49 }}
        />
      )}

      {/* Mobile toggle */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="dashboard-menu-btn"
        style={{
          position: 'fixed',
          bottom: '1.5rem',
          right: '1.5rem',
          width: 48,
          height: 48,
          background: '#7028E8',
          borderRadius: '50%',
          border: 'none',
          cursor: 'pointer',
          display: 'none',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 0 20px rgba(112,40,232,0.6)',
          zIndex: 60,
          color: '#FFFFFF',
        }}
      >
        {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Main content wrapper with mobile subnav */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Mobile / Tablet Subnav header */}
        <div className="dashboard-subnav" style={{
          display: 'none',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.75rem 1.25rem',
          background: 'rgba(10, 10, 16, 0.95)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid #24212D',
          position: 'sticky',
          top: '68px',
          zIndex: 35,
        }}>
          <button
            onClick={() => setSidebarOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(112, 40, 232, 0.16)',
              border: '1px solid rgba(139, 92, 246, 0.4)',
              borderRadius: '8px',
              padding: '6px 12px',
              color: '#F5F4F8',
              fontSize: '0.8rem',
              fontFamily: 'Inter, sans-serif',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Menu size={15} color="#8B5CF6" />
            <span>Operator Menu</span>
          </button>
          <span style={{ fontSize: '0.72rem', color: '#96939F', fontFamily: 'Inter, sans-serif', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            Production Deck
          </span>
        </div>

        {/* Main content */}
        <main
          style={{ flex: 1, marginLeft: '250px', padding: '2.5rem', minHeight: 'calc(100vh - 68px)', overflowX: 'hidden' }}
          className="dashboard-main"
        >
          <Routes>
            <Route path="/" element={<DashboardHome />} />
            <Route path="/sessions/:id" element={<SessionControlPage />} />
            <Route path="/tickets" element={<DashboardTickets />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>

      <style>{`
        @media (max-width: 1024px) {
          .dashboard-sidebar {
            transform: translateX(-100%);
            transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
            top: 0 !important;
            height: 100vh !important;
            z-index: 60 !important;
            box-shadow: 0 0 50px rgba(0, 0, 0, 0.85);
          }
          .dashboard-sidebar.open {
            transform: translateX(0) !important;
          }
          .dashboard-sidebar-close {
            display: flex !important;
          }
          .dashboard-main {
            margin-left: 0 !important;
            padding: 1.25rem 1rem !important;
          }
          .dashboard-subnav {
            display: flex !important;
          }
        }
      `}</style>
    </div>
  )
}

// â”€â”€ Payment History (real data) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
interface Purchase {
  id: number
  template_name: string | null
  tier: string | null
  amount: number
  status: string
  created_at: string
}

function PaymentsPage() {
  const [payments, setPayments] = useState<Purchase[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    api.get('/sessions/purchases')
      .then((res) => setPayments(res.data))
      .catch((err) => {
        console.error('Failed to load purchases', err)
        setError(true)
      })
      .finally(() => setLoading(false))
  }, [])

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div>
      <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: '1.8rem', fontWeight: 700, marginBottom: '0.4rem', color: '#FFFFFF' }}>
        Payment History
      </h1>
      <p style={{ color: '#94A3B8', fontSize: '0.88rem', marginBottom: '2rem' }}>
        All your broadcast session purchases and receipts
      </p>

      {loading && <p style={{ color: '#94A3B8' }}>Loading receipts...</p>}

      {error && (
        <div
          style={{
            padding: '1.25rem',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            borderRadius: '12px',
            color: '#F87171',
            fontSize: '0.9rem',
          }}
        >
          Could not load payment history. Please try again.
        </div>
      )}

      {!loading && !error && payments.length === 0 && (
        <div
          style={{
            padding: '2.5rem',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '14px',
            color: '#94A3B8',
            fontSize: '0.92rem',
            textAlign: 'center',
          }}
        >
          No payment transactions found.
        </div>
      )}

      {!loading && !error && payments.length > 0 && (
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '14px',
            overflow: 'hidden',
          }}
        >
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', minWidth: '540px', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
                {['Template', 'Tier', 'Amount', 'Date', 'Status'].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: '0.9rem 1.25rem',
                      textAlign: 'left',
                      fontFamily: 'Syne, sans-serif',
                      fontWeight: 700,
                      fontSize: '0.75rem',
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: '#94A3B8',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <td style={{ padding: '0.9rem 1.25rem', fontSize: '0.88rem', color: '#F1F5F9', fontWeight: 600 }}>
                    {p.template_name || 'â€”'}
                  </td>
                  <td style={{ padding: '0.9rem 1.25rem', fontSize: '0.82rem', color: '#CBD5E1', textTransform: 'capitalize' }}>
                    {p.tier || 'â€”'}
                  </td>
                  <td style={{ padding: '0.9rem 1.25rem', fontFamily: 'Syne, sans-serif', fontSize: '0.88rem', color: '#A78BFA', fontWeight: 700 }}>
                    â‚¹{p.amount}
                  </td>
                  <td style={{ padding: '0.9rem 1.25rem', fontSize: '0.82rem', color: '#94A3B8' }}>
                    {formatDate(p.created_at)}
                  </td>
                  <td style={{ padding: '0.9rem 1.25rem' }}>
                    <span
                      style={{
                        background: p.status === 'paid' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                        color: p.status === 'paid' ? '#22C55E' : '#EF4444',
                        border: p.status === 'paid' ? '1px solid rgba(34,197,94,0.25)' : '1px solid rgba(239,68,68,0.25)',
                        borderRadius: '999px',
                        padding: '2px 10px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                      }}
                    >
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  )
}

