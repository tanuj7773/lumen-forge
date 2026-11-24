import React, { useEffect, useState, useRef } from 'react';
import { ArrowRight } from 'lucide-react';

interface CinematicIntroProps {
  onComplete: () => void;
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({ onComplete }) => {
  // Phase 1: 0.0s - 1.0s  Atmospheric Opening (Subtle organic ambient glow develops)
  // Phase 2: 1.0s - 2.2s  Brand Reveal (Sophisticated masked reveal of LF monogram)
  // Phase 3: 2.0s - 3.4s  Brand Identity & Creed (LUMEN FORGE STUDIOS & Tagline)
  // Phase 4: 3.4s - 4.2s  Seamless Cinematic Dissolve into Homepage Hero
  const [phase, setPhase] = useState<1 | 2 | 3 | 4>(1);
  const [fadingOut, setFadingOut] = useState(false);
  const hasFinishedRef = useRef(false);

  useEffect(() => {
    // Respect reduced motion accessibility
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      onComplete();
      return;
    }

    const timerPhase2 = setTimeout(() => setPhase(2), 1000);
    const timerPhase3 = setTimeout(() => setPhase(3), 2000);
    const timerPhase4 = setTimeout(() => {
      setPhase(4);
      handleFinish();
    }, 3500);

    return () => {
      clearTimeout(timerPhase2);
      clearTimeout(timerPhase3);
      clearTimeout(timerPhase4);
    };
  }, []);

  const handleFinish = () => {
    if (hasFinishedRef.current) return;
    hasFinishedRef.current = true;
    setFadingOut(true);

    try {
      sessionStorage.setItem('lf_intro_seen', 'true');
    } catch {
      // safe fallback if storage is restricted
    }

    setTimeout(() => {
      onComplete();
    }, 700);
  };

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-[#050508] flex items-center justify-center overflow-hidden transition-all duration-700 select-none ${
        fadingOut ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* ─── PHASE 1: ATMOSPHERIC AMBIENT ILLUMINATION ─── */}
      {/* Slow-blooming organic violet ambient core */}
      <div
        className={`absolute w-[680px] h-[680px] rounded-full blur-[180px] pointer-events-none transition-all duration-1000 ${
          phase >= 1 ? 'opacity-25 scale-100' : 'opacity-0 scale-90'
        }`}
        style={{
          background: 'radial-gradient(circle, #7028E8 0%, rgba(139, 92, 246, 0.35) 45%, transparent 70%)',
          animation: 'slowSpotlight1 30s ease-in-out infinite alternate',
        }}
      />

      {/* Subtle deep violet secondary diffusion */}
      <div
        className={`absolute w-[450px] h-[450px] rounded-full blur-[140px] pointer-events-none transition-opacity duration-1000 ${
          phase >= 2 ? 'opacity-20' : 'opacity-0'
        }`}
        style={{
          background: 'radial-gradient(circle, #8B5CF6 0%, transparent 65%)',
          transform: 'translate(40px, -30px)',
        }}
      />

      {/* Discreet Skip Option */}
      <button
        onClick={handleFinish}
        className="absolute top-6 right-6 md:top-8 md:right-10 z-20 inline-flex items-center gap-2 px-4 py-2 rounded-full text-[11px] font-semibold tracking-widest text-[#96939F] hover:text-[#FFFFFF] bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] hover:border-[#8B5CF6]/40 backdrop-blur-md transition-all group"
      >
        <span>SKIP</span>
        <ArrowRight size={12} className="text-[#8B5CF6] group-hover:translate-x-0.5 transition-transform" />
      </button>

      {/* ─── PHASES 2 & 3: BRAND CENTERPIECE ─── */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-xl">
        {/* Official 3D Metallic Purple Emblem — Sophisticated Mask & Opacity Reveal */}
        <div
          className={`relative mb-8 transition-all duration-1000 ${
            phase >= 2
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-6 scale-95'
          }`}
          style={{
            transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <img
            src="/logo-mark.png"
            alt="Lumen Forge Official Logo"
            className="w-24 h-24 md:w-28 md:h-28 object-contain select-none drop-shadow-[0_0_50px_rgba(112,40,232,0.6)]"
          />
        </div>

        {/* Wordmark: "LUMEN FORGE STUDIOS" */}
        <div className="overflow-hidden mb-3">
          <h1
            className={`font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#F5F4F8] uppercase tracking-[0.26em] transition-all duration-900 ${
              phase >= 2
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-8'
            }`}
            style={{
              transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            LUMEN FORGE
          </h1>
        </div>

        {/* Tagline: "ENGINEERING THE ESPORTS EXPERIENCE." */}
        <div className="overflow-hidden mb-6 h-7 flex items-center justify-center">
          <p
            className={`font-body text-[11px] sm:text-xs md:text-sm font-semibold tracking-[0.32em] uppercase text-[#8B5CF6] transition-all duration-900 delay-100 ${
              phase >= 3
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-6'
            }`}
            style={{
              transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            ENGINEERING THE ESPORTS EXPERIENCE.
          </p>
        </div>

        {/* Minimal Hairline Progress Gauge */}
        <div className="w-36 sm:w-48 h-[1px] bg-white/[0.08] rounded-full overflow-hidden relative">
          <div
            className={`h-full bg-gradient-to-r from-transparent via-[#8B5CF6] to-transparent transition-all ease-out ${
              phase >= 1 ? 'w-full' : 'w-0'
            }`}
            style={{
              transitionDuration: '3200ms',
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default CinematicIntro;
