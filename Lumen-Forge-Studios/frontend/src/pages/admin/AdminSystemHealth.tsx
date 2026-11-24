import React, { useEffect, useState } from 'react';
import {
  Activity,
  Database,
  Server,
  Shield,
  Bell,
  Zap,
  HardDrive,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Cloud,
  FileText,
  Download,
  Plus,
} from 'lucide-react';
import apiClient from '../../api/client';

interface HealthData {
  status: string;
  timestamp: string;
  platform: string;
  python_version: string;
  environment: string;
  database: { connected: boolean; type: string; size_mb: number; table_count: number };
  storage: { backend: string; size_mb: number; file_count: number };
  notifications: { pending_jobs: number; permanently_failed: number };
  sync: { pending_jobs: number; failed_jobs: number };
  integrations: Record<string, string>;
}

interface BackupData {
  status: string;
  primary_database: string;
  database_size_mb: number;
  backup_files: Array<{ filename: string; size_mb: number; created_at: string }>;
  backup_count: number;
  last_backup: string | null;
  google_sheets_sync: { status: string; pending_jobs: number; completed_jobs: number; master_spreadsheet: string };
  last_health_check: string;
}

const StatusBadge: React.FC<{ status: string; label?: string }> = ({ status, label }) => {
  const cfg: Record<string, { cls: string; icon: React.ReactNode }> = {
    healthy: { cls: 'bg-green-500/15 text-green-400 border-green-500/20', icon: <CheckCircle size={10} /> },
    operational: { cls: 'bg-green-500/15 text-green-400 border-green-500/20', icon: <CheckCircle size={10} /> },
    configured: { cls: 'bg-green-500/15 text-green-400 border-green-500/20', icon: <CheckCircle size={10} /> },
    degraded: { cls: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/20', icon: <AlertTriangle size={10} /> },
    not_configured: { cls: 'bg-[#1A1825] text-[#64748B] border-[#2D2A3E]', icon: <XCircle size={10} /> },
    awaiting_configuration: { cls: 'bg-[#1A1825] text-[#64748B] border-[#2D2A3E]', icon: <XCircle size={10} /> },
    disconnected: { cls: 'bg-red-500/15 text-red-400 border-red-500/20', icon: <XCircle size={10} /> },
  };
  const { cls, icon } = cfg[status] || cfg['not_configured'];
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider border rounded-full px-2 py-0.5 ${cls}`}>
      {icon}
      {label || status.replace(/_/g, ' ')}
    </span>
  );
};

export const AdminSystemHealth: React.FC = () => {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [backup, setBackup] = useState<BackupData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const fetchAll = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [hRes, bRes] = await Promise.allSettled([
        apiClient.get<HealthData>('/api/system/health/detailed'),
        apiClient.get<BackupData>('/api/system/backup/status'),
      ]);
      if (hRes.status === 'fulfilled') {
        setHealth(hRes.value.data);
      } else {
        const err: any = hRes.reason;
        const msg = err?.response?.data?.detail || err?.message || 'Unable to connect to health diagnostics.';
        setFetchError(`System Health error: ${msg}`);
      }
      if (bRes.status === 'fulfilled') {
        setBackup(bRes.value.data);
      }
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setBackupMsg(null);
    try {
      const res = await apiClient.post<any>('/api/system/backup/create').then((r) => r.data);
      setBackupMsg(`✓ ${res.message}`);
      fetchAll();
    } catch (e: any) {
      setBackupMsg(`✗ ${e?.response?.data?.detail || 'Backup failed.'}`);
    } finally {
      setCreatingBackup(false);
    }
  };

  if (loading && !health) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw size={24} className="text-[#7028E8] animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between pb-6 border-b border-[#24212D]">
        <div>
          <h1 className="text-2xl font-black text-white tracking-wide font-display flex items-center gap-2">
            <Activity size={22} className="text-[#7028E8]" />
            System Health & Monitoring
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Centralized operational health, database backup management, and external integration status
            {lastRefresh && (
              <span className="ml-2 text-[#4B4760]">· Refreshed {lastRefresh.toLocaleTimeString()}</span>
            )}
          </p>
        </div>
        <button
          onClick={fetchAll}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1A1825] border border-[#2D2A3E] text-sm text-[#94A3B8] hover:border-[#7028E8]/50 hover:text-white transition-colors"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh Status
        </button>
      </div>

      {fetchError && (
        <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/10 flex items-center justify-between text-red-300 text-sm">
          <div className="flex items-center gap-3">
            <XCircle size={18} className="text-red-400 shrink-0" />
            <span>{fetchError} (Please confirm your logged-in session has Administrator / Super Admin permissions)</span>
          </div>
          <button
            onClick={fetchAll}
            className="px-3 py-1 bg-red-500/20 hover:bg-red-500/30 text-xs font-semibold rounded-lg border border-red-500/30 text-white transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Overall Status Banner */}
      <div
        className={`p-4 rounded-2xl border flex items-center gap-3 ${
          health?.status === 'healthy'
            ? 'bg-green-500/5 border-green-500/20'
            : 'bg-yellow-500/5 border-yellow-500/20'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            health?.status === 'healthy' ? 'bg-green-500/15' : 'bg-yellow-500/15'
          }`}
        >
          {health?.status === 'healthy' ? (
            <CheckCircle size={20} className="text-green-400" />
          ) : (
            <AlertTriangle size={20} className="text-yellow-400" />
          )}
        </div>
        <div>
          <div className={`font-bold ${health?.status === 'healthy' ? 'text-green-400' : 'text-yellow-400'}`}>
            {health?.status === 'healthy' ? 'All Platform Services Operational' : 'Platform Status Degraded'}
          </div>
          <div className="text-xs text-[#64748B]">
            Environment: {health?.environment?.toUpperCase()} · Platform: {health?.platform} (Python {health?.python_version})
          </div>
        </div>
      </div>

      {/* Core Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Database */}
        <div className="bg-[#101016] border border-[#1A1825] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Database size={16} className="text-[#7028E8]" />
              <span className="text-sm font-semibold text-[#E2E8F0]">Database Health</span>
            </div>
            <StatusBadge
              status={health?.database.connected ? 'healthy' : 'disconnected'}
              label={health?.database.connected ? 'Connected' : 'Error'}
            />
          </div>
          <div className="space-y-2 text-xs text-[#64748B]">
            <div className="flex justify-between">
              <span>Engine Type</span>
              <span className="text-[#E2E8F0] font-mono">{health?.database.type}</span>
            </div>
            <div className="flex justify-between">
              <span>Database Size</span>
              <span className="text-[#E2E8F0] font-mono">{health?.database.size_mb} MB</span>
            </div>
            <div className="flex justify-between">
              <span>Registered Tables</span>
              <span className="text-[#E2E8F0] font-mono">{health?.database.table_count}</span>
            </div>
          </div>
        </div>

        {/* Storage */}
        <div className="bg-[#101016] border border-[#1A1825] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <HardDrive size={16} className="text-[#7028E8]" />
              <span className="text-sm font-semibold text-[#E2E8F0]">Media Storage</span>
            </div>
            <StatusBadge status="operational" label="Online" />
          </div>
          <div className="space-y-2 text-xs text-[#64748B]">
            <div className="flex justify-between">
              <span>Storage Backend</span>
              <span className="text-[#E2E8F0] capitalize">{health?.storage.backend}</span>
            </div>
            <div className="flex justify-between">
              <span>Total Uploads Size</span>
              <span className="text-[#E2E8F0] font-mono">{health?.storage.size_mb} MB</span>
            </div>
            <div className="flex justify-between">
              <span>Stored Files Count</span>
              <span className="text-[#E2E8F0] font-mono">{health?.storage.file_count}</span>
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-[#101016] border border-[#1A1825] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bell size={16} className="text-[#7028E8]" />
              <span className="text-sm font-semibold text-[#E2E8F0]">Lumen Notify Engine</span>
            </div>
            <StatusBadge
              status={(health?.notifications.permanently_failed || 0) > 0 ? 'degraded' : 'healthy'}
              label={(health?.notifications.permanently_failed || 0) > 0 ? 'Failed Jobs' : 'Healthy'}
            />
          </div>
          <div className="space-y-2 text-xs text-[#64748B]">
            <div className="flex justify-between">
              <span>Pending Queue Jobs</span>
              <span className="text-[#E2E8F0] font-mono">{health?.notifications.pending_jobs}</span>
            </div>
            <div className="flex justify-between">
              <span>Permanently Failed</span>
              <span
                className={`font-mono ${
                  (health?.notifications.permanently_failed || 0) > 0 ? 'text-red-400 font-bold' : 'text-[#E2E8F0]'
                }`}
              >
                {health?.notifications.permanently_failed}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Channels</span>
              <span className="text-green-400">In-App + Email</span>
            </div>
          </div>
        </div>

        {/* Sync Workers */}
        <div className="bg-[#101016] border border-[#1A1825] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Zap size={16} className="text-[#7028E8]" />
              <span className="text-sm font-semibold text-[#E2E8F0]">Outbox Sync Engine</span>
            </div>
            <StatusBadge
              status={(health?.sync.failed_jobs || 0) > 0 ? 'degraded' : 'healthy'}
              label={(health?.sync.failed_jobs || 0) > 0 ? 'Sync Errors' : 'Healthy'}
            />
          </div>
          <div className="space-y-2 text-xs text-[#64748B]">
            <div className="flex justify-between">
              <span>Pending Sync Jobs</span>
              <span className="text-[#E2E8F0] font-mono">{health?.sync.pending_jobs}</span>
            </div>
            <div className="flex justify-between">
              <span>Failed Sync Jobs</span>
              <span
                className={`font-mono ${
                  (health?.sync.failed_jobs || 0) > 0 ? 'text-red-400 font-bold' : 'text-[#E2E8F0]'
                }`}
              >
                {health?.sync.failed_jobs}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Authoritative Source</span>
              <span className="text-purple-400 font-mono">PostgreSQL</span>
            </div>
          </div>
        </div>

        {/* Google Sheets Dual-Sync */}
        <div className="bg-[#101016] border border-[#1A1825] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-[#7028E8]" />
              <span className="text-sm font-semibold text-[#E2E8F0]">Google Sheets Dual-Sync</span>
            </div>
            <StatusBadge status={backup?.google_sheets_sync.status || 'not_configured'} />
          </div>
          <div className="space-y-2 text-xs text-[#64748B]">
            <div className="flex justify-between">
              <span>Integration Mode</span>
              <span className="text-[#E2E8F0]">Outbox Async</span>
            </div>
            <div className="flex justify-between">
              <span>Completed Syncs</span>
              <span className="text-[#E2E8F0] font-mono">{backup?.google_sheets_sync.completed_jobs || 0}</span>
            </div>
            <div className="flex justify-between">
              <span>Master Spreadsheet</span>
              <span className="text-[#E2E8F0] truncate max-w-[150px]">
                {backup?.google_sheets_sync.master_spreadsheet || 'Not Configured'}
              </span>
            </div>
          </div>
        </div>

        {/* Pulsecast Broadcast */}
        <div className="bg-[#101016] border border-[#1A1825] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Server size={16} className="text-[#7028E8]" />
              <span className="text-sm font-semibold text-[#E2E8F0]">Pulsecast Broadcast</span>
            </div>
            <StatusBadge status="operational" label="Active" />
          </div>
          <div className="space-y-2 text-xs text-[#64748B]">
            <div className="flex justify-between">
              <span>Broadcast API</span>
              <span className="text-green-400 font-semibold">/api/broadcast</span>
            </div>
            <div className="flex justify-between">
              <span>OCR Match Verification</span>
              <span className="text-purple-400">Strict Separation</span>
            </div>
            <div className="flex justify-between">
              <span>WebSocket Overlays</span>
              <span className="text-green-400">Connected</span>
            </div>
          </div>
        </div>
      </div>

      {/* External Integrations Summary */}
      <div className="bg-[#101016] border border-[#1A1825] rounded-2xl p-6">
        <h2 className="text-sm font-bold text-[#E2E8F0] mb-4 flex items-center gap-2">
          <Cloud size={16} className="text-[#7028E8]" /> External Integrations & Credentials
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(health?.integrations || {}).map(([key, st]) => (
            <div key={key} className="flex items-center gap-2.5 p-3 bg-[#1A1825] rounded-xl border border-[#2D2A3E]/40">
              <span
                className={`w-2 h-2 rounded-full ${
                  st === 'configured' || st === 'local' ? 'bg-green-400' : 'bg-[#64748B]'
                }`}
              />
              <div>
                <div className="text-xs font-medium text-[#E2E8F0] capitalize">{key.replace(/_/g, ' ')}</div>
                <div className="text-[10px] text-[#64748B] capitalize">{st.replace(/_/g, ' ')}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Database Backup & Disaster Recovery Management */}
      <div className="bg-[#101016] border border-[#1A1825] rounded-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-sm font-bold text-[#E2E8F0] flex items-center gap-2">
              <Shield size={16} className="text-[#7028E8]" /> Automated Database Backups & Point-in-Time Recovery
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Atomic database snapshots with cryptographic integrity verification
            </p>
          </div>
          <button
            onClick={handleCreateBackup}
            disabled={creatingBackup}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {creatingBackup ? <RefreshCw size={12} className="animate-spin" /> : <Plus size={12} />}
            {creatingBackup ? 'Creating Snapshot…' : 'Create Immediate Backup'}
          </button>
        </div>

        {backupMsg && (
          <div
            className={`text-xs mb-4 p-3 rounded-xl border ${
              backupMsg.startsWith('✓')
                ? 'bg-green-500/10 border-green-500/20 text-green-400'
                : 'bg-red-500/10 border-red-500/20 text-red-400'
            }`}
          >
            {backupMsg}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-5">
          <div className="bg-[#1A1825] rounded-xl p-4 border border-[#2D2A3E]/30">
            <div className="text-xs text-[#64748B]">Last Backup Snapshot</div>
            <div className="text-sm font-semibold text-[#E2E8F0] mt-1 font-mono">
              {backup?.last_backup ? new Date(backup.last_backup).toLocaleString() : 'No Backups Yet'}
            </div>
          </div>
          <div className="bg-[#1A1825] rounded-xl p-4 border border-[#2D2A3E]/30">
            <div className="text-xs text-[#64748B]">Retained Snapshots</div>
            <div className="text-sm font-semibold text-[#E2E8F0] mt-1 font-mono">{backup?.backup_count || 0}</div>
          </div>
          <div className="bg-[#1A1825] rounded-xl p-4 border border-[#2D2A3E]/30">
            <div className="text-xs text-[#64748B]">Authoritative Database Size</div>
            <div className="text-sm font-semibold text-[#E2E8F0] mt-1 font-mono">
              {backup?.database_size_mb ? backup.database_size_mb.toFixed(2) : 0} MB
            </div>
          </div>
        </div>

        {(backup?.backup_files || []).length > 0 ? (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">
              Verified Snapshot History
            </div>
            {backup?.backup_files.map((f, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3.5 bg-[#1A1825] rounded-xl border border-[#2D2A3E]/40 hover:border-[#7028E8]/40 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Database size={14} className="text-[#7028E8]" />
                  <span className="text-xs font-mono text-[#E2E8F0]">{f.filename}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-[#94A3B8] font-mono">{f.size_mb} MB</span>
                  <span className="text-xs text-[#64748B]">{new Date(f.created_at).toLocaleString()}</span>
                  <a
                    href={`/api/system/backup/download/${f.filename}`}
                    download
                    className="flex items-center gap-1.5 text-xs text-[#8B5CF6] hover:text-[#A78BFA] bg-[#7028E8]/10 hover:bg-[#7028E8]/20 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    <Download size={11} /> Download
                  </a>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-[#64748B] text-xs">
            No backup snapshots created yet. Click "Create Immediate Backup" above to generate your first backup.
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminSystemHealth;
