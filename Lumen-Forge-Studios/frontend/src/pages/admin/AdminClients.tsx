import React, { useEffect, useState, useRef } from 'react';
import { Plus, Edit2, Trash2, X, Globe, Eye, EyeOff, Upload, Image as ImageIcon } from 'lucide-react';
import apiClient from '../../api/client';
import {
  adminGetClients,
  adminCreateClient,
  adminUpdateClient,
  adminDeleteClient,
} from '../../api/endpoints';
import type { ClientLogo } from '../../types';

export const AdminClients: React.FC = () => {
  const [clients, setClients] = useState<ClientLogo[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientLogo | null>(null);
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    logo_url: '',
    website_url: '',
    display_order: 1,
    is_active: true,
  });

  const fetchClients = () => {
    setLoading(true);
    adminGetClients()
      .then(setClients)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const handleOpenCreate = () => {
    setEditingClient(null);
    setImageError(false);
    setFormData({
      name: '',
      logo_url: '',
      website_url: '',
      display_order: clients.length + 1,
      is_active: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (c: ClientLogo) => {
    setEditingClient(c);
    setImageError(false);
    setFormData({
      name: c.name,
      logo_url: c.logo_url || '',
      website_url: c.website_url || '',
      display_order: c.display_order,
      is_active: c.is_active,
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
      alert('Please select a PNG, JPEG, SVG, or WEBP image.');
      return;
    }

    setUploading(true);
    setImageError(false);
    try {
      const data = new FormData();
      data.append('file', file);
      const res = await apiClient.post('/uploads/image', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data.url || res.data.file_url;
      setFormData((prev) => ({ ...prev, logo_url: url }));
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.detail || 'Failed to upload image. Please try again.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingClient) {
        await adminUpdateClient(editingClient.id, formData);
      } else {
        await adminCreateClient(formData);
      }
      setModalOpen(false);
      fetchClients();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save brand');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to remove this client logo?')) return;
    try {
      await adminDeleteClient(id);
      fetchClients();
    } catch {
      alert('Failed to delete brand logo');
    }
  };

  const handleToggleActive = async (c: ClientLogo) => {
    try {
      await adminUpdateClient(c.id, { is_active: !c.is_active });
      fetchClients();
    } catch {
      alert('Failed to update status');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
            Client & Brand Logo Marquee
          </h1>
          <p className="text-xs text-[#96939F]">
            Manage tournament partner logos displayed in the infinite ticker on the homepage.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all shadow-[0_0_15px_rgba(112,40,232,0.4)]"
        >
          <Plus className="w-4 h-4" />
          <span>Add Brand Logo</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {clients.map((c) => (
          <div
            key={c.id}
            className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] flex items-center justify-between hover:border-[#8B5CF6]/40 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-12 rounded-xl bg-[#08080D] border border-[#24212D] flex items-center justify-center p-2 text-white font-black text-xs">
                {c.logo_url ? (
                  <img src={c.logo_url} alt={c.name} className="max-h-full object-contain filter grayscale" />
                ) : (
                  <span>{c.name.slice(0, 4)}</span>
                )}
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">{c.name}</h4>
                <div className="flex items-center gap-2 text-[10px] text-[#64616F]">
                  <span>Order: #{c.display_order}</span>
                  <span>•</span>
                  <span className={c.is_active ? 'text-emerald-400 font-bold' : 'text-zinc-500'}>
                    {c.is_active ? 'Visible' : 'Hidden'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleToggleActive(c)}
                className={`p-1.5 rounded-lg border ${
                  c.is_active ? 'border-emerald-500/30 text-emerald-400' : 'border-[#24212D] text-zinc-500'
                }`}
                title="Toggle Visibility"
              >
                {c.is_active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => handleOpenEdit(c)}
                className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white"
                title="Edit"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleDelete(c.id)}
                className="p-1.5 rounded-lg border border-[#24212D] text-red-400 hover:bg-red-950/30"
                title="Delete"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#101016] border border-[#24212D] rounded-3xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#24212D] mb-6">
              <h3 className="text-lg font-bold text-white">
                {editingClient ? 'Edit Brand Logo' : 'Add Brand Logo'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-[#96939F] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Brand / Organization Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. KRAFTON, RIOT GAMES"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#A6A3AF]">
                    Logo Image (Upload File or Paste Link)
                  </label>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#8B5CF6] hover:text-[#A78BFA] transition-colors"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{uploading ? 'Uploading...' : 'Browse Local File'}</span>
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/*"
                    className="hidden"
                  />
                </div>
                <input
                  type="text"
                  placeholder="https://.../logo.png or /storage/..."
                  value={formData.logo_url}
                  onChange={(e) => {
                    setFormData({ ...formData, logo_url: e.target.value });
                    setImageError(false);
                  }}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />

                {/* Live Preview */}
                {formData.logo_url && (
                  <div className="mt-2.5 p-3 rounded-xl bg-[#08080D] border border-[#24212D] flex items-center gap-3">
                    <div className="w-12 h-10 rounded-lg bg-[#101016] border border-[#24212D] flex items-center justify-center p-1.5 overflow-hidden flex-shrink-0">
                      {!imageError ? (
                        <img
                          src={formData.logo_url}
                          alt="Preview"
                          className="max-h-full max-w-full object-contain"
                          onError={() => setImageError(true)}
                        />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-red-400" />
                      )}
                    </div>
                    <div className="text-[11px] overflow-hidden">
                      {!imageError ? (
                        <span className="text-emerald-400 font-semibold block">Preview loaded successfully</span>
                      ) : (
                        <span className="text-red-400 font-semibold block">Could not load image from this URL</span>
                      )}
                      <span className="text-[#64616F] truncate block font-mono text-[10px]">{formData.logo_url}</span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Website URL
                </label>
                <input
                  type="text"
                  placeholder="https://..."
                  value={formData.website_url}
                  onChange={(e) => setFormData({ ...formData, website_url: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  value={formData.display_order}
                  onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 1 })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 text-xs text-[#A6A3AF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="rounded bg-[#08080D] border-[#24212D] text-[#7028E8]"
                  />
                  <span>Active in Marquee Ticker</span>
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
                  Save Logo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default AdminClients;

