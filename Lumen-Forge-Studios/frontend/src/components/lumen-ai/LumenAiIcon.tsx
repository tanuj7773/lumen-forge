import React from 'react';

interface LumenAiIconProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

export const LumenAiIcon: React.FC<LumenAiIconProps> = ({
  size = 24,
  className = '',
  glow = true,
}) => {
  return (
    <div
      className={`relative inline-flex items-center justify-center flex-shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      {/* Outer ambient glow */}
      {glow && (
        <div
          className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#7028E8] to-[#A855F7] opacity-60 blur-[6px] animate-pulse pointer-events-none"
        />
      )}

      {/* Geometric SVG icon inspired by Lumen Forge Studios diamond crest */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10"
      >
        <defs>
          <linearGradient id="lumenCoreGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop stopColor="#A855F7" />
            <stop offset="0.5" stopColor="#7028E8" />
            <stop offset="1" stopColor="#4C1D95" />
          </linearGradient>
          <linearGradient id="lumenRingGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop stopColor="#C4B5FD" stopOpacity="0.9" />
            <stop offset="0.5" stopColor="#8B5CF6" stopOpacity="0.4" />
            <stop offset="1" stopColor="#7028E8" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        {/* Outer faceted geometric shield */}
        <polygon
          points="16,2 29,9 29,23 16,30 3,23 3,9"
          stroke="url(#lumenRingGrad)"
          strokeWidth="1.5"
          fill="rgba(10, 10, 16, 0.75)"
          strokeLinejoin="round"
        />

        {/* Inner diamond core */}
        <polygon
          points="16,7 24,16 16,25 8,16"
          fill="url(#lumenCoreGrad)"
          stroke="#C4B5FD"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />

        {/* Central luminous spark */}
        <circle cx="16" cy="16" r="2.5" fill="#FFFFFF" />
        <circle cx="16" cy="16" r="4.5" fill="#C4B5FD" opacity="0.4" />
      </svg>
    </div>
  );
};

export default LumenAiIcon;
