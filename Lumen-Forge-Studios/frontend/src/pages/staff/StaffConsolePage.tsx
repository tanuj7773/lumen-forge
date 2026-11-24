import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Swords,
  Trophy,
  Users,
  UserCheck,
  AlertCircle,
  RefreshCw,
  ArrowLeft,
  ChevronDown,
  Zap,
  Shield,
  QrCode,
  Download,
  Key,
  MessageSquare,
  Sliders,
  Send,
  Lock,
  Eye,
  Gavel,
  FileCheck,
} from 'lucide-react';
import apiClient from '../../api/client';
import {
  getCheckinConfig,
  updateCheckinConfig,
  scanCheckinToken,
  overrideCheckin,
  getTournamentAttendance,
  exportAttendanceCsv,
  listTournamentMatchRooms,
  createOrUpdateMatchRoom,
  publishMatchRoom,
  listTournamentDisputes,
  getDisputeDetails,
  addDisputeMessage,
  recordDisputeDecision,
} from '../../api/endpoints';

/* ─── Types ─── */
interface StaffTournament {
  id: number;
  title: string;
  game: string;
  status: string;
  slug?: string;
  registered_teams_count: number;
  max_teams: number;
}

interface RegistrationEntry {
  registration_id: number;
  slot_number?: number;
  status: string;
  payment_status: string;
  created_at: string;
  team: {
    id: number;
    name: string;
    tag?: string;
    captain_id: number;
  };
  roster: {
    id: number;
    player_name: string;
    in_game_id?: string;
    email?: string;
    is_captain: boolean;
    role?: string;
    verified?: boolean;
  }[];
}

type TabType = 'registrations' | 'checkin' | 'rooms' | 'disputes' | 'config';

/* ─── Status badge helper ─── */
const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, { color: string; icon: React.ReactNode }> = {
    pending: { color: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30', icon: <Clock size={11} /> },
    approved: { color: 'bg-green-500/10 text-green-400 border-green-500/30', icon: <CheckCircle2 size={11} /> },
    checked_in: { color: 'bg-[#7028E8]/20 text-[#C4B5FD] border-[#8B5CF6]/40', icon: <UserCheck size={11} /> },
    partially_checked_in: { color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30', icon: <Clock size={11} /> },
    late: { color: 'bg-amber-500/10 text-amber-400 border-amber-500/30', icon: <AlertCircle size={11} /> },
    rejected: { color: 'bg-red-500/10 text-red-400 border-red-500/30', icon: <XCircle size={11} /> },
    waitlisted: { color: 'bg-blue-500/10 text-blue-400 border-blue-500/30', icon: <Clock size={11} /> },
    published: { color: 'bg-purple-500/10 text-purple-400 border-purple-500/30', icon: <Key size={11} /> },
    open: { color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30', icon: <CheckCircle2 size={11} /> },
    live: { color: 'bg-red-500/20 text-red-400 border-red-500/50', icon: <Zap size={11} /> },
    submitted: { color: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30', icon: <Clock size={11} /> },
    under_review: { color: 'bg-blue-500/10 text-blue-400 border-blue-500/30', icon: <Clock size={11} /> },
    resolved: { color: 'bg-green-500/10 text-green-400 border-green-500/30', icon: <CheckCircle2 size={11} /> },
    escalated: { color: 'bg-orange-500/10 text-orange-400 border-orange-500/30', icon: <AlertCircle size={11} /> },
  };
  const cfg = map[status] ?? { color: 'bg-[#181722] text-[#96939F] border-[#24212D]', icon: null };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${cfg.color}`}>
      {cfg.icon}
      {status.replace('_', ' ')}
    </span>
  );
};

/* ─── Main Component ─── */
export const StaffConsolePage: React.FC = () => {
  const navigate = useNavigate();

  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [tournaments, setTournaments] = useState<StaffTournament[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('registrations');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  // Tab 1: Registrations
  const [registrations, setRegistrations] = useState<RegistrationEntry[]>([]);
  const [regLoading, setRegLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedReg, setExpandedReg] = useState<number | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  // Tab 2: Attendance & QR Scan
  const [scanToken, setScanToken] = useState('');
  const [scannerNotes, setScannerNotes] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [attendance, setAttendance] = useState<any | null>(null);
  const [attLoading, setAttLoading] = useState(false);
  const [overrideModal, setOverrideModal] = useState<{ regId: number; teamName: string } | null>(null);
  const [overrideStatus, setOverrideStatus] = useState('checked_in');
  const [overrideReason, setOverrideReason] = useState('');

  // Tab 3: Match Rooms
  const [matchRooms, setMatchRooms] = useState<any[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [editingRoom, setEditingRoom] = useState<any | null>(null);
  const [roomNumber, setRoomNumber] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [roomMap, setRoomMap] = useState('');
  const [roomRegion, setRoomRegion] = useState('');
  const [roomFormat, setRoomFormat] = useState('BO1');

  // Tab 4: Disputes
  const [disputes, setDisputes] = useState<any[]>([]);
  const [disputesLoading, setDisputesLoading] = useState(false);
  const [selectedDispute, setSelectedDispute] = useState<any | null>(null);
  const [disputeDetailLoading, setDisputeDetailLoading] = useState(false);
  const [disputeMsg, setDisputeMsg] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [rulingType, setRulingType] = useState('no_violation');
  const [rulingReason, setRulingReason] = useState('');
  const [rulingRule, setRulingRule] = useState('');
  const [rulingModalOpen, setRulingModalOpen] = useState(false);

  // Tab 5: Checkin Config
  const [checkinConfig, setCheckinConfig] = useState<any | null>(null);
  const [configSaving, setConfigSaving] = useState(false);

  const showToast = (msg: string, ok: boolean) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  /* ─── Auth check ─── */
  useEffect(() => {
    const raw = localStorage.getItem('lumen_user') || localStorage.getItem('lf_user');
    const token = localStorage.getItem('lumen_token') || localStorage.getItem('lf_token');
    if (!raw || !token) { navigate('/login'); return; }
    try {
      const u = JSON.parse(raw);
      const allowedRoles = ['super_admin', 'admin', 'owner', 'event_manager', 'event_staff', 'manager'];
      const hasAccess = u.roles
        ? u.roles.some((r: string) => allowedRoles.includes(r))
        : allowedRoles.includes(u.role);
      if (!hasAccess) { navigate('/'); return; }
      setUser(u);
    } catch { navigate('/login'); }
  }, [navigate]);

  /* ─── Load tournaments ─── */
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiClient.get('/api/tms/tournaments?limit=50')
      .then(r => setTournaments(r.data?.tournaments ?? r.data ?? []))
      .catch(() => setTournaments([]))
      .finally(() => setLoading(false));
  }, [user]);

  /* ─── Tab-specific Loaders ─── */
  const loadRegistrations = useCallback(() => {
    if (!selectedId) return;
    setRegLoading(true);
    apiClient.get(`/api/tms/tournaments/${selectedId}/registrations`)
      .then(r => setRegistrations(r.data ?? []))
      .catch(() => setRegistrations([]))
      .finally(() => setRegLoading(false));
  }, [selectedId]);

  const loadAttendance = useCallback(() => {
    if (!selectedId) return;
    setAttLoading(true);
    getTournamentAttendance(selectedId)
      .then(setAttendance)
      .catch(() => setAttendance(null))
      .finally(() => setAttLoading(false));
  }, [selectedId]);

  const loadMatchRooms = useCallback(() => {
    if (!selectedId) return;
    setRoomsLoading(true);
    listTournamentMatchRooms(selectedId)
      .then(res => setMatchRooms(res.match_rooms ?? []))
      .catch(() => setMatchRooms([]))
      .finally(() => setRoomsLoading(false));
  }, [selectedId]);

  const loadDisputes = useCallback(() => {
    if (!selectedId) return;
    setDisputesLoading(true);
    listTournamentDisputes(selectedId)
      .then(res => setDisputes(res.disputes ?? []))
      .catch(() => setDisputes([]))
      .finally(() => setDisputesLoading(false));
  }, [selectedId]);

  const loadConfig = useCallback(() => {
    if (!selectedId) return;
    getCheckinConfig(selectedId)
      .then(setCheckinConfig)
      .catch(() => setCheckinConfig(null));
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    if (activeTab === 'registrations') loadRegistrations();
    if (activeTab === 'checkin') loadAttendance();
    if (activeTab === 'rooms') loadMatchRooms();
    if (activeTab === 'disputes') loadDisputes();
    if (activeTab === 'config') loadConfig();
  }, [selectedId, activeTab, loadRegistrations, loadAttendance, loadMatchRooms, loadDisputes, loadConfig]);

  /* ─── Actions ─── */
  const handleStatusAction = async (regId: number, newStatus: string) => {
    setActionLoading(regId);
    try {
      await apiClient.put(`/api/tms/registrations/${regId}/status`, { status: newStatus });
      showToast(`Status updated to ${newStatus}`, true);
      loadRegistrations();
    } catch {
      showToast('Failed to update status', false);
    } finally {
      setActionLoading(null);
    }
  };

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanToken.trim()) return;
    setScanning(true);
    setScanResult(null);
    try {
      const res = await scanCheckinToken({ token: scanToken.trim(), scanner_notes: scannerNotes || undefined });
      setScanResult(res);
      showToast(res.message, true);
      setScanToken('');
      setScannerNotes('');
      loadAttendance();
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Failed to scan check-in token.';
      showToast(msg, false);
      setScanResult({ success: false, message: msg });
    } finally {
      setScanning(false);
    }
  };

  const handleOverrideSubmit = async () => {
    if (!overrideModal || !selectedId || !overrideReason.trim()) {
      showToast('Please provide an override reason.', false);
      return;
    }
    try {
      await overrideCheckin(selectedId, {
        registration_id: overrideModal.regId,
        new_status: overrideStatus,
        exception_type: 'manual_verification',
        reason: overrideReason,
      });
      showToast('Manual check-in override recorded.', true);
      setOverrideModal(null);
      setOverrideReason('');
      loadAttendance();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Override failed.', false);
    }
  };

  const handleDownloadCsv = async () => {
    if (!selectedId) return;
    try {
      const blob = await exportAttendanceCsv(selectedId);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `attendance_tournament_${selectedId}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast('Attendance CSV downloaded.', true);
    } catch {
      showToast('Failed to export CSV.', false);
    }
  };

  const handleSaveRoom = async () => {
    if (!editingRoom) return;
    try {
      await createOrUpdateMatchRoom(editingRoom.match_id, {
        room_number: roomNumber,
        room_password: roomPassword,
        map_name: roomMap,
        server_region: roomRegion,
        series_format: roomFormat,
      });
      showToast('Match room credentials updated.', true);
      setEditingRoom(null);
      loadMatchRooms();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to save room.', false);
    }
  };

  const handlePublishRoom = async (matchId: number) => {
    try {
      await publishMatchRoom(matchId);
      showToast('Lobby credentials published to teams!', true);
      loadMatchRooms();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to publish room.', false);
    }
  };

  const handleOpenDispute = async (dispId: number) => {
    setDisputeDetailLoading(true);
    try {
      const d = await getDisputeDetails(dispId);
      setSelectedDispute(d);
    } catch {
      showToast('Failed to load dispute details.', false);
    } finally {
      setDisputeDetailLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!selectedDispute || !disputeMsg.trim()) return;
    try {
      await addDisputeMessage(selectedDispute.id, {
        message: disputeMsg.trim(),
        is_internal: isInternalNote,
      });
      showToast(isInternalNote ? 'Internal staff note recorded.' : 'Message posted to dispute thread.', true);
      setDisputeMsg('');
      handleOpenDispute(selectedDispute.id);
    } catch {
      showToast('Failed to send message.', false);
    }
  };

  const handleRecordRuling = async () => {
    if (!selectedDispute || !rulingReason.trim()) {
      showToast('Please specify the ruling reasoning.', false);
      return;
    }
    try {
      await recordDisputeDecision(selectedDispute.id, {
        decision_type: rulingType,
        applicable_rule: rulingRule || undefined,
        reasoning: rulingReason,
        is_appealable: true,
      });
      showToast('Official ruling recorded and published.', true);
      setRulingModalOpen(false);
      setRulingReason('');
      handleOpenDispute(selectedDispute.id);
      loadDisputes();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to record ruling.', false);
    }
  };

  const handleSaveConfig = async () => {
    if (!selectedId || !checkinConfig) return;
    setConfigSaving(true);
    try {
      await updateCheckinConfig(selectedId, checkinConfig);
      showToast('Check-in configuration updated.', true);
    } catch {
      showToast('Failed to update config.', false);
    } finally {
      setConfigSaving(false);
    }
  };

  const selectedTourney = tournaments.find(t => t.id === selectedId);

  return (
    <div className="min-h-screen bg-[#08080D] text-[#F5F4F8] flex flex-col">
      {/* ─── Top Bar ─── */}
      <header className="sticky top-0 z-30 bg-[#0A0A10]/95 border-b border-[#24212D] backdrop-blur-md px-4 md:px-6 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#7028E8] flex items-center justify-center shadow-[0_0_15px_rgba(112,40,232,0.4)]">
            <Zap size={16} className="text-white" />
          </div>
          <div>
            <span className="text-sm font-extrabold text-white tracking-wider">STAFF CONSOLE</span>
            <span className="block text-[9px] text-[#8B5CF6] font-bold tracking-widest">LUMEN FORGE · EVENT OPERATIONS & DISPUTES</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#101016] border border-[#24212D]">
              <Shield size={12} className="text-[#8B5CF6]" />
              <span className="text-xs font-semibold text-white">{user.name}</span>
              <span className="text-[9px] text-[#8B5CF6] font-bold uppercase">{user.role}</span>
            </div>
          )}
          <button
            onClick={() => { localStorage.clear(); navigate('/login'); }}
            className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white hover:border-red-500/40 transition-colors"
            title="Log out"
          >
            <XCircle size={15} />
          </button>
        </div>
      </header>

      <div className="flex-1 p-4 md:p-6 max-w-7xl mx-auto w-full space-y-6">
        {/* ─── Tournament Picker ─── */}
        <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D]">
          <h2 className="text-xs font-bold uppercase tracking-widest text-[#8B5CF6] mb-3">Select Event</h2>
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-[#96939F]">
              <div className="w-4 h-4 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
              Loading events...
            </div>
          ) : (
            <div className="relative">
              <select
                value={selectedId ?? ''}
                onChange={e => {
                  setSelectedId(Number(e.target.value) || null);
                  setSearch('');
                  setStatusFilter('all');
                  setExpandedReg(null);
                  setSelectedDispute(null);
                }}
                className="w-full bg-[#0D0D14] border border-[#24212D] text-white text-sm rounded-xl px-4 py-3 appearance-none focus:outline-none focus:border-[#8B5CF6]/60 transition-colors cursor-pointer"
              >
                <option value="">— Choose a tournament —</option>
                {tournaments.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.game}) · {t.status.replace('_', ' ')} · {t.registered_teams_count}/{t.max_teams} teams
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-[#96939F] pointer-events-none" />
            </div>
          )}
        </div>

        {/* ─── Operation Tabs ─── */}
        {selectedTourney && (
          <div className="flex border-b border-[#24212D] gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setActiveTab('registrations')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-bold transition-all ${
                activeTab === 'registrations'
                  ? 'bg-[#181722] text-[#8B5CF6] border-t-2 border-[#7028E8]'
                  : 'text-[#96939F] hover:text-white'
              }`}
            >
              <Users size={14} />
              Rosters & Registrations
            </button>
            <button
              onClick={() => setActiveTab('checkin')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-bold transition-all ${
                activeTab === 'checkin'
                  ? 'bg-[#181722] text-[#8B5CF6] border-t-2 border-[#7028E8]'
                  : 'text-[#96939F] hover:text-white'
              }`}
            >
              <QrCode size={14} />
              QR Check-In & Attendance
            </button>
            <button
              onClick={() => setActiveTab('rooms')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-bold transition-all ${
                activeTab === 'rooms'
                  ? 'bg-[#181722] text-[#8B5CF6] border-t-2 border-[#7028E8]'
                  : 'text-[#96939F] hover:text-white'
              }`}
            >
              <Key size={14} />
              Match Rooms & Lobbies
            </button>
            <button
              onClick={() => setActiveTab('disputes')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-bold transition-all ${
                activeTab === 'disputes'
                  ? 'bg-[#181722] text-[#8B5CF6] border-t-2 border-[#7028E8]'
                  : 'text-[#96939F] hover:text-white'
              }`}
            >
              <Gavel size={14} />
              Disputes & Appeals
            </button>
            <button
              onClick={() => setActiveTab('config')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-bold transition-all ${
                activeTab === 'config'
                  ? 'bg-[#181722] text-[#8B5CF6] border-t-2 border-[#7028E8]'
                  : 'text-[#96939F] hover:text-white'
              }`}
            >
              <Sliders size={14} />
              Check-In Rules
            </button>
          </div>
        )}

        {/* ─── TAB 1: REGISTRATIONS ─── */}
        {selectedTourney && activeTab === 'registrations' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Total Registrations', value: registrations.length, icon: <Users size={16} className="text-[#8B5CF6]" /> },
                { label: 'Approved', value: registrations.filter(r => r.status === 'approved').length, icon: <CheckCircle2 size={16} className="text-green-400" /> },
                { label: 'Checked In', value: registrations.filter(r => r.status === 'checked_in').length, icon: <UserCheck size={16} className="text-[#C4B5FD]" /> },
                { label: 'Pending Review', value: registrations.filter(r => r.status === 'pending').length, icon: <Clock size={16} className="text-yellow-400" /> },
              ].map(stat => (
                <div key={stat.label} className="p-4 rounded-xl bg-[#101016] border border-[#24212D] flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#181722] flex items-center justify-center">{stat.icon}</div>
                  <div>
                    <div className="text-xs text-[#96939F]">{stat.label}</div>
                    <div className="text-xl font-black text-white">{stat.value}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden">
              <div className="p-4 border-b border-[#24212D] flex flex-wrap gap-3 items-center">
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6875]" />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search team, captain, UID, IGN..."
                    className="w-full bg-[#0D0D14] border border-[#24212D] text-white text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-[#8B5CF6]/60 transition-colors"
                  />
                </div>
                <div className="relative">
                  <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value)}
                    className="bg-[#0D0D14] border border-[#24212D] text-white text-xs rounded-xl px-3 py-2.5 appearance-none pr-8 focus:outline-none focus:border-[#8B5CF6]/60 cursor-pointer"
                  >
                    {['all', 'pending', 'approved', 'checked_in', 'rejected', 'waitlisted'].map(s => (
                      <option key={s} value={s}>{s === 'all' ? 'All Statuses' : s.replace('_', ' ')}</option>
                    ))}
                  </select>
                  <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#96939F] pointer-events-none" />
                </div>
                <button
                  onClick={loadRegistrations}
                  className="p-2.5 rounded-xl border border-[#24212D] text-[#96939F] hover:text-white"
                  title="Refresh"
                >
                  <RefreshCw size={14} className={regLoading ? 'animate-spin' : ''} />
                </button>
              </div>

              {regLoading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-xs text-[#96939F]">
                  <div className="w-5 h-5 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
                  Loading registrations...
                </div>
              ) : registrations.length === 0 ? (
                <div className="py-16 text-center text-xs text-[#6B6875]">No registrations found.</div>
              ) : (
                <div className="divide-y divide-[#1A1825]">
                  {registrations.map(reg => (
                    <div key={reg.registration_id} className="p-4 hover:bg-[#0D0D14]/60 transition-colors">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#181722] border border-[#24212D] flex items-center justify-center text-[11px] font-black text-[#8B5CF6]">
                          {reg.slot_number ?? '—'}
                        </div>
                        <div className="flex-1 min-w-[200px]">
                          <div className="text-sm font-bold text-white flex items-center gap-2">
                            {reg.team.name}
                            {reg.team.tag && <span className="text-[10px] text-[#8B5CF6] font-bold">[{reg.team.tag}]</span>}
                          </div>
                          <div className="text-[11px] text-[#96939F]">
                            Captain: {reg.roster.find(r => r.is_captain)?.player_name ?? 'N/A'}
                          </div>
                        </div>

                        <StatusBadge status={reg.status} />

                        {reg.status === 'pending' && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleStatusAction(reg.registration_id, 'approved')}
                              disabled={actionLoading === reg.registration_id}
                              className="px-3 py-1.5 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-[11px] font-bold hover:bg-green-500/20"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleStatusAction(reg.registration_id, 'rejected')}
                              disabled={actionLoading === reg.registration_id}
                              className="px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-[11px] font-bold hover:bg-red-500/20"
                            >
                              Reject
                            </button>
                          </div>
                        )}

                        <button
                          onClick={() => setExpandedReg(expandedReg === reg.registration_id ? null : reg.registration_id)}
                          className="px-3 py-1.5 rounded-lg bg-[#181722] border border-[#24212D] text-[#96939F] text-[11px] font-bold hover:text-white flex items-center gap-1"
                        >
                          <Swords size={11} />
                          Roster ({reg.roster?.length ?? 0})
                        </button>
                      </div>

                      {expandedReg === reg.registration_id && (
                        <div className="mt-4 ml-12 rounded-xl bg-[#0D0D14] border border-[#1D1B26] p-3 space-y-2">
                          {reg.roster.map(p => (
                            <div key={p.id} className="flex items-center justify-between text-xs py-1 border-b border-[#1D1B26] last:border-0">
                              <span className="font-semibold text-white">{p.player_name} {p.is_captain && '(C)'}</span>
                              <span className="font-mono text-[#C4B5FD] text-[11px]">UID: {p.in_game_id || '—'}</span>
                              <span className="text-[#96939F] uppercase text-[10px]">{p.role || 'Starter'}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── TAB 2: QR CHECK-IN & ATTENDANCE ─── */}
        {selectedTourney && activeTab === 'checkin' && (
          <div className="space-y-6">
            {/* Quick Scanner */}
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode size={18} className="text-[#8B5CF6]" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">Staff QR Check-In Scanner</h3>
                </div>
                <button
                  onClick={handleDownloadCsv}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181722] border border-[#24212D] text-xs font-semibold text-[#C4B5FD] hover:bg-[#7028E8]/20 transition-colors"
                >
                  <Download size={13} />
                  Export CSV
                </button>
              </div>

              <form onSubmit={handleScanSubmit} className="flex flex-wrap gap-3 items-center">
                <input
                  value={scanToken}
                  onChange={e => setScanToken(e.target.value)}
                  placeholder="Scan QR token or paste participant token hex..."
                  className="flex-1 min-w-[280px] bg-[#0D0D14] border border-[#24212D] text-white text-xs rounded-xl px-4 py-3 focus:outline-none focus:border-[#8B5CF6]"
                />
                <input
                  value={scannerNotes}
                  onChange={e => setScannerNotes(e.target.value)}
                  placeholder="Optional staff notes (e.g. LAN Table 4)..."
                  className="min-w-[200px] bg-[#0D0D14] border border-[#24212D] text-white text-xs rounded-xl px-4 py-3 focus:outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="submit"
                  disabled={scanning || !scanToken.trim()}
                  className="px-5 py-3 rounded-xl bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6] disabled:opacity-50 transition-colors flex items-center gap-2"
                >
                  {scanning ? <RefreshCw size={13} className="animate-spin" /> : <UserCheck size={13} />}
                  Process Check-In
                </button>
              </form>

              {scanResult && (
                <div className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
                  scanResult.success ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}>
                  <div>
                    <span className="font-bold">{scanResult.message}</span>
                    {scanResult.team_name && <div className="text-[11px] text-[#96939F] mt-1">Team: {scanResult.team_name} · Starters: {scanResult.starters_present}</div>}
                  </div>
                  {scanResult.is_late && <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[10px] font-bold">LATE ARRIVAL</span>}
                </div>
              )}
            </div>

            {/* Attendance Overview Cards */}
            {attendance && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-[#101016] border border-[#24212D]">
                  <div className="text-xs text-[#96939F]">Attendance Rate</div>
                  <div className="text-2xl font-black text-[#8B5CF6]">{attendance.attendance_rate_percent}%</div>
                </div>
                <div className="p-4 rounded-xl bg-[#101016] border border-[#24212D]">
                  <div className="text-xs text-[#96939F]">Checked In</div>
                  <div className="text-2xl font-black text-green-400">{attendance.counts.checked_in}</div>
                </div>
                <div className="p-4 rounded-xl bg-[#101016] border border-[#24212D]">
                  <div className="text-xs text-[#96939F]">Late / Partial</div>
                  <div className="text-2xl font-black text-amber-400">{attendance.counts.late + attendance.counts.partially_checked_in}</div>
                </div>
                <div className="p-4 rounded-xl bg-[#101016] border border-[#24212D]">
                  <div className="text-xs text-[#96939F]">Pending / Absent</div>
                  <div className="text-2xl font-black text-[#6B6875]">{attendance.counts.pending}</div>
                </div>
              </div>
            )}

            {/* Attendance Table */}
            <div className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden">
              <div className="p-4 border-b border-[#24212D] flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-white">Participant Attendance Roster</h4>
                <button onClick={loadAttendance} className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white">
                  <RefreshCw size={12} className={attLoading ? 'animate-spin' : ''} />
                </button>
              </div>

              {attLoading ? (
                <div className="py-12 text-center text-xs text-[#96939F]">Loading attendance...</div>
              ) : !attendance || attendance.teams.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#6B6875]">No attendance records available.</div>
              ) : (
                <div className="divide-y divide-[#1A1825]">
                  {attendance.teams.map((t: any) => (
                    <div key={t.registration_id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#0D0D14]/60">
                      <div>
                        <div className="text-sm font-bold text-white flex items-center gap-2">
                          {t.team_name} {t.team_tag && `[${t.team_tag}]`}
                          {t.is_late && <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[9px] font-bold">LATE</span>}
                        </div>
                        <div className="text-[11px] text-[#96939F]">
                          Method: {t.checkin_method || 'pending'} · Starters: {t.starters_present}
                          {t.checked_in_at && ` · Checked In: ${new Date(t.checked_in_at).toLocaleTimeString()}`}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <StatusBadge status={t.status} />
                        <button
                          onClick={() => setOverrideModal({ regId: t.registration_id, teamName: t.team_name })}
                          className="px-2.5 py-1 rounded-lg bg-[#181722] border border-[#24212D] text-[11px] font-semibold text-[#96939F] hover:text-white"
                        >
                          Manual Override
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Override Modal */}
            {overrideModal && (
              <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                <div className="bg-[#101016] border border-[#24212D] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white uppercase">Manual Override: {overrideModal.teamName}</h3>
                    <button onClick={() => setOverrideModal(null)} className="text-[#96939F] hover:text-white"><XCircle size={16} /></button>
                  </div>
                  <div>
                    <label className="text-xs text-[#96939F] block mb-1">New Status</label>
                    <select
                      value={overrideStatus}
                      onChange={e => setOverrideStatus(e.target.value)}
                      className="w-full bg-[#0D0D14] border border-[#24212D] text-white text-xs rounded-xl p-3"
                    >
                      <option value="checked_in">Checked In (Verified)</option>
                      <option value="late">Late Arrival</option>
                      <option value="excused">Excused</option>
                      <option value="rejected">Rejected</option>
                      <option value="withdrawn">Withdrawn</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[#96939F] block mb-1">Reason for Exception (Audit Trail)</label>
                    <textarea
                      value={overrideReason}
                      onChange={e => setOverrideReason(e.target.value)}
                      placeholder="e.g. Hardware issue resolved, verified physically by referee..."
                      rows={3}
                      className="w-full bg-[#0D0D14] border border-[#24212D] text-white text-xs rounded-xl p-3"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button onClick={() => setOverrideModal(null)} className="px-4 py-2 rounded-xl text-xs text-[#96939F]">Cancel</button>
                    <button onClick={handleOverrideSubmit} className="px-4 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6]">
                      Commit Override
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 3: MATCH ROOMS & LOBBIES ─── */}
        {selectedTourney && activeTab === 'rooms' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Match Lobby & Room Operations</h3>
                <p className="text-xs text-[#96939F]">Configure custom room IDs and passwords for BGMI, Free Fire MAX, and VALORANT servers.</p>
              </div>
              <button onClick={loadMatchRooms} className="p-2 rounded-xl border border-[#24212D] text-[#96939F] hover:text-white">
                <RefreshCw size={13} className={roomsLoading ? 'animate-spin' : ''} />
              </button>
            </div>

            {roomsLoading ? (
              <div className="py-12 text-center text-xs text-[#96939F]">Loading match rooms...</div>
            ) : matchRooms.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#6B6875]">No matches scheduled yet for this tournament.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {matchRooms.map(room => (
                  <div key={room.id} className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-[#8B5CF6]">Match #{room.match_id}</span>
                      <StatusBadge status={room.status} />
                    </div>

                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between text-[#96939F]">
                        <span>Game:</span>
                        <span className="font-semibold text-white uppercase">{room.game}</span>
                      </div>
                      <div className="flex justify-between text-[#96939F]">
                        <span>Room ID:</span>
                        <span className="font-mono text-white font-bold">{room.room_number || 'Not Set'}</span>
                      </div>
                      <div className="flex justify-between text-[#96939F]">
                        <span>Password:</span>
                        <span className="font-mono text-white font-bold">{room.room_password || 'Not Set'}</span>
                      </div>
                      <div className="flex justify-between text-[#96939F]">
                        <span>Map / Server:</span>
                        <span className="text-white">{room.map_name || room.server_region || 'TBD'}</span>
                      </div>
                      <div className="flex justify-between text-[#96939F]">
                        <span>Series Format:</span>
                        <span className="text-white">{room.series_format || 'BO1'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-[#1D1B26]">
                      <button
                        onClick={() => {
                          setEditingRoom(room);
                          setRoomNumber(room.room_number || '');
                          setRoomPassword(room.room_password || '');
                          setRoomMap(room.map_name || '');
                          setRoomRegion(room.server_region || '');
                          setRoomFormat(room.series_format || 'BO1');
                        }}
                        className="flex-1 py-2 rounded-xl bg-[#181722] border border-[#24212D] text-xs font-bold text-white hover:border-[#8B5CF6]/50"
                      >
                        Edit Credentials
                      </button>
                      <button
                        onClick={() => handlePublishRoom(room.match_id)}
                        disabled={room.status === 'published' || !room.room_number}
                        className="flex-1 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6] disabled:opacity-40"
                      >
                        {room.status === 'published' ? 'Published' : 'Publish to Teams'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Edit Room Modal */}
            {editingRoom && (
              <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                <div className="bg-[#101016] border border-[#24212D] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white uppercase">Configure Match #{editingRoom.match_id} Lobby</h3>
                    <button onClick={() => setEditingRoom(null)} className="text-[#96939F] hover:text-white"><XCircle size={16} /></button>
                  </div>
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="text-[#96939F] block mb-1">Room ID / Lobby Code</label>
                      <input
                        value={roomNumber}
                        onChange={e => setRoomNumber(e.target.value)}
                        placeholder="e.g. 8493021"
                        className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                      />
                    </div>
                    <div>
                      <label className="text-[#96939F] block mb-1">Room Password</label>
                      <input
                        value={roomPassword}
                        onChange={e => setRoomPassword(e.target.value)}
                        placeholder="e.g. lumen2026"
                        className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                      />
                    </div>
                    <div>
                      <label className="text-[#96939F] block mb-1">Map Name</label>
                      <input
                        value={roomMap}
                        onChange={e => setRoomMap(e.target.value)}
                        placeholder="e.g. Erangel, Bermuda, Ascent"
                        className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                      />
                    </div>
                    <div>
                      <label className="text-[#96939F] block mb-1">Series Format</label>
                      <select
                        value={roomFormat}
                        onChange={e => setRoomFormat(e.target.value)}
                        className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                      >
                        <option value="BO1">Best of 1 (BO1)</option>
                        <option value="BO3">Best of 3 (BO3)</option>
                        <option value="BO5">Best of 5 (BO5)</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button onClick={() => setEditingRoom(null)} className="px-4 py-2 rounded-xl text-xs text-[#96939F]">Cancel</button>
                    <button onClick={handleSaveRoom} className="px-4 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6]">
                      Save Credentials
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 4: DISPUTES & APPEALS ─── */}
        {selectedTourney && activeTab === 'disputes' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Dispute & Appeal Resolution Desk</h3>
                <p className="text-xs text-[#96939F]">Investigate participant protests, review evidence screenshots, and issue official rulings.</p>
              </div>
              <button onClick={loadDisputes} className="p-2 rounded-xl border border-[#24212D] text-[#96939F] hover:text-white">
                <RefreshCw size={13} className={disputesLoading ? 'animate-spin' : ''} />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Dispute List */}
              <div className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden lg:col-span-1">
                <div className="p-3 border-b border-[#24212D] text-xs font-bold text-white uppercase">Cases</div>
                {disputesLoading ? (
                  <div className="p-6 text-center text-xs text-[#96939F]">Loading cases...</div>
                ) : disputes.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#6B6875]">No disputes registered.</div>
                ) : (
                  <div className="divide-y divide-[#1D1B26]">
                    {disputes.map(d => (
                      <button
                        key={d.id}
                        onClick={() => handleOpenDispute(d.id)}
                        className={`w-full text-left p-3 hover:bg-[#0D0D14] transition-colors flex flex-col gap-1 ${
                          selectedDispute?.id === d.id ? 'bg-[#181722] border-l-2 border-[#7028E8]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono text-[#8B5CF6] font-bold">{d.dispute_ref}</span>
                          <StatusBadge status={d.status} />
                        </div>
                        <div className="text-xs font-bold text-white truncate">{d.title}</div>
                        <div className="text-[10px] text-[#96939F]">Team: {d.team_name} · Cat: {d.category}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Dispute Detail Panel */}
              <div className="rounded-2xl bg-[#101016] border border-[#24212D] p-5 lg:col-span-2 space-y-4">
                {disputeDetailLoading ? (
                  <div className="py-20 text-center text-xs text-[#96939F]">Loading case thread...</div>
                ) : !selectedDispute ? (
                  <div className="py-20 text-center text-xs text-[#6B6875]">Select a dispute case to view investigation details.</div>
                ) : (
                  <>
                    <div className="flex items-center justify-between pb-3 border-b border-[#1D1B26]">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-[#8B5CF6]">{selectedDispute.dispute_ref}</span>
                          <StatusBadge status={selectedDispute.status} />
                        </div>
                        <h4 className="text-sm font-bold text-white mt-1">{selectedDispute.title}</h4>
                      </div>
                      <button
                        onClick={() => setRulingModalOpen(true)}
                        className="px-3 py-1.5 rounded-xl bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6] flex items-center gap-1.5"
                      >
                        <Gavel size={13} />
                        Issue Ruling
                      </button>
                    </div>

                    <div className="text-xs text-[#C4B5FD] bg-[#0D0D14] p-3 rounded-xl border border-[#1D1B26]">
                      <span className="font-bold text-white">Claim: </span>
                      {selectedDispute.description}
                    </div>

                    {/* Evidence Files */}
                    {selectedDispute.evidence?.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-[11px] font-bold uppercase text-[#96939F]">Evidence Files</span>
                        <div className="flex flex-wrap gap-2">
                          {selectedDispute.evidence.map((ev: any) => (
                            <a
                              key={ev.id}
                              href={ev.file_url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181722] border border-[#24212D] text-xs text-white hover:border-[#8B5CF6]"
                            >
                              <Eye size={12} className="text-[#8B5CF6]" />
                              {ev.file_name || 'Evidence Attachment'}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Official Decision (if resolved) */}
                    {selectedDispute.decision && (
                      <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-xs space-y-1">
                        <div className="font-bold text-green-400 uppercase">Official Ruling: {selectedDispute.decision.decision_type}</div>
                        <div className="text-white">{selectedDispute.decision.reasoning}</div>
                        {selectedDispute.decision.applicable_rule && (
                          <div className="text-[10px] text-[#96939F]">Rule Cited: {selectedDispute.decision.applicable_rule}</div>
                        )}
                      </div>
                    )}

                    {/* Thread Messages */}
                    <div className="space-y-2 max-h-60 overflow-y-auto p-2 bg-[#0D0D14] rounded-xl border border-[#1D1B26]">
                      {selectedDispute.messages?.map((m: any) => (
                        <div
                          key={m.id}
                          className={`p-2.5 rounded-lg text-xs ${
                            m.is_internal ? 'bg-amber-500/10 border border-amber-500/30 text-amber-200' : 'bg-[#181722] text-white'
                          }`}
                        >
                          <div className="flex justify-between text-[10px] text-[#96939F] mb-1">
                            <span>{m.is_internal ? '🔒 Staff Internal Note' : 'Public Message'}</span>
                            <span>{new Date(m.created_at).toLocaleTimeString()}</span>
                          </div>
                          <div>{m.message}</div>
                        </div>
                      ))}
                    </div>

                    {/* Post Message */}
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={disputeMsg}
                          onChange={e => setDisputeMsg(e.target.value)}
                          placeholder="Type response or internal referee note..."
                          className="flex-1 bg-[#0D0D14] border border-[#24212D] text-white text-xs rounded-xl px-4 py-2.5"
                        />
                        <button
                          onClick={handleSendMessage}
                          disabled={!disputeMsg.trim()}
                          className="p-2.5 rounded-xl bg-[#7028E8] text-white hover:bg-[#8B5CF6] disabled:opacity-40"
                        >
                          <Send size={14} />
                        </button>
                      </div>
                      <label className="flex items-center gap-1.5 text-xs text-[#96939F] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isInternalNote}
                          onChange={e => setIsInternalNote(e.target.checked)}
                          className="rounded bg-[#0D0D14] border-[#24212D]"
                        />
                        Internal Note (Hidden from participants)
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Ruling Modal */}
            {rulingModalOpen && (
              <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                <div className="bg-[#101016] border border-[#24212D] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white uppercase">Issue Official Dispute Ruling</h3>
                    <button onClick={() => setRulingModalOpen(false)} className="text-[#96939F] hover:text-white"><XCircle size={16} /></button>
                  </div>
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="text-[#96939F] block mb-1">Ruling Decision</label>
                      <select
                        value={rulingType}
                        onChange={e => setRulingType(e.target.value)}
                        className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                      >
                        <option value="no_violation">No Violation (Upheld Result)</option>
                        <option value="result_correction">Result / Score Correction</option>
                        <option value="match_replay">Match Replay Ordered</option>
                        <option value="warning">Official Warning</option>
                        <option value="penalty">Points / Financial Penalty</option>
                        <option value="disqualification">Disqualification</option>
                        <option value="rejected">Dispute Rejected / Frivolous</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[#96939F] block mb-1">Rulebook Citation</label>
                      <input
                        value={rulingRule}
                        onChange={e => setRulingRule(e.target.value)}
                        placeholder="e.g. Rule 4.2.1 Unauthorized Substitute"
                        className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                      />
                    </div>
                    <div>
                      <label className="text-[#96939F] block mb-1">Official Reasoning</label>
                      <textarea
                        value={rulingReason}
                        onChange={e => setRulingReason(e.target.value)}
                        placeholder="Detailed explanation of referee determination..."
                        rows={3}
                        className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button onClick={() => setRulingModalOpen(false)} className="px-4 py-2 rounded-xl text-xs text-[#96939F]">Cancel</button>
                    <button onClick={handleRecordRuling} className="px-4 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6]">
                      Publish Official Ruling
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 5: CHECK-IN CONFIG ─── */}
        {selectedTourney && activeTab === 'config' && (
          <div className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] space-y-5 max-w-2xl">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Tournament Check-In Configuration</h3>
              <p className="text-xs text-[#96939F]">Set tournament-specific rules for QR scan windows, starter thresholds, and late policies.</p>
            </div>

            {checkinConfig && (
              <div className="space-y-4 text-xs">
                <label className="flex items-center gap-2 text-white font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checkinConfig.is_enabled}
                    onChange={e => setCheckinConfig({ ...checkinConfig, is_enabled: e.target.checked })}
                    className="rounded bg-[#0D0D14]"
                  />
                  Enable Attendance Check-In for this Tournament
                </label>

                <div>
                  <label className="text-[#96939F] block mb-1">Check-In Scope</label>
                  <select
                    value={checkinConfig.checkin_type}
                    onChange={e => setCheckinConfig({ ...checkinConfig, checkin_type: e.target.value })}
                    className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                  >
                    <option value="team">Team Level (Captain Scans for Squad)</option>
                    <option value="player">Individual Player Level</option>
                    <option value="both">Both (Team + Player Verification)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[#96939F] block mb-1">Min Starters Required</label>
                    <input
                      type="number"
                      value={checkinConfig.min_starters_required}
                      onChange={e => setCheckinConfig({ ...checkinConfig, min_starters_required: Number(e.target.value) })}
                      className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                    />
                  </div>
                  <div>
                    <label className="text-[#96939F] block mb-1">Grace Period (Minutes)</label>
                    <input
                      type="number"
                      value={checkinConfig.grace_period_minutes}
                      onChange={e => setCheckinConfig({ ...checkinConfig, grace_period_minutes: Number(e.target.value) })}
                      className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[#96939F] block mb-1">Late Policy</label>
                  <select
                    value={checkinConfig.late_policy}
                    onChange={e => setCheckinConfig({ ...checkinConfig, late_policy: e.target.value })}
                    className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                  >
                    <option value="allow_with_flag">Allow Arrival with Late Flag</option>
                    <option value="reject">Strictly Reject Late Check-Ins</option>
                    <option value="manual_approval">Require Manual Referee Approval</option>
                  </select>
                </div>

                <div>
                  <label className="text-[#96939F] block mb-1">Venue / Arena Instructions</label>
                  <input
                    value={checkinConfig.venue_name || ''}
                    onChange={e => setCheckinConfig({ ...checkinConfig, venue_name: e.target.value })}
                    placeholder="e.g. Lumen Arena Hall A, Main LAN Stage"
                    className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                  />
                </div>

                <button
                  onClick={handleSaveConfig}
                  disabled={configSaving}
                  className="px-5 py-3 rounded-xl bg-[#7028E8] text-white font-bold hover:bg-[#8B5CF6] disabled:opacity-50"
                >
                  {configSaving ? 'Saving...' : 'Save Check-In Rules'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ─── Toast ─── */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl border text-sm font-semibold flex items-center gap-2 shadow-lg ${
          toast.ok ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {toast.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
          {toast.msg}
        </div>
      )}
    </div>
  );
};

export default StaffConsolePage;
