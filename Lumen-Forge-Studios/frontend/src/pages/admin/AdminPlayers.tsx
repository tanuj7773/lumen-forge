import React, { useEffect, useState } from 'react';
import {
  Users,
  Search,
  CheckCircle,
  XCircle,
  Shield,
  Gamepad2,
  Phone,
  Mail,
  Award,
} from 'lucide-react';
import apiClient from '../../api/client';

interface GlobalPlayer {
  id: number;
  player_name: string;
  in_game_id: string;
  email?: string;
  phone?: string;
  discord_id?: string;
  is_captain: boolean;
  role: string;
  verified: boolean;
  team_id: number;
  team_name: string;
  team_tag?: string;
}

export const AdminPlayers: React.FC = () => {
  const [players, setPlayers] = useState<GlobalPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchPlayers = () => {
    setLoading(true);
    apiClient
      .get<GlobalPlayer[]>('/api/tms/players', {
        params: { search: search || undefined },
      })
      .then((res) => setPlayers(res.data))
      .catch(() => setPlayers([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPlayers();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPlayers();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#24212D]">
        <div>
          <h1 className="text-2xl font-black text-white tracking-wide font-display flex items-center gap-2">
            <Users className="text-[#10B981]" size={24} />
            Player & Roster Directory
          </h1>
          <p className="text-xs text-[#96939F] mt-1">
            Global roster identity records, in-game UIDs, and captain designations.
          </p>
        </div>

        {/* Search */}
        <form onSubmit={handleSearch} className="relative">
          <Search className="w-3.5 h-3.5 text-[#96939F] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by IGN, UID, or team..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72 bg-[#101016] border border-[#24212D] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-[#64616F] focus:outline-none focus:border-[#8B5CF6]"
          />
        </form>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-[#10B981] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : players.length === 0 ? (
        <div className="text-center py-20 rounded-2xl bg-[#101016] border border-[#24212D]">
          <Gamepad2 size={48} className="mx-auto mb-3 text-[#4E4B59]" />
          <h3 className="text-sm font-bold text-white font-display">No Players Found</h3>
          <p className="text-xs text-[#96939F] mt-1">No competitive players match your search filter.</p>
        </div>
      ) : (
        <div className="bg-[#101016] border border-[#24212D] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#24212D] text-[10px] font-bold uppercase tracking-wider text-[#96939F] bg-[#0A0A10]">
                  <th className="py-3 px-6">Player & IGN</th>
                  <th className="py-3 px-6">In-Game ID (UID)</th>
                  <th className="py-3 px-6">Team Roster</th>
                  <th className="py-3 px-6">Squad Role</th>
                  <th className="py-3 px-6">Contacts</th>
                  <th className="py-3 px-6 text-right">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D1B26] text-xs">
                {players.map((p) => (
                  <tr key={p.id} className="hover:bg-[#181722]/50 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        {p.is_captain && (
                          <span title="Squad Captain" className="text-amber-400">
                            👑
                          </span>
                        )}
                        <div>
                          <div className="font-bold text-white text-sm">{p.player_name}</div>
                          {p.discord_id && (
                            <span className="text-[10px] text-[#64616F] font-mono">
                              Discord: {p.discord_id}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-6 font-mono font-bold text-[#00F0FF]">
                      {p.in_game_id}
                    </td>

                    <td className="py-4 px-6">
                      <span className="font-semibold text-white">{p.team_name}</span>
                      {p.team_tag && (
                        <span className="text-[10px] text-[#8B5CF6] font-mono ml-1">
                          [{p.team_tag}]
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-6">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          p.role === 'starter'
                            ? 'bg-purple-500/15 text-[#C4B5FD] border border-purple-500/30'
                            : 'bg-zinc-500/15 text-zinc-400 border border-zinc-500/30'
                        }`}
                      >
                        {p.role}
                      </span>
                    </td>

                    <td className="py-4 px-6 text-[#96939F]">
                      <div className="space-y-0.5 text-[11px]">
                        {p.email && <div className="truncate max-w-xs">{p.email}</div>}
                        {p.phone && <div className="text-[10px] font-mono text-[#64616F]">{p.phone}</div>}
                      </div>
                    </td>

                    <td className="py-4 px-6 text-right">
                      {p.verified ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 uppercase">
                          <CheckCircle size={13} />
                          <span>Verified</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 uppercase">
                          <span>Pending</span>
                        </span>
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

export default AdminPlayers;
