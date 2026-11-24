import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Check, Sparkles, X } from 'lucide-react';
import {
  adminGetPricing,
  adminCreatePricing,
  adminUpdatePricing,
  adminDeletePricing,
} from '../../api/endpoints';
import type { PricingPackage } from '../../types';

export const AdminPricing: React.FC = () => {
  const [packages, setPackages] = useState<PricingPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<PricingPackage | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    tier_slug: 'silver',
    price_inr: 4999 as number | null,
    billing_note: 'Per Tournament',
    short_desc: '',
    featuresText: 'Full Broadcast Overlay Access\n1 Active Production Session\nWebSocket Synced',
    is_recommended: false,
    is_published: true,
    display_order: 1,
  });

  const fetchPricing = () => {
    setLoading(true);
    adminGetPricing()
      .then(setPackages)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPricing();
  }, []);

  const handleOpenCreate = () => {
    setEditingPkg(null);
    setFormData({
      name: '',
      tier_slug: 'silver',
      price_inr: 4999,
      billing_note: 'Per Tournament',
      short_desc: '',
      featuresText: 'Full Broadcast Overlay Access\n1 Active Production Session\nWebSocket Synced',
      is_recommended: false,
      is_published: true,
      display_order: packages.length + 1,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (pkg: PricingPackage) => {
    setEditingPkg(pkg);
    setFormData({
      name: pkg.name,
      tier_slug: pkg.tier_slug,
      price_inr: pkg.price_inr ?? null,
      billing_note: pkg.billing_note || '',
      short_desc: pkg.short_desc || '',
      featuresText: (pkg.features || []).join('\n'),
      is_recommended: pkg.is_recommended,
      is_published: pkg.is_published,
      display_order: pkg.display_order,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: formData.name,
      tier_slug: formData.tier_slug,
      price_inr: formData.price_inr,
      billing_note: formData.billing_note,
      short_desc: formData.short_desc,
      features: formData.featuresText.split('\n').map((s) => s.trim()).filter(Boolean),
      is_recommended: formData.is_recommended,
      is_published: formData.is_published,
      display_order: formData.display_order,
    };

    try {
      if (editingPkg) {
        await adminUpdatePricing(editingPkg.id, payload);
      } else {
        await adminCreatePricing(payload);
      }
      setModalOpen(false);
      fetchPricing();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save package');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this pricing package?')) return;
    try {
      await adminDeletePricing(id);
      fetchPricing();
    } catch {
      alert('Failed to delete pricing package');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
            Pricing Packages & Tiers
          </h1>
          <p className="text-xs text-[#96939F]">
            Manage tournament licensing packages, features list, and custom quote settings.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all shadow-[0_0_15px_rgba(112,40,232,0.4)]"
        >
          <Plus className="w-4 h-4" />
          <span>New Pricing Package</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {packages.map((pkg) => (
          <div
            key={pkg.id}
            className={`p-6 rounded-2xl bg-[#101016] border flex flex-col justify-between ${
              pkg.is_recommended ? 'border-[#8B5CF6] shadow-[0_0_20px_rgba(112,40,232,0.2)]' : 'border-[#24212D]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] text-[#64616F] uppercase">
                  ORDER: #{pkg.display_order}
                </span>
                {pkg.is_recommended && (
                  <span className="px-2 py-0.5 rounded-full bg-[#7028E8] text-[9px] font-bold text-white flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>REC</span>
                  </span>
                )}
              </div>
              <h3 className="text-lg font-bold text-white mb-1">{pkg.name}</h3>
              <div className="text-2xl font-extrabold text-[#8B5CF6] mb-3">
                {pkg.price_inr ? `₹${pkg.price_inr.toLocaleString('en-IN')}` : 'Request Quote'}
              </div>
              <p className="text-xs text-[#96939F] mb-4 line-clamp-2">{pkg.short_desc}</p>

              <div className="space-y-1.5 mb-6">
                {pkg.features?.slice(0, 4).map((f, i) => (
                  <div key={i} className="flex items-start gap-2 text-[11px] text-[#A6A3AF]">
                    <Check className="w-3.5 h-3.5 text-[#8B5CF6] flex-shrink-0 mt-0.5" />
                    <span className="truncate">{f}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#181722] flex items-center justify-between">
              <span
                className={`text-[10px] font-bold uppercase ${
                  pkg.is_published ? 'text-emerald-400' : 'text-zinc-500'
                }`}
              >
                {pkg.is_published ? 'Published' : 'Hidden'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleOpenEdit(pkg)}
                  className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(pkg.id)}
                  className="p-1.5 rounded-lg border border-[#24212D] text-red-400 hover:bg-red-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#101016] border border-[#24212D] rounded-3xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#24212D] mb-6">
              <h3 className="text-lg font-bold text-white">
                {editingPkg ? 'Edit Package' : 'New Package'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-[#96939F] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Package Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Price in INR (leave empty for Quote)
                  </label>
                  <input
                    type="number"
                    value={formData.price_inr ?? ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        price_inr: e.target.value === '' ? null : parseInt(e.target.value),
                      })
                    }
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Billing Cycle / Note
                  </label>
                  <input
                    type="text"
                    value={formData.billing_note}
                    onChange={(e) => setFormData({ ...formData, billing_note: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={formData.short_desc}
                  onChange={(e) => setFormData({ ...formData, short_desc: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Features (one per line)
                </label>
                <textarea
                  rows={5}
                  value={formData.featuresText}
                  onChange={(e) => setFormData({ ...formData, featuresText: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-xs text-[#A6A3AF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_recommended}
                    onChange={(e) => setFormData({ ...formData, is_recommended: e.target.checked })}
                    className="rounded bg-[#08080D] border-[#24212D] text-[#7028E8]"
                  />
                  <span>Mark as Recommended</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-[#A6A3AF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_published}
                    onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                    className="rounded bg-[#08080D] border-[#24212D] text-[#7028E8]"
                  />
                  <span>Published</span>
                </label>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#24212D]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2 rounded-full text-xs font-semibold bg-[#181722] text-[#96939F] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6]"
                >
                  Save Package
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default AdminPricing;
