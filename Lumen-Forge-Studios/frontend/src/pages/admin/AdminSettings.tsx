import React, { useEffect, useState } from 'react';
import { Save, Check, Globe, Shield, Radio, AlertCircle } from 'lucide-react';
import { adminGetSettings, adminUpdateSettings } from '../../api/endpoints';
import type { SiteSettings } from '../../types';

export const AdminSettings: React.FC = () => {
  const [settings, setSettings] = useState<Partial<SiteSettings>>({
    site_name: 'LUMEN FORGE',
    tagline: 'ESPORTS • BROADCAST • CREATIVE STUDIO',
    hero_headline: 'Crafting Unforgettable Esports Experiences.',
    hero_subheadline: 'From live esports production to stunning graphics, Lumen Forge delivers world-class broadcast solutions.',
    hero_image_url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1920&q=80',
    showreel_url: '',
    contact_email: 'contact@lumenforge.studio',
    contact_phone: '+91 98765 43210',
    address: 'Mumbai • Delhi • Bengaluru • Global',
    social_links: {
      twitter: '',
      instagram: '',
      linkedin: '',
      youtube: '',
    },
    meta_title: 'Lumen Forge Studios — Esports Broadcasting & Creative Production',
    meta_description: 'Premier international esports broadcast production, tournament graphics, motion design, and LAN event operations.',
    footer_text: '© 2026 Lumen Forge Studios. All rights reserved.',
    maintenance_mode: false,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    adminGetSettings()
      .then((data) => {
        if (data) setSettings(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    try {
      const updated = await adminUpdateSettings(settings);
      setSettings(updated);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch {
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
            Global Website Settings & CMS
          </h1>
          <p className="text-xs text-[#96939F]">
            Configure homepage headlines, showreel media, branding identity, contact channels, and SEO metadata.
          </p>
        </div>

        <button
          onClick={handleSubmit}
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all shadow-[0_0_15px_rgba(112,40,232,0.4)]"
        >
          {saving ? (
            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : savedSuccess ? (
            <>
              <Check className="w-4 h-4 text-emerald-300" />
              <span>Saved Successfully!</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Save Changes</span>
            </>
          )}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Hero & Branding */}
        <div className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider text-[#8B5CF6]">
            Homepage Hero & Branding
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                Website / Studio Name
              </label>
              <input
                type="text"
                value={settings.site_name || ''}
                onChange={(e) => setSettings({ ...settings, site_name: e.target.value })}
                className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                Eyebrow Tagline
              </label>
              <input
                type="text"
                value={settings.tagline || ''}
                onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
              Main Hero Headline
            </label>
            <input
              type="text"
              value={settings.hero_headline || ''}
              onChange={(e) => setSettings({ ...settings, hero_headline: e.target.value })}
              className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
              Hero Supporting Description
            </label>
            <textarea
              rows={2}
              value={settings.hero_subheadline || ''}
              onChange={(e) => setSettings({ ...settings, hero_subheadline: e.target.value })}
              className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                Hero Image URL
              </label>
              <input
                type="text"
                value={settings.hero_image_url || ''}
                onChange={(e) => setSettings({ ...settings, hero_image_url: e.target.value })}
                className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                Agency Showreel Video URL (YouTube or MP4)
              </label>
              <input
                type="text"
                value={settings.showreel_url || ''}
                onChange={(e) => setSettings({ ...settings, showreel_url: e.target.value })}
                className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Contact Channels & Locations */}
        <div className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider text-[#8B5CF6]">
            Agency Contact Channels
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                Production Email
              </label>
              <input
                type="email"
                value={settings.contact_email || ''}
                onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
                className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                Production Phone / Hotline
              </label>
              <input
                type="text"
                value={settings.contact_phone || ''}
                onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })}
                className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                Headquarters Address
              </label>
              <input
                type="text"
                value={settings.address || ''}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>
        </div>

        {/* Section 3: SEO & Footer */}
        <div className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider text-[#8B5CF6]">
            SEO Metadata & Footer
          </h3>

          <div>
            <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
              Meta Page Title
            </label>
            <input
              type="text"
              value={settings.meta_title || ''}
              onChange={(e) => setSettings({ ...settings, meta_title: e.target.value })}
              className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
              Meta Description
            </label>
            <textarea
              rows={2}
              value={settings.meta_description || ''}
              onChange={(e) => setSettings({ ...settings, meta_description: e.target.value })}
              className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
              Footer Copyright Text
            </label>
            <input
              type="text"
              value={settings.footer_text || ''}
              onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })}
              className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>
        </div>
      </form>
    </div>
  );
};
export default AdminSettings;

