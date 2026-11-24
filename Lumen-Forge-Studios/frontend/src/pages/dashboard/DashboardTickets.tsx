import { useState } from 'react'
import { MessageSquare, Plus, Send, Clock } from 'lucide-react'

type TicketStatus = 'open' | 'in_progress' | 'resolved'

const STATUS_STYLES: Record<TicketStatus, { bg: string; color: string; border: string; label: string }> = {
  open: { bg: 'rgba(79,209,255,0.08)', color: '#8B5CF6', border: 'rgba(79,209,255,0.2)', label: 'Open' },
  in_progress: { bg: 'rgba(251,146,60,0.08)', color: '#FB923C', border: 'rgba(251,146,60,0.2)', label: 'In Progress' },
  resolved: { bg: 'rgba(34,197,94,0.08)', color: '#22C55E', border: 'rgba(34,197,94,0.2)', label: 'Resolved' },
}

const MOCK_TICKETS = [
  {
    id: 1, subject: 'Overlay not syncing in OBS', status: 'in_progress' as TicketStatus,
    updated_at: '2 hours ago',
    messages: [
      { id: 1, sender_role: 'client', body: 'Hey, I set up the overlay URL in OBS but the team data is not updating when I edit from the dashboard.', created_at: '3 hours ago' },
      { id: 2, sender_role: 'admin', body: 'Thanks for reaching out! Could you confirm which browser you have set in OBS > Settings > Browser? It needs Chromium-based for WebSocket support.', created_at: '2 hours ago' },
    ],
  },
  {
    id: 2, subject: 'Request for custom VALORANT overlay', status: 'open' as TicketStatus,
    updated_at: '1 day ago',
    messages: [
      { id: 3, sender_role: 'client', body: 'We run a VALORANT league and need a custom overlay with our org branding. Can you quote us?', created_at: '1 day ago' },
    ],
  },
]

export default function DashboardTickets() {
  const [tickets, setTickets] = useState(MOCK_TICKETS)
  const [selectedId, setSelectedId] = useState<number | null>(1)
  const [replyText, setReplyText] = useState('')
  const [showNewForm, setShowNewForm] = useState(false)
  const [newSubject, setNewSubject] = useState('')
  const [newBody, setNewBody] = useState('')

  const selectedTicket = tickets.find(t => t.id === selectedId)

  const sendReply = () => {
    if (!replyText.trim() || !selectedId) return
    setTickets(prev => prev.map(t => t.id === selectedId ? {
      ...t,
      messages: [...t.messages, { id: Date.now(), sender_role: 'client', body: replyText, created_at: 'just now' }]
    } : t))
    setReplyText('')
  }

  const createTicket = () => {
    if (!newSubject.trim() || !newBody.trim()) return
    const newTicket = {
      id: Date.now(), subject: newSubject, status: 'open' as TicketStatus,
      updated_at: 'just now',
      messages: [{ id: Date.now(), sender_role: 'client', body: newBody, created_at: 'just now' }],
    }
    setTickets(prev => [newTicket, ...prev])
    setSelectedId(newTicket.id)
    setShowNewForm(false)
    setNewSubject('')
    setNewBody('')
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: '0.2rem' }}>Support Tickets</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Technical help, customization requests, and enterprise inquiries</p>
        </div>
        <button onClick={() => setShowNewForm(true)} className="btn btn-primary btn-sm">
          <Plus size={14} /> New Ticket
        </button>
      </div>

      {/* New ticket form */}
      {showNewForm && (
        <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1rem', marginBottom: '1rem', color: '#8B5CF6' }}>Open New Ticket</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <input className="input" placeholder="Subject" value={newSubject} onChange={e => setNewSubject(e.target.value)} />
            <textarea
              className="input" placeholder="Describe your issue or request..." rows={4}
              value={newBody} onChange={e => setNewBody(e.target.value)}
              style={{ resize: 'vertical' }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary btn-sm" onClick={createTicket}>Submit Ticket</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowNewForm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '1.25rem', height: 'calc(100vh - 280px)', minHeight: '400px' }} className="tickets-grid">
        {/* Ticket list */}
        <div className="glass-card" style={{ overflow: 'auto', padding: 0 }}>
          {tickets.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>No tickets yet</div>
          ) : tickets.map(t => {
            const s = STATUS_STYLES[t.status]
            return (
              <button key={t.id} onClick={() => setSelectedId(t.id)}
                style={{
                  display: 'block', width: '100%', textAlign: 'left',
                  padding: '1rem 1.25rem', border: 'none',
                  borderBottom: '1px solid var(--border-subtle)',
                  background: selectedId === t.id ? 'rgba(79,209,255,0.06)' : 'transparent',
                  cursor: 'pointer', transition: 'background 0.15s',
                  borderLeft: selectedId === t.id ? '3px solid #4FD1FF' : '3px solid transparent',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.35rem' }}>
                  <span style={{ fontFamily: 'Inter, sans-serif', fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.3 }}>{t.subject}</span>
                  <span style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}`, borderRadius: '999px', padding: '1px 8px', fontSize: '0.65rem', fontFamily: 'Inter, sans-serif', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', flexShrink: 0 }}>{s.label}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                  <Clock size={10} /> {t.updated_at}
                </div>
              </button>
            )
          })}
        </div>

        {/* Message thread */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 0 }}>
          {!selectedTicket ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', flexDirection: 'column', gap: '0.75rem' }}>
              <MessageSquare size={32} opacity={0.3} />
              <p style={{ fontSize: '0.88rem' }}>Select a ticket to view messages</p>
            </div>
          ) : (
            <>
              {/* Thread header */}
              <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 700 }}>{selectedTicket.subject}</h3>
                  <span style={{ ...{ fontSize: '0.7rem', fontFamily: 'Inter, sans-serif', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }, ...{ color: STATUS_STYLES[selectedTicket.status].color } }}>
                    {STATUS_STYLES[selectedTicket.status].label}
                  </span>
                </div>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Ticket #{selectedTicket.id}</span>
              </div>

              {/* Messages */}
              <div style={{ flex: 1, overflow: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {selectedTicket.messages.map(msg => (
                  <div key={msg.id} style={{ display: 'flex', gap: '0.75rem', justifyContent: msg.sender_role === 'admin' ? 'flex-start' : 'flex-end' }}>
                    {msg.sender_role === 'admin' && (
                      <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'rgba(79,209,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: '0.7rem', color: '#8B5CF6', fontWeight: 700 }}>PC</div>
                    )}
                    <div style={{ maxWidth: '75%' }}>
                      <div style={{
                        padding: '0.75rem 1rem', borderRadius: msg.sender_role === 'admin' ? '4px 12px 12px 12px' : '12px 4px 12px 12px',
                        background: msg.sender_role === 'admin' ? 'rgba(79,209,255,0.08)' : 'rgba(255,255,255,0.06)',
                        border: `1px solid ${msg.sender_role === 'admin' ? 'rgba(79,209,255,0.15)' : 'rgba(255,255,255,0.08)'}`,
                        fontSize: '0.87rem', color: 'var(--text-muted)', lineHeight: 1.6,
                      }}>
                        {msg.body}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.3rem', textAlign: msg.sender_role === 'admin' ? 'left' : 'right' }}>
                        {msg.sender_role === 'admin' ? 'Pulsecast Support Â· ' : 'You Â· '}{msg.created_at}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Reply */}
              {selectedTicket.status !== 'resolved' && (
                <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: '8px' }}>
                  <input
                    className="input"
                    placeholder="Type a reply..."
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && sendReply()}
                    style={{ flex: 1 }}
                  />
                  <button onClick={sendReply} disabled={!replyText.trim()} className="btn btn-primary btn-sm" style={{ flexShrink: 0 }}>
                    <Send size={14} /> Send
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 700px) { .tickets-grid { grid-template-columns: 1fr !important; height: auto !important; } }
      `}</style>
    </div>
  )
}

