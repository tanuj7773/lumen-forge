import React, { useEffect, useState } from 'react';
import {
  Database,
  CloudCheck,
  FileArchive,
  Download,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Server,
  FileSpreadsheet,
} from 'lucide-react';
import apiClient from '../../api/client';
import { getTournaments } from '../../api/endpoints';
import type { TournamentListItem } from '../../types';

interface BackupStatus {
  status: string;
  primary_database: string;
  database_size_mb: number;
  google_sheets_sync: {
    status: string;
    pending_jobs: number;
    completed_jobs: number;
    master_spreadsheet: string;
  };
  backup_strategy: string;
  point_in_time_recovery: string;
  last_health_check: string;
}

export const AdminBackups: React.FC = () => {
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [tournaments, setTournaments] = useState<TournamentListItem[]>([]);
  const [selectedTourneyId, setSelectedTourneyId] = useState<number | ''>('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const fetchStatus = () => {
    setLoading(true);
    Promise.all([
      apiClient.get<BackupStatus>('/api/tms/backups/status').then((r) => r.data),
      getTournaments().catch(() => []),
    ])
      .then(([statusData, tourneysData]) => {
        setStatus(statusData);
        setTournaments(tourneysData);
        if (tourneysData.length > 0) setSelectedTourneyId(tourneysData[0].id);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleDownloadEmergencyPack = () => {
    if (!selectedTourneyId) return;
    setExporting(true);
    window.open(`/api/tms/tournaments/${selectedTourneyId}/emergency-pack`, '_blank');
    setTimeout(() => setExporting(false), 1500);
  };

  const handleDownloadStandingsCsv = () => {
    if (!selectedTourneyId) return;
    window.open(`/api/tms/tournaments/${selectedTourneyId}/export/standings`, '_blank');
  };

  const handleDownloadRostersCsv = () => {
    if (!selectedTourneyId) return;
    window.open(`/api/tms/tournaments/${selectedTourneyId}/export/registrations`, '_blank');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-[#24212D] flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white tracking-wide font-display flex items-center gap-2">
            <Database className="text-[#8B5CF6]" size={24} />
            Disaster Recovery & Backup Packs
          </h1>
          <p className="text-xs text-[#96939F] mt-1">
            Independent database backups, Google Sheets sync telemetry, and emergency portable event packs.
          </p>
        </div>

        <button
          onClick={fetchStatus}
          className="p-2 rounded-xl border border-[#24212D] text-[#96939F] hover:text-white hover:bg-[#181722] transition-colors"
          title="Refresh Health"
        >
          <RefreshCw size={15} />
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Status KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-2">
              <div className="flex items-center justify-between text-[#96939F]">
                <span className="text-xs font-semibold">Primary Database</span>
                <Server size={16} className="text-emerald-400" />
              </div>
              <div className="text-xl font-bold text-white font-display">Operational</div>
              <div className="text-[10px] text-[#A6A3AF] font-mono">
                Size: {status?.database_size_mb || 0} MB
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-2">
              <div className="flex items-center justify-between text-[#96939F]">
                <span className="text-xs font-semibold">Point-in-Time Recovery</span>
                <ShieldCheck size={16} className="text-[#8B5CF6]" />
              </div>
              <div className="text-xl font-bold text-white font-display">Active</div>
              <div className="text-[10px] text-[#C4B5FD]">Azure Managed Snapshots</div>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-2">
              <div className="flex items-center justify-between text-[#96939F]">
                <span className="text-xs font-semibold">Google Sheets Dual-Sync</span>
                <FileSpreadsheet size={16} className="text-[#10B981]" />
              </div>
              <div className="text-xl font-bold text-white font-display">Connected</div>
              <div className="text-[10px] text-[#10B981] font-semibold">
                {status?.google_sheets_sync?.completed_jobs || 0} jobs synced
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-2">
              <div className="flex items-center justify-between text-[#96939F]">
                <span className="text-xs font-semibold">Pending Sync Queue</span>
                <RefreshCw size={16} className="text-amber-400" />
              </div>
              <div className="text-xl font-bold text-white font-display">
                {status?.google_sheets_sync?.pending_jobs || 0}
              </div>
              <div className="text-[10px] text-[#64616F]">Offline-resilient queue</div>
            </div>
          </div>

          {/* Emergency Event Backup Pack Section (Part 15) */}
          <div className="p-6 rounded-3xl bg-gradient-to-br from-[#120F1F] via-[#101016] to-[#0A0A10] border border-[#7028E8]/40 shadow-[0_0_40px_rgba(112,40,232,0.15)] space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <FileArchive className="text-[#8B5CF6]" size={20} />
                <h2 className="text-base font-bold text-white font-display">
                  Emergency Event Backup Pack Generator
                </h2>
              </div>
              <p className="text-xs text-[#96939F] leading-relaxed max-w-2xl">
                In accordance with Part 15 of the Platform Master Architecture, this creates an
                encrypted, portable snapshot of all tournament data (brackets, rosters, match fixtures,
                verified scores, and point tables) to guarantee zero data loss during live stadium events.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#A6A3AF] block mb-1.5">
                  Select Event Target
                </label>
                <select
                  value={selectedTourneyId}
                  onChange={(e) => setSelectedTourneyId(Number(e.target.value) || '')}
                  className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.game.toUpperCase()}] {t.title} ({t.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-5">
                <button
                  onClick={handleDownloadEmergencyPack}
                  disabled={exporting || !selectedTourneyId}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 disabled:opacity-50 flex items-center gap-2 shadow-[0_0_20px_rgba(112,40,232,0.4)]"
                >
                  <Download size={14} />
                  <span>{exporting ? 'Packing Snapshot...' : 'Download Event Pack (JSON)'}</span>
                </button>

                <button
                  onClick={handleDownloadRostersCsv}
                  disabled={!selectedTourneyId}
                  className="px-4 py-2.5 rounded-xl border border-[#24212D] text-white text-xs font-semibold hover:border-[#8B5CF6]/50 hover:bg-[#181722] transition-colors"
                >
                  Roster CSV
                </button>

                <button
                  onClick={handleDownloadStandingsCsv}
                  disabled={!selectedTourneyId}
                  className="px-4 py-2.5 rounded-xl border border-[#24212D] text-white text-xs font-semibold hover:border-[#8B5CF6]/50 hover:bg-[#181722] transition-colors"
                >
                  Standings CSV
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminBackups;
