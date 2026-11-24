import React from 'react';
import AtmosphericParticles from './AtmosphericParticles';

export const AmbientPurpleBackground: React.FC = () => {
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* ─── 1. Volumetric Diagonal Arena Stage Beam (Upper Right) ─── */}
      <div
        className="absolute top-[-20%] right-[-5%] w-[550px] md:w-[750px] h-[1200px] rounded-full blur-[100px] pointer-events-none origin-top-right"
        style={{
          background: 'linear-gradient(180deg, rgba(167,139,250,0.22) 0%, rgba(139,92,246,0.18) 35%, rgba(112,40,232,0.06) 70%, transparent 95%)',
          animation: 'globalSpotlightDrift1 32s ease-in-out infinite alternate',
        }}
      />

      {/* ─── 2. Counter Volumetric Ambient Beam (Lower Left) ─── */}
      <div
        className="absolute bottom-[-15%] left-[-10%] w-[600px] md:w-[800px] h-[1000px] rounded-full blur-[110px] pointer-events-none origin-bottom-left"
        style={{
          background: 'linear-gradient(0deg, rgba(139,92,246,0.20) 0%, rgba(112,40,232,0.12) 40%, transparent 85%)',
          animation: 'globalSpotlightDrift2 38s ease-in-out infinite alternate',
        }}
      />

      {/* ─── 3. Horizontal Anamorphic Stage Light Reflection (Lower Horizon) ─── */}
      <div
        className="absolute bottom-[20%] left-[10%] right-[10%] h-[90px] rounded-full blur-[90px] pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(167,139,250,0.25) 0%, rgba(139,92,246,0.14) 45%, transparent 75%)',
          animation: 'globalFloorReflection 24s ease-in-out infinite alternate',
        }}
      />

      {/* ─── 4. Center Soft Ambient Violet Core ─── */}
      <div
        className="absolute top-[40%] left-[30%] w-[650px] h-[650px] rounded-full blur-[180px] pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(112,40,232,0.12) 0%, transparent 70%)',
        }}
      />

      {/* ─── 5. Minimal Atmospheric Studio Light Particles ─── */}
      <AtmosphericParticles />
    </div>
  );
};

export default AmbientPurpleBackground;
