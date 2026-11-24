import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, ArrowRight, Radio, PenTool, Calendar, ChevronLeft, ChevronRight, Sparkles, Trophy, Gamepad2, Users, Flame } from 'lucide-react';
import { getSettings, getServices, getTournaments, getPortfolio } from '../../api/endpoints';
import type { SiteSettings, Service, TournamentListItem, PortfolioProject } from '../../types';
import Marquee from '../../components/animations/Marquee';
import VideoModal from '../../components/ui/VideoModal';
import CinematicIntro from '../../components/animations/CinematicIntro';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';
import LumenAiIntroBanner from '../../components/lumen-ai/LumenAiIntroBanner';
import { useScrollReveal } from '../../hooks/useScrollReveal';

const getGameLabel = (g: string) => {
  switch (g?.toLowerCase()) {
    case 'bgmi': return 'BGMI';
    case 'free_fire': return 'Free Fire MAX';
    case 'valorant': return 'VALORANT';
    default: return g ? g.toUpperCase() : 'ESPORTS';
  }
};

const getStatusBadge = (st: string) => {
  switch (st?.toLowerCase()) {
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

export const HomePage: React.FC = () => {
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return !sessionStorage.getItem('lf_intro_seen');
    } catch {
      return false;
    }
  });
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [tournaments, setTournaments] = useState<TournamentListItem[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioProject[]>([]);
  const [showreelOpen, setShowreelOpen] = useState(false);
  const [activeServiceSlide, setActiveServiceSlide] = useState(0);

  // Activate website-wide scroll reveal & staggered entrance with dynamic dependencies
  useScrollReveal('.reveal, .reveal-mask', undefined, [tournaments, services, portfolio, settings]);

  useEffect(() => {
    getSettings().then(setSettings).catch(() => {});
    getServices().then(setServices).catch(() => {});
    getTournaments()
      .then((items) => {
        const sorted = [...(items || [])].sort((a, b) => {
          const order: Record<string, number> = { live: 1, registration_open: 2, upcoming: 3 };
          return (order[a.status] || 9) - (order[b.status] || 9);
        });
        setTournaments(sorted.slice(0, 6));
      })
      .catch(() => {});
    getPortfolio({ featured: true, limit: 6 }).then((res) => setPortfolio(res.items)).catch(() => {});
  }, []);

  const serviceIcons: Record<string, React.ReactNode> = {
    Radio: <Radio className="w-5 h-5 text-[#8B5CF6]" />,
    PenTool: <PenTool className="w-5 h-5 text-[#8B5CF6]" />,
    Calendar: <Calendar className="w-5 h-5 text-[#8B5CF6]" />,
  };

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen overflow-x-hidden relative">
      {/* 5-Second Cinematic Brand Reveal Intro */}
      {showIntro && <CinematicIntro onComplete={() => setShowIntro(false)} />}

      {/* Persistent Purple Ambient Glow & Sweeps */}
      <AmbientPurpleBackground />

      {/* ─── SECTION 1: IMMERSIVE FULL-BLEED HERO (Matches Studio Reference Mockup) ─── */}
      <section className="relative min-h-[88vh] md:min-h-screen flex items-center overflow-hidden bg-[#08080D]">
        {/* Full-Bleed Broadcast Arena Background */}
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-0">
          <img
            src="/hero-camera-arena.jpg?v=4k"
            alt="Lumen Forge Esports Arena Broadcast Production"
            className="w-full h-full object-cover object-right filter brightness-[1.0] contrast-[1.05]"
          />

          {/* Horizontal Linear Vignette: Pure deep obsidian on left for typography readability */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#08080D] via-[#08080D]/85 via-40% to-transparent w-full md:w-3/5" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#08080D]/60 via-transparent to-transparent w-full" />

          {/* Vertical Top Vignette: Seamless blending into fixed navigation */}
          <div className="absolute top-0 left-0 right-0 h-32 md:h-40 bg-gradient-to-b from-[#08080D] via-[#08080D]/60 to-transparent" />

          {/* Vertical Bottom Vignette: Seamless blending into client marquee */}
          <div className="absolute bottom-0 left-0 right-0 h-32 md:h-44 bg-gradient-to-t from-[#08080D] via-[#08080D]/75 to-transparent" />

          {/* Subtle Organic Purple Ambient Lighting from Stage Lights */}
          <div
            className="absolute top-[-8%] right-[12%] w-[520px] h-[520px] rounded-full blur-[160px] opacity-20 pointer-events-none"
            style={{
              background: 'radial-gradient(circle, #7028E8 0%, rgba(139, 92, 246, 0.3) 45%, transparent 70%)',
            }}
          />
        </div>

        {/* Editorial Text Composition on Left */}
        <div className="w-full max-w-[1440px] 2xl:max-w-[1600px] mx-auto px-6 sm:px-8 md:px-12 lg:px-16 xl:px-20 pt-36 pb-20 md:pt-40 md:pb-24 lg:pt-44 lg:pb-28 relative z-10">
          <div className="max-w-2xl xl:max-w-3xl">
            {/* Cinematic Lumen AI Typing Banner */}
            <div className="mb-4 md:mb-5 reveal">
              <LumenAiIntroBanner
                onOpenChat={() => {
                  const btn = document.querySelector('button[aria-label="Toggle Lumen AI Studio Assistant"]') as HTMLButtonElement;
                  btn?.click();
                }}
              />
            </div>

            {/* Eyebrow Label */}
            <div className="inline-flex items-center gap-2 mb-4 md:mb-5 reveal">
              <span className="text-[11px] md:text-xs font-semibold tracking-[0.25em] text-[#96939F] uppercase">
                {settings?.tagline || 'ESPORTS • BROADCAST • CREATIVE STUDIO'}
              </span>
            </div>

            {/* Main Headline — Compact, balanced, proportional to reference without clipping */}
            <div className="mb-5 md:mb-6">
              <h1 className="reveal text-3xl sm:text-4xl md:text-5xl lg:text-[54px] xl:text-[58px] font-extrabold leading-[1.08] tracking-tight text-white">
                Crafting <br />
                Unforgettable <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8B5CF6] via-[#A78BFA] to-[#7028E8] drop-shadow-[0_0_30px_rgba(139,92,246,0.35)] inline-block">
                  Esports Experiences.
                </span>
              </h1>
            </div>

            {/* Supporting Copy */}
            <p
              className="reveal text-sm sm:text-base md:text-[17px] text-[#A6A3AF] max-w-lg md:max-w-xl font-normal leading-relaxed mb-8 md:mb-10"
              style={{ transitionDelay: '150ms' }}
            >
              {settings?.hero_subheadline ||
                'From live esports production to stunning graphics, Lumen Forge delivers world-class broadcast solutions.'}
            </p>

            {/* Dual CTAs matching reference */}
            <div className="reveal flex flex-wrap items-center gap-4 sm:gap-5" style={{ transitionDelay: '250ms' }}>
              <Link
                to="/portfolio"
                className="group inline-flex items-center gap-2.5 px-7 md:px-8 py-3.5 rounded-full text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:from-[#6019D5] hover:to-[#7C3AED] shadow-[0_0_20px_rgba(112,40,232,0.4)] hover:shadow-[0_0_30px_rgba(112,40,232,0.6)] transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <span>Explore Our Work</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>

              <button
                onClick={() => setShowreelOpen(true)}
                className="group inline-flex items-center gap-3 px-6 py-3.5 rounded-full text-xs sm:text-sm font-semibold text-[#F5F4F8] bg-[#101016]/90 backdrop-blur-md border border-[#24212D] hover:border-[#8B5CF6]/50 hover:bg-[#181722] transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-[#8B5CF6] flex items-center justify-center text-[#8B5CF6] group-hover:bg-[#8B5CF6] group-hover:text-black transition-colors">
                  <Play className="w-3 h-3 fill-current ml-0.5" />
                </div>
                <span>Watch Showreel</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 2: CLIENT / BRAND MARQUEE ───────────────────────────────────── */}
      <Marquee label="TRUSTED BY LEADING ESPORTS ORGANIZATIONS" />

      {/* ─── SECTION 3: SERVICES (End-to-End Esports Solutions) ───────────────────── */}
      <section className="py-24 md:py-32 relative border-b border-[#24212D]/60">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6 reveal">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-6 h-[1px] bg-[#8B5CF6]" />
                <span className="text-[11px] font-bold tracking-[0.25em] text-[#8B5CF6] uppercase">
                  OUR SERVICES
                </span>
              </div>
              <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight">
                End-to-End <br />
                Esports Solutions.
              </h2>
            </div>
            <div className="max-w-md">
              <p className="text-sm md:text-base text-[#96939F] leading-relaxed mb-4">
                Broadcasting, creative production and event management — all under one roof.
              </p>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#8B5CF6] hover:text-[#A78BFA] transition-colors"
              >
                <span>Explore Services</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* 3 Service Panels with Staggered Motion */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6" data-stagger>
            {services.map((srv) => (
              <div
                key={srv.id}
                className="reveal card-interactive group relative rounded-2xl overflow-hidden border border-[#24212D] bg-[#101016] hover:border-[#8B5CF6]/50 flex flex-col justify-between"
              >
                {/* Background Image with dark overlay */}
                <div className="relative h-60 overflow-hidden">
                  <img
                    src={srv.image_url}
                    alt={srv.title}
                    className="w-full h-full object-cover transition-transform duration-500 filter brightness-75 group-hover:brightness-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101016] via-[#101016]/40 to-transparent" />
                  <div className="absolute top-4 left-4 p-2.5 rounded-lg bg-[#08080D]/80 backdrop-blur-md border border-[#24212D]">
                    {(srv.icon_name && serviceIcons[srv.icon_name]) || <Radio className="w-5 h-5 text-[#8B5CF6]" />}
                  </div>
                </div>

                {/* Content */}
                <div className="p-6 pt-2">
                  <h3 className="text-xl font-bold text-[#F5F4F8] mb-2 group-hover:text-[#8B5CF6] transition-colors">
                    {srv.title}
                  </h3>
                  <p className="text-xs text-[#96939F] leading-relaxed mb-6">
                    {srv.short_description}
                  </p>

                  {/* Deliverables checklist */}
                  <ul className="space-y-2 mb-6">
                    {srv.deliverables?.slice(0, 3).map((item, i) => (
                      <li key={i} className="flex items-center gap-2 text-[11px] text-[#A6A3AF]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#7028E8]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#8B5CF6] group-hover:translate-x-1 transition-all"
                  >
                    <span>Request Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom indicator & controls matching reference */}
          <div className="mt-12 flex items-center justify-between text-xs text-[#96939F] pt-6 border-t border-[#181722] reveal">
            <div className="flex items-center gap-2 tracking-widest text-[11px] font-semibold text-[#64616F] uppercase">
              <span className="w-6 h-[1px] bg-[#64616F]" />
              <span>SCROLL TO EXPLORE</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-[11px] text-[#A6A3AF]">01 / 04</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setActiveServiceSlide((p) => Math.max(0, p - 1))}
                  className="p-1.5 rounded border border-[#24212D] text-[#96939F] hover:text-white hover:border-[#8B5CF6] transition-colors"
                  aria-label="Previous service"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setActiveServiceSlide((p) => Math.min(3, p + 1))}
                  className="p-1.5 rounded border border-[#24212D] text-[#96939F] hover:text-white hover:border-[#8B5CF6] transition-colors"
                  aria-label="Next service"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 4: FEATURED PORTFOLIO ("Selected Work") ──────────────────────── */}
      <section className="py-24 md:py-32 relative border-b border-[#24212D]/60 bg-[#060609]">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6 reveal">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-6 h-[1px] bg-[#8B5CF6]" />
                <span className="text-[11px] font-bold tracking-[0.25em] text-[#8B5CF6] uppercase">
                  SELECTED WORK
                </span>
              </div>
              <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight">
                Crafted for the Arena.
              </h2>
            </div>
            <Link
              to="/portfolio"
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#8B5CF6] hover:text-[#A78BFA] transition-colors"
            >
              <span>View All Projects</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Editorial Grid: 1 Large Feature + 2 Supporting Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {portfolio[0] && (
              <div className="lg:col-span-7 reveal card-interactive group rounded-2xl overflow-hidden border border-[#24212D] bg-[#101016]">
                <div className="relative h-[380px] overflow-hidden">
                  <img
                    src={portfolio[0].cover_image_url}
                    alt={portfolio[0].title}
                    className="w-full h-full object-cover transition-transform duration-500 filter brightness-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101016] via-[#101016]/30 to-transparent" />
                  <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#08080D]/80 backdrop-blur-md border border-[#24212D] text-[10px] font-bold tracking-widest text-[#8B5CF6] uppercase">
                    {portfolio[0].category}
                  </div>
                  <div className="absolute top-4 right-4 text-xs font-mono text-[#96939F] px-3 py-1 rounded-full bg-[#08080D]/80 border border-[#24212D]">
                    {portfolio[0].year}
                  </div>
                </div>
                <div className="p-8">
                  <span className="text-xs font-bold text-[#8B5CF6] tracking-wider block mb-1">
                    {portfolio[0].client_name}
                  </span>
                  <h3 className="text-2xl font-bold text-[#F5F4F8] mb-3 group-hover:text-[#8B5CF6] transition-colors">
                    {portfolio[0].title}
                  </h3>
                  <p className="text-sm text-[#96939F] leading-relaxed mb-6">
                    {portfolio[0].summary}
                  </p>
                  <Link
                    to={`/portfolio/${portfolio[0].slug}`}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-white group-hover:text-[#8B5CF6] transition-colors"
                  >
                    <span>View Case Study</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>
            )}

            <div className="lg:col-span-5 flex flex-col gap-8" data-stagger>
              {portfolio.slice(1, 3).map((proj) => (
                <div
                  key={proj.id}
                  className="reveal card-interactive group rounded-2xl overflow-hidden border border-[#24212D] bg-[#101016] flex flex-col sm:flex-row h-full"
                >
                  <div className="relative sm:w-2/5 h-48 sm:h-auto overflow-hidden flex-shrink-0">
                    <img
                      src={proj.cover_image_url}
                      alt={proj.title}
                      className="w-full h-full object-cover transition-transform duration-500 filter brightness-90"
                    />
                  </div>
                  <div className="p-6 flex flex-col justify-between flex-1">
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-bold text-[#8B5CF6] tracking-wider mb-2 uppercase">
                        <span>{proj.category}</span>
                        <span className="text-[#96939F]">{proj.year}</span>
                      </div>
                      <h4 className="text-lg font-bold text-[#F5F4F8] mb-2 group-hover:text-[#8B5CF6] transition-colors">
                        {proj.title}
                      </h4>
                      <p className="text-xs text-[#96939F] line-clamp-2 mb-4">
                        {proj.summary}
                      </p>
                    </div>
                    <Link
                      to={`/portfolio/${proj.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B5CF6] hover:text-[#A78BFA] transition-colors"
                    >
                      <span>View Details</span>
                      <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 5: PREMIER TOURNAMENTS & CHAMPIONSHIPS ───── */}
      <section className="py-24 md:py-32 relative border-b border-[#24212D]/60">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6 reveal">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-6 h-[1px] bg-[#8B5CF6]" />
                <span className="text-[11px] font-bold tracking-[0.25em] text-[#8B5CF6] uppercase">
                  COMPETITIVE ESPORTS • TOURNAMENT OPS
                </span>
              </div>
              <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight font-['Syne']">
                Premier Tournaments.
              </h2>
            </div>
            <Link
              to="/tournaments"
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#8B5CF6] hover:text-[#A78BFA] transition-colors"
            >
              <span>Explore All Tournaments</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8" data-stagger>
            {tournaments.map((t, idx) => {
              const regCount = t.registered_teams_count || 0;
              const maxTeams = t.max_teams || 32;
              const fillPct = Math.min(100, Math.round((regCount / maxTeams) * 100));

              return (
                <div
                  key={t.id}
                  className="reveal card-interactive group rounded-2xl overflow-hidden border border-[#24212D] bg-[#101016] flex flex-col justify-between hover:border-[#8B5CF6]/50 transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.5)]"
                  style={{ transitionDelay: `${idx * 60}ms` }}
                >
                  {/* Banner */}
                  <div className="relative h-52 bg-gradient-to-br from-[#1C1A27] via-[#101016] to-[#08080D] overflow-hidden">
                    {t.banner_url ? (
                      <img
                        src={t.banner_url}
                        alt={t.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 filter brightness-90"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-r from-[#7028E8]/20 via-[#101016] to-[#00F0FF]/15">
                        <Gamepad2 size={48} className="text-[#8B5CF6]/30" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101016] via-transparent to-black/40" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#7028E8]/0 to-transparent group-hover:from-[#7028E8]/10 transition-all duration-500" />
                    <div className="absolute top-4 left-4">{getStatusBadge(t.status)}</div>
                    <div className="absolute top-4 right-4 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-black/70 backdrop-blur-md text-white border border-white/10">
                      {getGameLabel(t.game)}
                    </div>
                    {t.org_name && (
                      <div className="absolute bottom-3 left-4">
                        <span className="text-[11px] font-semibold text-[#CBD5E1] bg-[#08080D]/80 backdrop-blur-sm px-2.5 py-0.5 rounded-full border border-[#24212D]">
                          {t.org_name}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-[#F5F4F8] mb-2 group-hover:text-[#C4B5FD] transition-colors font-['Syne'] line-clamp-1">
                        {t.title}
                      </h3>
                      <p className="text-xs text-[#96939F] leading-relaxed mb-6 line-clamp-2">
                        {t.description || 'Official competitive championship featuring top South Asian squads and broadcast operations.'}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#181722] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[10px] text-[#64616F] uppercase tracking-wider">
                          Prize Pool
                        </span>
                        <span className="text-sm font-extrabold text-[#F5F4F8]">
                          {t.prize_pool > 0 ? `₹${t.prize_pool.toLocaleString('en-IN')}` : 'Trophy & Glory'}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-[#96939F]">Slots</span>
                          <span className="font-medium text-white">{regCount} / {maxTeams} Teams</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#1A1924] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#7028E8] to-[#00F0FF] transition-all duration-700 group-hover:shadow-[0_0_8px_rgba(112,40,232,0.6)]"
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2">
                        <Link
                          to={t.status === 'registration_open' ? `/tournaments/${t.slug || t.id}/register` : `/tournaments/${t.slug || t.id}`}
                          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#181722] hover:bg-gradient-to-r hover:from-[#7028E8] hover:to-[#8B5CF6] border border-[#24212D] hover:border-[#8B5CF6] transition-all shadow-[0_0_12px_rgba(0,0,0,0.5)]"
                        >
                          <span>{t.status === 'registration_open' ? 'Register Squad' : 'View Tournament'}</span>
                          <ArrowRight size={13} />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── SECTION 6: SHOWREEL SECTION ────────────────────────────────────────── */}
      <section className="py-24 md:py-32 relative bg-[#060609] border-b border-[#24212D]/60">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          <div className="reveal card-interactive relative rounded-3xl overflow-hidden border border-[#24212D] bg-[#0A0A10] p-8 md:p-16 flex flex-col items-center text-center shadow-[0_0_60px_rgba(112,40,232,0.15)]">
            {/* Background cinematic glow */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#7028E8]/10 via-transparent to-transparent pointer-events-none" />

            <span className="text-[11px] font-bold tracking-[0.25em] text-[#8B5CF6] uppercase mb-4">
              LUMEN FORGE PRODUCTION REEL
            </span>
            <h2 className="text-3xl md:text-5xl font-extrabold max-w-2xl mb-6">
              Witness the Energy of World-Class Esports Broadcasts.
            </h2>
            <p className="text-sm md:text-base text-[#96939F] max-w-xl mb-10 leading-relaxed">
              From stadium arena finals to zero-delay live overlays, experience how we turn gaming tournaments into international broadcast spectacles.
            </p>

            <button
              onClick={() => setShowreelOpen(true)}
              className="group relative inline-flex items-center gap-3 px-8 py-4 rounded-full text-sm font-bold text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:shadow-[0_0_40px_rgba(112,40,232,0.6)] transition-all"
            >
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </div>
              <span>Play Official Showreel</span>
            </button>
          </div>
        </div>
      </section>

      {/* ─── SECTION 7: FINAL CONTACT CTA ───────────────────────────────────────── */}
      <section className="py-28 md:py-36 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#7028E8]/5 to-[#7028E8]/15 pointer-events-none" />
        <div className="max-w-4xl mx-auto px-6 text-center relative z-10 reveal">
          <span className="text-[11px] font-bold tracking-[0.25em] text-[#8B5CF6] uppercase mb-4 block">
            GET STARTED
          </span>
          <h2 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-6">
            Let's Build Something <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8B5CF6] via-[#A78BFA] to-[#7028E8]">
              Unforgettable.
            </span>
          </h2>
          <p className="text-base md:text-lg text-[#96939F] max-w-2xl mx-auto mb-10 leading-relaxed">
            Have a tournament, broadcast or creative project in mind? Our production team is ready to deliver international standard excellence.
          </p>
          <Link
            to="/contact"
            className="inline-flex items-center gap-3 px-10 py-4 rounded-full text-base font-bold text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:from-[#6019D5] hover:to-[#7C3AED] shadow-[0_0_35px_rgba(112,40,232,0.5)] hover:shadow-[0_0_50px_rgba(112,40,232,0.7)] transition-all"
          >
            <span>Start a Project</span>
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Showreel Video Modal */}
      <VideoModal
        isOpen={showreelOpen}
        onClose={() => setShowreelOpen(false)}
        videoUrl={settings?.showreel_url || ''}
        title="Lumen Forge Studios — Official Agency Showreel"
      />
    </div>
  );
};
export default HomePage;
