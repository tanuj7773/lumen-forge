import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Trophy, Megaphone, Plus, Award, CheckCircle2, Clock, Calendar,
  ArrowLeft, Shield, Users, BarChart3, Settings, Save, AlertCircle,
  ExternalLink, UserPlus, RefreshCw, Check, X
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getOrganization,
  getOrganizations,
  updateOrganization,
  getOrganizationMembers,
  addOrganizationMember,
  getOrganizationStats,
  getTournaments,
  getTournamentRegistrations,
  updateRegistrationStatus,
  getTournamentMatches,
  createMatch,
} from '../../api/endpoints';
import type {
  Organization,
  TournamentListItem,
  RegistrationDetail,
  Match,
  OrganizationMember
} from '../../types';
import { MatchScoreModal } from '../tournaments/MatchScoreModal';
import { AnnouncementModal } from '../tournaments/AnnouncementModal';

// ─── Status Badge ─────────────────────────────────────────────────────────────

const REG_STATUS_COLORS: Record<string, string> = {
  pending: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  approved: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  rejected: 'text-red-400 bg-red-500/10 border-red-500/20',
  checked_in: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
  waitlisted: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
};

function StatusBadge({ status }: { status: string }) {
  const cls = REG_STATUS_COLORS[status] ?? 'text-[#64607A] bg-[#1A1825] border-[#2A2740]';
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

type TabId = 'overview' | 'tournaments' | 'registrations' | 'matches' | 'representatives' | 'reports' | 'settings';

export function OrgConsolePage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated, loading: authLoading, isAdmin, hasRole } = useAuth();

  const [org, setOrg] = useState<Organization | null>(null);
  const [allOrgs, setAllOrgs] = useState<Organization[]>([]);
  const [tournaments, setTournaments] = useState<TournamentListItem[]>([]);
  const [selectedTournament, setSelectedTournament] = useState<TournamentListItem | null>(null);
  const [registrations, setRegistrations] = useState<RegistrationDetail[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [stats, setStats] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [regsLoading, setRegsLoading] = useState(false);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [membersLoading, setMembersLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  // Settings Edit State
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editBannerUrl, setEditBannerUrl] = useState('');
  const [editPrimaryColor, setEditPrimaryColor] = useState('#7028E8');
  const [editVerified, setEditVerified] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Add Member State
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('event_staff');
  const [addingMember, setAddingMember] = useState(false);

  // Modals
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [scoreModalMatchId, setScoreModalMatchId] = useState<number | null>(null);
  const [newMatchModalOpen, setNewMatchModalOpen] = useState(false);
  const [newMatchData, setNewMatchData] = useState({
    match_number: 1,
    map_name: 'Erangel',
    custom_room_id: '',
    custom_room_password: '',
  });

  const [accessDenied, setAccessDenied] = useState(false);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  const effectiveUser = user || (() => {
    const stored = localStorage.getItem('lf_user') || localStorage.getItem('lumen_user');
    if (stored) {
      try { return JSON.parse(stored); } catch { return null; }
    }
    return null;
  })();
  const effectiveToken = localStorage.getItem('lf_token') || localStorage.getItem('lumen_token');
  const isAuthed = isAuthenticated || (!!effectiveUser && !!effectiveToken);

  const isPlatformOwner =
    isAdmin ||
    effectiveUser?.role === 'super_admin' ||
    effectiveUser?.role === 'owner' ||
    effectiveUser?.role === 'admin' ||
    hasRole('owner');

  const fetchOrg = useCallback(async () => {
    if (!orgSlug) return;
    try {
      setLoading(true);
      setAccessDenied(false);
      const [orgData, tourneysData] = await Promise.all([
        getOrganization(orgSlug),
        getTournaments({ org_id: undefined }),
      ]);
      setOrg(orgData);
      setEditName(orgData.name || '');
      setEditDescription(orgData.description || '');
      setEditLogoUrl(orgData.logo_url || '');
      setEditBannerUrl(orgData.banner_url || '');
      setEditPrimaryColor(orgData.primary_color || '#7028E8');
      setEditVerified(Boolean(orgData.verified));

      const orgTourneys = tourneysData.filter((t) => t.org_slug === orgSlug || t.org_id === orgData.id);
      setTournaments(orgTourneys);
      if (orgTourneys.length > 0 && !selectedTournament) {
        setSelectedTournament(orgTourneys[0]);
      }

      // Check access permission if not platform owner
      if (!isPlatformOwner && effectiveUser && orgData.owner_id !== effectiveUser.id) {
        try {
          const mems = await getOrganizationMembers(orgData.id);
          const isMember = mems.some((m) => m.user_id === effectiveUser.id);
          if (!isMember) {
            setAccessDenied(true);
          }
        } catch {
          setAccessDenied(true);
        }
      }
    } catch {
      navigate('/tournaments');
    } finally {
      setLoading(false);
    }
  }, [orgSlug, navigate, isPlatformOwner, effectiveUser, selectedTournament]);

  useEffect(() => {
    if (isAuthed) {
      fetchOrg();
      if (isPlatformOwner) {
        getOrganizations().then(setAllOrgs).catch(() => {});
      }
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAuthed, authLoading, fetchOrg, isPlatformOwner]);

  // Load members when tab switches to representatives
  useEffect(() => {
    if (activeTab === 'representatives' && org) {
      setMembersLoading(true);
      getOrganizationMembers(org.id)
        .then(setMembers)
        .catch(() => setMembers([]))
        .finally(() => setMembersLoading(false));
    }
  }, [activeTab, org]);

  // Load stats when tab switches to reports
  useEffect(() => {
    if (activeTab === 'reports' && org) {
      setStatsLoading(true);
      getOrganizationStats(org.id)
        .then(setStats)
        .catch(() => setStats(null))
        .finally(() => setStatsLoading(false));
    }
  }, [activeTab, org]);

  const fetchMatches = useCallback(async () => {
    if (!selectedTournament) return;
    setMatchesLoading(true);
    try {
      const data = await getTournamentMatches(selectedTournament.id);
      setMatches(data);
    } catch {
      setMatches([]);
    } finally {
      setMatchesLoading(false);
    }
  }, [selectedTournament]);

  useEffect(() => {
    if (selectedTournament) {
      setRegsLoading(true);
      getTournamentRegistrations(selectedTournament.id)
        .then(setRegistrations)
        .catch(() => setRegistrations([]))
        .finally(() => setRegsLoading(false));

      fetchMatches();
    }
  }, [selectedTournament, fetchMatches]);

  async function handleCreateMatch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTournament) return;
    try {
      await createMatch(selectedTournament.id, newMatchData);
      setNewMatchModalOpen(false);
      setNewMatchData((prev) => ({ ...prev, match_number: prev.match_number + 1 }));
      showToast('Match fixture scheduled!');
      fetchMatches();
    } catch {
      showToast('Failed to schedule match', false);
    }
  }

  async function handleStatusChange(regId: number, status: string) {
    setActionLoading(regId);
    try {
      await updateRegistrationStatus(regId, { status });
      setRegistrations((prev) =>
        prev.map((r) => (r.registration_id === regId ? { ...r, status: status as any } : r))
      );
      showToast(`Registration ${status}`);
    } catch {
      showToast('Failed to update status', false);
    } finally {
      setActionLoading(null);
    }
  }

  async function handleSaveOrgSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!org) return;
    try {
      setSavingSettings(true);
      const updated = await updateOrganization(org.id, {
        name: editName.trim(),
        description: editDescription.trim(),
        logo_url: editLogoUrl.trim(),
        banner_url: editBannerUrl.trim(),
        primary_color: editPrimaryColor,
        verified: isPlatformOwner ? editVerified : undefined,
      });
      setOrg(updated);
      showToast('Organization settings updated successfully!');
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to update organization', false);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!org || !newMemberEmail.trim()) return;
    try {
      setAddingMember(true);
      await addOrganizationMember(org.id, {
        email: newMemberEmail.trim(),
        role: newMemberRole,
      });
      setNewMemberEmail('');
      showToast('Representative added successfully!');
      // Refresh list
      const mems = await getOrganizationMembers(org.id);
      setMembers(mems);
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to add representative', false);
    } finally {
      setAddingMember(false);
    }
  }

  // ── Auth guard ──────────────────────────────────────────────────────────────

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthed && !effectiveUser) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center p-4">
        <div className="text-center max-w-sm w-full bg-[#101016] border border-[#24212D] rounded-2xl p-8">
          <div className="w-12 h-12 rounded-full bg-[#7028E8]/10 border border-[#8B5CF6]/30 flex items-center justify-center text-[#8B5CF6] mx-auto mb-4">
            <Shield size={24} />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Organizer Console</h2>
          <p className="text-xs text-[#96939F] mb-6 leading-relaxed">Sign in with an authorized organizer or studio administrative account to access this workspace.</p>
          <Link to="/login" className="inline-block px-6 py-2.5 rounded-full bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold hover:opacity-90 transition-opacity">
            Sign In to Account
          </Link>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#101016] border border-red-500/30 rounded-2xl p-8 text-center shadow-[0_0_50px_rgba(239,68,68,0.15)]">
          <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto mb-4">
            <Shield size={24} />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Access Restricted</h2>
          <p className="text-xs text-[#96939F] leading-relaxed mb-6">
            You do not have organizer permissions for <strong className="text-white">{org?.name || 'this organization'}</strong>. Only authorized organization representatives and Platform Owners may access this operations console.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/tournaments"
              className="px-5 py-2.5 rounded-xl bg-[#181722] border border-[#2A2740] text-xs font-semibold text-white hover:border-[#7028E8] transition-colors"
            >
              Browse Tournaments
            </Link>
            <Link
              to="/admin/organizations"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-xs font-bold text-white hover:opacity-90 transition-opacity"
            >
              Owner Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!org) return null;

  const tabs: { id: TabId; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: Trophy },
    { id: 'tournaments', label: `Tournaments (${tournaments.length})`, icon: Calendar },
    { id: 'registrations', label: 'Registrations & Rosters', icon: Users },
    { id: 'matches', label: 'Matches & Fixtures', icon: Award },
    { id: 'representatives', label: 'Staff & Reps', icon: UserPlus },
    { id: 'reports', label: 'Reports & Stats', icon: BarChart3 },
    { id: 'settings', label: 'Org Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#08080D] pt-20 pb-16">
      {/* Background */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.015]"
        style={{
          backgroundImage: 'linear-gradient(#7028E8 1px, transparent 1px), linear-gradient(90deg, #7028E8 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Toast */}
      {toast && (
        <div className={`fixed top-6 right-6 z-50 px-4 py-3 rounded-xl text-sm font-medium shadow-xl border ${
          toast.ok
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
            : 'bg-red-500/10 border-red-500/20 text-red-400'
        }`}>
          {toast.msg}
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 relative">
        {/* Top bar: Owner return link & context switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-[#1E1B2E]">
          {isPlatformOwner ? (
            <Link
              to="/admin/organizations"
              className="inline-flex items-center gap-2 text-xs font-bold text-[#8B5CF6] hover:text-[#C4B5FD] transition-colors"
            >
              <ArrowLeft size={14} />
              <span>← Return to Owner Control Centre</span>
            </Link>
          ) : (
            <Link
              to="/tournaments"
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#96939F] hover:text-white"
            >
              <ArrowLeft size={14} />
              <span>Back to Tournaments</span>
            </Link>
          )}

          {isPlatformOwner && allOrgs.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#64616F] font-semibold uppercase tracking-wider">
                Switch Organization:
              </span>
              <select
                value={orgSlug}
                onChange={(e) => navigate(`/org/${e.target.value}/console`)}
                className="bg-[#101016] border border-[#2A2740] rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-[#7028E8]"
              >
                {allOrgs.map((o) => (
                  <option key={o.id} value={o.slug}>
                    {o.name} {o.verified ? '✓' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Org Header */}
        <div className="mb-8 p-6 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {org.logo_url ? (
                <img src={org.logo_url} alt={org.name} className="w-16 h-16 rounded-2xl object-cover border border-[#2A2740]" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-[#1A1825] border border-[#2A2740] flex items-center justify-center text-2xl font-bold text-[#8B5CF6]">
                  {org.name[0]}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[10px] text-[#64607A] uppercase tracking-widest font-semibold">
                    Organizer Operations Console
                  </span>
                  {org.verified ? (
                    <span className="inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-widest bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                      Verified Partner ✓
                    </span>
                  ) : (
                    <span className="inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-widest bg-[#1A1825] border border-[#2A2740] text-[#64616F]">
                      Unverified
                    </span>
                  )}
                </div>
                <h1 className="text-2xl font-black text-white font-['Syne']">{org.name}</h1>
                {org.description && <p className="text-xs text-[#64607A] mt-0.5 max-w-xl">{org.description}</p>}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {selectedTournament && (
                <button
                  onClick={() => setAnnouncementModalOpen(true)}
                  className="px-4 py-2 rounded-xl border border-[#2A2740] text-white text-xs font-semibold hover:border-[#8B5CF6]/50 hover:bg-[#181722] transition-colors flex items-center gap-1.5"
                >
                  <Megaphone size={13} className="text-[#8B5CF6]" />
                  <span>Broadcast Alert</span>
                </button>
              )}
              <Link
                to="/tournaments"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity shadow-[0_0_15px_rgba(112,40,232,0.3)]"
              >
                + New Event
              </Link>
            </div>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Assigned Tournaments', value: tournaments.length, icon: Calendar },
            { label: 'Live Events', value: tournaments.filter((t) => t.status === 'live').length, icon: Clock },
            { label: 'Open Regs', value: tournaments.filter((t) => t.status === 'registration_open').length, icon: Users },
            { label: 'Total Prize Pool', value: `₹${tournaments.reduce((acc, t) => acc + (t.prize_pool || 0), 0).toLocaleString('en-IN')}`, icon: Trophy },
          ].map((s) => (
            <div key={s.label} className="bg-[#101016] border border-[#1E1B2E] rounded-xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#181722] border border-[#2A2740] flex items-center justify-center text-[#8B5CF6] shrink-0">
                <s.icon size={18} />
              </div>
              <div>
                <div className="text-xl font-black text-white font-['Syne']">{s.value}</div>
                <div className="text-[10px] text-[#64607A] uppercase tracking-wider">{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-[#101016] border border-[#1E1B2E] rounded-xl mb-6 w-fit overflow-x-auto scrollbar-none">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap ${
                activeTab === tab.id ? 'bg-[#7028E8] text-white' : 'text-[#64607A] hover:text-white'
              }`}
            >
              <tab.icon size={13} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* ── 1. Overview ── */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Recent Organization Activity</h3>
            {tournaments.length === 0 ? (
              <div className="text-center py-16 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
                <div className="text-3xl mb-3">🏆</div>
                <p className="text-sm text-white mb-1 font-semibold">No tournaments assigned to this organization</p>
                <p className="text-xs text-[#64607A]">Create the first tournament from the tournaments page.</p>
              </div>
            ) : (
              tournaments.slice(0, 5).map((t) => (
                <div key={t.id} className="flex items-center gap-4 p-4 bg-[#101016] border border-[#1E1B2E] rounded-xl hover:border-[#7028E8]/20 transition-colors">
                  <div className="flex-1 min-w-0">
                    <Link to={`/tournaments/${t.slug}`} className="text-sm font-semibold text-white hover:text-[#8B5CF6] transition-colors">
                      {t.title}
                    </Link>
                    <p className="text-xs text-[#64607A] mt-0.5">
                      {t.game.toUpperCase()} · {t.format} · {t.registered_teams_count ?? 0}/{t.max_teams} squads
                    </p>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
              ))
            )}
          </div>
        )}

        {/* ── 2. Tournaments ── */}
        {activeTab === 'tournaments' && (
          <div className="space-y-3">
            {tournaments.length === 0 ? (
              <div className="text-center py-16 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
                <p className="text-sm text-white mb-1 font-semibold">No tournaments found for this organization</p>
              </div>
            ) : (
              tournaments.map((t) => (
                <div key={t.id} className="flex items-center gap-4 p-5 bg-[#101016] border border-[#1E1B2E] rounded-xl">
                  <div className="flex-1 min-w-0">
                    <Link to={`/tournaments/${t.slug}`} className="text-sm font-bold text-white hover:text-[#8B5CF6] transition-colors font-['Syne']">
                      {t.title}
                    </Link>
                    <p className="text-xs text-[#64607A] mt-0.5">{t.game.toUpperCase()} · ₹{t.prize_pool.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-[#64607A]">
                      <span className="text-white font-semibold">{t.registered_teams_count ?? 0}</span>/{t.max_teams} squads
                    </span>
                    <StatusBadge status={t.status} />
                    <button
                      onClick={() => { setSelectedTournament(t); setActiveTab('registrations'); }}
                      className="px-3 py-1.5 rounded-lg border border-[#24212D] text-xs text-[#8B5CF6] hover:text-white hover:bg-[#181722] transition-colors"
                    >
                      Manage Rosters →
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ── 3. Registrations ── */}
        {activeTab === 'registrations' && (
          <div>
            <div className="mb-5">
              <label className="text-[11px] font-semibold uppercase tracking-widest text-[#64607A] block mb-2">
                Active Tournament Context
              </label>
              <select
                value={selectedTournament?.id ?? ''}
                onChange={(e) => {
                  const t = tournaments.find((t) => t.id === Number(e.target.value));
                  setSelectedTournament(t ?? null);
                }}
                className="bg-[#101016] border border-[#2A2740] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7028E8] min-w-64"
              >
                <option value="">— Select Tournament —</option>
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            </div>

            {!selectedTournament ? (
              <div className="text-center py-16 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
                <p className="text-sm text-[#64607A]">Select a tournament above to inspect registered squads and player rosters.</p>
              </div>
            ) : regsLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-6 h-6 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : registrations.length === 0 ? (
              <div className="text-center py-16 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
                <div className="text-3xl mb-3">📋</div>
                <p className="text-sm text-white mb-1 font-semibold">No team registrations yet</p>
                <p className="text-xs text-[#64607A]">Teams registering through the public portal will appear here.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {registrations.map((reg) => (
                  <div key={reg.registration_id} className="bg-[#101016] border border-[#1E1B2E] rounded-2xl overflow-hidden">
                    <div className="flex items-center gap-4 p-4 border-b border-[#1A1825]">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-sm font-bold text-white">{reg.team.name}</span>
                          {reg.team.tag && <span className="font-mono text-xs text-[#8B5CF6]">[{reg.team.tag}]</span>}
                          {reg.slot_number && (
                            <span className="text-[10px] text-[#64607A]">Slot #{reg.slot_number}</span>
                          )}
                        </div>
                        <span className="text-xs text-[#64607A]">{reg.roster.length} players rostered</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <StatusBadge status={reg.status} />

                        {actionLoading === reg.registration_id ? (
                          <div className="w-4 h-4 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <div className="flex items-center gap-1">
                            {reg.status !== 'approved' && reg.status !== 'checked_in' && (
                              <button
                                onClick={() => handleStatusChange(reg.registration_id, 'approved')}
                                className="px-3 py-1 rounded-lg text-[10px] font-semibold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20"
                              >
                                Approve
                              </button>
                            )}
                            {reg.status === 'approved' && (
                              <button
                                onClick={() => handleStatusChange(reg.registration_id, 'checked_in')}
                                className="px-3 py-1 rounded-lg text-[10px] font-semibold bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/20"
                              >
                                Check In
                              </button>
                            )}
                            {reg.status !== 'rejected' && (
                              <button
                                onClick={() => handleStatusChange(reg.registration_id, 'rejected')}
                                className="px-3 py-1 rounded-lg text-[10px] font-semibold bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20"
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {reg.roster.map((player) => (
                          <div key={player.id} className="flex items-center gap-2 p-2 bg-[#1A1825] rounded-xl border border-[#24212D]">
                            {player.is_captain && <span className="text-xs">👑</span>}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white truncate">{player.player_name}</p>
                              <p className="text-[10px] text-[#64607A] font-mono truncate">{player.in_game_id}</p>
                            </div>
                            {player.role === 'substitute' && (
                              <span className="text-[9px] text-[#64607A] ml-auto">SUB</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── 4. Matches ── */}
        {activeTab === 'matches' && (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-widest text-[#64607A] block mb-2">
                  Select Tournament
                </label>
                <select
                  value={selectedTournament?.id ?? ''}
                  onChange={(e) => {
                    const t = tournaments.find((t) => t.id === Number(e.target.value));
                    setSelectedTournament(t ?? null);
                  }}
                  className="bg-[#101016] border border-[#2A2740] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7028E8] min-w-64"
                >
                  <option value="">— Choose a tournament —</option>
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </div>

              {selectedTournament && (
                <button
                  onClick={() => setNewMatchModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 shadow-[0_0_15px_rgba(112,40,232,0.4)]"
                >
                  <Plus size={15} />
                  <span>Schedule Fixture</span>
                </button>
              )}
            </div>

            {!selectedTournament ? (
              <div className="text-center py-16 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
                <p className="text-sm text-[#64607A]">Select a tournament to manage its match fixtures and scorekeeping.</p>
              </div>
            ) : matchesLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-6 h-6 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : matches.length === 0 ? (
              <div className="text-center py-16 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
                <div className="text-3xl mb-3">🎮</div>
                <p className="text-sm text-white mb-1 font-semibold">No matches scheduled yet</p>
                <p className="text-xs text-[#64607A] mb-4">Create match fixtures and assign custom room IDs.</p>
                <button
                  onClick={() => setNewMatchModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-semibold"
                >
                  Schedule Match #1
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {matches.map((m) => (
                  <div key={m.id} className="p-5 bg-[#101016] border border-[#1E1B2E] rounded-2xl hover:border-[#7028E8]/30 transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-['Syne'] font-black text-sm text-white">Match #{m.match_number}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#1A1825] border border-[#2A2740] text-[#8B5CF6]">
                            {m.map_name || 'Erangel'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                            m.status === 'completed'
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                          }`}>
                            {m.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-[#64607A]">
                          {m.custom_room_id && <span>Room ID: <span className="font-mono text-[#CBD5E1]">{m.custom_room_id}</span></span>}
                          <span>·</span>
                          <span>{m.scores?.length || 0} teams scored</span>
                        </div>
                      </div>

                      <button
                        onClick={() => setScoreModalMatchId(m.id)}
                        className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white flex items-center gap-1.5"
                      >
                        <Trophy size={13} />
                        <span>{m.status === 'completed' ? 'Edit Scores' : 'Enter Scores'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── 5. Representatives & Staff ── */}
        {activeTab === 'representatives' && (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-[#101016] border border-[#1E1B2E] space-y-4">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Add Organization Representative
              </h3>
              <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="email"
                  value={newMemberEmail}
                  onChange={(e) => setNewMemberEmail(e.target.value)}
                  placeholder="Registered User Email"
                  className="px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-xs text-white placeholder-[#6B6875] focus:outline-none focus:border-[#7028E8]"
                  required
                />
                <select
                  value={newMemberRole}
                  onChange={(e) => setNewMemberRole(e.target.value)}
                  className="px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-xs text-white focus:outline-none focus:border-[#7028E8]"
                >
                  <option value="manager">Manager (Full Ops Control)</option>
                  <option value="event_manager">Event Manager (Tournament Ops)</option>
                  <option value="event_staff">Event Staff (Rosters & Check-in)</option>
                  <option value="broadcast_operator">Broadcast Operator (Pulsecast HUD)</option>
                  <option value="graphic_designer">Graphic Designer (Assets)</option>
                </select>
                <button
                  type="submit"
                  disabled={addingMember}
                  className="px-5 py-2.5 rounded-xl bg-[#7028E8] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#8B5CF6] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <UserPlus size={14} />
                  <span>{addingMember ? 'Adding...' : 'Add Representative'}</span>
                </button>
              </form>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Active Representatives ({members.length})
              </h3>
              {membersLoading ? (
                <div className="py-12 text-center text-xs text-[#8B5CF6]">
                  <div className="w-5 h-5 mx-auto border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin mb-2" />
                  Loading members...
                </div>
              ) : members.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#64616F] bg-[#101016] rounded-2xl border border-[#1E1B2E]">
                  No representatives assigned yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {members.map((m) => (
                    <div key={m.id} className="p-4 rounded-xl bg-[#101016] border border-[#1E1B2E] flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#1A1825] border border-[#2A2740] flex items-center justify-center text-sm font-bold text-[#8B5CF6] shrink-0">
                        {m.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-white text-xs truncate">{m.name}</div>
                        <div className="text-[10px] text-[#64616F] truncate">{m.email}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-[#7028E8]/20 text-[#C4B5FD] border border-[#8B5CF6]/30">
                        {m.role.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── 6. Reports & Statistics ── */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Events', value: stats?.total_tournaments ?? tournaments.length },
                { label: 'Live Events', value: stats?.live_tournaments ?? 0 },
                { label: 'Completed Events', value: stats?.completed_tournaments ?? 0 },
                { label: 'Total Prize Volume', value: `₹${(stats?.total_prize_pool_inr ?? 0).toLocaleString('en-IN')}` },
                { label: 'Registrations', value: stats?.total_registrations ?? 0 },
                { label: 'Approved Squads', value: stats?.approved_registrations ?? 0 },
                { label: 'Rostered Players', value: stats?.total_players ?? 0 },
                { label: 'Matches Scheduled', value: stats?.total_matches ?? 0 },
              ].map((s) => (
                <div key={s.label} className="p-4 rounded-2xl bg-[#101016] border border-[#1E1B2E]">
                  <div className="text-xl font-black text-white font-['Syne']">{s.value}</div>
                  <div className="text-[10px] text-[#64607A] uppercase tracking-wider mt-1">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="p-6 rounded-2xl bg-[#101016] border border-[#1E1B2E] space-y-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Export Organization Emergency Pack
              </h3>
              <p className="text-xs text-[#96939F] leading-relaxed">
                Download a complete, offline JSON package containing this organization's tournaments, full player rosters, and match schedules.
              </p>
              <div className="pt-2 flex flex-wrap gap-2">
                {tournaments.map((t) => (
                  <a
                    key={t.id}
                    href={`/api/tms/tournaments/${t.id}/emergency-pack`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-[#181722] border border-[#2A2740] hover:border-[#8B5CF6] text-xs font-semibold text-white transition-colors"
                  >
                    📦 Emergency Pack: {t.title}
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── 7. Organization Settings ── */}
        {activeTab === 'settings' && (
          <form onSubmit={handleSaveOrgSettings} className="space-y-6">
            <div className="p-6 rounded-2xl bg-[#101016] border border-[#1E1B2E] space-y-4">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Organization Profile & Branding
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#96939F] mb-1.5">
                    Organization Name *
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-xs focus:outline-none focus:border-[#7028E8]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#96939F] mb-1.5">
                    Primary Brand Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editPrimaryColor}
                      onChange={(e) => setEditPrimaryColor(e.target.value)}
                      className="w-10 h-10 rounded-xl bg-[#08080D] border border-[#2A2740] p-1 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={editPrimaryColor}
                      onChange={(e) => setEditPrimaryColor(e.target.value)}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#96939F] mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-xs focus:outline-none focus:border-[#7028E8] leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#96939F] mb-1.5">
                    Logo Image URL
                  </label>
                  <input
                    type="text"
                    value={editLogoUrl}
                    onChange={(e) => setEditLogoUrl(e.target.value)}
                    placeholder="https://.../logo.png"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-xs focus:outline-none focus:border-[#7028E8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#96939F] mb-1.5">
                    Banner Artwork URL
                  </label>
                  <input
                    type="text"
                    value={editBannerUrl}
                    onChange={(e) => setEditBannerUrl(e.target.value)}
                    placeholder="https://.../banner.jpg"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-xs focus:outline-none focus:border-[#7028E8]"
                  />
                </div>
              </div>

              {/* Status & Verification Management (Owner only) */}
              {isPlatformOwner && (
                <div className="pt-4 border-t border-[#1E1B2E]">
                  <div className="flex items-center justify-between p-4 rounded-xl bg-[#14121F] border border-[#7028E8]/30">
                    <div>
                      <span className="text-xs font-bold text-white block">
                        Platform Verification Status (Owner Only)
                      </span>
                      <span className="text-[11px] text-[#96939F]">
                        Grant or revoke the official verified esports organization badge.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditVerified(!editVerified)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-2 ${
                        editVerified
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                          : 'bg-[#1A1825] text-[#96939F] border border-[#2A2740]'
                      }`}
                    >
                      {editVerified ? <Check size={14} /> : <X size={14} />}
                      <span>{editVerified ? 'Verified' : 'Unverified'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-3">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-2.5 rounded-xl bg-[#7028E8] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#8B5CF6] transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  <Save size={14} />
                  <span>{savingSettings ? 'Saving...' : 'Save Organization Settings'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* ── Modals ── */}
        {scoreModalMatchId && selectedTournament && (
          <MatchScoreModal
            matchId={scoreModalMatchId}
            tournamentId={selectedTournament.id}
            scoringPreset={selectedTournament.scoring_preset}
            onClose={() => setScoreModalMatchId(null)}
            onSaved={() => {
              setScoreModalMatchId(null);
              fetchMatches();
              showToast('Scores saved and standings updated!');
            }}
          />
        )}

        {announcementModalOpen && selectedTournament && (
          <AnnouncementModal
            tournamentId={selectedTournament.id}
            tournamentTitle={selectedTournament.title}
            onClose={() => setAnnouncementModalOpen(false)}
            onSent={() => showToast('Announcement broadcast to all teams!')}
          />
        )}

        {newMatchModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <div className="w-full max-w-md bg-[#101016] border border-[#24212D] rounded-3xl p-6">
              <h3 className="text-base font-bold text-white font-['Syne'] mb-4">
                Schedule Match Fixture
              </h3>
              <form onSubmit={handleCreateMatch} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Match Number *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newMatchData.match_number}
                    onChange={(e) =>
                      setNewMatchData({ ...newMatchData, match_number: parseInt(e.target.value) || 1 })
                    }
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7028E8]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                    Map Name
                  </label>
                  <select
                    value={newMatchData.map_name}
                    onChange={(e) => setNewMatchData({ ...newMatchData, map_name: e.target.value })}
                    className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7028E8]"
                  >
                    <option value="Erangel">Erangel (BGMI)</option>
                    <option value="Miramar">Miramar (BGMI)</option>
                    <option value="Sanhok">Sanhok (BGMI)</option>
                    <option value="Vikendi">Vikendi (BGMI)</option>
                    <option value="Bermuda">Bermuda (Free Fire)</option>
                    <option value="Purgatory">Purgatory (Free Fire)</option>
                    <option value="Ascent">Ascent (Valorant)</option>
                    <option value="Bind">Bind (Valorant)</option>
                    <option value="Haven">Haven (Valorant)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                      Room ID
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 543219"
                      value={newMatchData.custom_room_id}
                      onChange={(e) =>
                        setNewMatchData({ ...newMatchData, custom_room_id: e.target.value })
                      }
                      className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7028E8]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
                      Room Password
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 9988"
                      value={newMatchData.custom_room_password}
                      onChange={(e) =>
                        setNewMatchData({ ...newMatchData, custom_room_password: e.target.value })
                      }
                      className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7028E8]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setNewMatchModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-[#96939F] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#8B5CF6]"
                  >
                    Create Fixture
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default OrgConsolePage;
