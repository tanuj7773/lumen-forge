import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Sparkles, ArrowRight, ShieldAlert } from 'lucide-react';
import { getTemplates } from '../../api/endpoints';
import { useAuth } from '../../contexts/AuthContext';
import type { Template } from '../../types';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';
import { useScrollReveal } from '../../hooks/useScrollReveal';

export const TemplatesPage: React.FC = () => {
  const { user, roles, loading: authLoading } = useAuth();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeGame, setActiveGame] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const isOperator = !!user && (
    roles.includes('broadcast_operator') ||
    roles.includes('operator') ||
    roles.includes('event_staff') ||
    user.role === 'super_admin' ||
    user.role === 'admin' ||
    roles.includes('admin')
  );

  const games = ['All', 'BGMI', 'Free Fire', 'Valorant', 'Other'];

  useScrollReveal('.reveal, .reveal-mask', undefined, [templates]);

  const fetchTemplates = () => {
    if (!isOperator) return;
    setLoading(true);
    getTemplates({
      game: activeGame === 'All' ? undefined : activeGame,
      search: searchQuery || undefined,
    })
      .then((res) => {
        setTemplates(res.items);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTemplates();
  }, [activeGame, isOperator]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTemplates();
  };

  if (authLoading) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isOperator) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-36 pb-24 px-6 flex items-center justify-center">
        <div className="max-w-md w-full text-center p-8 rounded-3xl bg-[#101016] border border-[#24212D]">
          <div className="w-16 h-16 rounded-2xl bg-[#7028E8]/10 border border-[#7028E8]/30 flex items-center justify-center mx-auto mb-4 text-2xl">
            🔒
          </div>
          <h2 className="text-xl font-bold text-white mb-2 font-display">Broadcast Operator Access Only</h2>
          <p className="text-xs text-[#96939F] leading-relaxed mb-6">
            OBS overlay templates and broadcast HUD packages are restricted to verified studio operators and tournament production staff.
          </p>
          <div className="flex gap-3 justify-center">
            <Link
              to="/tournaments"
              className="px-5 py-2.5 rounded-full bg-[#7028E8] text-white text-xs font-semibold hover:bg-[#8B5CF6] transition-colors"
            >
              Explore Tournaments
            </Link>
            <Link
              to="/contact"
              className="px-5 py-2.5 rounded-full border border-[#24212D] text-[#96939F] text-xs font-semibold hover:text-white transition-colors"
            >
              Request Access
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-32 pb-24 relative overflow-hidden">
      <AmbientPurpleBackground />
      <div className="max-w-7xl mx-auto px-6 md:px-12 relative z-10">
        {/* Header */}
        <div className="max-w-3xl mb-12 reveal">
          <span className="text-[11px] font-bold tracking-[0.25em] text-[#8B5CF6] uppercase block mb-3">
            BROADCAST OVERLAYS & HUD PACKAGES
          </span>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4">
            Broadcast Templates
          </h1>
          <p className="text-base text-[#96939F] leading-relaxed">
            OBS-ready, WebSocket-synced tournament overlays designed for zero-latency live production. Add as a Browser Source and drive live graphics from your operator panel.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="reveal flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 p-2 rounded-2xl bg-[#101016]/90 backdrop-blur-md border border-[#24212D] mb-12" style={{ transitionDelay: '100ms' }}>
          {/* Game Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
            {games.map((g) => (
              <button
                key={g}
                onClick={() => setActiveGame(g)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeGame === g
                    ? 'bg-[#7028E8] text-white shadow-[0_0_15px_rgba(112,40,232,0.4)]'
                    : 'text-[#96939F] hover:text-white hover:bg-[#181722]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <form onSubmit={handleSearch} className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#96939F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#08080D] border border-[#24212D] rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-[#64616F] focus:outline-none focus:border-[#8B5CF6]"
            />
          </form>
        </div>

        {/* Templates Grid */}
        {loading ? (
          <div className="py-24 text-center">
            <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs text-[#96939F]">Loading broadcast templates...</p>
          </div>
        ) : templates.length === 0 ? (
          <div className="py-20 text-center rounded-2xl border border-[#24212D] bg-[#101016] reveal">
            <p className="text-sm text-[#96939F] mb-4">No broadcast templates found matching your criteria.</p>
            <button
              onClick={() => { setActiveGame('All'); setSearchQuery(''); }}
              className="px-5 py-2 rounded-full text-xs font-semibold bg-[#7028E8] text-white"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8" data-stagger>
            {templates.map((tmpl) => (
              <div
                key={tmpl.id}
                className="reveal card-interactive group rounded-2xl overflow-hidden border border-[#24212D] bg-[#101016] flex flex-col justify-between"
              >
                <div className="relative h-60 overflow-hidden">
                  <img
                    src={tmpl.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80'}
                    alt={tmpl.name}
                    className="w-full h-full object-cover transition-transform duration-500 filter brightness-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101016] via-[#101016]/20 to-transparent" />
                  <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#08080D]/80 backdrop-blur-md border border-[#24212D] text-[10px] font-bold tracking-widest text-[#8B5CF6] uppercase">
                    {tmpl.game}
                  </div>
                  {tmpl.is_featured && (
                    <div className="absolute top-4 right-4 flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7028E8] text-[10px] font-bold text-white shadow-[0_0_10px_#7028E8]">
                      <Sparkles className="w-3 h-3" />
                      <span>FEATURED</span>
                    </div>
                  )}
                  <div className="absolute bottom-3 right-4 px-2.5 py-1 rounded bg-[#7028E8]/20 border border-[#7028E8]/40 text-[10px] font-bold text-[#8B5CF6]">
                    OBS 1080P60
                  </div>
                </div>

                <div className="p-6">
                  <h3 className="text-xl font-bold text-[#F5F4F8] mb-2 group-hover:text-[#8B5CF6] transition-colors">
                    {tmpl.name}
                  </h3>
                  <p className="text-xs text-[#96939F] leading-relaxed mb-6 line-clamp-2">
                    {tmpl.short_desc}
                  </p>

                  <ul className="space-y-1.5 mb-6">
                    {tmpl.features?.slice(0, 3).map((f, i) => (
                      <li key={i} className="flex items-center gap-2 text-[11px] text-[#A6A3AF]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#7028E8]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-4 border-t border-[#181722] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-[#64616F] uppercase tracking-wider block">
                        Starting Price
                      </span>
                      <span className="text-sm font-extrabold text-[#F5F4F8]">
                        {tmpl.starting_price ? `₹${tmpl.starting_price.toLocaleString('en-IN')}` : 'Request Quote'}
                      </span>
                    </div>
                    <Link
                      to={`/templates/${tmpl.slug}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#7028E8] hover:bg-[#8B5CF6] text-white transition-all shadow-[0_0_15px_rgba(112,40,232,0.3)]"
                    >
                      <span>View Details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
export default TemplatesPage;
