import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, X, Radio, Check } from 'lucide-react';
import {
  adminGetServices,
  adminCreateService,
  adminUpdateService,
  adminDeleteService,
} from '../../api/endpoints';
import type { Service } from '../../types';

export const AdminServices: React.FC = () => {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    icon_name: 'Radio',
    short_description: '',
    detailed_description: '',
    deliverablesText: 'Live Multicam Production\nObserver Direction\nCustom Overlays',
    image_url: '',
    display_order: 1,
    is_published: true,
  });

  const fetchServices = () => {
    setLoading(true);
    adminGetServices()
      .then(setServices)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const handleOpenCreate = () => {
    setEditingService(null);
    setFormData({
      title: '',
      slug: '',
      icon_name: 'Radio',
      short_description: '',
      detailed_description: '',
      deliverablesText: 'Live Multicam Production\nObserver Direction\nCustom Overlays',
      image_url: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80',
      display_order: services.length + 1,
      is_published: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (s: Service) => {
    setEditingService(s);
    setFormData({
      title: s.title,
      slug: s.slug,
      icon_name: s.icon_name || 'Radio',
      short_description: s.short_description || '',
      detailed_description: s.detailed_description || '',
      deliverablesText: (s.deliverables || []).join('\n'),
      image_url: s.image_url || '',
      display_order: s.display_order,
      is_published: s.is_published,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: formData.title,
      slug: formData.slug,
      icon_name: formData.icon_name,
      short_description: formData.short_description,
      detailed_description: formData.detailed_description,
      deliverables: formData.deliverablesText.split('\n').map((l) => l.trim()).filter(Boolean),
      image_url: formData.image_url,
      display_order: formData.display_order,
      is_published: formData.is_published,
    };

    try {
      if (editingService) {
        await adminUpdateService(editingService.id, payload);
      } else {
        await adminCreateService(payload);
      }
      setModalOpen(false);
      fetchServices();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save service');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this service?')) return;
    try {
      await adminDeleteService(id);
      fetchServices();
    } catch {
      alert('Failed to delete service');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
            Agency Services Management
          </h1>
          <p className="text-xs text-[#96939F]">
            Manage the core capabilities displayed in the 3-panel homepage showcase and service directory.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all shadow-[0_0_15px_rgba(112,40,232,0.4)]"
        >
          <Plus className="w-4 h-4" />
          <span>New Service</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {services.map((s) => (
          <div
            key={s.id}
            className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden flex flex-col justify-between"
          >
            <div className="relative h-44 overflow-hidden">
              <img
                src={s.image_url || 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80'}
                alt={s.title}
                className="w-full h-full object-cover filter brightness-75"
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#08080D]/80 border border-[#24212D] text-[10px] font-mono text-[#8B5CF6]">
                #{s.display_order} • {s.icon_name}
              </div>
            </div>

            <div className="p-6">
              <h3 className="text-lg font-bold text-white mb-2">{s.title}</h3>
              <p className="text-xs text-[#96939F] mb-4 line-clamp-2">{s.short_description}</p>
              <div className="space-y-1 mb-6">
                {s.deliverables?.slice(0, 3).map((d, i) => (
                  <div key={i} className="flex items-center gap-2 text-[11px] text-[#A6A3AF]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7028E8]" />
                    <span className="truncate">{d}</span>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-[#181722] flex items-center justify-between">
                <span
                  className={`text-[10px] font-bold uppercase ${
                    s.is_published ? 'text-emerald-400' : 'text-zinc-500'
                  }`}
                >
                  {s.is_published ? 'Published' : 'Hidden'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenEdit(s)}
                    className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(s.id)}
                    className="p-1.5 rounded-lg border border-[#24212D] text-red-400 hover:bg-red-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-[#101016] border border-[#24212D] rounded-3xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#24212D] mb-6">
              <h3 className="text-lg font-bold text-white">
                {editingService ? 'Edit Service' : 'New Service'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-[#96939F] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Service Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                      setFormData({ ...formData, title, slug: editingService ? formData.slug : slug });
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Icon Identifier
                  </label>
                  <select
                    value={formData.icon_name}
                    onChange={(e) => setFormData({ ...formData, icon_name: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="Radio">Radio (Broadcast)</option>
                    <option value="PenTool">PenTool (Creative Studio)</option>
                    <option value="Calendar">Calendar (Event Management)</option>
                  </select>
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
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Cover Photography URL
                </label>
                <input
                  type="text"
                  value={formData.image_url}
                  onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={formData.short_description}
                  onChange={(e) => setFormData({ ...formData, short_description: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Deliverables (one per line)
                </label>
                <textarea
                  rows={4}
                  value={formData.deliverablesText}
                  onChange={(e) => setFormData({ ...formData, deliverablesText: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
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
                  Save Service
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default AdminServices;
