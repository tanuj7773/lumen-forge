import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Sparkles, X, Search } from 'lucide-react';
import {
  adminGetPortfolio,
  adminCreatePortfolio,
  adminUpdatePortfolio,
  adminDeletePortfolio,
} from '../../api/endpoints';
import type { PortfolioProject } from '../../types';

export const AdminPortfolio: React.FC = () => {
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<PortfolioProject | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    client_name: '',
    category: 'Broadcast Production',
    year: 2026,
    cover_image_url: '',
    summary: '',
    case_study_body: '',
    is_featured: false,
    is_published: true,
  });

  const fetchPortfolio = () => {
    setLoading(true);
    adminGetPortfolio({ search: search || undefined, category: categoryFilter || undefined })
      .then(setProjects)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPortfolio();
  }, [categoryFilter]);

  const handleOpenCreate = () => {
    setEditingProject(null);
    setFormData({
      title: '',
      slug: '',
      client_name: '',
      category: 'Broadcast Production',
      year: 2026,
      cover_image_url: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80',
      summary: '',
      case_study_body: '',
      is_featured: false,
      is_published: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (p: PortfolioProject) => {
    setEditingProject(p);
    setFormData({
      title: p.title,
      slug: p.slug,
      client_name: p.client_name || '',
      category: p.category,
      year: p.year || 2026,
      cover_image_url: p.cover_image_url || '',
      summary: p.summary || '',
      case_study_body: p.case_study_body || '',
      is_featured: p.is_featured,
      is_published: p.is_published,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingProject) {
        await adminUpdatePortfolio(editingProject.id, formData);
      } else {
        await adminCreatePortfolio(formData);
      }
      setModalOpen(false);
      fetchPortfolio();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save project');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this case study?')) return;
    try {
      await adminDeletePortfolio(id);
      fetchPortfolio();
    } catch {
      alert('Failed to delete project');
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
            Portfolio & Case Studies Management
          </h1>
          <p className="text-xs text-[#96939F]">
            Manage production case studies, arena credentials, and editorial showpieces.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all shadow-[0_0_15px_rgba(112,40,232,0.4)]"
        >
          <Plus className="w-4 h-4" />
          <span>New Case Study</span>
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0A10] text-[#64616F] uppercase tracking-wider text-[10px] border-b border-[#24212D]">
              <tr>
                <th className="py-3 px-6">Project Title</th>
                <th className="py-3 px-6">Client / Partner</th>
                <th className="py-3 px-6">Category</th>
                <th className="py-3 px-6">Year</th>
                <th className="py-3 px-6">Featured</th>
                <th className="py-3 px-6">Published</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181722]">
              {projects.map((p) => (
                <tr key={p.id} className="hover:bg-[#181722]/40 transition-colors">
                  <td className="py-4 px-6 flex items-center gap-3">
                    <img
                      src={p.cover_image_url}
                      alt={p.title}
                      className="w-12 h-8 rounded object-cover border border-[#24212D] flex-shrink-0"
                    />
                    <div>
                      <div className="font-bold text-white">{p.title}</div>
                      <div className="text-[10px] font-mono text-[#64616F]">{p.slug}</div>
                    </div>
                  </td>
                  <td className="py-4 px-6 text-[#A6A3AF] font-semibold">{p.client_name}</td>
                  <td className="py-4 px-6">
                    <span className="px-2.5 py-1 rounded bg-[#181722] border border-[#24212D] text-[10px] font-semibold text-[#8B5CF6]">
                      {p.category}
                    </span>
                  </td>
                  <td className="py-4 px-6 font-mono text-white">{p.year}</td>
                  <td className="py-4 px-6">
                    {p.is_featured ? (
                      <span className="text-[10px] font-bold text-[#8B5CF6] uppercase">Yes</span>
                    ) : (
                      <span className="text-[10px] text-[#64616F]">No</span>
                    )}
                  </td>
                  <td className="py-4 px-6">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        p.is_published ? 'text-emerald-400 bg-emerald-950/30' : 'text-zinc-500'
                      }`}
                    >
                      {p.is_published ? 'Published' : 'Hidden'}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right space-x-2">
                    <button
                      onClick={() => handleOpenEdit(p)}
                      className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white transition-colors"
                      title="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(p.id)}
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

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-[#101016] border border-[#24212D] rounded-3xl p-6 md:p-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#24212D] mb-6">
              <h3 className="text-lg font-bold text-white">
                {editingProject ? 'Edit Project' : 'New Project'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-[#96939F] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Project Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                      setFormData({ ...formData, title, slug: editingProject ? formData.slug : slug });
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
                    Client / Partner *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.client_name}
                    onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Category *
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="Broadcast Production">Broadcast Production</option>
                    <option value="Tournament Branding">Tournament Branding</option>
                    <option value="Event Management">Event Management</option>
                    <option value="Motion Graphics">Motion Graphics</option>
                    <option value="Creative Campaigns">Creative Campaigns</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Year *
                  </label>
                  <input
                    type="number"
                    value={formData.year}
                    onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value) || 2026 })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Cover Image URL
                </label>
                <input
                  type="text"
                  value={formData.cover_image_url}
                  onChange={(e) => setFormData({ ...formData, cover_image_url: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Summary
                </label>
                <textarea
                  rows={2}
                  value={formData.summary}
                  onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Full Case Study Body
                </label>
                <textarea
                  rows={4}
                  value={formData.case_study_body}
                  onChange={(e) => setFormData({ ...formData, case_study_body: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-xs text-[#A6A3AF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_featured}
                    onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
                    className="rounded bg-[#08080D] border-[#24212D] text-[#7028E8] focus:ring-0"
                  />
                  <span>Feature on Homepage</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-[#A6A3AF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_published}
                    onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                    className="rounded bg-[#08080D] border-[#24212D] text-[#7028E8] focus:ring-0"
                  />
                  <span>Published & Visible</span>
                </label>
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
                  Save Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default AdminPortfolio;
