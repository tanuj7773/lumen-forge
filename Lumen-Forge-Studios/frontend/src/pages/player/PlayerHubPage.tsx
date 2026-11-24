import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Users, Bell, Shield, Plus, Copy, QrCode, RefreshCw,
  Crown, LogOut, Settings, ChevronRight, AlertCircle, CheckCircle,
  Gamepad2, Hash, UserMinus, ArrowLeftRight, Star, Trash2, Edit3,
  Clock, Globe, Mail, Share2, Check, X, UserCheck, UserX, Activity,
  Calendar, Info
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getMyRegistrations,
  getMyNotifications,
  getMySquads,
  getSquadDetail,
  createSquad,
  updateSquad,
  deleteSquad,
  createSquadInvitation,
  inspectSquadInvitation,
  respondSquadInvitation,
  revokeSquadInvitation,
  respondSquadJoinRequest,
  transferSquadCaptaincy,
  removeSquadMember,
  leaveSquad,
  updateSquadMemberRole,
  uploadSquadLogo,
} from '../../api/endpoints';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';
import { ProfileCompletionBanner } from '../../components/player/ProfileCompletionBanner';
import { TeamLogoUpload } from '../../components/team/TeamLogoUpload';
import type {
  MyRegistration,
  NotificationRecipient,
  SquadListItem,
  SquadDetail,
  SquadRosterMember,
  SquadInvitationInspection,
} from '../../types';

// ─── Status & Game Helpers ───────────────────────────────────────────────────

const REG_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Pending', cls: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  approved: { label: 'Approved', cls: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  rejected: { label: 'Rejected', cls: 'text-red-400 bg-red-500/10 border-red-500/20' },
  checked_in: { label: 'Checked In', cls: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' },
  waitlisted: { label: 'Waitlisted', cls: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
};

const GAME_ICONS: Record<string, string> = {
  bgmi: '🔫', free_fire: '🔥', valorant: '⚡', custom: '🎮',
};

const GAME_LABELS: Record<string, string> = {
  bgmi: 'BGMI', free_fire: 'Free Fire MAX', valorant: 'VALORANT', custom: 'Custom',
};

const TACTICAL_ROLE_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  IGL: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/30' },
  Assaulter: { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/30' },
  Sniper: { bg: 'bg-cyan-500/10', text: 'text-cyan-400', border: 'border-cyan-500/30' },
  Support: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/30' },
  Anchor: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/30' },
};

function RegStatusBadge({ status }: { status: string }) {
  const s = REG_STATUS[status] ?? { label: status, cls: 'text-[#64607A] bg-[#1A1825] border-[#2A2740]' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${s.cls}`}>
      {s.label}
    </span>
  );
}

function QRCodeDisplay({ value }: { value: string }) {
  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(value)}&bgcolor=101016&color=8B5CF6&qzone=2`;
  return (
    <img
      src={qrApiUrl}
      alt="Squad QR Code"
      className="w-40 h-40 rounded-xl border border-[#7028E8]/30 shadow-[0_0_20px_rgba(112,40,232,0.15)]"
    />
  );
}

// ─── Create Squad Modal ──────────────────────────────────────────────────────

function CreateSquadModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [game, setGame] = useState('bgmi');
  const [description, setDescription] = useState('');
  const [country, setCountry] = useState('India');
  const [language, setLanguage] = useState('English');
  const [contactEmail, setContactEmail] = useState('');
  const [discordUrl, setDiscordUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingLogoFile, setPendingLogoFile] = useState<File | null>(null);

  // Profile completeness check
  const { status: profileStatus, loading: profileLoading } = useProfileCompletion();
  const profileComplete = profileStatus?.complete ?? true; // optimistic while loading

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Squad name is required'); return; }

    // Frontend profile guard (backend also enforces this)
    if (profileStatus && !profileStatus.complete) {
      setError('Please complete your player profile before creating a squad.');
      return;
    }

    setLoading(true); setError(null);
    try {
      const result = await createSquad({
        name: name.trim(),
        tag: tag.trim() || undefined,
        game,
        description: description.trim() || undefined,
        country: country.trim() || undefined,
        preferred_language: language.trim() || undefined,
        contact_email: contactEmail.trim() || undefined,
        discord_url: discordUrl.trim() || undefined,
      });

      // Upload logo if one was selected
      if (pendingLogoFile && result?.squad?.id) {
        try {
          await uploadSquadLogo(result.squad.id, pendingLogoFile);
        } catch {
          // Logo upload failure is non-fatal – squad was created
        }
      }

      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create squad');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="bg-[#101016] border border-[#2A2740] rounded-2xl w-full max-w-lg p-6 shadow-[0_0_60px_rgba(112,40,232,0.25)] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
            <Shield size={18} className="text-[#8B5CF6]" /> Create New Squad
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg text-[#64607A] hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Profile completion banner — shown before form if incomplete */}
        {!profileLoading && profileStatus && !profileStatus.complete && (
          <div className="mb-4">
            <ProfileCompletionBanner
              status={profileStatus}
              actionLabel="creating a squad"
            />
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Squad Name *</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Velocity Esports"
              className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm placeholder-[#64607A] focus:outline-none focus:border-[#8B5CF6]" maxLength={80} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Tag (up to 5 chars)</label>
              <input value={tag} onChange={e => setTag(e.target.value.toUpperCase().slice(0, 5))} placeholder="VLCY"
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm placeholder-[#64607A] focus:outline-none focus:border-[#8B5CF6] font-mono" maxLength={5} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Primary Game *</label>
              <select value={game} onChange={e => setGame(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm focus:outline-none focus:border-[#8B5CF6]">
                <option value="bgmi">BGMI</option>
                <option value="free_fire">Free Fire MAX</option>
                <option value="valorant">VALORANT</option>
                <option value="custom">Custom</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Country</label>
              <input value={country} onChange={e => setCountry(e.target.value)} placeholder="India"
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm placeholder-[#64607A] focus:outline-none focus:border-[#8B5CF6]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Language</label>
              <input value={language} onChange={e => setLanguage(e.target.value)} placeholder="English"
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm placeholder-[#64607A] focus:outline-none focus:border-[#8B5CF6]" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Description</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Squad motto or competitive bio..." rows={2}
              className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm placeholder-[#64607A] focus:outline-none focus:border-[#8B5CF6] resize-none" maxLength={280} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Contact Email</label>
              <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)} placeholder="captain@squad.com"
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm placeholder-[#64607A] focus:outline-none focus:border-[#8B5CF6]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Discord URL</label>
              <input value={discordUrl} onChange={e => setDiscordUrl(e.target.value)} placeholder="discord.gg/..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm placeholder-[#64607A] focus:outline-none focus:border-[#8B5CF6]" />
            </div>
          </div>

          {/* Team Logo Upload */}
          <TeamLogoUpload
            teamId={0}
            currentLogoUrl={null}
            canEdit={true}
            onFileSelected={setPendingLogoFile}
          />

          {error && (
            <div className="flex items-center gap-2 text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-xl p-3">
              <AlertCircle size={14} className="flex-shrink-0" /> {error}
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[#2A2740] text-[#96939F] text-sm font-semibold hover:text-white transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || (!profileLoading && profileStatus !== null && !profileStatus.complete)}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-sm font-bold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating...' : 'Create Squad'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Edit Squad Modal ────────────────────────────────────────────────────────

function EditSquadModal({ squad, onClose, onUpdated }: { squad: SquadDetail; onClose: () => void; onUpdated: () => void }) {
  const [name, setName] = useState(squad.name);
  const [tag, setTag] = useState(squad.tag || '');
  const [description, setDescription] = useState(squad.description || '');
  const [country, setCountry] = useState(squad.country || 'India');
  const [language, setLanguage] = useState(squad.preferred_language || 'English');
  const [contactEmail, setContactEmail] = useState(squad.contact_email || '');
  const [discordUrl, setDiscordUrl] = useState(squad.discord_url || '');
  const [logoUrl, setLogoUrl] = useState(squad.logo_url || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      await updateSquad(squad.id, {
        name: name.trim(),
        tag: tag.trim() || undefined,
        description: description.trim() || undefined,
        country: country.trim() || undefined,
        preferred_language: language.trim() || undefined,
        contact_email: contactEmail.trim() || undefined,
        discord_url: discordUrl.trim() || undefined,
      });
      onUpdated();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update squad');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="bg-[#101016] border border-[#2A2740] rounded-2xl w-full max-w-lg p-6 shadow-[0_0_60px_rgba(112,40,232,0.25)] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
            <Edit3 size={18} className="text-[#8B5CF6]" /> Edit Squad Details
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg text-[#64607A] hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Squad Name</label>
            <input value={name} onChange={e => setName(e.target.value)} required
              className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm focus:outline-none focus:border-[#8B5CF6]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Tag</label>
              <input value={tag} onChange={e => setTag(e.target.value.toUpperCase().slice(0, 5))} maxLength={5}
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm font-mono focus:outline-none focus:border-[#8B5CF6]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Country</label>
              <input value={country} onChange={e => setCountry(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm focus:outline-none focus:border-[#8B5CF6]" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Description</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2}
              className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm focus:outline-none focus:border-[#8B5CF6] resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Contact Email</label>
              <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm focus:outline-none focus:border-[#8B5CF6]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Discord URL</label>
              <input value={discordUrl} onChange={e => setDiscordUrl(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm focus:outline-none focus:border-[#8B5CF6]" />
            </div>
          </div>
          {/* Team Logo Upload */}
          <TeamLogoUpload
            teamId={squad.id}
            currentLogoUrl={logoUrl}
            canEdit={true}
            onLogoChange={(url) => setLogoUrl(url || '')}
          />

          {error && (
            <div className="flex items-center gap-2 text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-xl p-3">
              <AlertCircle size={14} className="flex-shrink-0" /> {error}
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[#2A2740] text-[#96939F] text-sm font-semibold hover:text-white transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 rounded-xl bg-[#7028E8] text-white text-sm font-bold hover:bg-[#8B5CF6] transition-colors disabled:opacity-50">
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Join Squad Modal (with live inspection) ─────────────────────────────────

function JoinSquadModal({ initialCode = '', onClose, onJoined }: { initialCode?: string; onClose: () => void; onJoined: () => void }) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [inspection, setInspection] = useState<SquadInvitationInspection | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleInspect = useCallback(async (codeToInspect: string) => {
    if (codeToInspect.trim().length < 4) {
      setInspection(null);
      return;
    }
    setInspecting(true);
    setError(null);
    try {
      const data = await inspectSquadInvitation(codeToInspect.trim());
      setInspection(data);
    } catch {
      setInspection(null);
    } finally {
      setInspecting(false);
    }
  }, []);

  useEffect(() => {
    if (code.trim().length >= 4) {
      const timer = setTimeout(() => handleInspect(code), 400);
      return () => clearTimeout(timer);
    } else {
      setInspection(null);
    }
  }, [code, handleInspect]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) { setError('Enter an invitation or squad code'); return; }
    setLoading(true); setError(null);
    try {
      const res = await respondSquadInvitation({ invite_code: code.trim(), action: 'accept' });
      setSuccess(res.message || 'Joined squad successfully!');
      setTimeout(() => { onJoined(); onClose(); }, 1200);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Invalid invitation code or request rejected');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="bg-[#101016] border border-[#2A2740] rounded-2xl w-full max-w-sm p-6 shadow-[0_0_60px_rgba(112,40,232,0.25)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
            <Hash size={18} className="text-[#8B5CF6]" /> Join a Squad
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg text-[#64607A] hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">Invitation / Squad Code</label>
            <input
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. LF-SQ-A1B2C3 or 8-CHAR"
              className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm placeholder-[#64607A] focus:outline-none focus:border-[#8B5CF6] font-mono tracking-widest text-center text-base uppercase"
              maxLength={24}
              required
            />
          </div>

          {inspecting && (
            <div className="flex items-center justify-center py-2 text-xs text-[#8B5CF6] gap-2">
              <RefreshCw size={12} className="animate-spin" /> Looking up squad...
            </div>
          )}

          {inspection && (
            <div className="p-3.5 rounded-xl bg-[#14121F] border border-[#7028E8]/30 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white flex items-center gap-1.5 font-['Syne']">
                  {inspection.squad_name}
                  {inspection.squad_tag && <span className="text-[10px] font-mono text-[#8B5CF6]">[{inspection.squad_tag}]</span>}
                </span>
                <span className="text-[10px] uppercase font-bold text-[#8B5CF6] bg-[#7028E8]/10 px-2 py-0.5 rounded border border-[#7028E8]/20">
                  {GAME_LABELS[inspection.game] ?? inspection.game}
                </span>
              </div>
              <div className="text-xs text-[#96939F] flex items-center justify-between">
                <span>Captain: <span className="text-white font-medium">{inspection.captain_name}</span></span>
                <span>{inspection.members_count} members</span>
              </div>
            </div>
          )}

          {error && <div className="flex items-center gap-2 text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-xl p-3"><AlertCircle size={14} className="flex-shrink-0" /> {error}</div>}
          {success && <div className="flex items-center gap-2 text-emerald-400 text-xs bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3"><CheckCircle size={14} className="flex-shrink-0" /> {success}</div>}

          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[#2A2740] text-[#96939F] text-sm font-semibold hover:text-white transition-colors">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-sm font-bold hover:opacity-90 transition-opacity disabled:opacity-50">
              {loading ? 'Joining...' : 'Accept & Join'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Transfer Captaincy Modal ────────────────────────────────────────────────

function TransferCaptaincyModal({
  squadId,
  members,
  onClose,
  onTransferred,
}: {
  squadId: number;
  members: SquadRosterMember[];
  onClose: () => void;
  onTransferred: () => void;
}) {
  const eligibleMembers = members.filter(m => !m.is_captain && m.user_id);
  const [selectedUserId, setSelectedUserId] = useState<number | ''>(eligibleMembers[0]?.user_id || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) { setError('Select a member to transfer captaincy to'); return; }
    setLoading(true); setError(null);
    try {
      await transferSquadCaptaincy(squadId, Number(selectedUserId));
      onTransferred();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to transfer captaincy');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="bg-[#101016] border border-[#2A2740] rounded-2xl w-full max-w-sm p-6 shadow-[0_0_60px_rgba(112,40,232,0.25)]">
        <h3 className="text-lg font-bold text-white font-['Syne'] mb-3 flex items-center gap-2">
          <Crown size={18} className="text-amber-400" /> Transfer Captaincy
        </h3>
        <p className="text-xs text-[#96939F] mb-4 leading-relaxed">
          Select an active squad member to become the new official captain. You will step down to a standard roster member.
        </p>
        {eligibleMembers.length === 0 ? (
          <div className="text-center py-4 text-xs text-[#64607A]">
            No eligible active members to transfer captaincy to. Invite members first.
          </div>
        ) : (
          <form onSubmit={handleTransfer} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#96939F] mb-1.5 uppercase tracking-widest">New Captain</label>
              <select
                value={selectedUserId}
                onChange={e => setSelectedUserId(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl bg-[#08080D] border border-[#2A2740] text-white text-sm focus:outline-none focus:border-[#8B5CF6]"
              >
                {eligibleMembers.map(m => (
                  <option key={m.id} value={m.user_id!}>
                    {m.player_name} ({m.in_game_id}) — {m.tactical_role || 'Assaulter'}
                  </option>
                ))}
              </select>
            </div>
            {error && <div className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-xl p-3">{error}</div>}
            <div className="flex gap-3">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-[#2A2740] text-[#96939F] text-sm font-semibold hover:text-white transition-colors">Cancel</button>
              <button type="submit" disabled={loading} className="flex-1 py-2.5 rounded-xl bg-amber-500 text-black text-sm font-bold hover:bg-amber-400 transition-colors disabled:opacity-50">
                {loading ? 'Transferring...' : 'Confirm Transfer'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ─── Detailed Squad View Component ──────────────────────────────────────────

function SquadView({
  squadSummary,
  onRefreshList,
}: {
  squadSummary: SquadListItem;
  onRefreshList: () => void;
}) {
  const [detail, setDetail] = useState<SquadDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'members' | 'invites' | 'requests' | 'history' | 'tournaments'>('members');
  const [showQR, setShowQR] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [inviteExpiry, setInviteExpiry] = useState(7);
  const [inviteMaxUses, setInviteMaxUses] = useState(5);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);

  const fetchDetail = useCallback(async () => {
    try {
      const data = await getSquadDetail(squadSummary.id);
      setDetail(data);
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  }, [squadSummary.id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const effectiveSquadCode = detail?.squad_code || squadSummary.squad_code || `LF-SQ-${squadSummary.id}`;
  const effectiveInviteCode = detail?.invite_code || squadSummary.invite_code;
  const joinLink = effectiveInviteCode
    ? `${window.location.origin}/player/hub?join=${effectiveInviteCode}`
    : `${window.location.origin}/player/hub?join=${effectiveSquadCode}`;

  const copyLink = () => {
    navigator.clipboard.writeText(joinLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copySquadCode = () => {
    navigator.clipboard.writeText(effectiveSquadCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateInvite = async () => {
    setActionLoading(true);
    setInviteMsg(null);
    try {
      const res = await createSquadInvitation(squadSummary.id, {
        expires_days: inviteExpiry,
        max_uses: inviteMaxUses,
      });
      setInviteMsg(`Created code: ${res.invitation.invite_code}`);
      fetchDetail();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to generate invitation');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRevokeInvite = async (invId: number) => {
    if (!confirm('Revoke this invitation code? Players will no longer be able to use it.')) return;
    try {
      await revokeSquadInvitation(squadSummary.id, invId);
      fetchDetail();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to revoke invitation');
    }
  };

  const handleRespondRequest = async (reqId: number, action: 'approve' | 'reject') => {
    setActionLoading(true);
    try {
      await respondSquadJoinRequest(squadSummary.id, reqId, action);
      fetchDetail();
      onRefreshList();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateRole = async (rosterId: number, tacticalRole?: string, role?: 'starter' | 'substitute') => {
    setActionLoading(true);
    try {
      await updateSquadMemberRole(squadSummary.id, rosterId, {
        tactical_role: tacticalRole,
        role: role,
      });
      fetchDetail();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to update member role');
    } finally {
      setActionLoading(false);
    }
  };

  const handleKickMember = async (rosterId: number, playerName: string) => {
    if (!confirm(`Remove ${playerName} from the squad?`)) return;
    setActionLoading(true);
    try {
      await removeSquadMember(squadSummary.id, rosterId);
      fetchDetail();
      onRefreshList();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to remove member');
    } finally {
      setActionLoading(false);
    }
  };

  const handleLeave = async () => {
    if (!confirm('Are you sure you want to leave this squad?')) return;
    try {
      await leaveSquad(squadSummary.id);
      onRefreshList();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to leave squad');
    }
  };

  const handleDeleteSquad = async () => {
    if (!confirm('Permanently delete this squad? This action cannot be undone and will fail if the squad has tournament registrations.')) return;
    try {
      await deleteSquad(squadSummary.id);
      onRefreshList();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Cannot delete squad. Tournaments may be registered.');
    }
  };

  const isCaptain = detail?.is_captain ?? squadSummary.is_captain;
  const members = detail?.members || squadSummary.roster || [];
  const pendingRequestsCount = detail?.join_requests?.filter(r => r.status === 'pending').length || 0;

  return (
    <div className="bg-[#101016] border border-[#1E1B2E] rounded-2xl overflow-hidden hover:border-[#7028E8]/30 transition-all duration-300 mb-6">
      {/* Squad Header */}
      <div className="p-6 bg-gradient-to-r from-[#14121F] via-[#101016] to-[#0A0A0F] border-b border-[#1E1B2E]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {detail?.logo_url || squadSummary.logo_url ? (
              <img
                src={detail?.logo_url || squadSummary.logo_url || ''}
                alt={squadSummary.name}
                className="w-16 h-16 rounded-2xl object-cover border border-[#2A2740] shadow-[0_0_20px_rgba(112,40,232,0.15)] flex-shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#7028E8]/30 to-[#1A1825] border border-[#2A2740] flex items-center justify-center text-3xl flex-shrink-0">
                {GAME_ICONS[squadSummary.game] ?? '🎮'}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-white font-['Syne']">{squadSummary.name}</h2>
                {squadSummary.tag && (
                  <span className="px-2 py-0.5 rounded-md text-xs font-mono font-bold text-[#8B5CF6] bg-[#7028E8]/10 border border-[#7028E8]/30">
                    [{squadSummary.tag}]
                  </span>
                )}
                {squadSummary.verified && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold text-cyan-400 bg-cyan-500/10 border border-cyan-500/20">
                    <CheckCircle size={10} /> Verified
                  </span>
                )}
                {isCaptain ? (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20">
                    <Crown size={10} /> Captain
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#96939F] bg-[#1A1825] border border-[#2A2740]">
                    Member
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 mt-2 text-xs text-[#64607A] flex-wrap">
                <span className="flex items-center gap-1 text-white font-medium">
                  <Gamepad2 size={12} className="text-[#8B5CF6]" /> {GAME_LABELS[squadSummary.game] ?? squadSummary.game}
                </span>
                <span>·</span>
                <span className="flex items-center gap-1 font-mono text-[#8B5CF6] cursor-pointer hover:underline" onClick={copySquadCode} title="Click to copy Squad Code">
                  <Hash size={12} /> {effectiveSquadCode}
                </span>
                <span>·</span>
                <span className="flex items-center gap-1"><Users size={12} /> {members.length} members</span>
                {detail?.country && (
                  <>
                    <span>·</span>
                    <span className="flex items-center gap-1"><Globe size={12} /> {detail.country}</span>
                  </>
                )}
              </div>
              {(detail?.description || squadSummary.description) && (
                <p className="mt-2 text-xs text-[#96939F] max-w-2xl leading-relaxed">
                  {detail?.description || squadSummary.description}
                </p>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {isCaptain && detail && (
              <>
                <button
                  onClick={() => setShowEditModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#2A2740] text-xs font-semibold text-[#96939F] hover:text-white hover:border-[#8B5CF6]/40 transition-colors"
                >
                  <Edit3 size={13} /> Edit
                </button>
                <button
                  onClick={() => setShowTransferModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-500/30 text-xs font-semibold text-amber-400 hover:bg-amber-500/10 transition-colors"
                >
                  <ArrowLeftRight size={13} /> Transfer Captain
                </button>
                <button
                  onClick={handleDeleteSquad}
                  className="p-2 rounded-xl text-[#64607A] hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-colors"
                  title="Delete Squad"
                >
                  <Trash2 size={14} />
                </button>
              </>
            )}
            {!isCaptain && (
              <button
                onClick={handleLeave}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-500/20 text-xs font-semibold text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <LogOut size={13} /> Leave Squad
              </button>
            )}
          </div>
        </div>

        {/* Sub-tabs inside squad */}
        <div className="flex gap-2 mt-6 pt-4 border-t border-[#1E1B2E] overflow-x-auto">
          {[
            { id: 'members', label: 'Roster', count: members.length },
            ...(isCaptain ? [
              { id: 'invites', label: 'Invitations & QR' },
              { id: 'requests', label: 'Join Requests', count: pendingRequestsCount, alert: pendingRequestsCount > 0 },
            ] : []),
            { id: 'tournaments', label: 'Tournaments', count: detail?.tournaments?.length },
            { id: 'history', label: 'Activity Log' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#7028E8] text-white shadow-[0_0_12px_rgba(112,40,232,0.4)]'
                  : 'text-[#64607A] hover:text-white bg-[#0C0C14]'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className={`px-1.5 py-0.2 rounded-full text-[9px] ${tab.alert ? 'bg-red-500 text-white animate-pulse' : 'bg-[#1A1825] text-[#96939F]'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: Members / Roster */}
      {activeTab === 'members' && (
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#64607A]">
              Active Squad Roster ({members.length} Players)
            </h4>
            <span className="text-[11px] text-[#64607A]">
              {members.filter(m => m.role === 'starter').length} Starters · {members.filter(m => m.role === 'substitute').length} Substitutes
            </span>
          </div>

          <div className="space-y-2.5">
            {members.map(member => {
              const tacRole = member.tactical_role || 'Assaulter';
              const tacStyle = TACTICAL_ROLE_STYLES[tacRole] || TACTICAL_ROLE_STYLES.Assaulter;

              return (
                <div
                  key={member.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl bg-[#0C0C14] border border-[#1A1825] hover:border-[#2A2740] transition-colors gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#1A1825] border border-[#2A2740] flex items-center justify-center text-xs font-bold text-[#8B5CF6] flex-shrink-0">
                      {member.player_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">{member.player_name}</span>
                        {member.is_captain && <Crown size={12} className="text-amber-400 flex-shrink-0" />}
                        {member.verified && <CheckCircle size={11} className="text-cyan-400 flex-shrink-0" />}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#64607A]">
                        <span className="font-mono text-[#96939F]">UID: {member.in_game_id}</span>
                        {member.discord_id && <span>· Discord: {member.discord_id}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
                    {/* Tactical Role Badge */}
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${tacStyle.bg} ${tacStyle.text} ${tacStyle.border}`}>
                      {tacRole}
                    </span>

                    {/* Starter / Substitute Badge */}
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${member.role === 'starter' ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' : 'text-orange-400 bg-orange-500/10 border-orange-500/20'}`}>
                      {member.role}
                    </span>

                    {/* Captain Controls for this member */}
                    {isCaptain && !member.is_captain && (
                      <div className="flex items-center gap-1 ml-2">
                        {/* Change Tactical Role */}
                        <select
                          value={tacRole}
                          onChange={e => handleUpdateRole(member.id, e.target.value)}
                          disabled={actionLoading}
                          className="px-2 py-1 rounded-lg bg-[#14121F] border border-[#2A2740] text-[10px] text-white focus:outline-none focus:border-[#8B5CF6]"
                          title="Change Tactical Role"
                        >
                          <option value="IGL">IGL</option>
                          <option value="Assaulter">Assaulter</option>
                          <option value="Sniper">Sniper</option>
                          <option value="Support">Support</option>
                          <option value="Anchor">Anchor</option>
                        </select>

                        {/* Toggle Starter / Substitute */}
                        <button
                          onClick={() => handleUpdateRole(member.id, undefined, member.role === 'starter' ? 'substitute' : 'starter')}
                          disabled={actionLoading}
                          className="p-1.5 rounded-lg text-[#64607A] hover:text-[#8B5CF6] hover:bg-[#7028E8]/10 transition-colors"
                          title={member.role === 'starter' ? 'Switch to Substitute' : 'Switch to Starter'}
                        >
                          <Star size={13} />
                        </button>

                        {/* Kick Member */}
                        <button
                          onClick={() => handleKickMember(member.id, member.player_name)}
                          disabled={actionLoading}
                          className="p-1.5 rounded-lg text-[#64607A] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Remove from squad"
                        >
                          <UserMinus size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: Invitations & QR */}
      {activeTab === 'invites' && isCaptain && (
        <div className="p-6 space-y-6">
          {/* Quick Share Link */}
          <div className="p-4 rounded-xl bg-[#0C0C14] border border-[#1A1825]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#96939F] flex items-center gap-2">
                <Share2 size={13} className="text-[#8B5CF6]" /> Permanent Squad Referral Link
              </span>
              <button onClick={() => setShowQR(!showQR)} className="text-xs font-semibold text-[#8B5CF6] hover:underline flex items-center gap-1">
                <QrCode size={13} /> {showQR ? 'Hide QR Code' : 'Show QR Code'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={joinLink}
                className="flex-1 px-3 py-2 rounded-lg bg-[#08080D] border border-[#2A2740] text-xs font-mono text-[#96939F] select-all focus:outline-none"
              />
              <button
                onClick={copyLink}
                className="px-4 py-2 rounded-lg bg-[#7028E8]/15 border border-[#7028E8]/30 text-xs font-bold text-[#8B5CF6] hover:bg-[#7028E8]/25 transition-colors flex items-center gap-1.5"
              >
                {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            {showQR && (
              <div className="mt-4 flex flex-col items-center justify-center p-4 bg-[#08080D] rounded-xl border border-[#2A2740]">
                <QRCodeDisplay value={joinLink} />
                <p className="text-[11px] text-[#64607A] mt-2">Scan to inspect squad and join instantly</p>
              </div>
            )}
          </div>

          {/* Generate Custom Invitation Code */}
          <div className="p-4 rounded-xl bg-[#0C0C14] border border-[#1A1825]">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#96939F] mb-3">
              Generate Timed Invitation Code
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <div>
                <label className="block text-[10px] text-[#64607A] uppercase tracking-wider mb-1">Validity (Days)</label>
                <select
                  value={inviteExpiry}
                  onChange={e => setInviteExpiry(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#08080D] border border-[#2A2740] text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                >
                  <option value={1}>1 Day</option>
                  <option value={7}>7 Days (Standard)</option>
                  <option value={30}>30 Days</option>
                  <option value={90}>90 Days</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-[#64607A] uppercase tracking-wider mb-1">Max Uses</label>
                <select
                  value={inviteMaxUses}
                  onChange={e => setInviteMaxUses(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#08080D] border border-[#2A2740] text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                >
                  <option value={1}>1 Use (Single player)</option>
                  <option value={5}>5 Uses (Full team)</option>
                  <option value={10}>10 Uses</option>
                  <option value={50}>50 Uses</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleCreateInvite}
                  disabled={actionLoading}
                  className="w-full py-2 rounded-lg bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6] transition-colors disabled:opacity-50"
                >
                  {actionLoading ? 'Generating...' : 'Create Invite Code'}
                </button>
              </div>
            </div>
            {inviteMsg && <p className="text-xs text-emerald-400 font-semibold">{inviteMsg}</p>}
          </div>

          {/* Active Invitations List */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#64607A] mb-3">
              Active & Past Invitations ({detail?.invitations?.length || 0})
            </h4>
            {!detail?.invitations || detail.invitations.length === 0 ? (
              <p className="text-xs text-[#64607A]">No custom invitations generated yet.</p>
            ) : (
              <div className="space-y-2">
                {detail.invitations.map(inv => (
                  <div key={inv.id} className="flex items-center justify-between p-3 rounded-xl bg-[#0C0C14] border border-[#1A1825] text-xs">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-white tracking-wider">{inv.invite_code}</span>
                      <span className={`px-2 py-0.5 rounded text-[9px] uppercase font-bold ${
                        inv.status === 'pending' ? 'bg-emerald-500/10 text-emerald-400' :
                        inv.status === 'expired' ? 'bg-orange-500/10 text-orange-400' :
                        inv.status === 'revoked' ? 'bg-red-500/10 text-red-400' : 'bg-[#1A1825] text-[#96939F]'
                      }`}>
                        {inv.status}
                      </span>
                      <span className="text-[#64607A]">
                        {inv.times_used} / {inv.max_uses} used
                      </span>
                    </div>
                    {inv.status === 'pending' && (
                      <button
                        onClick={() => handleRevokeInvite(inv.id)}
                        className="text-xs text-red-400 hover:underline font-semibold"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Join Requests */}
      {activeTab === 'requests' && isCaptain && (
        <div className="p-6">
          <h4 className="text-xs font-bold uppercase tracking-widest text-[#64607A] mb-4">
            Membership Requests
          </h4>
          {!detail?.join_requests || detail.join_requests.length === 0 ? (
            <p className="text-xs text-[#64607A]">No membership requests pending.</p>
          ) : (
            <div className="space-y-2.5">
              {detail.join_requests.map(req => (
                <div key={req.id} className="flex items-center justify-between p-4 rounded-xl bg-[#0C0C14] border border-[#1A1825]">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">{req.user_name}</span>
                      {req.in_game_name && <span className="text-xs text-[#8B5CF6] font-mono">({req.in_game_name})</span>}
                      <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold ${req.status === 'pending' ? 'bg-amber-500/10 text-amber-400' : req.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                        {req.status}
                      </span>
                    </div>
                    {req.message && <p className="text-xs text-[#96939F] mt-1">{req.message}</p>}
                    <span className="text-[10px] text-[#3D3A52] mt-1 block">{new Date(req.created_at).toLocaleString()}</span>
                  </div>
                  {req.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRespondRequest(req.id, 'approve')}
                        disabled={actionLoading}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold hover:bg-emerald-500/25 transition-colors flex items-center gap-1"
                      >
                        <UserCheck size={13} /> Approve
                      </button>
                      <button
                        onClick={() => handleRespondRequest(req.id, 'reject')}
                        disabled={actionLoading}
                        className="px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-bold hover:bg-red-500/25 transition-colors flex items-center gap-1"
                      >
                        <UserX size={13} /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Registered Tournaments */}
      {activeTab === 'tournaments' && (
        <div className="p-6">
          <h4 className="text-xs font-bold uppercase tracking-widest text-[#64607A] mb-4">
            Tournament Registrations
          </h4>
          {!detail?.tournaments || detail.tournaments.length === 0 ? (
            <div className="text-center py-8">
              <Calendar size={24} className="mx-auto text-[#64607A] mb-2" />
              <p className="text-xs text-[#64607A]">This squad has not registered for any tournaments yet.</p>
              <Link to="/tournaments" className="inline-block mt-3 px-4 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-semibold hover:bg-[#8B5CF6] transition-colors">
                Browse Tournaments
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {detail.tournaments.map(t => (
                <div key={t.registration_id} className="flex items-center justify-between p-3.5 rounded-xl bg-[#0C0C14] border border-[#1A1825]">
                  <div>
                    <Link to={`/tournaments/${t.tournament_slug}`} className="text-sm font-bold text-white hover:text-[#8B5CF6] transition-colors">
                      {t.tournament_title}
                    </Link>
                    <div className="flex items-center gap-3 text-xs text-[#64607A] mt-1">
                      <span>Game: {GAME_LABELS[t.game] ?? t.game}</span>
                      {t.slot_number && <span>· Slot #{t.slot_number}</span>}
                      <span>· Status: <span className="text-white capitalize">{t.registration_status}</span></span>
                    </div>
                  </div>
                  <Link to={`/tournaments/${t.tournament_slug}`} className="text-xs text-[#8B5CF6] hover:underline font-semibold">
                    View Tournament →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Activity Log */}
      {activeTab === 'history' && (
        <div className="p-6">
          <h4 className="text-xs font-bold uppercase tracking-widest text-[#64607A] mb-4">
            Audit Activity Trail
          </h4>
          {!detail?.activity_logs || detail.activity_logs.length === 0 ? (
            <p className="text-xs text-[#64607A]">No recorded squad activities yet.</p>
          ) : (
            <div className="space-y-2">
              {detail.activity_logs.map(log => (
                <div key={log.id} className="p-3 rounded-xl bg-[#0C0C14] border border-[#1A1825] flex items-start gap-3">
                  <Activity size={14} className="text-[#8B5CF6] mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-white uppercase tracking-wider">{log.action.replace(/_/g, ' ')}</p>
                    {log.details && <p className="text-xs text-[#96939F] mt-0.5">{log.details}</p>}
                    <span className="text-[10px] text-[#3D3A52] block mt-1">{new Date(log.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {showEditModal && detail && (
        <EditSquadModal
          squad={detail}
          onClose={() => setShowEditModal(false)}
          onUpdated={() => { fetchDetail(); onRefreshList(); }}
        />
      )}
      {showTransferModal && detail && (
        <TransferCaptaincyModal
          squadId={squadSummary.id}
          members={members}
          onClose={() => setShowTransferModal(false)}
          onTransferred={() => { fetchDetail(); onRefreshList(); }}
        />
      )}
    </div>
  );
}

// ─── Main Player Hub Page Component ──────────────────────────────────────────

type TabType = 'squads' | 'registrations' | 'notifications';

export function PlayerHubPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const joinCode = searchParams.get('join') || '';

  const [registrations, setRegistrations] = useState<MyRegistration[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecipient[]>([]);
  const [squads, setSquads] = useState<SquadListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('squads');
  const [showCreateSquad, setShowCreateSquad] = useState(false);
  const [showJoinSquad, setShowJoinSquad] = useState(!!joinCode);

  const fetchSquads = useCallback(async () => {
    try {
      const data = await getMySquads();
      setSquads(data);
    } catch {
      setSquads([]);
    }
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [regs, notifs] = await Promise.all([
        getMyRegistrations(),
        getMyNotifications(10).then(r => r.notifications),
      ]);
      setRegistrations(regs);
      setNotifications(notifs);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated || user) {
      fetchData();
      fetchSquads();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAuthenticated, user, authLoading, fetchData, fetchSquads]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated && !user) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">🎮</div>
          <h2 className="text-xl font-bold text-white mb-2 font-['Syne']">Esports Player Hub</h2>
          <p className="text-sm text-[#64607A] mb-6">Sign in to access your squad roster, registered tournaments, and invitations.</p>
          <Link to="/login" className="px-6 py-2.5 rounded-full bg-[#7028E8] text-white text-sm font-semibold hover:bg-[#8B5CF6] transition-colors">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const totalRegs = registrations.length;
  const approvedRegs = registrations.filter(r => r.status === 'approved' || r.status === 'checked_in').length;
  const liveRegs = registrations.filter(r => r.tournament.status === 'live').length;
  const unreadNotifs = notifications.filter(n => !n.is_read).length;

  const tabs: { id: TabType; label: string; count?: number }[] = [
    { id: 'squads', label: 'My Squads', count: squads.length },
    { id: 'registrations', label: 'Tournament Registrations', count: totalRegs },
    { id: 'notifications', label: 'Notifications', count: unreadNotifs || undefined },
  ];

  return (
    <div className="min-h-screen bg-[#08080D] pt-20 pb-16">
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.015]"
        style={{
          backgroundImage: 'linear-gradient(#7028E8 1px, transparent 1px), linear-gradient(90deg, #7028E8 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="max-w-5xl mx-auto px-4 relative">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            {user?.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full border-2 border-[#7028E8]/40 object-cover"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#1A1825] border-2 border-[#7028E8]/40 flex items-center justify-center text-xl font-bold text-[#8B5CF6]">
                {user?.name?.charAt(0) ?? '?'}
              </div>
            )}
            <div>
              <p className="text-xs text-[#64607A] uppercase tracking-widest font-semibold mb-0.5">Esports Player Hub</p>
              <h1 className="text-2xl font-bold text-white font-['Syne']">{user?.name ?? 'Player'}</h1>
              <p className="text-xs text-[#64607A]">{user?.email}</p>
            </div>
            <div className="ml-auto">
              <Link
                to="/profile"
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#2A2740] text-xs text-[#96939F] hover:text-white hover:border-[#8B5CF6]/30 transition-colors"
              >
                <Settings size={12} /> Edit Profile
              </Link>
            </div>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-4 gap-3 mb-8">
          {[
            { label: 'My Squads', value: squads.length, icon: '🛡️' },
            { label: 'Registrations', value: totalRegs, icon: '📋' },
            { label: 'Approved Slots', value: approvedRegs, icon: '✅' },
            { label: 'Live Matches', value: liveRegs, icon: '🔴', highlight: liveRegs > 0 },
          ].map(s => (
            <div
              key={s.label}
              className={`bg-[#101016] border rounded-xl p-4 ${(s as any).highlight ? 'border-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.1)]' : 'border-[#1E1B2E]'}`}
            >
              <div className="text-xl mb-1">{s.icon}</div>
              <div className={`text-2xl font-bold font-['Syne'] ${(s as any).highlight ? 'text-red-400' : 'text-white'}`}>{s.value}</div>
              <div className="text-[10px] text-[#64607A] uppercase tracking-widest mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Main Tabs */}
        <div className="flex gap-1 p-1 bg-[#101016] border border-[#1E1B2E] rounded-xl mb-6 w-fit">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-widest transition-colors flex items-center gap-1.5 ${
                activeTab === tab.id ? 'bg-[#7028E8] text-white shadow-[0_0_12px_rgba(112,40,232,0.4)]' : 'text-[#64607A] hover:text-white'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className={`w-4 h-4 rounded-full text-[9px] flex items-center justify-center ${activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-[#2A2740] text-[#8B5CF6]'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* TAB 1: SQUADS */}
        {activeTab === 'squads' && (
          <div>
            <div className="flex gap-3 mb-6 flex-wrap">
              <button
                onClick={() => setShowCreateSquad(true)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-sm font-bold hover:opacity-90 transition-opacity shadow-[0_0_20px_rgba(112,40,232,0.3)]"
              >
                <Plus size={15} /> Create Squad
              </button>
              <button
                onClick={() => setShowJoinSquad(true)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#101016] border border-[#2A2740] text-white text-sm font-bold hover:border-[#8B5CF6]/40 transition-colors"
              >
                <Hash size={15} /> Join with Code
              </button>
              <Link
                to="/tournaments"
                className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#101016] border border-[#2A2740] text-[#96939F] text-sm font-semibold hover:text-white hover:border-[#8B5CF6]/30 transition-colors"
              >
                Browse Tournaments <ChevronRight size={14} />
              </Link>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-20">
                <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : squads.length === 0 ? (
              <div className="text-center py-20 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
                <div className="text-5xl mb-4">🛡️</div>
                <h3 className="text-base font-bold text-white mb-1">No Squads Joined Yet</h3>
                <p className="text-xs text-[#64607A] mb-6 max-w-sm mx-auto">
                  Create your persistent esports squad or join an existing squad using a referral code. Your squad roster stays persistent across tournaments.
                </p>
                <div className="flex justify-center gap-3">
                  <button onClick={() => setShowCreateSquad(true)} className="px-5 py-2.5 rounded-xl bg-[#7028E8] text-white text-sm font-bold hover:bg-[#8B5CF6] transition-colors">
                    Create Squad
                  </button>
                  <button onClick={() => setShowJoinSquad(true)} className="px-5 py-2.5 rounded-xl border border-[#2A2740] text-[#96939F] text-sm font-semibold hover:text-white transition-colors">
                    Join with Code
                  </button>
                </div>
              </div>
            ) : (
              <div>
                {squads.map(squad => (
                  <SquadView key={squad.id} squadSummary={squad} onRefreshList={fetchSquads} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REGISTRATIONS */}
        {activeTab === 'registrations' && (
          loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : registrations.length === 0 ? (
            <div className="text-center py-20 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
              <div className="text-4xl mb-3">🏆</div>
              <p className="text-sm font-semibold text-white mb-1">No Active Tournament Registrations</p>
              <p className="text-xs text-[#64607A] mb-6">Browse open tournaments and register your squad roster.</p>
              <Link to="/tournaments" className="px-5 py-2.5 rounded-full bg-[#7028E8] text-white text-sm font-semibold hover:bg-[#8B5CF6] transition-colors">
                View Tournaments
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {registrations.map(reg => (
                <div key={reg.registration_id} className="bg-[#101016] border border-[#1E1B2E] rounded-2xl p-5 hover:border-[#7028E8]/30 transition-colors">
                  <div className="flex items-center gap-4">
                    {reg.tournament.banner_url ? (
                      <img src={reg.tournament.banner_url} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-[#1A1825] border border-[#2A2740] flex items-center justify-center text-xl flex-shrink-0">
                        {GAME_ICONS[reg.tournament.game] ?? '🎮'}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <Link to={`/tournaments/${reg.tournament.slug}`} className="text-sm font-bold text-white hover:text-[#8B5CF6] transition-colors font-['Syne'] truncate">
                          {reg.tournament.title}
                        </Link>
                        <span className={`text-[10px] font-bold uppercase tracking-widest ${reg.tournament.status === 'live' ? 'text-red-400' : reg.tournament.status === 'registration_open' ? 'text-emerald-400' : 'text-[#64607A]'}`}>
                          {reg.tournament.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-[#64607A]">
                        <span className="font-semibold text-white">{reg.team.name}</span>
                        {reg.team.tag && <span className="font-mono text-[#8B5CF6]">[{reg.team.tag}]</span>}
                        {reg.is_captain && <span className="text-amber-400 text-[10px] uppercase tracking-widest font-bold">Captain</span>}
                        <span>· {reg.roster_count} players</span>
                        {reg.slot_number && <span>· Slot #{reg.slot_number}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <RegStatusBadge status={reg.status} />
                      <Link to={`/tournaments/${reg.tournament.slug}`} className="text-xs text-[#64607A] hover:text-[#8B5CF6] transition-colors">
                        View →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* TAB 3: NOTIFICATIONS */}
        {activeTab === 'notifications' && (
          <div className="space-y-3">
            {notifications.length === 0 ? (
              <div className="text-center py-20 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
                <div className="text-4xl mb-3">🔔</div>
                <p className="text-sm font-semibold text-white mb-1">No Notifications Yet</p>
                <p className="text-xs text-[#64607A]">You will see roster invites, slot approvals, and tournament updates here.</p>
              </div>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  className={`p-4 rounded-xl border transition-colors ${n.is_read ? 'bg-[#101016] border-[#1E1B2E]' : 'bg-[#1A1825] border-[#7028E8]/30 shadow-[0_0_15px_rgba(112,40,232,0.05)]'}`}
                >
                  <div className="flex items-start gap-3">
                    {!n.is_read && <div className="w-1.5 h-1.5 rounded-full bg-[#7028E8] mt-1.5 flex-shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-semibold ${n.is_read ? 'text-[#96939F]' : 'text-white'}`}>{n.title}</p>
                      <p className="text-xs text-[#64607A] mt-0.5 leading-relaxed">{n.body}</p>
                      {n.link && <Link to={n.link} className="text-[10px] text-[#8B5CF6] mt-1 inline-block hover:underline font-semibold">View details →</Link>}
                    </div>
                    <span className="text-[10px] text-[#3D3A52] flex-shrink-0">{new Date(n.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {showCreateSquad && (
        <CreateSquadModal
          onClose={() => setShowCreateSquad(false)}
          onCreated={() => { fetchSquads(); setShowCreateSquad(false); }}
        />
      )}
      {showJoinSquad && (
        <JoinSquadModal
          initialCode={joinCode}
          onClose={() => setShowJoinSquad(false)}
          onJoined={() => { fetchSquads(); setShowJoinSquad(false); }}
        />
      )}
    </div>
  );
}

export default PlayerHubPage;
