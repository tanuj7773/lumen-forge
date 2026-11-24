import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Trophy, Users, Gamepad2, DollarSign, TrendingUp, Shield,
  Building2, CheckCircle, Clock, BarChart3, Zap, Target, RefreshCw
} from 'lucide-react';
import apiClient from '../../api/client';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TmsAnalytics {
  metrics: {
    total_tournaments: number;
    live_tournaments: number;
    completed_tournaments: number;
    open_registrations: number;
    total_organizations: number;
    total_teams: number;
    persistent_squads: number;
    total_players: number;
    total_registrations: number;
    approved_registrations: number;
    pending_registrations: number;
    approval_rate_pct: number;
    total_matches: number;
    completed_matches: number;
    total_prize_pool_inr: number;
  };
  game_breakdown: { game: string; count: number }[];
  top_organizations: { name: string; tournament_count: number }[];
  recent_tournaments: {
    id: number;
    title: string;
    slug: string;
    game: string;
    status: string;
    prize_pool: number;
    max_teams: number;
    created_at: string;
  }[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const GAME_LABELS: Record<string, string> = {
  bgmi: 'BGMI', free_fire: 'Free Fire MAX', valorant: 'VALORANT', custom: 'Custom',
};

const GAME_COLORS: Record<string, string> = {
  bgmi: '#F97316', free_fire: '#EF4444', valorant: '#FF4655', custom: '#8B5CF6',
};

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    live: 'text-red-400 bg-red-500/15 border-red-500/30',
    registration_open: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
    completed: 'text-[#8B5CF6] bg-[#7028E8]/15 border-[#7028E8]/30',
    draft: 'text-[#64607A] bg-[#1A1825] border-[#2A2740]',
    scheduled: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30',
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${map[status] ?? map.draft}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

function KPICard({
  label, value, sub, icon: Icon, iconColor = '#8B5CF6', glowColor,
}: {
  label: string; value: string | number; sub?: string;
  icon: React.ElementType; iconColor?: string; glowColor?: string;
}) {
  return (
    <div
      className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-2 relative overflow-hidden group hover:border-[#8B5CF6]/30 transition-all duration-300"
      style={glowColor ? { boxShadow: `0 0 0 0 ${glowColor}` } : undefined}
    >
      <div
        className="absolute top-0 right-0 w-24 h-24 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{ background: glowColor ?? '#7028E8', transform: 'translate(30%, -30%)' }}
      />
      <div className="flex items-center justify-between text-[#96939F] relative z-10">
        <span className="text-xs font-semibold">{label}</span>
        <Icon size={16} style={{ color: iconColor }} />
      </div>
      <div className="text-2xl font-black text-white font-['Syne'] relative z-10">{value}</div>
      {sub && <div className="text-[11px] text-[#A6A3AF] relative z-10">{sub}</div>}
    </div>
  );
}

// ─── Funnel Bar ───────────────────────────────────────────────────────────────

function FunnelBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-[#96939F]">{label}</span>
        <span className="font-bold text-white">{value} <span className="text-[#64607A] font-normal">({pct}%)</span></span>
      </div>
      <div className="w-full h-2 rounded-full bg-[#1A1924] overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

type TabType = 'overview' | 'registrations' | 'organizations' | 'games';

export const AdminTmsAnalytics: React.FC = () => {
  const [data, setData] = useState<TmsAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const fetchData = useCallback(() => {
    setLoading(true);
    setError(null);
    apiClient
      .get<TmsAnalytics>('/api/tms/analytics/overview')
      .then(res => { setData(res.data); setLastRefresh(new Date()); })
      .catch(err => setError(err.response?.data?.detail || 'Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <div className="w-8 h-8 border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-[#64607A]">Loading Lumen Intelligence...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="text-4xl">⚡</div>
        <p className="text-sm text-red-400 font-semibold">{error}</p>
        <button onClick={fetchData} className="px-5 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6] transition-colors">Retry</button>
      </div>
    );
  }

  const m = data?.metrics;
  const totalRegs = m?.total_registrations ?? 0;

  const tabs: { id: TabType; label: string; icon: React.ElementType }[] = [
    { id: 'overview', label: 'Executive Overview', icon: BarChart3 },
    { id: 'registrations', label: 'Registration Funnel', icon: Target },
    { id: 'organizations', label: 'Top Organizations', icon: Building2 },
    { id: 'games', label: 'Game Breakdown', icon: Gamepad2 },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-[#24212D]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-white tracking-wide font-['Syne'] flex items-center gap-2">
              <Trophy className="text-[#8B5CF6]" size={24} />
              Lumen Intelligence
            </h1>
            <p className="text-xs text-[#96939F] mt-1">
              Owner Control Center — Real-time Esports Operations Intelligence
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-[#64607A]">Updated {lastRefresh.toLocaleTimeString()}</span>
            <button onClick={fetchData} className="p-2 rounded-xl border border-[#24212D] text-[#96939F] hover:text-white hover:border-[#8B5CF6]/30 transition-colors" title="Refresh">
              <RefreshCw size={14} />
            </button>
            <Link to="/admin/tournaments" className="text-xs text-[#8B5CF6] hover:text-[#C4B5FD] font-semibold">
              Manage Tournaments →
            </Link>
          </div>
        </div>

        {/* Live status pills */}
        <div className="flex items-center gap-3 mt-4 flex-wrap">
          {(m?.live_tournaments ?? 0) > 0 && (
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-red-400 bg-red-500/10 border border-red-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              {m?.live_tournaments} Live Tournament{(m?.live_tournaments ?? 0) > 1 ? 's' : ''}
            </span>
          )}
          {(m?.open_registrations ?? 0) > 0 && (
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {m?.open_registrations} Open for Registration
            </span>
          )}
          {(m?.pending_registrations ?? 0) > 0 && (
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-500/30">
              <Clock size={10} />
              {m?.pending_registrations} Pending Review
            </span>
          )}
        </div>
      </div>

      {/* Tab nav */}
      <div className="flex gap-1 p-1 bg-[#101016] border border-[#24212D] rounded-xl w-fit">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-widest transition-colors ${activeTab === tab.id ? 'bg-[#7028E8] text-white' : 'text-[#64607A] hover:text-white'}`}
          >
            <tab.icon size={12} /> {tab.label}
          </button>
        ))}
      </div>

      {/* ── EXECUTIVE OVERVIEW ─────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Primary KPI grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard
              label="Total Tournaments" icon={Trophy} iconColor="#8B5CF6" glowColor="rgba(112,40,232,0.15)"
              value={m?.total_tournaments ?? 0}
              sub={`${m?.live_tournaments ?? 0} live · ${m?.completed_tournaments ?? 0} completed`}
            />
            <KPICard
              label="Registered Teams" icon={Users} iconColor="#10B981" glowColor="rgba(16,185,129,0.1)"
              value={m?.total_teams ?? 0}
              sub={`${m?.persistent_squads ?? 0} persistent squads`}
            />
            <KPICard
              label="Total Players" icon={Gamepad2} iconColor="#00F0FF" glowColor="rgba(0,240,255,0.08)"
              value={m?.total_players ?? 0}
              sub={`Across ${m?.total_organizations ?? 0} organizations`}
            />
            <KPICard
              label="Prize Pool Volume" icon={DollarSign} iconColor="#F59E0B" glowColor="rgba(245,158,11,0.1)"
              value={`₹${(m?.total_prize_pool_inr ?? 0).toLocaleString('en-IN')}`}
              sub={`${m?.total_matches ?? 0} matches · ${m?.completed_matches ?? 0} completed`}
            />
          </div>

          {/* Secondary KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Organizations', value: m?.total_organizations ?? 0, icon: Building2, color: '#8B5CF6' },
              { label: 'Total Registrations', value: m?.total_registrations ?? 0, icon: CheckCircle, color: '#10B981' },
              { label: 'Approval Rate', value: `${m?.approval_rate_pct ?? 0}%`, icon: TrendingUp, color: '#00F0FF' },
              { label: 'Matches Played', value: m?.completed_matches ?? 0, icon: Zap, color: '#F59E0B' },
            ].map(item => (
              <div key={item.label} className="p-4 rounded-xl bg-[#101016] border border-[#24212D] flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${item.color}18` }}>
                  <item.icon size={14} style={{ color: item.color }} />
                </div>
                <div>
                  <div className="text-lg font-black text-white font-['Syne']">{item.value}</div>
                  <div className="text-[10px] text-[#64607A] leading-tight">{item.label}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Recent Tournaments */}
          <div className="p-6 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white font-['Syne']">Recent Tournament Launches</h2>
              <Link to="/admin/tournaments" className="text-xs text-[#8B5CF6] hover:text-[#C4B5FD] font-semibold">Manage All →</Link>
            </div>
            <div className="divide-y divide-[#1D1B26]">
              {data?.recent_tournaments && data.recent_tournaments.length > 0 ? (
                data.recent_tournaments.map(t => (
                  <div key={t.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white text-sm">{t.title}</div>
                      <div className="text-[10px] text-[#64616F] flex items-center gap-2 mt-0.5">
                        <span className="uppercase font-bold" style={{ color: GAME_COLORS[t.game] ?? '#8B5CF6' }}>
                          {GAME_LABELS[t.game] ?? t.game}
                        </span>
                        <span>·</span>
                        <span>₹{t.prize_pool.toLocaleString('en-IN')}</span>
                        <span>·</span>
                        <span>{t.max_teams} slots</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusChip status={t.status} />
                      <Link to={`/tournaments/${t.slug}`} target="_blank" className="p-1 rounded text-[#96939F] hover:text-white">View →</Link>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-[#64616F]">No tournaments registered yet.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── REGISTRATION FUNNEL ────────────────────────────────────────────── */}
      {activeTab === 'registrations' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-[#101016] border border-[#24212D] space-y-6">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white font-['Syne'] mb-1">Registration Funnel</h2>
              <p className="text-xs text-[#64607A]">Status distribution across all tournament registrations</p>
            </div>
            <div className="space-y-5">
              <FunnelBar label="Total Registrations" value={totalRegs} total={totalRegs} color="#8B5CF6" />
              <FunnelBar label="Approved / Checked In" value={m?.approved_registrations ?? 0} total={totalRegs} color="#10B981" />
              <FunnelBar label="Pending Review" value={m?.pending_registrations ?? 0} total={totalRegs} color="#F59E0B" />
              <FunnelBar label="Rejected" value={Math.max(0, totalRegs - (m?.approved_registrations ?? 0) - (m?.pending_registrations ?? 0))} total={totalRegs} color="#EF4444" />
            </div>
          </div>

          {/* Approval rate highlight */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: 'Approval Rate', value: `${m?.approval_rate_pct ?? 0}%`, color: '#10B981', icon: CheckCircle },
              { label: 'Pending Action', value: m?.pending_registrations ?? 0, color: '#F59E0B', icon: Clock },
              { label: 'Total Entries', value: totalRegs, color: '#8B5CF6', icon: Trophy },
            ].map(item => (
              <div key={item.label} className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] text-center">
                <div className="w-10 h-10 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ background: `${item.color}18` }}>
                  <item.icon size={18} style={{ color: item.color }} />
                </div>
                <div className="text-3xl font-black font-['Syne'] text-white mb-1">{item.value}</div>
                <div className="text-xs text-[#64607A]">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── TOP ORGANIZATIONS ──────────────────────────────────────────────── */}
      {activeTab === 'organizations' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white font-['Syne'] mb-1">Top Organizations by Activity</h2>
              <p className="text-xs text-[#64607A]">Ranked by number of hosted tournaments</p>
            </div>
            {data?.top_organizations && data.top_organizations.length > 0 ? (
              <div className="space-y-3">
                {data.top_organizations.map((org, i) => (
                  <div key={org.name} className="flex items-center gap-4 p-4 rounded-xl bg-[#0C0C14] border border-[#1A1825]">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7028E8]/30 to-[#1A1825] border border-[#2A2740] flex items-center justify-center text-xs font-bold text-[#8B5CF6] flex-shrink-0">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-white text-sm truncate">{org.name}</div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className="text-sm font-black text-[#8B5CF6] font-['Syne']">{org.tournament_count}</div>
                      <div className="text-[10px] text-[#64607A]">tournaments</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-xs text-[#64607A]">No organization data yet.</div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] flex items-center justify-between">
            <div>
              <div className="text-2xl font-black text-white font-['Syne']">{m?.total_organizations ?? 0}</div>
              <div className="text-xs text-[#64607A] mt-0.5">Total active organizations</div>
            </div>
            <Link to="/admin/organizations" className="px-4 py-2 rounded-xl bg-[#7028E8]/10 border border-[#7028E8]/30 text-[#8B5CF6] text-xs font-semibold hover:bg-[#7028E8]/20 transition-colors">
              Manage Organizations →
            </Link>
          </div>
        </div>
      )}

      {/* ── GAME BREAKDOWN ─────────────────────────────────────────────────── */}
      {activeTab === 'games' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white font-['Syne'] mb-1">Game Distribution</h2>
              <p className="text-xs text-[#64607A]">Tournament count by primary game title</p>
            </div>
            {data?.game_breakdown && data.game_breakdown.length > 0 ? (
              <div className="space-y-4">
                {data.game_breakdown
                  .sort((a, b) => b.count - a.count)
                  .map(item => {
                    const total = data.game_breakdown.reduce((acc, g) => acc + g.count, 0);
                    const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
                    const color = GAME_COLORS[item.game] ?? '#8B5CF6';
                    return (
                      <div key={item.game}>
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="font-bold text-white">{GAME_LABELS[item.game] ?? item.game}</span>
                          <span className="font-black font-['Syne']" style={{ color }}>{item.count} <span className="text-[#64607A] font-normal text-[10px]">({pct}%)</span></span>
                        </div>
                        <div className="w-full h-3 rounded-full bg-[#1A1924] overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="text-center py-10 text-xs text-[#64607A]">No game data yet.</div>
            )}
          </div>

          {/* Game cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {(data?.game_breakdown ?? []).sort((a, b) => b.count - a.count).map(item => (
              <div key={item.game} className="p-4 rounded-2xl bg-[#101016] border border-[#24212D] text-center group hover:border-[#8B5CF6]/30 transition-colors">
                <div className="text-3xl mb-2">
                  {item.game === 'bgmi' ? '🔫' : item.game === 'free_fire' ? '🔥' : item.game === 'valorant' ? '⚡' : '🎮'}
                </div>
                <div className="text-xl font-black font-['Syne'] text-white">{item.count}</div>
                <div className="text-[10px] font-semibold mt-0.5" style={{ color: GAME_COLORS[item.game] ?? '#8B5CF6' }}>
                  {GAME_LABELS[item.game] ?? item.game}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminTmsAnalytics;
