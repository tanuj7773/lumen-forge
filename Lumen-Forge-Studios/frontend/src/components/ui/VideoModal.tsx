import React, { useEffect } from 'react';
import { X, Film, Clock } from 'lucide-react';

interface VideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoUrl?: string;
  title?: string;
}

export const VideoModal: React.FC<VideoModalProps> = ({
  isOpen,
  onClose,
  videoUrl = '',
  title = 'Lumen Forge Studios — Agency Showreel',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'auto';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Check if a real video URL is provided (ignore placeholders)
  const hasValidVideo = Boolean(
    videoUrl &&
    videoUrl.trim() !== '' &&
    !videoUrl.includes('dQw4w9WgXcQ')
  );

  let embedUrl = videoUrl;
  if (hasValidVideo) {
    if (videoUrl.includes('youtube.com/watch?v=')) {
      const videoId = videoUrl.split('v=')[1]?.split('&')[0];
      embedUrl = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
    } else if (videoUrl.includes('youtu.be/')) {
      const videoId = videoUrl.split('youtu.be/')[1]?.split('?')[0];
      embedUrl = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
    }
  }

  const isDirectVideo = hasValidVideo && (videoUrl.endsWith('.mp4') || videoUrl.endsWith('.webm'));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 bg-black/90 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-[#101016] border border-[#24212D] rounded-3xl overflow-hidden shadow-[0_0_60px_rgba(112,40,232,0.3)]">
        {/* Header bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#24212D] bg-[#08080D]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#7028E8] animate-pulse" />
            <h3 className="text-xs font-bold tracking-widest text-[#F5F4F8] uppercase font-['Syne']">
              {title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-[#96939F] hover:text-white hover:bg-[#181722] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Player or Post-Production Notice */}
        {hasValidVideo ? (
          <div className="relative w-full aspect-video bg-black flex items-center justify-center">
            {isDirectVideo ? (
              <video
                src={videoUrl}
                controls
                autoPlay
                className="w-full h-full object-contain"
              />
            ) : (
              <iframe
                src={embedUrl}
                title={title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            )}
          </div>
        ) : (
          <div className="p-10 md:p-14 text-center flex flex-col items-center justify-center relative overflow-hidden bg-gradient-to-b from-[#101016] via-[#0D0D14] to-[#08080D]">
            <div className="w-16 h-16 rounded-2xl bg-[#7028E8]/10 border border-[#8B5CF6]/30 flex items-center justify-center text-[#8B5CF6] mb-6 shadow-[0_0_30px_rgba(112,40,232,0.25)]">
              <Film size={28} />
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7028E8]/15 border border-[#8B5CF6]/40 text-[#C4B5FD] text-[10px] font-bold uppercase tracking-wider mb-4">
              <Clock size={12} className="animate-spin text-[#8B5CF6]" />
              <span>In Post-Production • Coming Soon</span>
            </div>

            <h4 className="text-xl md:text-2xl font-bold text-white mb-3 font-['Syne']">
              Official Production Reel Deploying Soon
            </h4>

            <p className="text-xs md:text-sm text-[#96939F] max-w-md leading-relaxed mb-8">
              Our 4K broadcast production showcase and event highlights reel is currently in active editing with our creative team. The official studio video will premier here upon release.
            </p>

            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:from-[#6019D5] hover:to-[#7C3AED] transition-all shadow-[0_0_20px_rgba(112,40,232,0.4)] cursor-pointer"
            >
              Return to Studio
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
export default VideoModal;

