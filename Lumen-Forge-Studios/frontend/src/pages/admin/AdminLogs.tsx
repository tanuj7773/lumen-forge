import React, { useEffect, useState } from 'react';
import {
  Activity,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FileText,
  Send,
  CloudSync,
  ChevronDown,
  Terminal,
  Clock,
} from 'lucide-react';
import apiClient from '../../api/client';

interface LogItem {
  id: string;
  timestamp: string | null;
  category: 'sync' | 'notify' | 'audit';
  level: 'info' | 'warn' | 'error';
  event: string;
  details: string;
  error?: string | null;
  payload?: any;
  status: string;
}

interface LogResponse {
  total_logs: number;
  health: string;
  stats: {
    total_syncs: number;
    failed_syncs: number;
    total_notifications: number;
  };
  logs: LogItem[];
}

export const AdminLogs: React.FC = () => {
  const [data, setData] = useState<LogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedLog, setSelectedLog] = useState<LogItem | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const fetchLogs = () => {
    setLoading(true);
    apiClient
      .get(`/api/tms/logs?category=${category}&limit=100`)
      .then((res) => setData(res.data))
      .catch((err) => console.error('Failed to load logs', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLogs();
  }, [category]);

  const handleTriggerSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await apiClient.post('/api/tms/logs/sync-trigger');
      setSyncMessage(res.data?.message || 'Sync triggered successfully!');
      fetchLogs();
    } catch (err: any) {
      setSyncMessage(err?.response?.data?.detail || 'Sync trigger failed.');
    } finally {
      setSyncing(false);
    }
  };

  const filteredLogs = (data?.logs || []).filter((log) => {
    const q = search.toLowerCase();
    return (
      log.event.toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q) ||
      log.category.toLowerCase().includes(q)
    );
  });

  const getLevelBadge = (level: string) => {
    switch (level) {
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-red-500/10 text-red-400 border border-red-500/30">
            <XCircle size={10} /> Error
          </span>
        );
      case 'warn':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-yellow-500/10 text-yellow-400 border border-yellow-500/30">
            <AlertTriangle size={10} /> Warning
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-green-500/10 text-green-400 border border-green-500/30">
            <CheckCircle2 size={10} /> Info
          </span>
        );
    }
  };

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'sync':
        return <CloudSync size={14} className="text-[#00F0FF]" />;
      case 'notify':
        return <Send size={14} className="text-[#8B5CF6]" />;
      default:
        return <Activity size={14} className="text-white" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#24212D]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B5CF6] px-2 py-0.5 rounded bg-[#7028E8]/10 border border-[#8B5CF6]/20">
              DevOps & Operations
            </span>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                data?.health === 'operational'
                  ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                  : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
              }`}
            >
              System: {data?.health || 'Operational'}
            </span>
          </div>
          <h1 className="text-2xl font-black text-white font-display tracking-tight">
            Audit &amp; Operational Logs
          </h1>
          <p className="text-xs text-[#96939F] mt-1">
            Real-time telemetry for Google Sheets dual-sync, Lumen Notify outbox, and administrative event auditing.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleTriggerSync}
            disabled={syncing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold hover:opacity-90 transition-opacity shadow-[0_0_15px_rgba(112,40,232,0.3)] disabled:opacity-50"
          >
            <CloudSync size={14} className={syncing ? 'animate-spin' : ''} />
            <span>{syncing ? 'Processing Queue...' : 'Force Sync Runner'}</span>
          </button>
          <button
            onClick={fetchLogs}
            className="p-2.5 rounded-xl border border-[#24212D] text-[#96939F] hover:text-white hover:bg-[#181722] transition-colors"
            title="Refresh Logs"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {syncMessage && (
        <div className="p-3 rounded-xl bg-[#7028E8]/10 border border-[#8B5CF6]/30 text-xs text-[#C4B5FD] flex items-center justify-between">
          <span>{syncMessage}</span>
          <button onClick={() => setSyncMessage(null)} className="text-[#96939F] hover:text-white">✕</button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[#96939F] font-semibold">Total Sync Jobs</span>
            <CloudSync size={16} className="text-[#00F0FF]" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {data?.stats.total_syncs ?? 0}
          </div>
          <span className="text-[10px] text-[#6B6875] block mt-1">Google Sheets secondary copies</span>
        </div>

        <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[#96939F] font-semibold">Notifications Dispatched</span>
            <Send size={16} className="text-[#8B5CF6]" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {data?.stats.total_notifications ?? 0}
          </div>
          <span className="text-[10px] text-[#6B6875] block mt-1">Squad &amp; captain notifications</span>
        </div>

        <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[#96939F] font-semibold">Failed Sync Jobs</span>
            <AlertTriangle size={16} className={data?.stats.failed_syncs ? 'text-red-400' : 'text-green-400'} />
          </div>
          <div className={`text-2xl font-black font-mono ${data?.stats.failed_syncs ? 'text-red-400' : 'text-green-400'}`}>
            {data?.stats.failed_syncs ?? 0}
          </div>
          <span className="text-[10px] text-[#6B6875] block mt-1">Retry queue status: healthy</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-2xl bg-[#101016] border border-[#24212D]">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B6875]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, details, or payload..."
            className="w-full pl-9 pr-4 py-2 bg-[#0A0A10] border border-[#24212D] rounded-xl text-xs text-white placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/50"
          />
        </div>

        <div className="flex items-center gap-2">
          {['all', 'sync', 'notify'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors ${
                category === cat
                  ? 'bg-[#7028E8] text-white shadow-[0_0_10px_rgba(112,40,232,0.3)]'
                  : 'bg-[#181722] text-[#96939F] hover:text-white border border-[#24212D]'
              }`}
            >
              {cat === 'all' ? 'All Channels' : cat.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Logs Table */}
      <div className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[#96939F]">
            <div className="w-8 h-8 border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            Loading operational logs...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-12 text-center text-[#96939F]">
            <Terminal size={32} className="mx-auto mb-2 text-[#6B6875]" />
            <p className="text-sm font-semibold text-white">No logs found</p>
            <p className="text-xs text-[#6B6875] mt-1">Try clearing your search query or selecting a different channel.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#1D1B26]">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                onClick={() => setSelectedLog(selectedLog?.id === log.id ? null : log)}
                className="p-4 hover:bg-[#181722]/50 transition-colors cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-[#0D0D14] border border-[#24212D] mt-0.5">
                    {getCategoryIcon(log.category)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-xs font-bold text-white tracking-wide">{log.event}</span>
                      {getLevelBadge(log.level)}
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#181722] text-[#96939F] border border-[#24212D] uppercase font-mono">
                        {log.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#96939F]">{log.details}</p>
                    {log.error && (
                      <p className="text-xs text-red-400 mt-1 font-mono bg-red-500/10 p-1.5 rounded-lg border border-red-500/20">
                        Error: {log.error}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-[11px] font-mono text-[#6B6875] block">
                      {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : 'Recent'}
                    </span>
                    <span className="text-[10px] text-[#4E4B59] block">
                      {log.timestamp ? new Date(log.timestamp).toLocaleDateString() : ''}
                    </span>
                  </div>
                  <ChevronDown
                    size={14}
                    className={`text-[#6B6875] transition-transform ${
                      selectedLog?.id === log.id ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payload Modal / Inspector */}
      {selectedLog && (
        <div className="p-5 rounded-2xl bg-[#0D0D14] border border-[#24212D] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal size={14} className="text-[#8B5CF6]" />
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                Raw Event Payload &amp; Telemetry ({selectedLog.id})
              </span>
            </div>
            <button
              onClick={() => setSelectedLog(null)}
              className="text-xs text-[#96939F] hover:text-white"
            >
              Close
            </button>
          </div>
          <pre className="p-4 rounded-xl bg-[#08080D] border border-[#1D1B26] font-mono text-xs text-[#00F0FF] overflow-x-auto max-h-60 leading-relaxed">
            {JSON.stringify(selectedLog.payload || { status: selectedLog.status, details: selectedLog.details }, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

export default AdminLogs;
