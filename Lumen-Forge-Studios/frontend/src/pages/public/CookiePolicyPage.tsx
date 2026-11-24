import React from 'react';
import { Link } from 'react-router-dom';
import { Cookie, Settings, ShieldCheck, ArrowLeft } from 'lucide-react';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';

export const CookiePolicyPage: React.FC = () => {
  return (
    <div className="relative min-h-screen bg-[#08080D] text-[#F5F4F8] pt-28 pb-20 px-6 md:px-12">
      <AmbientPurpleBackground intensity={0.12} />

      <div className="max-w-4xl mx-auto relative z-10">
        {/* Navigation */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#8B5CF6] hover:text-[#C4B5FD] transition-colors mb-8"
        >
          <ArrowLeft size={14} />
          <span>Back to Home</span>
        </Link>

        {/* Header */}
        <div className="border-b border-[#24212D] pb-8 mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7028E8]/10 border border-[#8B5CF6]/30 text-[#C4B5FD] text-xs font-bold uppercase tracking-wider mb-4">
            <Cookie size={13} />
            <span>Browser Storage</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold text-white font-['Syne'] tracking-tight mb-3">
            Cookie Policy
          </h1>
          <p className="text-xs text-[#96939F]">
            Last Updated: November 24, 2026 • Transparent Cookie &amp; Storage Usage
          </p>
        </div>

        {/* Cookie Policy Body */}
        <div className="space-y-10 text-xs text-[#CBD5E1] leading-relaxed">
          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <Cookie size={16} className="text-[#8B5CF6]" />
              1. What Are Cookies and Local Storage?
            </h2>
            <p>
              Cookies and browser local storage are small text files or key-value entries stored on your computer or mobile device when you access Lumen Forge Studios. They enable the platform to remember your active session, keep you logged in securely, and personalize your operations interface.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <ShieldCheck size={16} className="text-[#8B5CF6]" />
              2. How We Use Cookies &amp; Storage
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#101016] border border-[#24212D] space-y-2">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                  Strictly Necessary (Authentication)
                </div>
                <p className="text-[#96939F] text-[11px] leading-relaxed">
                  Cryptographic JWT bearer tokens and session identifiers essential for verifying login status, administrative access, and tournament referee rights. The platform cannot function without these.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#101016] border border-[#24212D] space-y-2">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#8B5CF6]" />
                  Operational Preferences
                </div>
                <p className="text-[#96939F] text-[11px] leading-relaxed">
                  Remembers your active tournament workspace, organization switcher selection, preferred game filters, and audio/visual layout configurations in the tournament console.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <Settings size={16} className="text-[#8B5CF6]" />
              3. Managing Your Cookies
            </h2>
            <p>
              You can control or clear stored browser data at any time via your browser settings. Please note that disabling essential storage tokens will require you to log in repeatedly and may prevent access to privileged organizer workspaces.
            </p>
          </section>

          <section className="space-y-3 pt-6 border-t border-[#24212D]">
            <h2 className="text-base font-bold text-white font-['Syne']">4. Third-Party Analytics</h2>
            <p>
              Lumen Forge Studios does not utilize cross-site tracking pixels or invasive ad networks. All analytics rendered in Lumen Intelligence are generated internally from authorized database records.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
export default CookiePolicyPage;
