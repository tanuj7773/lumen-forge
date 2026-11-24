import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Plus, Search, Users, Gamepad2, ArrowRight, Flame } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getTournaments } from '../../api/endpoints';
import { TournamentCreateModal } from './TournamentCreateModal';
import type { TournamentListItem } from '../../types';
import { useScrollReveal } from '../../hooks/useScrollReveal';

export const TournamentsPage: React.FC = () => {
  const { user, isAdmin, hasRole } = useAuth();
  const [tournaments, setTournaments] = useState<TournamentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [gameFilter, setGameFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  useScrollReveal('.reveal, .reveal-mask', undefined, [tournaments, loading]);

  const canHost = isAdmin || hasRole('organizer') || hasRole('owner') || hasRole('manager') || hasRole('event_manager');

  const fetchList = () => {
    setLoading(true);
    getTournaments({
      game: gameFilter !== 'all' ? gameFilter : undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      search: search.trim() || undefined,
    })
      .then((data) => setTournaments(data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchList(); }, [gameFilter, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => { e.preventDefault(); fetchList(); };

  const getGameLabel = (g: string) => {
    switch (g.toLowerCase()) {
      case 'bgmi': return 'BGMI';
      case 'free_fire': return 'Free Fire MAX';
      case 'valorant': return 'VALORANT';
      default: return g.toUpperCase();
    }
  };

  const getStatusBadge = (st: string) => {
    switch (st.toLowerCase()) {
      case 'live':
        return (
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-500/10 text-red-400 border border-red-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" /> Live Now
          </span>
        );
      case 'registration_open':
        return (
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#00F0FF]/10 text-[#00F0FF] border border-[#00F0FF]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00F0FF]" /> Registration Open
          </span>
        );
      case 'completed':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#181722] text-[#96939F] border border-[#24212D]">
            Completed
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#7028E8]/10 text-[#C4B5FD] border border-[#8B5CF6]/30">
            Upcoming
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#08080D] text-[#F5F4F8] pt-28 pb-20 px-4 sm:px-6 lg:px-8">
      {/* Ambient purple glow */}
      <div className="fixed top-0 right-0 w-[700px] h-[700px] rounded-full blur-[180px] opacity-[0.06] pointer-events-none"
        style={{ background: 'radial-gradient(circle, #7028E8 0%, #8B5CF6 50%, transparent 70%)' }} />

      <div className="max-w-7xl mx-auto space-y-10">
        {/* Hero Header */}
        <div className="reveal relative rounded-3xl bg-gradient-to-r from-[#101016] via-[#14121F] to-[#101016] border border-[#24212D] p-8 sm:p-12 overflow-hidden shadow-[0_10px_40px_rgba(0,0,0,0.6)]">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#7028E8]/15 blur-3xl pointer-events-none rounded-full" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#8B5CF6]/05 blur-3xl pointer-events-none rounded-full" />
          <div className="relative z-10 max-w-3xl">
            <div className="reveal inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#7028E8]/20 border border-[#8B5CF6]/30 text-xs font-semibold text-[#C4B5FD] mb-4">
              <Flame size={14} className="text-[#8B5CF6]" />
              <span>Esports Tournament Management System</span>
            </div>
            <h1 className="reveal text-3xl sm:text-5xl font-extrabold tracking-tight font-['Syne'] text-white">
              Competitive Arena &amp; Tournaments
            </h1>
            <p className="reveal mt-3 text-sm sm:text-base text-[#96939F] leading-relaxed">
              Register your squad for official South Asian esports championships, tier-1 scrims, and LAN qualifiers. Real-time slot locking, tiebreaker resolution, and live Pulsecast HUD overlays.
            </p>
            <div className="reveal mt-6 flex flex-wrap items-center gap-4">
              {canHost && (
                <button
                  onClick={() => setModalOpen(true)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:opacity-95 transition-opacity shadow-[0_0_20px_rgba(112,40,232,0.4)]"
                >
                  <Plus size={16} /> Host Tournament
                </button>
              )}
              <Link to="/player/hub" className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-[#C4B5FD] border border-[#8B5CF6]/30 hover:bg-[#7028E8]/10 transition-colors">
                My Squads &amp; Hub
              </Link>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="reveal flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 p-4 rounded-2xl bg-[#101016] border border-[#24212D]">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
            {[
              { id: 'all', label: 'All Games' },
              { id: 'bgmi', label: 'BGMI' },
              { id: 'free_fire', label: 'Free Fire MAX' },
              { id: 'valorant', label: 'VALORANT' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setGameFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  gameFilter === tab.id
                    ? 'bg-[#7028E8] text-white shadow-[0_0_12px_rgba(112,40,232,0.5)]'
                    : 'text-[#96939F] hover:text-white hover:bg-[#181722]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <form onSubmit={handleSearchSubmit} className="relative flex-1 md:max-w-xs">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B6875]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tournaments..."
              className="w-full pl-9 pr-3.5 py-1.5 rounded-lg bg-[#08080D] border border-[#24212D] text-white text-xs placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]"
            />
          </form>
        </div>

        {/* Tournament Cards */}
        {loading ? (
          <div className="py-20 text-center text-sm text-[#96939F]">
            <div className="w-8 h-8 mx-auto border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin mb-3" />
            Loading tournament arena...
          </div>
        ) : tournaments.length === 0 ? (
          <div className="reveal py-20 text-center rounded-2xl bg-[#101016]/50 border border-[#24212D] p-8">
            <Trophy size={40} className="mx-auto mb-3 text-[#4E4B59]" />
            <h3 className="text-base font-bold text-white font-['Syne']">No tournaments found</h3>
            <p className="text-xs text-[#96939F] mt-1 max-w-sm mx-auto">
              No tournaments match your current filters. Check back soon or host the first event.
            </p>
            {canHost && (
              <button onClick={() => setModalOpen(true)} className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-colors">
                <Plus size={14} /> Host Tournament
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tournaments.map((t, idx) => {
              const regCount = t.registered_teams_count || 0;
              const fillPct = Math.min(100, Math.round((regCount / (t.max_teams || 32)) * 100));

              return (
                <div
                  key={t.id}
                  className="reveal card-interactive group relative rounded-2xl bg-[#101016] border border-[#24212D] hover:border-[#8B5CF6]/50 transition-all duration-300 overflow-hidden flex flex-col shadow-[0_4px_20px_rgba(0,0,0,0.5)]"
                  style={{ transitionDelay: `${idx * 60}ms` }}
                >
                  {/* Banner */}
                  <div className="relative h-44 bg-gradient-to-br from-[#1C1A27] via-[#101016] to-[#08080D] overflow-hidden">
                    {t.banner_url ? (
                      <img src={t.banner_url} alt={t.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-r from-[#7028E8]/20 via-[#101016] to-[#00F0FF]/15">
                        <Gamepad2 size={48} className="text-[#8B5CF6]/30" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101016] via-transparent to-black/40" />
                    {/* Violet hover glow overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#7028E8]/0 to-transparent group-hover:from-[#7028E8]/10 transition-all duration-500" />
                    <div className="absolute top-3 left-3">{getStatusBadge(t.status)}</div>
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-black/70 backdrop-blur-md text-white border border-white/10">
                      {getGameLabel(t.game)}
                    </div>
                    <div className="absolute bottom-3 left-3">
                      <span className="text-[11px] font-semibold text-[#CBD5E1] bg-[#08080D]/80 backdrop-blur-sm px-2.5 py-0.5 rounded-full border border-[#24212D]">
                        {t.org_name}
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-base font-bold text-white group-hover:text-[#C4B5FD] transition-colors font-['Syne'] line-clamp-1">
                        {t.title}
                      </h3>
                      <p className="text-xs text-[#96939F] mt-1.5 line-clamp-2 leading-relaxed">
                        {t.description || 'Official competitive championship featuring top South Asian squads.'}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#1D1B26] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#96939F]">Prize Pool</span>
                        <span className="font-extrabold text-white text-sm tracking-wide">
                          ₹{t.prize_pool.toLocaleString('en-IN')}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-[#96939F]">Slots</span>
                          <span className="font-medium text-white">{regCount} / {t.max_teams} Teams</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#1A1924] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#7028E8] to-[#00F0FF] transition-all duration-700 group-hover:shadow-[0_0_8px_rgba(112,40,232,0.6)]"
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      </div>

                      <Link
                        to={`/tournaments/${t.slug || t.id}`}
                        className="mt-3 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#181722] hover:bg-gradient-to-r hover:from-[#7028E8] hover:to-[#8B5CF6] border border-[#24212D] hover:border-[#8B5CF6] transition-all shadow-[0_0_12px_rgba(0,0,0,0.5)]"
                      >
                        <span>View Tournament</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <TournamentCreateModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => { fetchList(); }}
      />
    </div>
  );
};
