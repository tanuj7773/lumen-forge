import React, { useEffect, useState, useRef } from 'react';
import { Plus, Edit2, Trash2, Radio, Sparkles, Check, X, Search, Upload, Image as ImageIcon } from 'lucide-react';
import {
  adminGetTemplates,
  adminCreateTemplate,
  adminUpdateTemplate,
  adminDeleteTemplate,
  adminUpdateTemplateStatus,
  adminToggleTemplateFeatured,
} from '../../api/endpoints';
import type { Template } from '../../types';
import apiClient from '../../api/client';
import { useNavigate } from 'react-router-dom';

export const AdminTemplates: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [gameFilter, setGameFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    game: 'BGMI',
    short_desc: '',
    full_desc: '',
    thumbnail_url: '',
    starting_price: 4999,
    status: 'published',
    is_featured: false,
    features: ['OBS Browser Source Ready', 'Real-time WebSocket Sync'],
  });

  const fetchTemplates = () => {
    setLoading(true);
    adminGetTemplates({ search: search || undefined, game: gameFilter || undefined })
      .then(setTemplates)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTemplates();
  }, [gameFilter]);

  const handleOpenCreate = () => {
    setEditingTemplate(null);
    setFormData({
      name: '',
      slug: '',
      game: 'BGMI',
      short_desc: '',
      full_desc: '',
      thumbnail_url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80',
      starting_price: 4999,
      status: 'published',
      is_featured: false,
      features: ['OBS Browser Source Ready', 'Real-time WebSocket Sync'],
    });
    setModalOpen(true);
    setImgError(false);
  };

  const handleOpenEdit = (t: Template) => {
    setEditingTemplate(t);
    setImgError(false);
    setFormData({
      name: t.name,
      slug: t.slug,
      game: t.game,
      short_desc: t.short_desc || '',
      full_desc: t.full_desc || '',
      thumbnail_url: t.thumbnail_url || '',
      starting_price: t.starting_price || 0,
      status: t.status,
      is_featured: t.is_featured,
      features: t.features || [],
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
    setImgError(false);
    try {
      const data = new FormData();
      data.append('file', file);
      const res = await apiClient.post('/uploads/image', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data.url || res.data.file_url;
      setFormData((prev) => ({ ...prev, thumbnail_url: url }));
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
      if (editingTemplate) {
        await adminUpdateTemplate(editingTemplate.id, formData);
      } else {
        await adminCreateTemplate(formData);
      }
      setModalOpen(false);
      fetchTemplates();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save template');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this template?')) return;
    try {
      await adminDeleteTemplate(id);
      fetchTemplates();
    } catch (err) {
      alert('Failed to delete template');
    }
  };

  const handleStatusToggle = async (t: Template) => {
    const nextStatus = t.status === 'published' ? 'draft' : 'published';
    await adminUpdateTemplateStatus(t.id, nextStatus);
    fetchTemplates();
  };

  const handleFeaturedToggle = async (t: Template) => {
    await adminToggleTemplateFeatured(t.id, !t.is_featured);
    fetchTemplates();
  };

  const handleLaunchSession = async (t: Template) => {
    try {
      const res = await apiClient.post('/api/sessions', {
        template_id: t.id,
        session_name: `${t.name} (Stream Session)`,
        tier: 'silver',
      });
      navigate(`/operator/${res.data.id}`);
    } catch {
      alert('Failed to launch broadcast session');
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
            Broadcast Templates Management
          </h1>
          <p className="text-xs text-[#96939F]">
            Add, update, and manage OBS broadcast overlay packages and live session templates.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all shadow-[0_0_15px_rgba(112,40,232,0.4)]"
        >
          <Plus className="w-4 h-4" />
          <span>New Template</span>
        </button>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-[#101016] border border-[#24212D]">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {['', 'BGMI', 'Free Fire', 'Valorant'].map((g) => (
            <button
              key={g}
              onClick={() => setGameFilter(g)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                gameFilter === g ? 'bg-[#7028E8] text-white' : 'text-[#96939F] hover:bg-[#181722]'
              }`}
            >
              {g || 'All Games'}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#64616F] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchTemplates()}
            className="w-full bg-[#08080D] border border-[#24212D] rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-[#64616F] focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0A10] text-[#64616F] uppercase tracking-wider text-[10px] border-b border-[#24212D]">
              <tr>
                <th className="py-3 px-6">Template</th>
                <th className="py-3 px-6">Game</th>
                <th className="py-3 px-6">Price</th>
                <th className="py-3 px-6">Featured</th>
                <th className="py-3 px-6">Status</th>
                <th className="py-3 px-6">Views</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181722]">
              {templates.map((t) => (
                <tr key={t.id} className="hover:bg-[#181722]/40 transition-colors">
                  <td className="py-4 px-6 flex items-center gap-3">
                    <div className="w-12 h-8 rounded bg-[#08080D] border border-[#24212D] flex-shrink-0 flex items-center justify-center overflow-hidden">
                      {t.thumbnail_url ? (
                        <img
                          src={t.thumbnail_url}
                          alt={t.name}
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-[#64616F]" />
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-white">{t.name}</div>
                      <div className="text-[10px] font-mono text-[#64616F]">{t.slug}</div>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span className="px-2.5 py-1 rounded bg-[#181722] border border-[#24212D] text-[10px] font-semibold text-[#8B5CF6]">
                      {t.game}
                    </span>
                  </td>
                  <td className="py-4 px-6 font-mono text-white">
                    {t.starting_price ? `₹${t.starting_price.toLocaleString('en-IN')}` : 'Quote'}
                  </td>
                  <td className="py-4 px-6">
                    <button
                      onClick={() => handleFeaturedToggle(t)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        t.is_featured
                          ? 'bg-[#7028E8]/20 border-[#7028E8] text-[#8B5CF6]'
                          : 'border-[#24212D] text-[#64616F] hover:text-white'
                      }`}
                      title="Toggle Featured"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                  </td>
                  <td className="py-4 px-6">
                    <button
                      onClick={() => handleStatusToggle(t)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        t.status === 'published'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-zinc-500/20 text-zinc-400 border border-zinc-500/30'
                      }`}
                    >
                      {t.status}
                    </button>
                  </td>
                  <td className="py-4 px-6 font-mono text-[#96939F]">{t.view_count}</td>
                  <td className="py-4 px-6 text-right space-x-2">
                    <button
                      onClick={() => handleLaunchSession(t)}
                      className="p-1.5 rounded-lg border border-[#24212D] text-[#8B5CF6] hover:bg-[#7028E8]/20 transition-colors"
                      title="Launch Operator Panel"
                    >
                      <Radio className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleOpenEdit(t)}
                      className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white transition-colors"
                      title="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(t.id)}
                      className="p-1.5 rounded-lg border border-[#24212D] text-red-400 hover:bg-red-950/30 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-[#101016] border border-[#24212D] rounded-3xl p-6 md:p-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#24212D] mb-6">
              <h3 className="text-lg font-bold text-white">
                {editingTemplate ? 'Edit Broadcast Template' : 'New Broadcast Template'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-[#96939F] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Template Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                      setFormData({ ...formData, name, slug: editingTemplate ? formData.slug : slug });
                    }}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Game Category *
                  </label>
                  <select
                    value={formData.game}
                    onChange={(e) => setFormData({ ...formData, game: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="BGMI">BGMI</option>
                    <option value="Free Fire">Free Fire</option>
                    <option value="Valorant">Valorant</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Starting Price (₹ INR)
                  </label>
                  <input
                    type="number"
                    value={formData.starting_price}
                    onChange={(e) => setFormData({ ...formData, starting_price: parseInt(e.target.value) || 0 })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Publication Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#A6A3AF]">
                    Thumbnail Image
                  </label>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-colors">
                    <Upload className="w-3 h-3" />
                    <span>{uploading ? 'Uploading...' : 'Upload Image File'}</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      className="hidden"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    />
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="https://... or upload a local file"
                  value={formData.thumbnail_url}
                  onChange={(e) => {
                    setImgError(false);
                    setFormData({ ...formData, thumbnail_url: e.target.value });
                  }}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-[#64616F] focus:outline-none focus:border-[#8B5CF6]"
                />

                {/* Live Image Preview */}
                {formData.thumbnail_url && (
                  <div className="mt-3 p-3 rounded-xl bg-[#08080D] border border-[#24212D] flex items-center gap-3">
                    <div className="w-16 h-11 rounded-lg bg-[#101016] border border-[#24212D] flex items-center justify-center overflow-hidden flex-shrink-0">
                      {!imgError ? (
                        <img
                          src={formData.thumbnail_url}
                          alt="Preview"
                          onError={() => setImgError(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-red-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {imgError ? (
                        <span className="text-red-400 text-xs font-semibold block">Could not load image from this URL</span>
                      ) : (
                        <span className="text-emerald-400 text-xs font-semibold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Image loaded successfully
                        </span>
                      )}
                      <span className="text-[#64616F] truncate block font-mono text-[10px]">{formData.thumbnail_url}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, thumbnail_url: '' })}
                      className="p-1 rounded-lg text-[#64616F] hover:text-white"
                      title="Remove thumbnail"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Short Description
                </label>
                <input
                  type="text"
                  value={formData.short_desc}
                  onChange={(e) => setFormData({ ...formData, short_desc: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Full Detailed Description
                </label>
                <textarea
                  rows={3}
                  value={formData.full_desc}
                  onChange={(e) => setFormData({ ...formData, full_desc: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#24212D]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#181722] text-[#96939F] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6]"
                >
                  Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default AdminTemplates;

