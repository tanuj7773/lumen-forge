import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Sparkles, ArrowRight } from 'lucide-react';
import { getPricing } from '../../api/endpoints';
import type { PricingPackage } from '../../types';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';
import { useScrollReveal } from '../../hooks/useScrollReveal';

export const PricingPage: React.FC = () => {
  const [packages, setPackages] = useState<PricingPackage[]>([]);
  const [loading, setLoading] = useState(true);

  useScrollReveal('.reveal, .reveal-mask', undefined, [packages]);

  useEffect(() => {
    getPricing()
      .then(setPackages)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-32 pb-24 relative overflow-hidden">
      <AmbientPurpleBackground />
      <div className="max-w-7xl mx-auto px-6 md:px-12 relative z-10">
        {/* Header */}
        <div className="max-w-3xl text-center mx-auto mb-16 reveal">
          <span className="text-[11px] font-bold tracking-[0.25em] text-[#8B5CF6] uppercase block mb-3">
            PRODUCTION PACKAGES & LICENSING
          </span>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4">
            Transparent Pricing
          </h1>
          <p className="text-base text-[#96939F] leading-relaxed">
            Choose a broadcast tier suited for your tournament scale, or request a custom quote for full turnkey arena LAN operations.
          </p>
        </div>

        {/* Pricing Cards */}
        {loading ? (
          <div className="py-24 text-center">
            <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs text-[#96939F]">Loading pricing packages...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16" data-stagger>
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className={`reveal card-interactive relative rounded-2xl p-8 flex flex-col justify-between transition-all duration-300 ${
                  pkg.is_recommended
                    ? 'bg-gradient-to-b from-[#181722] to-[#101016] border-2 border-[#8B5CF6] shadow-[0_0_40px_rgba(112,40,232,0.25)] scale-[1.02]'
                    : 'bg-[#101016] border border-[#24212D]'
                }`}
              >
                {/* Recommended Badge */}
                {pkg.is_recommended && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#7028E8] text-[10px] font-extrabold text-white tracking-widest uppercase shadow-[0_0_15px_#7028E8] flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3" />
                    <span>RECOMMENDED</span>
                  </div>
                )}

                <div>
                  <h3 className="text-xl font-bold text-white mb-2">{pkg.name}</h3>
                  <p className="text-xs text-[#96939F] leading-relaxed mb-6 min-h-[36px]">
                    {pkg.short_desc}
                  </p>

                  {/* Price Block */}
                  <div className="mb-6 pb-6 border-b border-[#24212D]">
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-[#F5F4F8]">
                        {pkg.price_inr
                          ? `₹${pkg.price_inr.toLocaleString('en-IN')}`
                          : 'Custom Quote'}
                      </span>
                    </div>
                    {pkg.billing_note && (
                      <span className="text-[11px] text-[#64616F] block mt-1">
                        {pkg.billing_note}
                      </span>
                    )}
                  </div>

                  {/* Features List */}
                  <div className="space-y-3 mb-8">
                    {pkg.features?.map((feat, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs text-[#A6A3AF]">
                        <Check className="w-4 h-4 text-[#8B5CF6] flex-shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* CTA */}
                <Link
                  to={`/contact?package=${pkg.tier_slug}`}
                  className={`w-full py-3.5 px-4 rounded-full text-xs font-bold text-center transition-all ${
                    pkg.is_recommended
                      ? 'bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white shadow-[0_0_20px_rgba(112,40,232,0.4)] hover:shadow-[0_0_30px_rgba(112,40,232,0.6)]'
                      : 'bg-[#181722] border border-[#24212D] text-white hover:border-[#8B5CF6] hover:bg-[#7028E8]/20'
                  }`}
                >
                  {pkg.price_inr ? 'Get Started' : 'Request a Quote'}
                </Link>
              </div>
            ))}
          </div>
        )}

        {/* Custom Quote Banner */}
        <div className="reveal p-8 md:p-12 rounded-3xl bg-[#101016] border border-[#24212D] flex flex-col md:flex-row items-center justify-between gap-6" style={{ transitionDelay: '200ms' }}>
          <div className="max-w-xl">
            <h3 className="text-xl md:text-2xl font-bold mb-2 text-white">
              Need a bespoke broadcast setup or on-ground LAN team?
            </h3>
            <p className="text-xs md:text-sm text-[#96939F]">
              We provide full multi-day stadium OB vans, custom observer directing, real-time in-game telemetry, and white-glove event production.
            </p>
          </div>
          <Link
            to="/contact"
            className="flex-shrink-0 inline-flex items-center gap-2 px-8 py-3.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all shadow-[0_0_20px_rgba(112,40,232,0.3)]"
          >
            <span>Talk to Executive Producer</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
export default PricingPage;
