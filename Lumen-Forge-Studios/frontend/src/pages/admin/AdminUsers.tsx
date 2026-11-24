import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Shield, X, User as UserIcon } from 'lucide-react';
import {
  adminGetUsers,
  adminCreateUser,
  adminUpdateUser,
  adminDeleteUser,
} from '../../api/endpoints';
import type { User } from '../../types';

const ALL_ROLES = [
  { value: 'super_admin', label: 'Super Admin (Owner Platform Control)', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  { value: 'admin', label: 'Platform Admin', color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' },
  { value: 'manager', label: 'Esports Manager', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  { value: 'event_manager', label: 'Event Manager', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  { value: 'event_staff', label: 'Event Staff / Referee', color: 'bg-teal-500/20 text-teal-300 border-teal-500/30' },
  { value: 'organizer', label: 'Tournament Organizer', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  { value: 'broadcast_operator', label: 'Broadcast Operator (Pulsecast)', color: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
  { value: 'graphic_designer', label: 'Graphic Designer', color: 'bg-pink-500/20 text-pink-300 border-pink-500/30' },
  { value: 'client', label: 'Studio Client', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  { value: 'player', label: 'Esports Player', color: 'bg-green-500/20 text-green-300 border-green-500/30' },
  { value: 'editor', label: 'Content Editor', color: 'bg-zinc-500/20 text-zinc-300 border-zinc-500/30' },
];

export const AdminUsers: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'editor',
    status: 'active',
  });

  const fetchUsers = () => {
    setLoading(true);
    adminGetUsers()
      .then(setUsers)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenCreate = () => {
    setEditingUser(null);
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'editor',
      status: 'active',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (u: User) => {
    setEditingUser(u);
    setFormData({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      status: u.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUser) {
        await adminUpdateUser(editingUser.id, formData);
      } else {
        await adminCreateUser(formData);
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save user');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this staff user?')) return;
    try {
      await adminDeleteUser(id);
      fetchUsers();
    } catch {
      alert('Failed to delete user');
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
            User Roles & Permissions
          </h1>
          <p className="text-xs text-[#96939F]">
            Manage staff credentials, role-based access control (Super Admin, Admin, Editor), and account status.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all shadow-[0_0_15px_rgba(112,40,232,0.4)]"
        >
          <Plus className="w-4 h-4" />
          <span>Add Staff Member</span>
        </button>
      </div>

      <div className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0A10] text-[#64616F] uppercase tracking-wider text-[10px] border-b border-[#24212D]">
              <tr>
                <th className="py-3 px-6">Staff Member</th>
                <th className="py-3 px-6">Role</th>
                <th className="py-3 px-6">Status</th>
                <th className="py-3 px-6">Created</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181722]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#181722]/40 transition-colors">
                  <td className="py-4 px-6 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#181722] border border-[#24212D] flex items-center justify-center font-bold text-[#8B5CF6]">
                      {u.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-bold text-white">{u.name}</div>
                      <div className="text-[11px] text-[#64616F] font-mono">{u.email}</div>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex flex-wrap gap-1">
                      {(u.roles && u.roles.length > 0 ? u.roles : [u.role]).map((r) => {
                        const matched = ALL_ROLES.find((ar) => ar.value === r);
                        return (
                          <span
                            key={r}
                            className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                              matched?.color ?? 'bg-zinc-500/20 text-zinc-300 border-zinc-500/30'
                            }`}
                          >
                            {r.replace('_', ' ')}
                          </span>
                        );
                      })}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        u.status === 'active' ? 'text-emerald-400' : 'text-zinc-500'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-4 px-6 font-mono text-[11px] text-[#64616F]">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-4 px-6 text-right space-x-2">
                    <button
                      onClick={() => handleOpenEdit(u)}
                      className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(u.id)}
                      className="p-1.5 rounded-lg border border-[#24212D] text-red-400 hover:bg-red-950/30"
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#101016] border border-[#24212D] rounded-3xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#24212D] mb-6">
              <h3 className="text-lg font-bold text-white">
                {editingUser ? 'Edit Staff Member' : 'Add Staff Member'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-[#96939F] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                  {editingUser ? 'Password (leave blank to keep current)' : 'Password *'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    System Role
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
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
                  Save User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default AdminUsers;

