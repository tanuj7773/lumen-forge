import React, { useEffect, useState } from 'react';
import {
  Inbox,
  Search,
  Filter,
  CheckCircle,
  Clock,
  Archive,
  Trash2,
  X,
  Mail,
  User,
  Building,
  DollarSign,
  FileText,
} from 'lucide-react';
import { adminGetEnquiries, adminPatchEnquiry, adminDeleteEnquiry } from '../../api/endpoints';
import type { Enquiry } from '../../types';

export const AdminEnquiries: React.FC = () => {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);
  const [internalNotes, setInternalNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const fetchEnquiries = () => {
    setLoading(true);
    adminGetEnquiries({
      status: statusFilter || undefined,
      search: search || undefined,
    })
      .then(setEnquiries)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchEnquiries();
  }, [statusFilter]);

  const handleOpenDetail = (e: Enquiry) => {
    setSelectedEnquiry(e);
    setInternalNotes(e.internal_notes || '');
  };

  const handleStatusChange = async (enquiryId: number, nextStatus: string) => {
    try {
      const updated = await adminPatchEnquiry(enquiryId, { status: nextStatus });
      setEnquiries((prev) => prev.map((item) => (item.id === enquiryId ? updated : item)));
      if (selectedEnquiry && selectedEnquiry.id === enquiryId) {
        setSelectedEnquiry(updated);
      }
    } catch {
      alert('Failed to update status');
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedEnquiry) return;
    setSavingNotes(true);
    try {
      const updated = await adminPatchEnquiry(selectedEnquiry.id, {
        internal_notes: internalNotes,
      });
      setSelectedEnquiry(updated);
      setEnquiries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch {
      alert('Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this enquiry?')) return;
    try {
      await adminDeleteEnquiry(id);
      if (selectedEnquiry?.id === id) setSelectedEnquiry(null);
      fetchEnquiries();
    } catch {
      alert('Failed to delete enquiry');
    }
  };

  return (
    <div className="space-y-8">
      {/* Title */}
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
          Enquiries & CRM
        </h1>
        <p className="text-xs text-[#96939F]">
          Track client project leads, production budgets, communications, and internal producer notes.
        </p>
      </div>

      {/* Filters and search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-[#101016] border border-[#24212D]">
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0">
          {[
            { label: 'All Enquiries', val: '' },
            { label: 'New', val: 'new' },
            { label: 'Contacted', val: 'contacted' },
            { label: 'In Progress', val: 'in_progress' },
            { label: 'Completed', val: 'completed' },
            { label: 'Archived', val: 'archived' },
          ].map((st) => (
            <button
              key={st.val}
              onClick={() => setStatusFilter(st.val)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                statusFilter === st.val
                  ? 'bg-[#7028E8] text-white shadow-sm'
                  : 'text-[#96939F] hover:bg-[#181722]'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#64616F] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search leads..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchEnquiries()}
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
                <th className="py-3 px-6">Name & Organization</th>
                <th className="py-3 px-6">Service</th>
                <th className="py-3 px-6">Scope / Type</th>
                <th className="py-3 px-6">Budget</th>
                <th className="py-3 px-6">Status</th>
                <th className="py-3 px-6">Date</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181722]">
              {enquiries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#96939F]">
                    No enquiries found.
                  </td>
                </tr>
              ) : (
                enquiries.map((enq) => (
                  <tr
                    key={enq.id}
                    onClick={() => handleOpenDetail(enq)}
                    className="hover:bg-[#181722]/50 transition-colors cursor-pointer"
                  >
                    <td className="py-4 px-6">
                      <div className="font-bold text-white">{enq.name}</div>
                      <div className="text-[11px] text-[#8B5CF6]">{enq.email}</div>
                      {enq.organization && (
                        <div className="text-[10px] text-[#64616F]">{enq.organization}</div>
                      )}
                    </td>
                    <td className="py-4 px-6 capitalize text-[#A6A3AF]">
                      {enq.service_required || 'General'}
                    </td>
                    <td className="py-4 px-6 text-[#96939F]">{enq.project_type || '—'}</td>
                    <td className="py-4 px-6 font-mono text-white text-[11px]">
                      {enq.estimated_budget || '—'}
                    </td>
                    <td className="py-4 px-6" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={enq.status}
                        onChange={(e) => handleStatusChange(enq.id, e.target.value)}
                        className={`text-[10px] font-bold uppercase rounded-lg px-2 py-1 bg-[#08080D] border border-[#24212D] focus:outline-none ${
                          enq.status === 'new'
                            ? 'text-blue-400'
                            : enq.status === 'in_progress'
                            ? 'text-amber-400'
                            : enq.status === 'completed'
                            ? 'text-emerald-400'
                            : 'text-zinc-500'
                        }`}
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="archived">Archived</option>
                      </select>
                    </td>
                    <td className="py-4 px-6 text-[#64616F] font-mono text-[11px]">
                      {new Date(enq.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleDelete(enq.id)}
                        className="p-1.5 rounded-lg border border-[#24212D] text-red-400 hover:bg-red-950/30"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail & Notes Drawer Modal */}
      {selectedEnquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-[#101016] border border-[#24212D] rounded-3xl p-6 md:p-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#24212D] mb-6">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#8B5CF6] tracking-widest block">
                  LEAD PROFILE #{selectedEnquiry.id}
                </span>
                <h3 className="text-xl font-bold text-white">{selectedEnquiry.name}</h3>
              </div>
              <button
                onClick={() => setSelectedEnquiry(null)}
                className="text-[#96939F] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-[#08080D] border border-[#24212D] mb-6 text-xs">
              <div>
                <span className="text-[10px] text-[#64616F] block uppercase font-bold">Email</span>
                <span className="text-white font-mono break-all">{selectedEnquiry.email}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#64616F] block uppercase font-bold">Org</span>
                <span className="text-white">{selectedEnquiry.organization || '—'}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#64616F] block uppercase font-bold">Service</span>
                <span className="text-[#8B5CF6] font-semibold">{selectedEnquiry.service_required}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#64616F] block uppercase font-bold">Budget</span>
                <span className="text-white font-mono">{selectedEnquiry.estimated_budget || '—'}</span>
              </div>
            </div>

            {/* Message */}
            <div className="mb-6">
              <label className="text-xs font-semibold text-[#A6A3AF] block mb-2">
                Project Scope / Message
              </label>
              <div className="p-4 rounded-xl bg-[#08080D] border border-[#24212D] text-xs text-[#F5F4F8] leading-relaxed whitespace-pre-wrap">
                {selectedEnquiry.message || 'No additional details provided.'}
              </div>
            </div>

            {/* Internal Notes */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-[#8B5CF6] block">
                  Producer Internal Notes & Follow-up History
                </label>
                <span className="text-[10px] text-[#64616F]">Staff visible only</span>
              </div>
              <textarea
                rows={4}
                placeholder="e.g. Discussed 12-camera arena setup. Client requested quote with travel expenses by Friday..."
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                className="w-full bg-[#08080D] border border-[#24212D] rounded-xl p-3 text-xs text-white placeholder-[#64616F] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            {/* Status Selector & Save */}
            <div className="pt-4 border-t border-[#24212D] flex items-center justify-between">
              <div className="flex items-center gap-3 text-xs">
                <span className="text-[#96939F]">Status:</span>
                <select
                  value={selectedEnquiry.status}
                  onChange={(e) => handleStatusChange(selectedEnquiry.id, e.target.value)}
                  className="bg-[#08080D] border border-[#24212D] text-white text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#8B5CF6]"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedEnquiry(null)}
                  className="px-5 py-2 rounded-full text-xs font-semibold bg-[#181722] text-[#96939F] hover:text-white"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  disabled={savingNotes}
                  className="px-6 py-2 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6]"
                >
                  {savingNotes ? 'Saving...' : 'Save Notes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default AdminEnquiries;

