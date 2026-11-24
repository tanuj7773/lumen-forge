import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Plus, ExternalLink, CheckCircle, Shield } from 'lucide-react';
import { getOrganizations, createOrganization } from '../../api/endpoints';
import type { Organization } from '../../types';

export const AdminOrganizations: React.FC = () => {
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    logo_url: '',
    primary_color: '#7028E8',
  });

  const fetchOrgs = () => {
    setLoading(true);
    getOrganizations()
      .then(setOrgs)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchOrgs();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createOrganization(formData);
      setModalOpen(false);
      setFormData({ name: '', description: '', logo_url: '', primary_color: '#7028E8' });
      fetchOrgs();
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to create organization');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#24212D]">
        <div>
          <h1 className="text-2xl font-black text-white tracking-wide font-display flex items-center gap-2">
            <Building2 className="text-[#00F0FF]" size={24} />
            Esports Organizations
          </h1>
          <p className="text-xs text-[#96939F] mt-1">
            Tenant isolation, organizer brands, and tournament production hubs.
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00F0FF]/80 to-[#7028E8] text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 shadow-[0_0_20px_rgba(0,240,255,0.3)]"
        >
          <Plus size={16} />
          Add Organization
        </button>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-[#00F0FF] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : orgs.length === 0 ? (
        <div className="text-center py-20 rounded-2xl bg-[#101016] border border-[#24212D]">
          <Building2 size={48} className="mx-auto mb-3 text-[#4E4B59]" />
          <h3 className="text-sm font-bold text-white font-display">No Organizations Found</h3>
          <p className="text-xs text-[#96939F] mt-1">Create an esports organization to host tournaments.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {orgs.map((org) => (
            <div
              key={org.id}
              className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] hover:border-[#7028E8]/40 transition-all space-y-4"
            >
              <div className="flex items-center gap-3">
                {org.logo_url ? (
                  <img
                    src={org.logo_url}
                    alt={org.name}
                    className="w-12 h-12 rounded-xl object-cover border border-[#24212D]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#181722] border border-[#24212D] flex items-center justify-center text-lg font-bold text-[#8B5CF6]">
                    {org.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-white truncate font-display">{org.name}</h3>
                    {org.verified && (
                      <CheckCircle size={14} className="text-[#00F0FF] shrink-0" />
                    )}
                  </div>
                  <span className="text-[10px] text-[#64616F] font-mono">slug: {org.slug}</span>
                </div>
              </div>

              {org.description && (
                <p className="text-xs text-[#96939F] line-clamp-2 leading-relaxed">
                  {org.description}
                </p>
              )}

              <div className="pt-3 border-t border-[#1D1B26] flex items-center justify-between">
                <span className="text-[10px] font-mono text-[#4E4B59]">ID #{org.id}</span>
                <Link
                  to={`/org/${org.slug}/console`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C4B5FD] hover:text-white transition-colors"
                >
                  <span>Organizer Console</span>
                  <ExternalLink size={12} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#101016] border border-[#24212D] rounded-3xl p-6">
            <h3 className="text-base font-bold text-white font-display mb-4">
              Register New Organization
            </h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Organization Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Luminosity Gaming India"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7028E8]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Official esports federation / organizer brief"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7028E8]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Logo URL
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={formData.logo_url}
                  onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7028E8]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#96939F] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#8B5CF6]"
                >
                  Save Organization
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOrganizations;
