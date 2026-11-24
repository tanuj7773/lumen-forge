import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Lock, Eye, FileText, ArrowLeft, CheckCircle2 } from 'lucide-react';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';

export const PrivacyPolicyPage: React.FC = () => {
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
            <Shield size={13} />
            <span>Legal Documentation</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold text-white font-['Syne'] tracking-tight mb-3">
            Privacy Policy
          </h1>
          <p className="text-xs text-[#96939F]">
            Last Updated: November 24, 2026 • Effective Date: January 1, 2026
          </p>
        </div>

        {/* Policy Body */}
        <div className="space-y-10 text-xs text-[#CBD5E1] leading-relaxed">
          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <Eye size={16} className="text-[#8B5CF6]" />
              1. Overview & Commitment
            </h2>
            <p>
              Lumen Forge Studios (&quot;Lumen Forge&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) is committed to protecting the privacy, security, and integrity of personal information collected through our website, Tournament Management System (TMS), and broadcast production portals. This Privacy Policy details how we collect, store, process, and protect your data.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <FileText size={16} className="text-[#8B5CF6]" />
              2. Information We Collect
            </h2>
            <p>We collect information to deliver professional tournament operations and studio broadcasting services:</p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-[#96939F]">
              <li><strong className="text-white">Account Identification:</strong> Full name, verified email address, phone number, and password hashes (stored via secure cryptographic algorithms).</li>
              <li><strong className="text-white">Competitive Esports Profile:</strong> In-Game Name (IGN), official Game UID, preferred game (BGMI, Free Fire MAX, VALORANT), roster role, and team affiliations.</li>
              <li><strong className="text-white">Geographic Data:</strong> City, state/province, and country of residence for regional tournament bracket seeding and eligibility compliance.</li>
              <li><strong className="text-white">Commercial &amp; Billing Data:</strong> Enterprise enquiry information, billing contact, tax identifiers, and payment transaction logs for client broadcasting contracts.</li>
              <li><strong className="text-white">Operational &amp; Audit Logs:</strong> Match room attendance timestamps, QR verification scans, referee dispute submissions, and administrative action logs.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <Lock size={16} className="text-[#8B5CF6]" />
              3. Authentication &amp; Third-Party Services
            </h2>
            <p>
              Lumen Forge Studios integrates with verified third-party authentication and communication infrastructure:
            </p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-[#96939F]">
              <li><strong className="text-white">Google OAuth 2.0:</strong> When you sign in with Google or connect studio email services, we access only the profile email and authorized scopes. We do not inspect private emails or unauthorized cloud files.</li>
              <li><strong className="text-white">Gmail API Integration:</strong> Studio administrators configure authorized Gmail API dispatch for official event invitations, password recovery, and client enquiries. Credentials and refresh tokens are stored encrypted server-side only.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
              <CheckCircle2 size={16} className="text-[#8B5CF6]" />
              4. Data Retention &amp; Player Rights
            </h2>
            <p>
              Under applicable data protection standards including the Digital Personal Data Protection (DPDP) Act, players and organization managers hold full rights over their data:
            </p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-[#96939F]">
              <li>You may access, update, or correct your player profile information at any time in your account settings.</li>
              <li>You may request complete account deletion. Historical match results and tournament brackets remain permanently recorded for competitive integrity without personal identification.</li>
              <li>We never sell, lease, or monetize participant personal data to third-party advertising brokers.</li>
            </ul>
          </section>

          <section className="space-y-3 pt-6 border-t border-[#24212D]">
            <h2 className="text-base font-bold text-white font-['Syne']">5. Contact Legal &amp; Data Protection</h2>
            <p>
              For privacy inquiries, GDPR/DPDP requests, or regulatory questions, reach our Data Protection Officer:
            </p>
            <div className="p-4 rounded-xl bg-[#101016] border border-[#24212D] space-y-1 text-xs">
              <div className="font-semibold text-white">Lumen Forge Studios Legal Operations</div>
              <div className="text-[#8B5CF6]">legal@lumenforge.studio</div>
              <div className="text-[#64616F]">Mumbai • New Delhi • Global Esports Operations</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
export default PrivacyPolicyPage;
