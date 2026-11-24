import React, { useState, useEffect } from 'react';
import LumenAiIcon from './LumenAiIcon';

const ROTATING_PHRASES = [
  'Your creative production companion.',
  'Your gateway to Lumen Forge Studios.',
  "Let's bring your next esports tournament to life.",
  'Discover what we can create together.',
  'Have a project in mind? Let’s talk.',
];

interface LumenAiIntroBannerProps {
  onOpenChat?: () => void;
  className?: string;
}

export const LumenAiIntroBanner: React.FC<LumenAiIntroBannerProps> = ({
  onOpenChat,
  className = '',
}) => {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [displayText, setDisplayText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [typingSpeed, setTypingSpeed] = useState(50);

  useEffect(() => {
    // Check for user's prefers-reduced-motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplayText(ROTATING_PHRASES[0]);
      return;
    }

    const currentPhrase = ROTATING_PHRASES[phraseIndex];
    let timer: ReturnType<typeof setTimeout>;

    if (!isDeleting && displayText === currentPhrase) {
      // Pause at full phrase
      timer = setTimeout(() => {
        setIsDeleting(true);
        setTypingSpeed(25);
      }, 2400);
    } else if (isDeleting && displayText === '') {
      // Advance to next phrase
      setIsDeleting(false);
      setPhraseIndex((prev) => (prev + 1) % ROTATING_PHRASES.length);
      setTypingSpeed(55);
    } else {
      // Type or delete next char
      timer = setTimeout(() => {
        const nextText = isDeleting
          ? currentPhrase.substring(0, displayText.length - 1)
          : currentPhrase.substring(0, displayText.length + 1);
        setDisplayText(nextText);
      }, typingSpeed);
    }

    return () => clearTimeout(timer);
  }, [displayText, isDeleting, phraseIndex, typingSpeed]);

  return (
    <div
      onClick={onOpenChat}
      className={`group cursor-pointer inline-flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#0D0D14]/90 backdrop-blur-md border border-[#8B5CF6]/30 hover:border-[#8B5CF6] hover:bg-[#7028E8]/10 transition-all duration-300 shadow-[0_4px_20px_rgba(112,40,232,0.15)] hover:shadow-[0_4px_25px_rgba(112,40,232,0.35)] ${className}`}
    >
      <LumenAiIcon size={20} />

      <div className="flex items-center gap-2 text-xs font-medium">
        <span className="font-extrabold tracking-wider font-syne text-transparent bg-clip-text bg-gradient-to-r from-[#A78BFA] to-[#C4B5FD]">
          Meet Lumen AI
        </span>
        <span className="text-[#64748B]">•</span>
        <span className="text-[#E2E8F0] tracking-wide inline-flex items-center min-w-[200px] sm:min-w-[280px]">
          {displayText}
          <span className="inline-block w-1 h-3.5 ml-1 bg-[#8B5CF6] animate-pulse rounded-full" />
        </span>
      </div>

      <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#7028E8]/20 text-[#C4B5FD] border border-[#8B5CF6]/40 group-hover:bg-[#7028E8]/40 transition-colors">
        Ask AI
      </span>
    </div>
  );
};

export default LumenAiIntroBanner;
