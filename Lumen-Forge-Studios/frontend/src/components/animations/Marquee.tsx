import React, { useEffect, useState } from 'react';
import { getClients } from '../../api/endpoints';
import type { ClientLogo } from '../../types';

interface MarqueeProps {
  label?: string;
}

const ClientMarqueeItem: React.FC<{ client: ClientLogo }> = ({ client }) => {
  const [imgError, setImgError] = useState(false);

  // Normalize localhost/127.0.0.1:8000 URLs to /storage/... relative path so Vite proxy works everywhere
  const rawUrl = client.logo_url?.trim() || '';
  const resolvedUrl = rawUrl.replace(/^https?:\/\/(localhost|127\.0\.0\.1):8000/, '');
  const hasLogo = Boolean(resolvedUrl && !imgError);

  return (
    <div className="h-9 px-4 inline-flex items-center gap-2.5 rounded-xl border border-[#24212D] bg-[#101016]/90 hover:border-[#7028E8]/60 hover:bg-[#181722] transition-all duration-200 group cursor-default select-none shadow-[0_2px_10px_rgba(0,0,0,0.35)] shrink-0 overflow-hidden">
      {hasLogo && (
        <img
          src={resolvedUrl}
          alt={client.name}
          onError={() => setImgError(true)}
          className="h-5 max-h-5 w-auto max-w-[80px] object-contain brightness-95 contrast-125 opacity-90 group-hover:opacity-100 transition-all shrink-0"
        />
      )}
      <span className="font-extrabold text-xs tracking-wider text-[#96939F] group-hover:text-white transition-colors uppercase whitespace-nowrap">
        {client.name}
      </span>
    </div>
  );
};

export const Marquee: React.FC<MarqueeProps> = ({
  label = 'TRUSTED BY LEADING ESPORTS ORGANIZATIONS',
}) => {
  const [clients, setClients] = useState<ClientLogo[]>([]);

  useEffect(() => {
    getClients()
      .then((data) => {
        if (data && data.length > 0) {
          setClients(data);
        } else {
          // Fallback defaults matching reference image
          setClients([
            { id: 1, name: 'BGMI', logo_url: '', website_url: '', display_order: 1, is_active: true },
            { id: 2, name: 'FREE FIRE MAX', logo_url: '', website_url: '', display_order: 2, is_active: true },
            { id: 3, name: 'VALORANT', logo_url: '', website_url: '', display_order: 3, is_active: true },
            { id: 4, name: 'KRAFTON', logo_url: '', website_url: '', display_order: 4, is_active: true },
            { id: 5, name: 'RIOT GAMES', logo_url: '', website_url: '', display_order: 5, is_active: true },
          ]);
        }
      })
      .catch(() => {
        setClients([
          { id: 1, name: 'BGMI', logo_url: '', website_url: '', display_order: 1, is_active: true },
          { id: 2, name: 'FREE FIRE MAX', logo_url: '', website_url: '', display_order: 2, is_active: true },
          { id: 3, name: 'VALORANT', logo_url: '', website_url: '', display_order: 3, is_active: true },
          { id: 4, name: 'KRAFTON', logo_url: '', website_url: '', display_order: 4, is_active: true },
          { id: 5, name: 'RIOT GAMES', logo_url: '', website_url: '', display_order: 5, is_active: true },
        ]);
      });
  }, []);

  // Duplicate for seamless infinite loop
  const repeated = [...clients, ...clients, ...clients];

  return (
    <section className="relative border-y border-[#24212D]/80 bg-[#0A0A10]/95 py-6 overflow-hidden">
      {/* Subtle purple gradient ambient line */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#7028E8]/40 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#7028E8]/20 to-transparent" />

      {/* Left subtle fade gradient */}
      <div className="hidden md:block w-20 md:w-28 absolute left-0 inset-y-0 bg-gradient-to-r from-[#0A0A10] to-transparent z-10 pointer-events-none" />

      <div className="flex items-center">
        {/* Infinite scrolling track */}
        <div className="flex items-center gap-6 md:gap-10 animate-[marquee_35s_linear_infinite] hover:[animation-play-state:paused] whitespace-nowrap">
          {repeated.map((client, idx) => (
            <ClientMarqueeItem key={`${client.id}-${idx}`} client={client} />
          ))}
        </div>

        {/* Right Label matching reference image layout with smooth occluding gradient */}
        <div className="hidden lg:flex items-center gap-3.5 pl-28 pr-10 inset-y-0 bg-gradient-to-l from-[#0A0A10] from-65% via-[#0A0A10]/95 via-80% to-transparent z-20 whitespace-nowrap absolute right-0 pointer-events-none">
          <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.22em] text-white/90 uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            {label}
          </span>
          <span className="w-10 h-[2px] bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] rounded-full shadow-[0_0_10px_rgba(112,40,232,0.8)]" />
        </div>
      </div>
    </section>
  );
};
export default Marquee;

