import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Shield,
  FileDown,
  Users,
} from 'lucide-react';
import apiClient from '../../api/client';
import { updateRegistrationStatus } from '../../api/endpoints';

interface GlobalReg {
  registration_id: number;
  slot_number?: number;
  status: string;
  payment_status: string;
  notes?: string;
  created_at: string;
  team: {
    id: number;
    name: string;
    tag?: string;
    logo_url?: string;
    captain_id: number;
  };
  tournament: {
    id: number;
    title: string;
    slug: string;
    game: string;
    status: string;
  };
  roster_count: number;
}

export const AdminRegistrations: React.FC = () => {
  const [registrations, setRegistrations] = useState<GlobalReg[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const fetchRegistrations = () => {
    setLoading(true);
    apiClient
      .get<GlobalReg[]>('/api/tms/registrations', {
        params: {
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: search || undefined,
        },
      })
      .then((res) => setRegistrations(res.data))
      .catch(() => setRegistrations([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRegistrations();
  }, [statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRegistrations();
  };

  const handleStatusChange = async (regId: number, status: string) => {
    setActionLoading(regId);
    try {
      await updateRegistrationStatus(regId, { status });
      setRegistrations((prev) =>
        prev.map((r) => (r.registration_id === regId ? { ...r, status } : r))
      );
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to update registration status');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#24212D]">
        <div>
          <h1 className="text-2xl font-black text-white tracking-wide font-display flex items-center gap-2">
            <ClipboardList className="text-[#8B5CF6]" size={24} />
            Global Registrations Oversight
          </h1>
          <p className="text-xs text-[#96939F] mt-1">
            Director audit of all team entries across every official tournament.
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3">
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-3.5 h-3.5 text-[#96939F] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search team or event..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-[#101016] border border-[#24212D] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-[#64616F] focus:outline-none focus:border-[#8B5CF6]"
            />
          </form>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#101016] border border-[#24212D] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="checked_in">Checked In</option>
            <option value="rejected">Rejected</option>
            <option value="waitlisted">Waitlisted</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : registrations.length === 0 ? (
        <div className="text-center py-20 rounded-2xl bg-[#101016] border border-[#24212D]">
          <ClipboardList size={48} className="mx-auto mb-3 text-[#4E4B59]" />
          <h3 className="text-sm font-bold text-white font-display">No Registrations Found</h3>
          <p className="text-xs text-[#96939F] mt-1">No team entries matching the selected criteria.</p>
        </div>
      ) : (
        <div className="bg-[#101016] border border-[#24212D] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#24212D] text-[10px] font-bold uppercase tracking-wider text-[#96939F] bg-[#0A0A10]">
                  <th className="py-3 px-6">Team</th>
                  <th className="py-3 px-6">Tournament</th>
                  <th className="py-3 px-6">Slot</th>
                  <th className="py-3 px-6">Roster</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-6 text-right">Review Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D1B26] text-xs">
                {registrations.map((reg) => (
                  <tr key={reg.registration_id} className="hover:bg-[#181722]/50 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-bold text-white text-sm">{reg.team.name}</div>
                      {reg.team.tag && (
                        <span className="text-[10px] text-[#8B5CF6] font-mono">[{reg.team.tag}]</span>
                      )}
                    </td>
                    <td className="py-4 px-6">
                      <Link
                        to={`/tournaments/${reg.tournament.slug}`}
                        target="_blank"
                        className="font-semibold text-[#C4B5FD] hover:text-white transition-colors"
                      >
                        {reg.tournament.title}
                      </Link>
                      <span className="block text-[10px] text-[#64616F] uppercase">
                        {reg.tournament.game}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-mono font-bold text-white">
                      #{reg.slot_number || '—'}
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-white font-semibold">{reg.roster_count}</span>
                      <span className="text-[#64616F]"> players</span>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          reg.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : reg.status === 'checked_in'
                            ? 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
                            : reg.status === 'rejected'
                            ? 'bg-red-500/15 text-red-400 border-red-500/30'
                            : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                        }`}
                      >
                        {reg.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-mono text-[11px] text-[#64616F]">
                      {new Date(reg.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right">
                      {actionLoading === reg.registration_id ? (
                        <div className="w-4 h-4 border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin ml-auto" />
                      ) : (
                        <div className="flex items-center justify-end gap-1.5">
                          {reg.status !== 'approved' && reg.status !== 'checked_in' && (
                            <button
                              onClick={() => handleStatusChange(reg.registration_id, 'approved')}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors"
                            >
                              Approve
                            </button>
                          )}
                          {reg.status === 'approved' && (
                            <button
                              onClick={() => handleStatusChange(reg.registration_id, 'checked_in')}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/25 transition-colors"
                            >
                              Check In
                            </button>
                          )}
                          {reg.status !== 'rejected' && (
                            <button
                              onClick={() => handleStatusChange(reg.registration_id, 'rejected')}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 transition-colors"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminRegistrations;
