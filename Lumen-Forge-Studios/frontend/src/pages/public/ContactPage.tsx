import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Mail, Phone, MapPin, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { submitEnquiry, getSettings } from '../../api/endpoints';
import type { SiteSettings } from '../../types';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';
import { useScrollReveal } from '../../hooks/useScrollReveal';

export const ContactPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  const initialService = searchParams.get('service') || searchParams.get('package') || 'broadcasting';

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    organization: '',
    service_required: initialService,
    project_type: 'Tournament Broadcast',
    estimated_budget: '₹50,000 - ₹2,00,000',
    message: '',
    preferred_contact: 'Email',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [apiError, setApiError] = useState('');

  useScrollReveal('.reveal, .reveal-mask');

  useEffect(() => {
    getSettings().then(setSettings).catch(() => {});
  }, []);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.name.trim()) errs.name = 'Full name is required';
    if (!formData.email.trim()) {
      errs.email = 'Email address is required';
    } else if (!formData.email.includes('@') || !formData.email.includes('.')) {
      errs.email = 'Please provide a valid email address';
    }
    if (!formData.message.trim()) errs.message = 'Project details are required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await submitEnquiry(formData);
      setSubmitted(true);
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to submit enquiry. Please try again.';
      setApiError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-32 pb-24 relative overflow-hidden">
      <AmbientPurpleBackground />
      <div className="max-w-7xl mx-auto px-6 md:px-12 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          {/* Left Column: Contact Info */}
          <div className="lg:col-span-5 flex flex-col justify-between reveal">
            <div>
              <span className="text-[11px] font-bold tracking-[0.25em] text-[#8B5CF6] uppercase block mb-3">
                LET'S TALK ESPORTS
              </span>
              <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-6">
                Start Your Project
              </h1>
              <p className="text-sm text-[#96939F] leading-relaxed mb-10">
                Whether you need turnkey arena production, bespoke motion packages, or live broadcast overlays, our senior production team is ready to assist.
              </p>

              <div className="space-y-6">
                <div className="card-interactive flex items-start gap-4 p-4 rounded-xl bg-[#101016] border border-[#24212D]">
                  <div className="p-2.5 rounded-lg bg-[#08080D] border border-[#24212D] text-[#8B5CF6]">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#64616F] tracking-wider block">
                      Direct Email
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {settings?.contact_email || 'contact@lumenforge.studio'}
                    </span>
                  </div>
                </div>

                <div className="card-interactive flex items-start gap-4 p-4 rounded-xl bg-[#101016] border border-[#24212D]">
                  <div className="p-2.5 rounded-lg bg-[#08080D] border border-[#24212D] text-[#8B5CF6]">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#64616F] tracking-wider block">
                      Production Desk
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {settings?.contact_phone || '+91 98765 43210'}
                    </span>
                  </div>
                </div>

                <div className="card-interactive flex items-start gap-4 p-4 rounded-xl bg-[#101016] border border-[#24212D]">
                  <div className="p-2.5 rounded-lg bg-[#08080D] border border-[#24212D] text-[#8B5CF6]">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#64616F] tracking-wider block">
                      Headquarters & Studios
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {settings?.address || 'Mumbai • Delhi • Bengaluru • Global'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-12 p-6 rounded-2xl bg-gradient-to-br from-[#7028E8]/10 to-[#101016] border border-[#7028E8]/30">
              <span className="text-xs font-bold text-[#8B5CF6] block mb-1">
                24-Hour Production SLA
              </span>
              <p className="text-[11px] text-[#96939F] leading-relaxed">
                All tournament inquiries receive a technical breakdown and preliminary estimate from an Executive Producer within one business day.
              </p>
            </div>
          </div>

          {/* Right Column: Form or Confirmation Card */}
          <div className="lg:col-span-7 reveal" style={{ transitionDelay: '150ms' }}>
            <div className="card-interactive rounded-3xl bg-[#101016] border border-[#24212D] p-8 md:p-12 shadow-[0_0_50px_rgba(112,40,232,0.1)]">
              {submitted ? (
                <div className="text-center py-12 animate-in fade-in zoom-in-95 duration-300">
                  <div className="w-16 h-16 rounded-full bg-[#7028E8]/20 border border-[#8B5CF6] flex items-center justify-center mx-auto mb-6 text-[#8B5CF6] shadow-[0_0_30px_rgba(112,40,232,0.4)]">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-white mb-3">
                    Project Enquiry Received!
                  </h3>
                  <p className="text-sm text-[#96939F] max-w-md mx-auto mb-8 leading-relaxed">
                    Thank you, <span className="text-white font-semibold">{formData.name}</span>. An Executive Producer from Lumen Forge Studios has been notified and will reach out to you shortly.
                  </p>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({
                        name: '',
                        email: '',
                        organization: '',
                        service_required: 'broadcasting',
                        project_type: 'Tournament Broadcast',
                        estimated_budget: '₹50,000 - ₹2,00,000',
                        message: '',
                        preferred_contact: 'Email',
                      });
                    }}
                    className="px-6 py-3 rounded-full text-xs font-bold bg-[#181722] border border-[#24212D] hover:border-[#8B5CF6] text-white transition-all"
                  >
                    Submit Another Enquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {apiError && (
                    <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/50 flex items-center gap-3 text-xs text-red-200">
                      <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400" />
                      <span>{apiError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Name */}
                    <div>
                      <label className="text-xs font-semibold text-[#F5F4F8] block mb-2">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Alex Sharma"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className={`w-full bg-[#08080D] border rounded-xl px-4 py-3 text-xs text-white placeholder-[#64616F] focus:outline-none transition-colors ${
                          errors.name ? 'border-red-500' : 'border-[#24212D] focus:border-[#8B5CF6]'
                        }`}
                      />
                      {errors.name && <span className="text-[10px] text-red-400 mt-1 block">{errors.name}</span>}
                    </div>

                    {/* Email */}
                    <div>
                      <label className="text-xs font-semibold text-[#F5F4F8] block mb-2">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        placeholder="alex@team.gg"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className={`w-full bg-[#08080D] border rounded-xl px-4 py-3 text-xs text-white placeholder-[#64616F] focus:outline-none transition-colors ${
                          errors.email ? 'border-red-500' : 'border-[#24212D] focus:border-[#8B5CF6]'
                        }`}
                      />
                      {errors.email && <span className="text-[10px] text-red-400 mt-1 block">{errors.email}</span>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Organization */}
                    <div>
                      <label className="text-xs font-semibold text-[#F5F4F8] block mb-2">
                        Organization / Esports Team
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Velocity Esports, KGeN Tour"
                        value={formData.organization}
                        onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                        className="w-full bg-[#08080D] border border-[#24212D] focus:border-[#8B5CF6] rounded-xl px-4 py-3 text-xs text-white placeholder-[#64616F] focus:outline-none transition-colors"
                      />
                    </div>

                    {/* Service Required */}
                    <div>
                      <label className="text-xs font-semibold text-[#F5F4F8] block mb-2">
                        Primary Service Needed
                      </label>
                      <select
                        value={formData.service_required}
                        onChange={(e) => setFormData({ ...formData, service_required: e.target.value })}
                        className="w-full bg-[#08080D] border border-[#24212D] focus:border-[#8B5CF6] rounded-xl px-4 py-3 text-xs text-white focus:outline-none transition-colors"
                      >
                        <option value="broadcasting">Live Broadcasting & Vision Mixing</option>
                        <option value="creative-studio">Creative Studio & Motion Graphics</option>
                        <option value="event-management">Arena LAN & Event Management</option>
                        <option value="templates">Broadcast Overlay Licensing</option>
                        <option value="turnkey">Full Turnkey Agency Package</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Project Type */}
                    <div>
                      <label className="text-xs font-semibold text-[#F5F4F8] block mb-2">
                        Project Scope
                      </label>
                      <select
                        value={formData.project_type}
                        onChange={(e) => setFormData({ ...formData, project_type: e.target.value })}
                        className="w-full bg-[#08080D] border border-[#24212D] focus:border-[#8B5CF6] rounded-xl px-4 py-3 text-xs text-white focus:outline-none transition-colors"
                      >
                        <option value="Single Match Stream">Single Match Stream</option>
                        <option value="Weekend Tournament">Weekend Tournament Finals</option>
                        <option value="Multi-Week Season">Multi-Week Pro League</option>
                        <option value="Arena Stadium LAN">Arena Stadium LAN Event</option>
                        <option value="Overlay Customization">Custom Overlay Integration</option>
                      </select>
                    </div>

                    {/* Estimated Budget */}
                    <div>
                      <label className="text-xs font-semibold text-[#F5F4F8] block mb-2">
                        Estimated Budget
                      </label>
                      <select
                        value={formData.estimated_budget}
                        onChange={(e) => setFormData({ ...formData, estimated_budget: e.target.value })}
                        className="w-full bg-[#08080D] border border-[#24212D] focus:border-[#8B5CF6] rounded-xl px-4 py-3 text-xs text-white focus:outline-none transition-colors"
                      >
                        <option value="Under ₹25,000">Under ₹25,000</option>
                        <option value="₹25,000 - ₹50,000">₹25,000 - ₹50,000</option>
                        <option value="₹50,000 - ₹2,00,000">₹50,000 - ₹2,00,000</option>
                        <option value="₹2,00,000 - ₹10,00,000">₹2,00,000 - ₹10,00,000</option>
                        <option value="₹10,00,000+">₹10,00,000+ (Full Turnkey Arena)</option>
                      </select>
                    </div>
                  </div>

                  {/* Message */}
                  <div>
                    <label className="text-xs font-semibold text-[#F5F4F8] block mb-2">
                      Project Details & Timeline *
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Tell us about your game title, match schedule, expected teams, broadcast requirements, or overlay customizations..."
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      className={`w-full bg-[#08080D] border rounded-xl p-4 text-xs text-white placeholder-[#64616F] focus:outline-none transition-colors ${
                        errors.message ? 'border-red-500' : 'border-[#24212D] focus:border-[#8B5CF6]'
                      }`}
                    />
                    {errors.message && <span className="text-[10px] text-red-400 mt-1 block">{errors.message}</span>}
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-4 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:from-[#6019D5] hover:to-[#7C3AED] shadow-[0_0_25px_rgba(112,40,232,0.4)] hover:shadow-[0_0_35px_rgba(112,40,232,0.6)] transition-all flex items-center justify-center gap-2"
                  >
                    {submitting ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Project Enquiry</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default ContactPage;
