import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Gamepad2,
  Shield,
  Key,
  CheckCircle2,
  AlertCircle,
  Save,
  LogOut,
  ExternalLink,
  Award,
  Swords,
  Clock,
  Sparkles,
  Camera,
  RefreshCw,
  Bell,
  Activity,
  Trash2,
  Globe,
  Smartphone,
  Laptop,
  Check,
  X,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getMe,
  updateProfile,
  uploadAvatar,
  changePassword,
  resendVerification,
  requestAccountDeletion,
  getActiveSessions,
  revokeAllSessions,
  getPlayerHistory,
} from '../../api/endpoints';
import type { User as UserType, PlayerHistoryResponse, UserSessionItem } from '../../types';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';
import { ProfileCompletionBanner } from '../../components/player/ProfileCompletionBanner';

type TabType = 'overview' | 'personal' | 'gaming' | 'security' | 'notifications' | 'activity';

export const UserProfilePage: React.FC = () => {
  const { user, logout, isAuthenticated, loading: authLoading, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Profile completion status
  const { status: profileStatus, refresh: refreshProfileStatus } = useProfileCompletion();
  // Show banner if URL has ?complete=1
  const showCompletionBanner = searchParams.get('complete') === '1' || (profileStatus !== null && !profileStatus.complete);

  // Active Tab
  const initialTab = (searchParams.get('tab') as TabType) || 'overview';
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);

  // Sync tab with URL
  const switchTab = (tab: TabType) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // Form Loading & Notification States
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Avatar Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  // Profile Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('India');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [discordId, setDiscordId] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');

  // Gaming Profile State
  const [inGameName, setInGameName] = useState('');
  const [gameUid, setGameUid] = useState('');
  const [primaryGame, setPrimaryGame] = useState('bgmi');
  const [preferredRole, setPreferredRole] = useState('Assaulter');
  const [gamingLinks, setGamingLinks] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  // Email Verification Resend
  const [sendingVerifyEmail, setSendingVerifyEmail] = useState(false);
  const [verifyEmailSent, setVerifyEmailSent] = useState(false);

  // Account Deletion Request State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletionRequested, setDeletionRequested] = useState(false);

  // Sessions State
  const [sessionsData, setSessionsData] = useState<{ current_session: any; sessions: UserSessionItem[] } | null>(null);
  const [revokingSessions, setRevokingSessions] = useState(false);

  // Player Tournament History State
  const [playerHistory, setPlayerHistory] = useState<PlayerHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Notifications Preferences State
  const [notifications, setNotifications] = useState({
    tournament_alerts: true,
    match_fixtures: true,
    squad_invites: true,
    platform_updates: false,
  });

  // Unsaved Changes Tracking
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Initialize fields from user context
  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setDisplayName(user.display_name || user.name || '');
      setPhone(user.phone || '');
      setCountry(user.country || 'India');
      setState(user.state || '');
      setCity(user.city || '');
      setDiscordId(user.discord_id || '');
      setPreferredLanguage(user.preferred_language || 'English');

      setInGameName(user.in_game_name || '');
      setGameUid(user.game_uid || '');
      setPrimaryGame(user.primary_game || 'bgmi');
      setPreferredRole(user.preferred_role || 'Assaulter');
      setGamingLinks(user.gaming_profile_links || '');
      setAvatarUrl(user.avatar_url || '');

      setDeletionRequested(user.account_deletion_requested || false);

      if (user.notification_preferences) {
        try {
          const parsed = JSON.parse(user.notification_preferences);
          setNotifications((prev) => ({ ...prev, ...parsed }));
        } catch {
          // ignore parsing error
        }
      }
      setHasUnsavedChanges(false);
    }
  }, [user]);

  // Load Sessions and History on tab activation
  useEffect(() => {
    if (activeTab === 'security' && isAuthenticated) {
      getActiveSessions()
        .then(setSessionsData)
        .catch(() => {});
    }
    if ((activeTab === 'gaming' || activeTab === 'overview' || activeTab === 'activity') && isAuthenticated) {
      setHistoryLoading(true);
      getPlayerHistory()
        .then(setPlayerHistory)
        .catch(() => {})
        .finally(() => setHistoryLoading(false));
    }
  }, [activeTab, isAuthenticated]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated && !user) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center p-4">
        <div className="text-center max-w-sm rounded-3xl bg-[#101016] border border-[#24212D] p-8 shadow-[0_0_50px_rgba(112,40,232,0.15)]">
          <Shield size={44} className="text-[#8B5CF6] mx-auto mb-3" />
          <h2 className="text-lg font-bold text-white font-display mb-1">Account Authentication Required</h2>
          <p className="text-xs text-[#96939F] mb-6">Sign in to manage your esports profile and account settings.</p>
          <Link
            to="/login"
            className="inline-block w-full py-3 rounded-full bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-90 shadow-[0_0_20px_rgba(112,40,232,0.4)] transition-all"
          >
            Sign In to Account
          </Link>
        </div>
      </div>
    );
  }

  // Handle Avatar File Upload
  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setSaveError('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSaveError('Image size exceeds 5MB limit.');
      return;
    }

    setUploadingAvatar(true);
    setSaveError(null);
    try {
      const res = await uploadAvatar(file);
      setAvatarUrl(res.avatar_url);
      setAvatarError(false);
      setSaveSuccess('Profile picture updated successfully!');
      setTimeout(() => setSaveSuccess(null), 4000);
      if (refreshUser) await refreshUser();
    } catch (err: any) {
      setSaveError(err?.response?.data?.detail || 'Failed to upload profile picture.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Handle Profile Save
  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const payload: Partial<UserType> = {
        first_name: firstName.trim() || undefined,
        last_name: lastName.trim() || undefined,
        display_name: displayName.trim() || undefined,
        phone: phone.trim() || undefined,
        country: country.trim() || undefined,
        state: state.trim() || undefined,
        city: city.trim() || undefined,
        discord_id: discordId.trim() || undefined,
        preferred_language: preferredLanguage,
        in_game_name: inGameName.trim() || undefined,
        game_uid: gameUid.trim() || undefined,
        primary_game: primaryGame,
        preferred_role: preferredRole,
        gaming_profile_links: gamingLinks.trim() || undefined,
        notification_preferences: JSON.stringify(notifications),
        avatar_url: avatarUrl.trim() || undefined,
      };

      await updateProfile(payload);
      setHasUnsavedChanges(false);
      setSaveSuccess('Profile changes saved successfully!');
      setTimeout(() => setSaveSuccess(null), 4000);
      if (refreshUser) await refreshUser();
      refreshProfileStatus(); // update profile completion status
    } catch (err: any) {
      setSaveError(err?.response?.data?.detail || 'Failed to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  // Reset to current user values
  const handleDiscardChanges = () => {
    if (user) {
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setDisplayName(user.display_name || user.name || '');
      setPhone(user.phone || '');
      setCountry(user.country || 'India');
      setState(user.state || '');
      setCity(user.city || '');
      setDiscordId(user.discord_id || '');
      setPreferredLanguage(user.preferred_language || 'English');
      setInGameName(user.in_game_name || '');
      setGameUid(user.game_uid || '');
      setPrimaryGame(user.primary_game || 'bgmi');
      setPreferredRole(user.preferred_role || 'Assaulter');
      setGamingLinks(user.gaming_profile_links || '');
      setAvatarUrl(user.avatar_url || '');
      setHasUnsavedChanges(false);
    }
  };

  // Handle Password Change
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }

    setPwLoading(true);
    setPwError(null);
    setPwSuccess(false);

    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPwSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPwSuccess(false), 4000);
    } catch (err: any) {
      setPwError(err?.response?.data?.detail || 'Failed to change password.');
    } finally {
      setPwLoading(false);
    }
  };

  // Resend Email Verification
  const handleResendEmail = async () => {
    setSendingVerifyEmail(true);
    try {
      await resendVerification();
      setVerifyEmailSent(true);
      setTimeout(() => setVerifyEmailSent(false), 5000);
    } catch {
      setSaveError('Could not send verification email right now. Please try again later.');
    } finally {
      setSendingVerifyEmail(false);
    }
  };

  // Revoke All Other Sessions
  const handleRevokeSessions = async () => {
    setRevokingSessions(true);
    try {
      await revokeAllSessions();
      const updated = await getActiveSessions();
      setSessionsData(updated);
      setSaveSuccess('All other device sessions revoked.');
      setTimeout(() => setSaveSuccess(null), 4000);
    } catch {
      setSaveError('Failed to revoke sessions.');
    } finally {
      setRevokingSessions(false);
    }
  };

  // Confirm Account Deletion
  const handleConfirmDeletion = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    try {
      await requestAccountDeletion();
      setDeletionRequested(true);
      setDeleteModalOpen(false);
      setSaveSuccess('Account deletion request registered.');
      if (refreshUser) await refreshUser();
    } catch (err: any) {
      setSaveError(err?.response?.data?.detail || 'Failed to submit deletion request.');
    }
  };

  const initial = user?.name ? user.name[0].toUpperCase() : 'U';

  return (
    <div className="min-h-screen bg-[#08080D] text-[#F5F4F8] pt-24 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Sticky Unsaved Changes Bar */}
        {hasUnsavedChanges && (
          <div className="sticky top-20 z-40 p-4 rounded-2xl bg-[#7028E8]/90 backdrop-blur-md border border-[#8B5CF6] text-white flex items-center justify-between shadow-[0_10px_30px_rgba(112,40,232,0.5)] animate-in slide-in-from-top-4 duration-200">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Sparkles size={16} className="text-[#00F0FF]" />
              <span>You have unsaved changes in your profile.</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDiscardChanges}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#E2E8F0] hover:text-white bg-black/30 hover:bg-black/50 transition-colors"
              >
                Discard
              </button>
              <button
                onClick={() => handleSaveProfile()}
                disabled={saving}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-black bg-[#00F0FF] hover:bg-[#38bdf8] transition-colors flex items-center gap-1.5"
              >
                {saving ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
                <span>Save</span>
              </button>
            </div>
          </div>
        )}

        {/* Global Success / Error Alerts */}
        {saveSuccess && (
          <div className="p-4 rounded-2xl bg-green-500/10 border border-green-500/30 text-xs text-green-400 flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{saveSuccess}</span>
          </div>
        )}

        {saveError && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{saveError}</span>
          </div>
        )}

        {deletionRequested && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-400 flex items-center gap-2">
            <ShieldAlert size={16} />
            <span>
              An account deletion request is active for this account. Your data is queued for processing per retention policies.
            </span>
          </div>
        )}

        {/* Header Profile Identity Banner */}
        <div className="relative rounded-3xl bg-[#101016] border border-[#24212D] overflow-hidden p-6 sm:p-8">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#7028E8]/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
              {/* Avatar with Upload Hover Trigger */}
              <div className="relative group">
                {avatarUrl && !avatarError ? (
                  <img
                    src={avatarUrl}
                    alt={user?.name || 'User'}
                    onError={() => setAvatarError(true)}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-2 border-[#8B5CF6]/50 shadow-[0_0_25px_rgba(112,40,232,0.4)]"
                  />
                ) : (
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-br from-[#7028E8] to-[#8B5CF6] text-white flex items-center justify-center text-3xl font-black shadow-[0_0_25px_rgba(112,40,232,0.4)]">
                    {initial}
                  </div>
                )}

                {/* Upload Button Overlay */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="absolute inset-0 rounded-2xl bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-white cursor-pointer"
                  title="Upload New Avatar"
                >
                  {uploadingAvatar ? (
                    <RefreshCw size={18} className="animate-spin text-[#00F0FF]" />
                  ) : (
                    <>
                      <Camera size={18} className="text-[#00F0FF]" />
                      <span>Change</span>
                    </>
                  )}
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleAvatarFileChange}
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                />

                <span className="absolute -bottom-1 -right-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-green-500 text-black shadow-sm">
                  {user?.status || 'Active'}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-center sm:justify-start gap-2.5 mb-1.5 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-black text-white font-display">
                    {displayName || user?.name || 'Esports Player'}
                  </h1>
                  {user?.email_verified ? (
                    <span className="flex items-center gap-1 text-[10px] text-green-400 font-bold bg-green-500/10 px-2.5 py-0.5 rounded-full border border-green-500/30">
                      <CheckCircle2 size={11} /> Email Verified
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-400 font-bold bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                      Email Pending
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#96939F] font-mono mb-3">{user?.email}</p>

                <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                  <span className="px-3 py-1 rounded-xl bg-[#181722] border border-[#24212D] text-[10px] font-bold uppercase tracking-wider text-[#C4B5FD]">
                    Role: {user?.role ? user.role.replace('_', ' ') : 'Client'}
                  </span>
                  {inGameName && (
                    <span className="px-3 py-1 rounded-xl bg-[#7028E8]/20 border border-[#8B5CF6]/30 text-[10px] font-bold text-white flex items-center gap-1.5">
                      <Gamepad2 size={13} className="text-[#00F0FF]" /> {inGameName}
                    </span>
                  )}
                  {gameUid && (
                    <span className="px-3 py-1 rounded-xl bg-[#0D0D14] border border-[#24212D] text-[10px] font-mono text-[#CBD5E1]">
                      UID: {gameUid}
                    </span>
                  )}
                  {preferredRole && (
                    <span className="px-3 py-1 rounded-xl bg-[#101016] border border-[#24212D] text-[10px] font-bold text-[#E2E8F0]">
                      {preferredRole}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to="/player/hub"
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-colors flex items-center gap-2 shadow-[0_0_15px_rgba(112,40,232,0.4)]"
              >
                <Swords size={14} /> My Squad &amp; Hub
              </Link>
              <button
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="p-2.5 rounded-xl text-xs font-bold text-red-400 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 transition-colors"
                title="Sign Out"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* 6 Tabs Navigation Bar */}
        <div className="flex items-center gap-1.5 border-b border-[#24212D] overflow-x-auto pb-px">
          {[
            { id: 'overview', label: 'Profile Overview', icon: User },
            { id: 'personal', label: 'Personal Information', icon: Mail },
            { id: 'gaming', label: 'Gaming Profile', icon: Gamepad2 },
            { id: 'security', label: 'Account & Security', icon: Shield },
            { id: 'notifications', label: 'Notifications', icon: Bell },
            { id: 'activity', label: 'Activity & Audit', icon: Activity },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => switchTab(tab.id as TabType)}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-bold tracking-wider transition-all border-b-2 whitespace-nowrap ${
                  isActive
                    ? 'border-[#7028E8] text-white bg-[#7028E8]/10 rounded-t-xl shadow-[0_-4px_12px_rgba(112,40,232,0.15)]'
                    : 'border-transparent text-[#96939F] hover:text-[#CBD5E1] hover:bg-[#101016]/50 rounded-t-xl'
                }`}
              >
                <Icon size={14} className={isActive ? 'text-[#00F0FF]' : 'text-[#64616F]'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ==================================================================== */}
        {/* TAB 1: PROFILE OVERVIEW */}
        {/* ==================================================================== */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Identity Card */}
            <div className="p-6 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#1D1B26]">
                <h3 className="text-xs font-black uppercase tracking-wider text-white font-display flex items-center gap-2">
                  <User size={14} className="text-[#8B5CF6]" /> Account Details
                </h3>
                <button
                  onClick={() => switchTab('personal')}
                  className="text-[11px] font-bold text-[#8B5CF6] hover:text-[#C4B5FD] transition-colors"
                >
                  Edit
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Full Name</span>
                  <span className="text-white font-semibold">
                    {[firstName, lastName].filter(Boolean).join(' ') || displayName || user?.name || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Email Address</span>
                  <span className="text-white font-mono">{user?.email}</span>
                </div>
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Phone Number</span>
                  <span className="text-white">{phone || 'Not provided'}</span>
                </div>
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Location</span>
                  <span className="text-white">
                    {[city, state, country].filter(Boolean).join(', ') || 'India'}
                  </span>
                </div>
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Language</span>
                  <span className="text-white">{preferredLanguage}</span>
                </div>
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Member Since</span>
                  <span className="text-white">
                    {user?.created_at ? new Date(user.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : 'Recent'}
                  </span>
                </div>
              </div>
            </div>

            {/* Esports Credentials Card */}
            <div className="p-6 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#1D1B26]">
                <h3 className="text-xs font-black uppercase tracking-wider text-white font-display flex items-center gap-2">
                  <Gamepad2 size={14} className="text-[#00F0FF]" /> Esports Profile
                </h3>
                <button
                  onClick={() => switchTab('gaming')}
                  className="text-[11px] font-bold text-[#00F0FF] hover:underline transition-colors"
                >
                  Edit
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">In-Game Name</span>
                  <span className="text-white font-bold text-sm text-[#00F0FF]">{inGameName || 'No IGN Set'}</span>
                </div>
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Game UID</span>
                  <span className="text-white font-mono">{gameUid || 'Not configured'}</span>
                </div>
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Primary Game</span>
                  <span className="text-white uppercase font-bold">{primaryGame.replace('_', ' ')}</span>
                </div>
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Preferred Tactical Role</span>
                  <span className="text-white font-semibold">{preferredRole || 'Assaulter'}</span>
                </div>
                <div>
                  <span className="text-[#96939F] text-[10px] uppercase font-bold tracking-wider block">Primary Squad</span>
                  {playerHistory?.primary_squad ? (
                    <span className="text-white font-bold flex items-center gap-1.5 mt-0.5">
                      <Swords size={12} className="text-[#7028E8]" />
                      {playerHistory.primary_squad.name} [{playerHistory.primary_squad.tag}]
                    </span>
                  ) : (
                    <span className="text-[#96939F]">No team association yet</span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Status & Stats Card */}
            <div className="p-6 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
              <div className="pb-3 border-b border-[#1D1B26]">
                <h3 className="text-xs font-black uppercase tracking-wider text-white font-display flex items-center gap-2">
                  <Award size={14} className="text-amber-400" /> Platform Record
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-[#0D0D14] border border-[#24212D]">
                  <span className="text-[10px] text-[#96939F] uppercase font-bold block">Tournaments</span>
                  <span className="text-xl font-black text-white font-display">
                    {playerHistory?.stats?.total_tournaments || 0}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#0D0D14] border border-[#24212D]">
                  <span className="text-[10px] text-[#96939F] uppercase font-bold block">Confirmed Slots</span>
                  <span className="text-xl font-black text-[#10B981] font-display">
                    {playerHistory?.stats?.confirmed_slots || 0}
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#1D1B26]">
                  <span className="text-[#96939F]">Auth Method</span>
                  <span className="font-bold text-white uppercase">{user?.auth_provider || 'Email'}</span>
                </div>
                <div className="flex items-center justify-between text-xs py-1.5 border-b border-[#1D1B26]">
                  <span className="text-[#96939F]">Account ID</span>
                  <span className="font-mono text-[#CBD5E1]">#{user?.id}</span>
                </div>
                <div className="flex items-center justify-between text-xs py-1.5">
                  <span className="text-[#96939F]">Status</span>
                  <span className="text-green-400 font-bold uppercase text-[10px]">Verified Operational</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 2: PERSONAL INFORMATION */}
        {/* ==================================================================== */}
        {activeTab === 'personal' && (
          <form onSubmit={handleSaveProfile} className="p-6 sm:p-8 rounded-3xl bg-[#101016] border border-[#24212D] space-y-6">
            <div className="pb-4 border-b border-[#1D1B26] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-white font-display">
                  Personal Information &amp; Official Identity
                </h3>
                <p className="text-xs text-[#96939F] mt-0.5">
                  Your identity for tournament verification, certificate issuance and payouts.
                </p>
              </div>
            </div>

            {/* Names */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  First Name
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  placeholder="e.g. John"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/60 transition-colors"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Last Name
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  placeholder="e.g. Doe"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/60 transition-colors"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  placeholder="e.g. ShadowStrike"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/60 transition-colors"
                />
              </div>
            </div>

            {/* Contact & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Email Address (Primary Account Key)
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0D14] border border-[#24212D] text-[#A6A3AF] text-xs font-mono cursor-not-allowed"
                  />
                  {user?.email_verified ? (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-green-400 flex items-center gap-1">
                      <Check size={12} /> Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendEmail}
                      disabled={sendingVerifyEmail || verifyEmailSent}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#8B5CF6] hover:underline"
                    >
                      {verifyEmailSent ? 'Email Sent' : sendingVerifyEmail ? 'Sending...' : 'Verify Email'}
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Phone / WhatsApp Number <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/60 transition-colors"
                />
                <p className="text-[10px] text-[#6B6875] mt-1">Include country code (e.g. +91 for India). Required for tournament registration.</p>
              </div>
            </div>

            {/* Geographic Details & Language */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Country
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]/60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  State / Province
                </label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => {
                    setState(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  placeholder="e.g. Maharashtra"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]/60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  placeholder="e.g. Mumbai"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]/60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Preferred Language
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => {
                    setPreferredLanguage(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]/60"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Tamil">Tamil</option>
                  <option value="Telugu">Telugu</option>
                  <option value="Kannada">Kannada</option>
                  <option value="Bengali">Bengali</option>
                  <option value="Spanish">Spanish</option>
                </select>
              </div>
            </div>

            {/* Custom Avatar URL option */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                Profile Avatar URL (or use image upload in header)
              </label>
              <input
                type="text"
                value={avatarUrl}
                onChange={(e) => {
                  setAvatarUrl(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                placeholder="https://.../my-avatar.png"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/60"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={handleDiscardChanges}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-[#A6A3AF] bg-[#181722] hover:text-white transition-colors"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-90 shadow-[0_0_20px_rgba(112,40,232,0.4)] disabled:opacity-50 transition-all"
              >
                <Save size={14} />
                <span>{saving ? 'Saving...' : 'Save Personal Details'}</span>
              </button>
            </div>
          </form>
        )}

        {/* ==================================================================== */}
        {/* TAB 3: GAMING PROFILE */}
        {/* ==================================================================== */}
        {activeTab === 'gaming' && (
          <div className="space-y-8">
            {/* Profile completion banner — only shown when profile is incomplete */}
            {showCompletionBanner && profileStatus && !profileStatus.complete && (
              <ProfileCompletionBanner
                status={profileStatus}
                actionLabel="joining or creating squads"
                className="mb-2"
              />
            )}
            <form onSubmit={handleSaveProfile} className="p-6 sm:p-8 rounded-3xl bg-[#101016] border border-[#24212D] space-y-6">
              <div className="pb-4 border-b border-[#1D1B26]">
                <h3 className="text-sm font-bold uppercase tracking-wider text-white font-display flex items-center gap-2">
                  <Gamepad2 size={16} className="text-[#00F0FF]" /> Competitive Esports Credentials
                </h3>
                <p className="text-xs text-[#96939F] mt-0.5">
                  Configure your in-game identity and preferred roster role for tournament registrations and scouting.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Primary Game <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={primaryGame}
                    onChange={(e) => {
                      setPrimaryGame(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]/60"
                  >
                    <option value="bgmi">BGMI / PUBG Mobile</option>
                    <option value="free_fire">Free Fire MAX</option>
                    <option value="valorant">VALORANT</option>
                    <option value="apex_legends">Apex Legends</option>
                    <option value="cs2">Counter-Strike 2</option>
                    <option value="custom">Other Esports Title</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    In-Game Name (IGN) <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={inGameName}
                    onChange={(e) => {
                      setInGameName(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="e.g. MortaL_OP"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Game UID / Account ID <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={gameUid}
                    onChange={(e) => {
                      setGameUid(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="e.g. 5123456789"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs font-mono placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Preferred Tactical Role
                  </label>
                  <select
                    value={preferredRole}
                    onChange={(e) => {
                      setPreferredRole(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]/60"
                  >
                    <option value="Assaulter">Assaulter / Entry Fragger</option>
                    <option value="IGL">In-Game Leader (IGL)</option>
                    <option value="Sniper">Sniper / Marksman</option>
                    <option value="Support">Support / Utility</option>
                    <option value="Anchor">Anchor / Flanker</option>
                  </select>
                </div>
              </div>

              {/* Discord & Social Gaming Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Discord Username / Tag
                  </label>
                  <input
                    type="text"
                    value={discordId}
                    onChange={(e) => {
                      setDiscordId(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="username or handle"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Gaming Profile Links (Steam, Liquipedia, Tracker)
                  </label>
                  <input
                    type="text"
                    value={gamingLinks}
                    onChange={(e) => {
                      setGamingLinks(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="https://tracker.gg/..., https://liquipedia.net/..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs placeholder-[#6B6875] focus:outline-none focus:border-[#8B5CF6]/60"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-90 shadow-[0_0_20px_rgba(112,40,232,0.4)] disabled:opacity-50 transition-all"
                >
                  <Save size={14} />
                  <span>{saving ? 'Saving...' : 'Save Gaming Profile'}</span>
                </button>
              </div>
            </form>

            {/* Real Tournament Participation History */}
            <div className="p-6 sm:p-8 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#1D1B26]">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-white font-display flex items-center gap-2">
                    <Award size={15} className="text-amber-400" /> Tournament Participation History
                  </h3>
                  <p className="text-xs text-[#96939F] mt-0.5">
                    Live historical records from official Lumen Forge TMS registrations and rosters.
                  </p>
                </div>
                <Link
                  to="/tournaments"
                  className="text-xs font-bold text-[#8B5CF6] hover:text-[#C4B5FD] flex items-center gap-1"
                >
                  Browse Events <ChevronRight size={13} />
                </Link>
              </div>

              {historyLoading ? (
                <div className="py-8 text-center text-xs text-[#96939F] flex items-center justify-center gap-2">
                  <RefreshCw size={14} className="animate-spin text-[#7028E8]" />
                  <span>Loading tournament records...</span>
                </div>
              ) : playerHistory?.tournaments && playerHistory.tournaments.length > 0 ? (
                <div className="divide-y divide-[#1D1B26] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-[10px] font-bold uppercase tracking-wider text-[#96939F] pb-2">
                        <th className="py-2.5">Tournament</th>
                        <th className="py-2.5">Game</th>
                        <th className="py-2.5">Registered Squad</th>
                        <th className="py-2.5">Slot</th>
                        <th className="py-2.5">Status</th>
                        <th className="py-2.5 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#181722]">
                      {playerHistory.tournaments.map((t) => (
                        <tr key={t.registration_id} className="hover:bg-[#181722]/40 transition-colors">
                          <td className="py-3 font-semibold text-white">
                            <Link to={`/tournaments/${t.tournament_slug}`} className="hover:text-[#00F0FF] transition-colors">
                              {t.tournament_title}
                            </Link>
                          </td>
                          <td className="py-3 uppercase text-[#96939F]">{t.game}</td>
                          <td className="py-3 text-[#CBD5E1]">{t.team_name}</td>
                          <td className="py-3 font-mono text-[#A6A3AF]">{t.slot_number ? `#${t.slot_number}` : '—'}</td>
                          <td className="py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                t.registration_status === 'confirmed'
                                  ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                                  : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                              }`}
                            >
                              {t.registration_status}
                            </span>
                          </td>
                          <td className="py-3 text-right text-[#96939F] font-mono">
                            {new Date(t.registered_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-10 text-center rounded-2xl bg-[#0D0D14] border border-[#24212D] p-6 space-y-2">
                  <Swords size={32} className="mx-auto text-[#4E4B59]" />
                  <p className="text-xs font-semibold text-white">No Tournament Registrations Found</p>
                  <p className="text-[11px] text-[#96939F] max-w-sm mx-auto">
                    You have not registered for any tournaments yet. Join open tournaments from the Tournament directory or register with your squad.
                  </p>
                  <div className="pt-2">
                    <Link
                      to="/tournaments"
                      className="inline-block px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#181722] border border-[#24212D] hover:border-[#8B5CF6]/50 transition-colors"
                    >
                      Find Open Tournaments
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 4: ACCOUNT & SECURITY */}
        {/* ==================================================================== */}
        {activeTab === 'security' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Password Change Card */}
            <form onSubmit={handlePasswordSubmit} className="p-6 sm:p-8 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
              <div className="pb-3 border-b border-[#1D1B26]">
                <h3 className="text-xs font-black uppercase tracking-wider text-white font-display flex items-center gap-2">
                  <Key size={14} className="text-[#8B5CF6]" /> Change Password
                </h3>
                <p className="text-[11px] text-[#96939F] mt-0.5">
                  Update your account password. Must contain at least 8 characters.
                </p>
              </div>

              {pwSuccess && (
                <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/30 text-xs text-green-400 flex items-center gap-2">
                  <CheckCircle2 size={14} /> Password updated successfully!
                </div>
              )}

              {pwError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-center gap-2">
                  <AlertCircle size={14} /> {pwError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#96939F] mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]/60"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#96939F] mb-1">
                  New Password (min 8 characters)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]/60"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#96939F] mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]/60"
                  required
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={pwLoading}
                  className="w-full py-2.5 rounded-xl bg-[#181722] border border-[#24212D] text-white text-xs font-bold hover:border-[#8B5CF6]/50 transition-colors disabled:opacity-50"
                >
                  {pwLoading ? 'Updating Password...' : 'Update Password'}
                </button>
              </div>
            </form>

            {/* Verification Status & Connected Accounts */}
            <div className="space-y-6">
              <div className="p-6 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
                <div className="pb-3 border-b border-[#1D1B26]">
                  <h3 className="text-xs font-black uppercase tracking-wider text-white font-display flex items-center gap-2">
                    <Shield size={14} className="text-green-400" /> Account Security State
                  </h3>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-[#1D1B26]">
                    <div>
                      <span className="text-white font-bold block">Email Verification</span>
                      <span className="text-[11px] text-[#96939F]">{user?.email}</span>
                    </div>
                    {user?.email_verified ? (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-green-500/20 text-green-400 border border-green-500/30 flex items-center gap-1">
                        <Check size={11} /> Verified
                      </span>
                    ) : (
                      <button
                        onClick={handleResendEmail}
                        disabled={sendingVerifyEmail || verifyEmailSent}
                        className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30 transition-colors"
                      >
                        {verifyEmailSent ? 'Sent' : 'Verify'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between py-2 border-b border-[#1D1B26]">
                    <div>
                      <span className="text-white font-bold block">Mobile / WhatsApp</span>
                      <span className="text-[11px] text-[#96939F]">{phone || 'Not configured'}</span>
                    </div>
                    <span className="text-[10px] font-bold text-[#96939F]">
                      {phone ? 'Provided' : 'Optional'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2">
                    <div>
                      <span className="text-white font-bold block">Google OAuth Provider</span>
                      <span className="text-[11px] text-[#96939F]">
                        {user?.auth_provider === 'google' ? 'Connected via Google' : 'Standard Email Auth'}
                      </span>
                    </div>
                    {user?.auth_provider === 'google' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#4285F4]/20 text-[#4285F4] border border-[#4285F4]/30">
                        Linked
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#96939F]">Not Linked</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Active Sessions Card */}
              <div className="p-6 rounded-3xl bg-[#101016] border border-[#24212D] space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#1D1B26]">
                  <h3 className="text-xs font-black uppercase tracking-wider text-white font-display flex items-center gap-2">
                    <Laptop size={14} className="text-[#00F0FF]" /> Active Sessions
                  </h3>
                  <button
                    onClick={handleRevokeSessions}
                    disabled={revokingSessions}
                    className="text-[10px] font-bold text-red-400 hover:underline"
                  >
                    {revokingSessions ? 'Revoking...' : 'Revoke Other Sessions'}
                  </button>
                </div>

                <div className="space-y-2 text-xs">
                  {sessionsData?.current_session && (
                    <div className="p-3 rounded-2xl bg-[#0D0D14] border border-[#24212D] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Smartphone size={16} className="text-green-400" />
                        <div>
                          <div className="font-semibold text-white">Current Session</div>
                          <div className="text-[10px] text-[#96939F] font-mono">
                            IP: {sessionsData.current_session.ip_address}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-green-500/20 text-green-400 border border-green-500/30">
                        Active Now
                      </span>
                    </div>
                  )}

                  {sessionsData?.sessions && sessionsData.sessions.length > 0 ? (
                    sessionsData.sessions.slice(0, 3).map((s) => (
                      <div key={s.id} className="p-3 rounded-2xl bg-[#0D0D14] border border-[#24212D] flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-white">{s.device_info.split(' ')[0] || 'Browser'}</div>
                          <div className="text-[10px] text-[#96939F] font-mono">IP: {s.ip_address}</div>
                        </div>
                        <span className="text-[10px] text-[#96939F]">
                          {new Date(s.last_active).toLocaleDateString()}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[11px] text-[#96939F]">No other active sessions detected.</p>
                  )}
                </div>
              </div>

              {/* Danger Zone: Account Deletion */}
              <div className="p-6 rounded-3xl bg-red-950/20 border border-red-500/30 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-red-400 uppercase tracking-wider">
                  <Trash2 size={14} /> Danger Zone: Request Deletion
                </div>
                <p className="text-[11px] text-[#CBD5E1]">
                  Request removal of your esports account and associated profile records. Subject to tournament integrity and retention policies.
                </p>
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(true)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-red-400 bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 transition-colors"
                >
                  Request Account Deletion
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 5: NOTIFICATIONS */}
        {/* ==================================================================== */}
        {activeTab === 'notifications' && (
          <div className="max-w-2xl p-6 sm:p-8 rounded-3xl bg-[#101016] border border-[#24212D] space-y-6">
            <div className="pb-4 border-b border-[#1D1B26]">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white font-display flex items-center gap-2">
                <Bell size={16} className="text-[#8B5CF6]" /> Esports Notification Preferences
              </h3>
              <p className="text-xs text-[#96939F] mt-0.5">
                Choose what alerts and announcements you receive via email and system notifications.
              </p>
            </div>

            <div className="space-y-4">
              {[
                {
                  key: 'tournament_alerts',
                  title: 'Tournament Announcements & Bracket Releases',
                  desc: 'Notifications when new tournaments open registration and brackets are published.',
                },
                {
                  key: 'match_fixtures',
                  title: 'Match Schedules & Room ID Alerts',
                  desc: 'Real-time room credentials and match schedule notifications for your squad.',
                },
                {
                  key: 'squad_invites',
                  title: 'Squad Invitations & Roster Requests',
                  desc: 'Alerts when team captains invite you to join a tournament squad.',
                },
                {
                  key: 'platform_updates',
                  title: 'Platform & Feature Updates',
                  desc: 'Occasional product updates from Lumen Forge Studios.',
                },
              ].map((item) => {
                const isChecked = (notifications as any)[item.key];
                return (
                  <div
                    key={item.key}
                    onClick={() => {
                      setNotifications((prev) => ({
                        ...prev,
                        [item.key]: !isChecked,
                      }));
                      setHasUnsavedChanges(true);
                    }}
                    className="p-4 rounded-2xl bg-[#0D0D14] border border-[#24212D] flex items-center justify-between cursor-pointer hover:border-[#8B5CF6]/40 transition-colors"
                  >
                    <div className="pr-4">
                      <div className="text-xs font-bold text-white">{item.title}</div>
                      <div className="text-[11px] text-[#96939F] mt-0.5">{item.desc}</div>
                    </div>
                    <div
                      className={`w-10 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                        isChecked ? 'bg-[#7028E8]' : 'bg-[#24212D]'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          isChecked ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => handleSaveProfile()}
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-90 shadow-[0_0_20px_rgba(112,40,232,0.4)] disabled:opacity-50 transition-all"
              >
                <Save size={14} />
                <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 6: ACTIVITY & AUDIT */}
        {/* ==================================================================== */}
        {activeTab === 'activity' && (
          <div className="p-6 sm:p-8 rounded-3xl bg-[#101016] border border-[#24212D] space-y-6">
            <div className="pb-4 border-b border-[#1D1B26]">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white font-display flex items-center gap-2">
                <Activity size={16} className="text-[#00F0FF]" /> Account Activity History
              </h3>
              <p className="text-xs text-[#96939F] mt-0.5">
                Chronological log of account security events and tournament interactions.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex gap-4 p-4 rounded-2xl bg-[#0D0D14] border border-[#24212D]">
                <Clock size={16} className="text-[#7028E8] shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-white">Last Account Login</div>
                  <div className="text-[#96939F]">
                    {user?.last_login_at ? new Date(user.last_login_at).toLocaleString() : 'Active session'}
                  </div>
                  {user?.last_login_ip && (
                    <div className="text-[10px] text-[#A6A3AF] font-mono">Origin IP: {user.last_login_ip}</div>
                  )}
                </div>
              </div>

              <div className="flex gap-4 p-4 rounded-2xl bg-[#0D0D14] border border-[#24212D]">
                <Sparkles size={16} className="text-green-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-white">Profile Identity Synchronized</div>
                  <div className="text-[#96939F]">
                    {user?.updated_at ? new Date(user.updated_at).toLocaleString() : 'Up to date'}
                  </div>
                  <div className="text-[10px] text-[#A6A3AF]">All personal and gaming credentials persisted.</div>
                </div>
              </div>

              <div className="flex gap-4 p-4 rounded-2xl bg-[#0D0D14] border border-[#24212D]">
                <Shield size={16} className="text-[#8B5CF6] shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-white">Account Created</div>
                  <div className="text-[#96939F]">
                    {user?.created_at ? new Date(user.created_at).toLocaleString() : 'Operational'}
                  </div>
                  <div className="text-[10px] text-[#A6A3AF]">
                    Registered via {user?.auth_provider === 'google' ? 'Google OAuth 2.0' : 'Email Authentication'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Confirm Account Deletion Request */}
        {deleteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-md rounded-3xl bg-[#101016] border border-red-500/50 p-6 sm:p-8 space-y-5 shadow-[0_0_50px_rgba(239,68,68,0.3)]">
              <div className="flex items-center gap-3 text-red-400">
                <AlertCircle size={28} />
                <h3 className="text-lg font-bold text-white font-display">Confirm Account Deletion Request</h3>
              </div>

              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                This action flags your account for deletion. Tournament records, match statistics, and team registrations may be retained per esports competition integrity rules.
              </p>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Type <span className="text-red-400 font-mono">DELETE</span> to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A10] border border-[#24212D] text-white text-xs font-mono focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteModalOpen(false);
                    setDeleteConfirmText('');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#A6A3AF] bg-[#181722] hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeletion}
                  disabled={deleteConfirmText !== 'DELETE'}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-40 transition-colors"
                >
                  Submit Request
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserProfilePage;
