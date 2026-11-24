import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin } from 'lucide-react';
import { getSettings } from '../../api/endpoints';
import type { SiteSettings } from '../../types';

export const Footer: React.FC = () => {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);

  useEffect(() => {
    getSettings().then(setSettings).catch(() => {});
  }, []);

  const handleSocialClick = (e: React.MouseEvent, platform: string) => {
    e.preventDefault();
    setSocialNotice(`Official ${platform} channel deployment in progress. Follow our broadcast portal for launch updates.`);
    setTimeout(() => {
      setSocialNotice(null);
    }, 4500);
  };

  return (
    <footer className="bg-[#060609] border-t border-[#24212D] text-[#96939F] pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-12 mb-16">
          {/* Brand Info */}
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-3 mb-5 group">
              <img
                src="/logo-mark.png"
                alt="Lumen Forge Studios"
                className="w-8 h-8 object-contain drop-shadow-[0_0_12px_rgba(112,40,232,0.4)] transition-transform group-hover:scale-105"
              />
              <span className="font-extrabold tracking-wider text-lg text-[#F5F4F8]">
                {settings?.site_name || 'LUMEN FORGE'}
              </span>
            </Link>
            <p className="text-xs leading-relaxed max-w-sm text-[#96939F] mb-6">
              {settings?.meta_description ||
                'International esports broadcasting, creative production and tournament management agency delivering world-class live broadcasts and stadium experiences.'}
            </p>
            <div className="flex items-center gap-3">
              {/* Twitter / X */}
              <button
                type="button"
                onClick={(e) => handleSocialClick(e, 'X / Twitter')}
                className="w-8 h-8 rounded-full bg-[#101016] border border-[#24212D] flex items-center justify-center text-[#96939F] hover:text-[#8B5CF6] hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
                aria-label="X / Twitter"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </button>
              {/* Instagram */}
              <button
                type="button"
                onClick={(e) => handleSocialClick(e, 'Instagram')}
                className="w-8 h-8 rounded-full bg-[#101016] border border-[#24212D] flex items-center justify-center text-[#96939F] hover:text-[#8B5CF6] hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
                aria-label="Instagram"
              >
                <svg className="w-3.5 h-3.5 fill-none stroke-current stroke-2" viewBox="0 0 24 24">
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </button>
              {/* LinkedIn */}
              <button
                type="button"
                onClick={(e) => handleSocialClick(e, 'LinkedIn')}
                className="w-8 h-8 rounded-full bg-[#101016] border border-[#24212D] flex items-center justify-center text-[#96939F] hover:text-[#8B5CF6] hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
                aria-label="LinkedIn"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
              </button>
              {/* YouTube */}
              <button
                type="button"
                onClick={(e) => handleSocialClick(e, 'YouTube')}
                className="w-8 h-8 rounded-full bg-[#101016] border border-[#24212D] flex items-center justify-center text-[#96939F] hover:text-[#8B5CF6] hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
                aria-label="YouTube"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </button>
            </div>
          </div>

          {/* Quick Nav */}
          <div>
            <h4 className="text-xs font-semibold tracking-widest text-[#F5F4F8] uppercase mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link to="/" className="hover:text-[#F5F4F8] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/tournaments" className="hover:text-[#F5F4F8] transition-colors text-[#C4B5FD] font-semibold">
                  Esports Tournaments
                </Link>
              </li>
              <li>
                <Link to="/portfolio" className="hover:text-[#F5F4F8] transition-colors">
                  Agency Portfolio
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-[#F5F4F8] transition-colors">
                  Pricing & Tiers
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#F5F4F8] transition-colors">
                  Start a Project
                </Link>
              </li>
            </ul>
          </div>

          {/* Services */}
          <div>
            <h4 className="text-xs font-semibold tracking-widest text-[#F5F4F8] uppercase mb-4">
              Capabilities
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link to="/services" className="hover:text-[#F5F4F8] transition-colors">
                  Tournament Broadcasting
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-[#F5F4F8] transition-colors">
                  Multicam Vision Mixing
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-[#F5F4F8] transition-colors">
                  Motion Graphics & 3D
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-[#F5F4F8] transition-colors">
                  Arena LAN Operations
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-[#F5F4F8] transition-colors">
                  Custom Broadcast Overlays
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact / Portal */}
          <div>
            <h4 className="text-xs font-semibold tracking-widest text-[#F5F4F8] uppercase mb-4">
              Connect
            </h4>
            <ul className="space-y-3 text-xs">
              <li className="flex items-center gap-2 text-[#96939F]">
                <Mail className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>{settings?.contact_email || 'contact@lumenforge.studio'}</span>
              </li>
              <li className="flex items-center gap-2 text-[#96939F]">
                <Phone className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>{settings?.contact_phone || '+91 98765 43210'}</span>
              </li>
              <li className="flex items-center gap-2 text-[#96939F]">
                <MapPin className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>{settings?.address || 'Mumbai • Delhi • Global'}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-8 border-t border-[#181722] flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <p className="text-[#64616F]">
            {settings?.footer_text || '© 2026 Lumen Forge Studios. All rights reserved.'}
          </p>
          <div className="flex items-center gap-6 text-[#64616F]">
            <Link to="/privacy" className="hover:text-[#F5F4F8] transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-[#F5F4F8] transition-colors">
              Terms of Service
            </Link>
            <Link to="/cookies" className="hover:text-[#F5F4F8] transition-colors">
              Cookie Policy
            </Link>
          </div>
        </div>
      </div>

      {/* Deployment in progress professional notice */}
      {socialNotice && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm p-4 rounded-2xl bg-[#101016]/95 border border-[#8B5CF6]/50 shadow-[0_0_30px_rgba(112,40,232,0.35)] backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-start gap-3">
            <div className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-pulse mt-1.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-white">Channel Launch in Progress</p>
              <p className="text-[11px] text-[#96939F] mt-0.5 leading-relaxed">{socialNotice}</p>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
export default Footer;
