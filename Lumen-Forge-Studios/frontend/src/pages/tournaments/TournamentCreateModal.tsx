import React, { useState, useEffect } from 'react';
import { X, Trophy, Gamepad2, Calendar, Users, DollarSign, Layers, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getOrganizations, createTournament } from '../../api/endpoints';
import { MediaUpload } from '../../components/ui/MediaUpload';
import type { Organization, Tournament } from '../../types';

interface TournamentCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (tourney: Tournament) => void;
}

export const TournamentCreateModal: React.FC<TournamentCreateModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const { user, isAdmin } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [orgId, setOrgId] = useState<number | ''>('');
  const [title, setTitle] = useState('');
  const [game, setGame] = useState('bgmi');
  const [format, setFormat] = useState('battle_royale');
  const [description, setDescription] = useState('');
  const [prizePool, setPrizePool] = useState<number>(50000);
  const [currency, setCurrency] = useState('INR');
  const [maxTeams, setMaxTeams] = useState<number>(32);
  const [minPlayers, setMinPlayers] = useState<number>(4);
  const [maxPlayers, setMaxPlayers] = useState<number>(6);
  const [scoringPreset, setScoringPreset] = useState('standard_10pt');
  const [bannerUrl, setBannerUrl] = useState('');
  const [rules, setRules] = useState(
    '1. Official esports competitive rules apply.\n2. Emulators and unapproved third-party tools are strictly prohibited.\n3. All teams must check in 15 minutes before match start.'
  );

  useEffect(() => {
    if (isOpen) {
      getOrganizations()
        .then((orgs) => {
          setOrganizations(orgs);
          if (orgs.length > 0) {
            setOrgId(orgs[0].id);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId) {
      setError('Please select an organizing entity.');
      return;
    }
    if (!title.trim()) {
      setError('Tournament title is required.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const created = await createTournament({
        org_id: Number(orgId),
        title: title.trim(),
        game,
        format,
        description: description.trim() || undefined,
        banner_url: bannerUrl.trim() || undefined,
        rules: rules.trim() || undefined,
        prize_pool: Number(prizePool) || 0,
        currency,
        max_teams: Number(maxTeams) || 32,
        min_players_per_team: Number(minPlayers) || 4,
        max_players_per_team: Number(maxPlayers) || 6,
        status: 'registration_open',
        scoring_preset: scoringPreset,
      });

      onCreated(created);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to create tournament.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0D0D14] border border-[#24212D] shadow-[0_20px_60px_rgba(0,0,0,0.9)] p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#24212D]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#7028E8]/20 border border-[#8B5CF6]/40 flex items-center justify-center text-[#8B5CF6]">
              <Trophy size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-wide font-display">
                Create Esports Tournament
              </h2>
              <p className="text-xs text-[#96939F]">
                Configure rules, formats, slots, and scoring matrix.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#96939F] hover:text-white hover:bg-[#181722] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* Organization & Title */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Organizing Entity *
              </label>
              <select
                value={orgId}
                onChange={(e) => setOrgId(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
                required
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Game Discipline *
              </label>
              <select
                value={game}
                onChange={(e) => setGame(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
              >
                <option value="bgmi">BATTLEGROUNDS MOBILE INDIA (BGMI)</option>
                <option value="free_fire">Free Fire MAX</option>
                <option value="valorant">VALORANT</option>
                <option value="custom">Custom Esports Title</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Tournament Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Lumen BGMI Masters Season 1"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Description / Overview
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Brief summary of event format, stakes, and broadcast coverage..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          {/* Slots & Prize Pool */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Max Team Slots
              </label>
              <input
                type="number"
                min={2}
                max={256}
                value={maxTeams}
                onChange={(e) => setMaxTeams(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Prize Pool
              </label>
              <input
                type="number"
                min={0}
                value={prizePool}
                onChange={(e) => setPrizePool(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Scoring Preset
              </label>
              <select
                value={scoringPreset}
                onChange={(e) => setScoringPreset(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
              >
                <option value="standard_10pt">Standard 10-Point (BGMI Official)</option>
                <option value="standard_15pt">Standard 15-Point (PMCO/Classic)</option>
                <option value="free_fire_official">Free Fire MAX Official</option>
                <option value="valorant_standard">VALORANT Standard</option>
              </select>
            </div>
          </div>

          {/* Squad Limits */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Min Starters / Team
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={minPlayers}
                onChange={(e) => setMinPlayers(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Max Roster Size (with Substitutes)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          <div>
            <MediaUpload
              context="tournament-banner"
              currentUrl={bannerUrl}
              onUpload={(url) => setBannerUrl(url)}
              onRemove={() => setBannerUrl('')}
              label="Tournament Banner Artwork"
              hint="High resolution landscape banner (JPEG, PNG, WebP) · Max 10 MB"
              aspectRatio="landscape"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Official Competitive Rules
            </label>
            <textarea
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              rows={3}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#101016] border border-[#24212D] text-white text-xs focus:outline-none focus:border-[#8B5CF6] font-mono text-[11px]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#24212D]">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[#CBD5E1] hover:text-white hover:bg-[#181722] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 rounded-lg text-xs font-bold uppercase tracking-wider text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:opacity-95 transition-opacity shadow-[0_0_15px_rgba(112,40,232,0.4)] disabled:opacity-50"
            >
              {loading ? 'Publishing...' : 'Publish Tournament'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
