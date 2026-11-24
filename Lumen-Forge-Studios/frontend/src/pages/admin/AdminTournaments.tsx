import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Plus, ExternalLink, Calendar, Users, FileDown, Edit2 } from 'lucide-react';
import { getTournaments } from '../../api/endpoints';
import type { TournamentListItem } from '../../types';
import { TournamentCreateModal } from '../tournaments/TournamentCreateModal';
import { TournamentEditModal } from '../tournaments/TournamentEditModal';

export const AdminTournaments: React.FC = () => {
  const [tournaments, setTournaments] = useState<TournamentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedTourneyForEdit, setSelectedTourneyForEdit] = useState<TournamentListItem | null>(null);

  const fetchTournaments = () => {
    setLoading(true);
    getTournaments()
      .then(setTournaments)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTournaments();
  }, []);

  const handleExportRosters = (id: number) => {
    window.open(`/api/tms/tournaments/${id}/export/registrations`, '_blank');
  };

  const handleExportStandings = (id: number) => {
    window.open(`/api/tms/tournaments/${id}/export/standings`, '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#24212D]">
        <div>
          <h1 className="text-2xl font-black text-white tracking-wide font-display flex items-center gap-2">
            <Trophy className="text-[#8B5CF6]" size={24} />
            Tournament Operations
          </h1>
          <p className="text-xs text-[#96939F] mt-1">
            Global tournament director control across all esports organizations.
          </p>
        </div>

        <button
          onClick={() => setCreateModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 shadow-[0_0_20px_rgba(112,40,232,0.4)]"
        >
          <Plus size={16} />
          Create Tournament
        </button>
      </div>

      {/* Tournaments List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : tournaments.length === 0 ? (
        <div className="text-center py-20 rounded-2xl bg-[#101016] border border-[#24212D]">
          <Trophy size={48} className="mx-auto mb-3 text-[#4E4B59]" />
          <h3 className="text-sm font-bold text-white font-display">No Tournaments Found</h3>
          <p className="text-xs text-[#96939F] mt-1">Create the first championship event to get started.</p>
        </div>
      ) : (
        <div className="bg-[#101016] border border-[#24212D] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#24212D] text-[10px] font-bold uppercase tracking-wider text-[#96939F] bg-[#0A0A10]">
                  <th className="py-3 px-6">Event Details</th>
                  <th className="py-3 px-6">Organization</th>
                  <th className="py-3 px-6">Game & Format</th>
                  <th className="py-3 px-6">Slots</th>
                  <th className="py-3 px-6">Prize Pool</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D1B26] text-xs">
                {tournaments.map((t) => (
                  <tr key={t.id} className="hover:bg-[#181722]/50 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-bold text-white text-sm">{t.title}</div>
                      <span className="text-[10px] text-[#64616F] font-mono">slug: {t.slug}</span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-[#C4B5FD] font-semibold">{t.org_name}</span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-[#7028E8]/20 text-[#C4B5FD] border border-[#8B5CF6]/30">
                          {t.game.toUpperCase()}
                        </span>
                        <span className="text-[10px] text-[#96939F]">{t.format}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-bold text-white">{t.registered_teams_count || 0}</span>
                      <span className="text-[#64616F]"> / {t.max_teams}</span>
                    </td>
                    <td className="py-4 px-6 font-bold text-white">
                      ₹{t.prize_pool.toLocaleString('en-IN')}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          t.status === 'live'
                            ? 'bg-red-500/15 text-red-400 border-red-500/30'
                            : t.status === 'registration_open'
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30'
                        }`}
                      >
                        {t.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedTourneyForEdit(t);
                            setEditModalOpen(true);
                          }}
                          title="Edit Tournament Configuration"
                          className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white hover:border-[#8B5CF6] transition-colors"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleExportRosters(t.id)}
                          title="Export Rosters CSV"
                          className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-[#8B5CF6] hover:border-[#8B5CF6]/40 transition-colors"
                        >
                          <FileDown size={14} />
                        </button>
                        <Link
                          to={`/tournaments/${t.slug}`}
                          target="_blank"
                          title="View Public Page"
                          className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white transition-colors"
                        >
                          <ExternalLink size={14} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {createModalOpen && (
        <TournamentCreateModal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          onCreated={() => {
            setCreateModalOpen(false);
            fetchTournaments();
          }}
        />
      )}

      {editModalOpen && (
        <TournamentEditModal
          isOpen={editModalOpen}
          tournament={selectedTourneyForEdit}
          onClose={() => {
            setEditModalOpen(false);
            setSelectedTourneyForEdit(null);
          }}
          onUpdated={() => {
            setEditModalOpen(false);
            setSelectedTourneyForEdit(null);
            fetchTournaments();
          }}
        />
      )}
    </div>
  );
};

export default AdminTournaments;
