import React, { useState, useEffect } from 'react';
import {
  X, Trophy, Gamepad2, Calendar, Users, DollarSign, Layers,
  CheckCircle2, Shield, Settings, History, Info, Clock, AlertCircle,
  ExternalLink, Mail, MessageSquare, Globe, Award
} from 'lucide-react';
import apiClient from '../../api/client';
import { updateTournament, getTournamentDetail, getTournamentAuditLogs } from '../../api/endpoints';
import { MediaUpload } from '../../components/ui/MediaUpload';
import type { TournamentListItem } from '../../types';

interface TournamentEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: TournamentListItem | null;
  onUpdated: (tourney: any) => void;
}

type ModalTab = 'basic' | 'registration' | 'financials' | 'format' | 'audit';

export const TournamentEditModal: React.FC<TournamentEditModalProps> = ({
  isOpen,
  onClose,
  tournament,
  onUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('basic');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Section A: Basic Info
  const [title, setTitle] = useState('');
  const [game, setGame] = useState('bgmi');
  const [description, setDescription] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [region, setRegion] = useState('South Asia');
  const [contactEmail, setContactEmail] = useState('');
  const [discordUrl, setDiscordUrl] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [rules, setRules] = useState('');

  // Section B: Registration Configuration
  const [isPaid, setIsPaid] = useState(false);
  const [entryFee, setEntryFee] = useState<number>(0);
  const [currency, setCurrency] = useState('INR');
  const [regStart, setRegStart] = useState('');
  const [regEnd, setRegEnd] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minTeams, setMinTeams] = useState<number>(2);
  const [maxTeams, setMaxTeams] = useState<number>(32);
  const [minPlayers, setMinPlayers] = useState<number>(4);
  const [maxPlayers, setMaxPlayers] = useState<number>(6);
  const [requiredStarters, setRequiredStarters] = useState<number>(4);
  const [maxSubstitutes, setMaxSubstitutes] = useState<number>(2);
  const [autoApprove, setAutoApprove] = useState(false);
  const [status, setStatus] = useState('registration_open');

  // Section C: Financials & Prize Pool
  const [prizePool, setPrizePool] = useState<number>(50000);
  const [prizeDistribution, setPrizeDistribution] = useState('');
  const [paymentInstructions, setPaymentInstructions] = useState('');
  const [refundPolicy, setRefundPolicy] = useState('');
  const [sponsorInfo, setSponsorInfo] = useState('');

  // Section D: Format & Scoring
  const [format, setFormat] = useState('battle_royale');
  const [scoringPreset, setScoringPreset] = useState('standard_10pt');

  // Section E: Audit Logs
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const toDateInputString = (dt?: string | null) => {
    if (!dt) return '';
    try {
      const d = new Date(dt);
      if (isNaN(d.getTime())) return '';
      return d.toISOString().slice(0, 16);
    } catch {
      return '';
    }
  };

  useEffect(() => {
    if (isOpen && tournament) {
      setTitle(tournament.title || '');
      setGame(tournament.game || 'bgmi');
      setFormat(tournament.format || 'battle_royale');
      setDescription(tournament.description || '');
      setPrizePool(tournament.prize_pool || 0);
      setCurrency(tournament.currency || 'INR');
      setMaxTeams(tournament.max_teams || 32);
      setMinPlayers(tournament.min_players_per_team || 4);
      setMaxPlayers(tournament.max_players_per_team || 6);
      setStatus(tournament.status || 'registration_open');
      setScoringPreset(tournament.scoring_preset || 'standard_10pt');
      setBannerUrl(tournament.banner_url || '');
      setLogoUrl(tournament.logo_url || '');
      setIsPaid(Boolean(tournament.is_paid));
      setEntryFee(tournament.entry_fee || 0);
      setRegion(tournament.region || 'South Asia');
      setContactEmail(tournament.contact_email || '');
      setDiscordUrl(tournament.discord_url || '');
      setEligibility(tournament.eligibility || '');
      setPrizeDistribution(tournament.prize_distribution || '');
      setPaymentInstructions(tournament.payment_instructions || '');
      setRefundPolicy(tournament.refund_policy || '');
      setSponsorInfo(tournament.sponsor_info || '');
      setMinTeams(tournament.min_teams || 2);
      setRequiredStarters(tournament.required_starters || 4);
      setMaxSubstitutes(tournament.max_substitutes || 2);
      setAutoApprove(Boolean(tournament.auto_approve));
      setRegStart(toDateInputString(tournament.registration_start));
      setRegEnd(toDateInputString(tournament.registration_end));
      setStartDate(toDateInputString(tournament.start_date));
      setEndDate(toDateInputString(tournament.end_date));
      setError(null);
      setSuccess(null);

      // Fetch full details
      setFetching(true);
      getTournamentDetail(tournament.slug || String(tournament.id))
        .then((detail: any) => {
          if (detail.rules) setRules(detail.rules);
          if (detail.description) setDescription(detail.description);
          if (detail.eligibility) setEligibility(detail.eligibility);
          if (detail.prize_distribution) setPrizeDistribution(detail.prize_distribution);
          if (detail.payment_instructions) setPaymentInstructions(detail.payment_instructions);
          if (detail.refund_policy) setRefundPolicy(detail.refund_policy);
          if (detail.sponsor_info) setSponsorInfo(detail.sponsor_info);
          if (detail.region) setRegion(detail.region);
          if (detail.contact_email) setContactEmail(detail.contact_email);
          if (detail.discord_url) setDiscordUrl(detail.discord_url);
          if (detail.is_paid !== undefined) setIsPaid(Boolean(detail.is_paid));
          if (detail.entry_fee !== undefined) setEntryFee(detail.entry_fee);
          if (detail.auto_approve !== undefined) setAutoApprove(Boolean(detail.auto_approve));
          if (detail.min_teams !== undefined) setMinTeams(detail.min_teams);
          if (detail.required_starters !== undefined) setRequiredStarters(detail.required_starters);
          if (detail.max_substitutes !== undefined) setMaxSubstitutes(detail.max_substitutes);
          if (detail.registration_start) setRegStart(toDateInputString(detail.registration_start));
          if (detail.registration_end) setRegEnd(toDateInputString(detail.registration_end));
          if (detail.start_date) setStartDate(toDateInputString(detail.start_date));
          if (detail.end_date) setEndDate(toDateInputString(detail.end_date));
        })
        .catch(() => {})
        .finally(() => setFetching(false));

      // Fetch audit logs
      setAuditLoading(true);
      getTournamentAuditLogs(tournament.id)
        .then((logs) => setAuditLogs(logs || []))
        .catch(() => setAuditLogs([]))
        .finally(() => setAuditLoading(false));
    }
  }, [isOpen, tournament]);

  if (!isOpen || !tournament) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Tournament title is required.');
      return;
    }

    if (minPlayers < 1) {
      setError('Minimum players per squad must be at least 1.');
      return;
    }
    if (maxPlayers < minPlayers) {
      setError('Max players per squad cannot be less than minimum players.');
      return;
    }
    if (prizePool < 0) {
      setError('Prize pool cannot be negative.');
      return;
    }
    if (isPaid && entryFee < 0) {
      setError('Registration fee cannot be negative.');
      return;
    }
    if (maxTeams < 2) {
      setError('Maximum teams must be at least 2.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSuccess(null);

      const payload: any = {
        title: title.trim(),
        game,
        format,
        description: description.trim() || undefined,
        banner_url: bannerUrl.trim() || undefined,
        logo_url: logoUrl.trim() || undefined,
        rules: rules.trim() || undefined,
        prize_pool: Number(prizePool) || 0,
        currency,
        max_teams: Number(maxTeams) || 32,
        min_players_per_team: Number(minPlayers) || 4,
        max_players_per_team: Number(maxPlayers) || 6,
        status,
        scoring_preset: scoringPreset,
        // Advanced fields
        is_paid: Boolean(isPaid),
        entry_fee: isPaid ? Number(entryFee) || 0 : 0,
        region: region.trim() || 'South Asia',
        contact_email: contactEmail.trim() || undefined,
        discord_url: discordUrl.trim() || undefined,
        eligibility: eligibility.trim() || undefined,
        prize_distribution: prizeDistribution.trim() || undefined,
        payment_instructions: paymentInstructions.trim() || undefined,
        refund_policy: refundPolicy.trim() || undefined,
        sponsor_info: sponsorInfo.trim() || undefined,
        min_teams: Number(minTeams) || 2,
        required_starters: Number(requiredStarters) || 4,
        max_substitutes: Number(maxSubstitutes) || 2,
        auto_approve: Boolean(autoApprove),
        registration_start: regStart ? new Date(regStart).toISOString() : undefined,
        registration_end: regEnd ? new Date(regEnd).toISOString() : undefined,
        start_date: startDate ? new Date(startDate).toISOString() : undefined,
        end_date: endDate ? new Date(endDate).toISOString() : undefined,
      };

      const updated = await updateTournament(tournament.id, payload);
      setSuccess('Tournament configuration saved successfully and changes persisted.');
      onUpdated(updated);

      // Refresh audit logs
      getTournamentAuditLogs(tournament.id).then((l) => setAuditLogs(l || [])).catch(() => {});
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to update tournament configuration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-hidden rounded-3xl bg-[#0D0D14] border border-[#24212D] shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[#24212D] bg-[#101016]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#7028E8]/20 border border-[#8B5CF6]/30 flex items-center justify-center text-[#8B5CF6]">
              <Settings size={20} />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B5CF6] block">
                TMS Tournament Director · Master Config
              </span>
              <h2 className="text-lg font-black text-white font-display">
                {tournament.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#96939F] hover:text-white rounded-lg hover:bg-[#181722] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 px-6 pt-3 pb-0 border-b border-[#24212D] bg-[#0A0A10] overflow-x-auto scrollbar-none">
          {[
            { id: 'basic', label: 'Basic Info', icon: Trophy },
            { id: 'registration', label: 'Registration & Rosters', icon: Users },
            { id: 'financials', label: 'Prizes & Fees', icon: DollarSign },
            { id: 'format', label: 'Format & Scoring', icon: Layers },
            { id: 'audit', label: `Change History (${auditLogs.length})`, icon: History },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as ModalTab)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap border-b-2 ${
                activeTab === tab.id
                  ? 'bg-[#101016] text-[#8B5CF6] border-[#8B5CF6]'
                  : 'text-[#96939F] border-transparent hover:text-white hover:bg-[#101016]/50'
              }`}
            >
              <tab.icon size={14} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Body Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 flex items-center gap-2">
              <CheckCircle2 size={15} />
              <span>{success}</span>
            </div>
          )}

          {fetching && (
            <div className="py-2 text-xs text-[#8B5CF6] flex items-center gap-2">
              <div className="w-3 h-3 border border-[#8B5CF6] border-t-transparent rounded-full animate-spin" />
              Loading tournament configuration &amp; rules from database...
            </div>
          )}

          {/* ── TAB 1: BASIC INFO ── */}
          {activeTab === 'basic' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Tournament Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Game
                  </label>
                  <select
                    value={game}
                    onChange={(e) => setGame(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="bgmi">BGMI / PUBG Mobile</option>
                    <option value="free_fire">Free Fire MAX</option>
                    <option value="valorant">VALORANT</option>
                    <option value="custom">Custom Esports</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Region
                  </label>
                  <input
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    placeholder="e.g. South Asia, India, Global"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs font-bold text-[#00F0FF] focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="draft">Draft (Private)</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="registration_open">Registration Open</option>
                    <option value="registration_closed">Registration Closed</option>
                    <option value="live">Live / In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="ops@lumenforge.com"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Discord Invite / Channel URL
                  </label>
                  <input
                    type="text"
                    value={discordUrl}
                    onChange={(e) => setDiscordUrl(e.target.value)}
                    placeholder="https://discord.gg/..."
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <MediaUpload
                    context="tournament-banner"
                    currentUrl={bannerUrl}
                    onUpload={(url) => setBannerUrl(url)}
                    onRemove={() => setBannerUrl('')}
                    label="Banner Artwork"
                    hint="Landscape banner · Max 10 MB"
                    aspectRatio="landscape"
                  />
                </div>
                <div>
                  <MediaUpload
                    context="tournament-poster"
                    currentUrl={logoUrl}
                    onUpload={(url) => setLogoUrl(url)}
                    onRemove={() => setLogoUrl('')}
                    label="Tournament Logo Artwork"
                    hint="Square logo or poster · Max 5 MB"
                    aspectRatio="square"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Overview & Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6] leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Player Eligibility & Restrictions
                </label>
                <textarea
                  rows={2}
                  value={eligibility}
                  onChange={(e) => setEligibility(e.target.value)}
                  placeholder="e.g. Min Level 40, Tier Ace or higher, Age 16+, South Asian residency."
                  className="w-full px-3 py-2 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6] leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Tournament Rulebook & Fair-Play Regulations
                </label>
                <textarea
                  rows={4}
                  value={rules}
                  onChange={(e) => setRules(e.target.value)}
                  placeholder="Official tournament rulebook markdown or text..."
                  className="w-full px-3 py-2 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs font-mono focus:outline-none focus:border-[#8B5CF6] leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* ── TAB 2: REGISTRATION CONFIGURATION ── */}
          {activeTab === 'registration' && (
            <div className="space-y-5">
              {/* Free vs Paid Toggle */}
              <div className="p-4 rounded-2xl bg-[#101016] border border-[#24212D] flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-white block">Registration Fee Mode</span>
                  <span className="text-[11px] text-[#96939F]">
                    Choose whether teams register for free or pay an entry collection.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPaid(false)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                      !isPaid ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-[#64616F]'
                    }`}
                  >
                    Free Entry
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPaid(true)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                      isPaid ? 'bg-[#7028E8]/30 text-[#C4B5FD] border border-[#8B5CF6]/50' : 'text-[#64616F]'
                    }`}
                  >
                    Paid Entry
                  </button>
                </div>
              </div>

              {isPaid && (
                <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-[#14121F] border border-[#8B5CF6]/30">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#C4B5FD] mb-1.5">
                      Entry Fee per Squad
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={entryFee}
                      onChange={(e) => setEntryFee(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#C4B5FD] mb-1.5">
                      Currency
                    </label>
                    <input
                      type="text"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                    />
                  </div>
                </div>
              )}

              {/* Roster limits */}
              <div className="p-4 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-white block">
                  Configurable Roster Limits (Never Hardcoded)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#96939F] mb-1">
                      Min Roster Size
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="15"
                      value={minPlayers}
                      onChange={(e) => setMinPlayers(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#96939F] mb-1">
                      Max Roster Size
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="15"
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#96939F] mb-1">
                      Required Starters
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={requiredStarters}
                      onChange={(e) => setRequiredStarters(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#96939F] mb-1">
                      Max Substitutes
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="5"
                      value={maxSubstitutes}
                      onChange={(e) => setMaxSubstitutes(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs text-center"
                    />
                  </div>
                </div>
              </div>

              {/* Team Capacity & Auto Approval */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Min Required Squads
                  </label>
                  <input
                    type="number"
                    min="2"
                    value={minTeams}
                    onChange={(e) => setMinTeams(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Max Squad Capacity
                  </label>
                  <input
                    type="number"
                    min="2"
                    value={maxTeams}
                    onChange={(e) => setMaxTeams(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Approval Mode
                  </label>
                  <select
                    value={autoApprove ? 'auto' : 'manual'}
                    onChange={(e) => setAutoApprove(e.target.value === 'auto')}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs"
                  >
                    <option value="manual">Manual Staff Review</option>
                    <option value="auto">Automatic Instant Slot</option>
                  </select>
                </div>
              </div>

              {/* Schedule Dates */}
              <div className="p-4 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-white block">
                  Timeline &amp; Deadlines
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#96939F] mb-1">
                      Registration Opening Date
                    </label>
                    <input
                      type="datetime-local"
                      value={regStart}
                      onChange={(e) => setRegStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#96939F] mb-1">
                      Registration Closing Date
                    </label>
                    <input
                      type="datetime-local"
                      value={regEnd}
                      onChange={(e) => setRegEnd(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#96939F] mb-1">
                      Tournament Start Date
                    </label>
                    <input
                      type="datetime-local"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#96939F] mb-1">
                      Tournament End Date
                    </label>
                    <input
                      type="datetime-local"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D] text-white text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 3: FINANCIALS & PRIZE POOL ── */}
          {activeTab === 'financials' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Total Prize Pool Volume
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={prizePool}
                    onChange={(e) => setPrizePool(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                    Currency
                  </label>
                  <input
                    type="text"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Prize Distribution Breakdown
                </label>
                <textarea
                  rows={3}
                  value={prizeDistribution}
                  onChange={(e) => setPrizeDistribution(e.target.value)}
                  placeholder="e.g. 1st: ₹25,000 | 2nd: ₹12,000 | 3rd: ₹8,000 | MVP: ₹5,000"
                  className="w-full px-3 py-2 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6] leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Payment Instructions / Gateway Config
                </label>
                <textarea
                  rows={2}
                  value={paymentInstructions}
                  onChange={(e) => setPaymentInstructions(e.target.value)}
                  placeholder="UPI ID, Bank Transfer details, or Razorpay tournament payment link."
                  className="w-full px-3 py-2 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6] leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Refund & Cancellation Policy
                </label>
                <textarea
                  rows={2}
                  value={refundPolicy}
                  onChange={(e) => setRefundPolicy(e.target.value)}
                  placeholder="e.g. 100% refund if cancelled 48h prior to bracket draw. Non-refundable post roster lock."
                  className="w-full px-3 py-2 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6] leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Official Sponsors & Commercial Partners
                </label>
                <textarea
                  rows={2}
                  value={sponsorInfo}
                  onChange={(e) => setSponsorInfo(e.target.value)}
                  placeholder="Title Sponsor: Red Bull | Gear Partner: Logitech G"
                  className="w-full px-3 py-2 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6] leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* ── TAB 4: FORMAT & SCORING ── */}
          {activeTab === 'format' && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Tournament Format Architecture
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                >
                  <option value="battle_royale">Battle Royale (Multi-Lobby Point System)</option>
                  <option value="single_elimination">Single Elimination (Knockout Bracket)</option>
                  <option value="double_elimination">Double Elimination (Upper & Lower Brackets)</option>
                  <option value="round_robin">Round Robin / League Table</option>
                  <option value="groups">Group Stage + Playoffs</option>
                  <option value="qualifiers">LAN Qualifiers & Semifinals</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#96939F] mb-1.5">
                  Esports Scoring Matrix Preset
                </label>
                <select
                  value={scoringPreset}
                  onChange={(e) => setScoringPreset(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                >
                  <option value="standard_10pt">BGMI Official 10-Point Matrix (1st=10, 2nd=6, 3rd=5, 4th=4... + 1pt/kill)</option>
                  <option value="standard_15pt">Classic 15-Point Matrix (PMCO 1st=15, 2nd=12, 3rd=10... + 1pt/kill)</option>
                  <option value="free_fire_official">Free Fire MAX Official Matrix (1st=12, 2nd=9, 3rd=8...)</option>
                  <option value="valorant_standard">VALORANT Standard Competitive (Round Differential & Match Win)</option>
                  <option value="custom">Custom Formula</option>
                </select>
              </div>
            </div>
          )}

          {/* ── TAB 5: AUDIT TRAIL / CHANGE HISTORY ── */}
          {activeTab === 'audit' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#24212D]">
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Audit Trail & Changes History
                </span>
                <span className="text-[10px] text-[#96939F]">
                  Records all modifications made to this tournament
                </span>
              </div>

              {auditLoading ? (
                <div className="py-12 text-center text-xs text-[#8B5CF6]">
                  <div className="w-4 h-4 mx-auto border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin mb-2" />
                  Loading audit logs...
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#64616F] bg-[#101016] rounded-2xl border border-[#24212D]">
                  No changes recorded yet. Edits made through this console will appear here.
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3.5 rounded-xl bg-[#101016] border border-[#24212D] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white capitalize">{log.field_name || log.action}</span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-[#7028E8]/20 text-[#C4B5FD] border border-[#8B5CF6]/30">
                            {log.action}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#96939F]">
                          From: <span className="text-red-400 font-mono">{log.old_value || 'None'}</span> → To:{' '}
                          <span className="text-emerald-400 font-mono">{log.new_value || 'None'}</span>
                        </div>
                      </div>
                      <div className="text-right sm:text-right shrink-0">
                        <span className="text-[10px] text-[#A6A3AF] block">{log.user_email}</span>
                        <span className="text-[10px] text-[#64616F]">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-[#24212D]">
            <span className="text-[10px] text-[#64616F]">
              All changes are audited and verified against backend database constraints.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-[#24212D] text-xs font-semibold text-[#96939F] hover:text-white hover:bg-[#181722] transition-colors"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:opacity-90 transition-opacity shadow-[0_0_15px_rgba(112,40,232,0.4)] disabled:opacity-50"
              >
                {loading ? 'Saving Changes...' : 'Save Configuration'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TournamentEditModal;
