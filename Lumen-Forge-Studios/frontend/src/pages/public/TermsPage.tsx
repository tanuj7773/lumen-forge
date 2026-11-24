import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Scale, Trophy, Gavel, ArrowLeft } from 'lucide-react';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';

export const TermsPage: React.FC = () => {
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
            <Scale size={13} />
            <span>Platform Agreement</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold text-white font-['Syne'] tracking-tight mb-3">
            Terms of Service
          </h1>
          <p className="text-xs text-[#96939F]">
            Last Updated: November 24, 2026 &bull; Official Platform Operating Regulations
          </p>
        </div>

        {/* Terms Body */}
        <div className="space-y-10 text-xs text-[#CBD5E1] leading-relaxed">
          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <Scale size={16} className="text-[#8B5CF6]" />
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing the Lumen Forge Studios website, registering for tournaments, creating an esports organization, or contracting broadcast production services, you agree to comply with and be legally bound by these Terms of Service and all tournament operational rulebooks.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <Trophy size={16} className="text-[#8B5CF6]" />
              2. Tournament Participation &amp; Roster Compliance
            </h2>
            <p>All players, coaches, and team representatives participating in Lumen Forge sanctioned tournaments must adhere to competitive integrity standards:</p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-[#96939F]">
              <li><strong className="text-white">Eligibility &amp; Identity:</strong> Each player must register with their genuine game identity (UID and IGN). Ringing, identity impersonation, or unregistered smurfing results in immediate disqualification and prize forfeiture.</li>
              <li><strong className="text-white">Roster Lock &amp; Substitutions:</strong> Team rosters are locked at the tournament registration deadline. Emergency substitutes must meet the verified player criteria defined by tournament rules.</li>
              <li><strong className="text-white">Check-in Compliance:</strong> Teams must complete online or physical QR check-in within the announced operational window. Missing check-in forfeits tournament placement to waitlisted squads.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <ShieldAlert size={16} className="text-[#8B5CF6]" />
              3. Anti-Cheat &amp; Prohibited Conduct
            </h2>
            <p>Lumen Forge Studios enforces zero tolerance for competitive manipulation:</p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-[#96939F]">
              <li>Use of third-party injection scripts, emulators on mobile tournaments, aim assistance, wallhacks, or network manipulation (DDoS) triggers immediate permanent platform bans.</li>
              <li>Match-fixing, intentional throwing, or prize splitting between rival squads will result in legal referral to esports governing bodies.</li>
              <li>Verbal abuse, hate speech, or harassment toward tournament referees, broadcast staff, or competitors is grounds for team disqualification.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <Gavel size={16} className="text-[#8B5CF6]" />
              4. Disputes, Appeals &amp; Referee Authority
            </h2>
            <p>
              Event-day decisions rendered by designated Lumen Forge Event Managers and Referees are binding. Teams may submit formal dispute appeals through the TMS Dispute Resolution portal within the configured appeal window, supported by unedited video recordings or screenshots.
            </p>
          </section>

          <section className="space-y-3 pt-6 border-t border-[#24212D]">
            <h2 className="text-base font-bold text-white font-['Syne']">5. Intellectual Property &amp; Broadcast Rights</h2>
            <p>
              Lumen Forge Studios retains all exclusive rights to live audiovisual broadcasts, motion graphics, commentary tracks, and tournament branding produced during our events. Participants grant Lumen Forge perpetual license to use participant gameplay footage, gamer tags, and photos in promotional broadcasts and highlight packages.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
export default TermsPage;
