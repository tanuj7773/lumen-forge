import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getTournamentDetail,
  getMySquads,
  getSquadDetail,
  submitTournamentRoster,
  registerTeam,
} from '../../api/endpoints';
import type {
  TournamentDetail,
  SquadListItem,
  SquadDetail,
  TournamentRosterPlayerInput,
  PlayerEntry,
} from '../../types';
import {
  Shield, Users, CheckCircle, AlertCircle, Crown, Star,
  Gamepad2, ChevronRight, ArrowLeft, Info, Plus, Trash2
} from 'lucide-react';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';
import { ProfileCompletionBanner } from '../../components/player/ProfileCompletionBanner';

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    registration_open: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    registration_extended: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    live: 'bg-red-500/15 text-red-400 border-red-500/30',
    completed: 'bg-[#7028E8]/15 text-[#8B5CF6] border-[#7028E8]/30',
    draft: 'bg-[#1A1825] text-[#64607A] border-[#2A2740]',
  };
  const cls = map[status] ?? 'bg-[#1A1825] text-[#64607A] border-[#2A2740]';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

// ─── Step Dots ───────────────────────────────────────────────────────────────

function StepDots({ step }: { step: number }) {
  const steps = ['Select Squad', 'Roster Configuration', 'Review & Freeze'];
  return (
    <div className="flex items-center gap-0 mb-8">
      {steps.map((label, i) => {
        const active = i + 1 === step;
        const done = i + 1 < step;
        return (
          <React.Fragment key={label}>
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-all duration-300 ${
                  done
                    ? 'bg-[#7028E8] border-[#7028E8] text-white'
                    : active
                    ? 'bg-[#1A1825] border-[#7028E8] text-[#8B5CF6] shadow-[0_0_12px_rgba(112,40,232,0.4)]'
                    : 'bg-[#101016] border-[#2A2740] text-[#3D3A52]'
                }`}
              >
                {done ? '✓' : i + 1}
              </div>
              <span className={`text-[9px] font-semibold uppercase tracking-widest text-center ${active ? 'text-[#8B5CF6]' : done ? 'text-[#64607A]' : 'text-[#3D3A52]'}`}>
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className={`flex-1 h-px mx-2 mt-[-10px] transition-colors duration-300 ${done ? 'bg-[#7028E8]' : 'bg-[#2A2740]'}`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ─── Field Helper ─────────────────────────────────────────────────────────────

function Field({
  label, value, onChange, placeholder, type = 'text', required = false, hint,
}: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; type?: string; required?: boolean; hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold uppercase tracking-widest text-[#64607A]">
        {label} {required && <span className="text-[#7028E8]">*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="bg-[#08080D] border border-[#2A2740] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-[#3D3A52] focus:outline-none focus:border-[#7028E8] focus:ring-1 focus:ring-[#7028E8]/30 transition-colors"
      />
      {hint && <p className="text-[10px] text-[#64607A]">{hint}</p>}
    </div>
  );
}

// ─── Main TeamRegistrationPage Component ─────────────────────────────────────

export function TeamRegistrationPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { status: profileStatus, loading: profileLoading } = useProfileCompletion();

  const [tournament, setTournament] = useState<TournamentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ slot_number: number; team_name: string; starters: number; substitutes: number } | null>(null);

  // Persistent squads
  const [mySquads, setMySquads] = useState<SquadListItem[]>([]);
  const [selectedSquadId, setSelectedSquadId] = useState<number | 'manual'>('manual');
  const [selectedSquadDetail, setSelectedSquadDetail] = useState<SquadDetail | null>(null);

  // Team metadata
  const [teamName, setTeamName] = useState('');
  const [teamTag, setTeamTag] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [notes, setNotes] = useState('');

  // Roster entries
  const [rosterPlayers, setRosterPlayers] = useState<TournamentRosterPlayerInput[]>([]);

  // ── Load Tournament & User Squads ───────────────────────────────────────────
  useEffect(() => {
    if (!slug) return;
    Promise.all([
      getTournamentDetail(slug),
      getMySquads().catch(() => [] as SquadListItem[]),
    ])
      .then(([tData, sData]) => {
        setTournament(tData);
        setMySquads(sData);

        // Pre-select user's first squad if matching game
        const matchingSquad = sData.find(s => s.game === tData.game && s.is_captain) || sData.find(s => s.is_captain) || sData[0];
        if (matchingSquad) {
          setSelectedSquadId(matchingSquad.id);
        }
      })
      .catch(() => setError('Tournament not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  // ── When a squad is selected, load its full details and pre-populate roster ──
  useEffect(() => {
    if (selectedSquadId === 'manual') {
      setSelectedSquadDetail(null);
      if (rosterPlayers.length === 0) {
        setRosterPlayers([
          {
            user_id: user?.id,
            player_name: user?.name || '',
            in_game_id: (user as any)?.in_game_name || '',
            role_in_tournament: 'starter',
            tactical_role: 'IGL',
            is_captain: true,
          },
          { player_name: '', in_game_id: '', role_in_tournament: 'starter', tactical_role: 'Assaulter', is_captain: false },
          { player_name: '', in_game_id: '', role_in_tournament: 'starter', tactical_role: 'Assaulter', is_captain: false },
          { player_name: '', in_game_id: '', role_in_tournament: 'starter', tactical_role: 'Sniper', is_captain: false },
        ]);
      }
      return;
    }

    getSquadDetail(selectedSquadId)
      .then(detail => {
        setSelectedSquadDetail(detail);
        setTeamName(detail.name);
        setTeamTag(detail.tag || '');
        setLogoUrl(detail.logo_url || '');

        const reqStarters = tournament?.required_starters || 4;
        const initialPlayers: TournamentRosterPlayerInput[] = detail.members.map((m, idx) => ({
          user_id: m.user_id,
          player_name: m.player_name,
          in_game_id: m.in_game_id,
          role_in_tournament: idx < reqStarters ? 'starter' : 'substitute',
          tactical_role: m.tactical_role || (m.is_captain ? 'IGL' : 'Assaulter'),
          is_captain: m.is_captain,
        }));

        setRosterPlayers(initialPlayers);
      })
      .catch(() => {
        // Fallback
      });
  }, [selectedSquadId, tournament, user]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated && !user) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center">
        <div className="text-center p-8 bg-[#101016] border border-[#1E1B2E] rounded-2xl max-w-md">
          <div className="text-5xl mb-4">🔒</div>
          <h2 className="text-xl font-bold text-white mb-2 font-['Syne']">Authentication Required</h2>
          <p className="text-sm text-[#64607A] mb-6">You must be logged in to register a team roster for this tournament.</p>
          <Link to="/login" className="px-6 py-2.5 rounded-full bg-[#7028E8] text-white text-sm font-semibold hover:bg-[#8B5CF6] transition-colors">
            Sign In to Register
          </Link>
        </div>
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center text-white">
        <p>Tournament not found.</p>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[#08080D] flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center bg-[#101016] border border-[#2A2740] rounded-2xl p-8 shadow-[0_0_60px_rgba(112,40,232,0.2)]">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto mb-5 text-emerald-400">
            <CheckCircle size={32} />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2 font-['Syne']">Tournament Roster Frozen!</h2>
          <p className="text-sm text-[#96939F] mb-1">
            <span className="text-white font-semibold">{success.team_name}</span> has been entered into{' '}
            <span className="text-[#8B5CF6] font-semibold">{tournament.title}</span>
          </p>
          <div className="p-3 my-4 rounded-xl bg-[#14121F] border border-[#7028E8]/30 text-xs text-[#64607A] space-y-1">
            <p>Assigned Slot: <span className="text-white font-bold font-mono">#{success.slot_number}</span></p>
            <p>Roster Snapshot: <span className="text-emerald-400 font-semibold">{success.starters} Starters</span> · <span className="text-orange-400 font-semibold">{success.substitutes} Substitutes</span></p>
            <p className="text-[10px] text-[#3D3A52]">Snapshot is immutable and preserved for tournament history.</p>
          </div>
          <div className="flex gap-3 justify-center pt-2">
            <button
              onClick={() => navigate(`/tournaments/${tournament.slug}`)}
              className="px-6 py-2.5 rounded-xl bg-[#7028E8] text-white text-sm font-semibold hover:bg-[#8B5CF6] transition-colors"
            >
              View Tournament
            </button>
            <button
              onClick={() => navigate('/player/hub?tab=registrations')}
              className="px-6 py-2.5 rounded-xl border border-[#2A2740] text-[#96939F] text-sm font-semibold hover:border-[#7028E8]/50 hover:text-white transition-colors"
            >
              Player Hub
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Tournament Constraints ──────────────────────────────────────────────────
  const reqStarters = tournament.required_starters || tournament.min_players_per_team || 4;
  const maxSubs = tournament.max_substitutes !== undefined ? tournament.max_substitutes : 2;
  const minPlayers = tournament.min_players_per_team || 4;
  const maxPlayers = tournament.max_players_per_team || 6;

  const currentStarters = rosterPlayers.filter(p => p.role_in_tournament === 'starter').length;
  const currentSubs = rosterPlayers.filter(p => p.role_in_tournament === 'substitute').length;

  // ── Validation Helpers ──────────────────────────────────────────────────────
  function validateStep1() {
    if (profileStatus && !profileStatus.complete) {
      return 'Your captain player profile is incomplete. Please complete your profile (including mobile number, country, IGN, and UID) before proceeding.';
    }
    if (!teamName.trim()) return 'Team / Squad name is required';
    if (teamName.trim().length < 2) return 'Team name must be at least 2 characters';
    if (teamTag && teamTag.length > 6) return 'Tag must be 6 characters or fewer';
    return null;
  }

  function validateStep2() {
    if (rosterPlayers.length < minPlayers) {
      return `Minimum ${minPlayers} total players required (currently ${rosterPlayers.length})`;
    }
    if (rosterPlayers.length > maxPlayers) {
      return `Maximum ${maxPlayers} total players allowed (currently ${rosterPlayers.length})`;
    }
    if (currentStarters !== reqStarters) {
      return `Exact starter requirement: exactly ${reqStarters} starters must be designated (currently ${currentStarters})`;
    }
    if (currentSubs > maxSubs) {
      return `Maximum substitutes permitted: at most ${maxSubs} substitutes allowed (currently ${currentSubs})`;
    }

    const captains = rosterPlayers.filter(p => p.is_captain);
    if (captains.length !== 1) {
      return 'Exactly one player must be designated as team captain';
    }

    const uidSet = new Set<string>();
    for (let i = 0; i < rosterPlayers.length; i++) {
      const p = rosterPlayers[i];
      if (!p.player_name.trim()) return `Player ${i + 1}: Player name is required`;
      if (!p.in_game_id.trim()) return `Player ${i + 1}: In-Game ID / UID is required`;

      const cleanUid = p.in_game_id.trim().toLowerCase();
      if (uidSet.has(cleanUid)) {
        return `Duplicate player UID detected: ${p.in_game_id}. Each player must have a unique In-Game UID.`;
      }
      uidSet.add(cleanUid);
    }

    return null;
  }

  function handleNext() {
    setError(null);
    if (step === 1) {
      const err = validateStep1();
      if (err) { setError(err); return; }
    }
    if (step === 2) {
      const err = validateStep2();
      if (err) { setError(err); return; }
    }
    setStep(s => s + 1);
  }

  function handleBack() {
    setError(null);
    setStep(s => s - 1);
  }

  async function handleSubmit() {
    setError(null);
    const err = validateStep2();
    if (err) { setError(err); return; }

    setSubmitting(true);
    try {
      if (selectedSquadId !== 'manual' && typeof selectedSquadId === 'number') {
        // Dedicated Chunk 3 Tournament Roster Submission & Frozen Snapshot Preservation
        const res = await submitTournamentRoster(tournament!.id, {
          team_id: selectedSquadId,
          players: rosterPlayers.map(p => ({
            user_id: p.user_id,
            player_name: p.player_name.trim(),
            in_game_id: p.in_game_id.trim(),
            role_in_tournament: p.role_in_tournament,
            tactical_role: p.tactical_role || 'Assaulter',
            is_captain: p.is_captain,
          })),
          notes: notes.trim() || undefined,
        });
        setSuccess({
          slot_number: res.slot_number,
          team_name: teamName,
          starters: res.starters_count,
          substitutes: res.substitutes_count,
        });
      } else {
        // Direct manual registration
        const res = await registerTeam(tournament!.id, {
          team_name: teamName.trim(),
          tag: teamTag.trim() || undefined,
          logo_url: logoUrl.trim() || undefined,
          players: rosterPlayers.map(p => ({
            player_name: p.player_name.trim(),
            in_game_id: p.in_game_id.trim(),
            is_captain: p.is_captain,
            role: p.role_in_tournament,
          })),
        });
        setSuccess({
          slot_number: res.slot_number,
          team_name: (res as any).team_name || teamName,
          starters: currentStarters,
          substitutes: currentSubs,
        });
      }
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Tournament registration failed. Please review your roster requirements.');
    } finally {
      setSubmitting(false);
    }
  }

  function updatePlayer(idx: number, field: keyof TournamentRosterPlayerInput, value: any) {
    setRosterPlayers(prev => {
      const updated = [...prev];
      if (field === 'is_captain' && value === true) {
        updated.forEach((p, i) => { updated[i] = { ...p, is_captain: false }; });
      }
      updated[idx] = { ...updated[idx], [field]: value };
      return updated;
    });
  }

  function addPlayer() {
    if (rosterPlayers.length >= maxPlayers) return;
    setRosterPlayers(prev => [
      ...prev,
      {
        player_name: '',
        in_game_id: '',
        role_in_tournament: currentStarters < reqStarters ? 'starter' : 'substitute',
        tactical_role: 'Assaulter',
        is_captain: false,
      },
    ]);
  }

  function removePlayer(idx: number) {
    if (rosterPlayers.length <= minPlayers) return;
    if (rosterPlayers[idx].is_captain) {
      setError('Cannot remove captain. Reassign captaincy first.');
      return;
    }
    setRosterPlayers(prev => prev.filter((_, i) => i !== idx));
  }

  return (
    <div className="min-h-screen bg-[#08080D] pt-20 pb-16">
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.015]"
        style={{
          backgroundImage: 'linear-gradient(#7028E8 1px, transparent 1px), linear-gradient(90deg, #7028E8 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="max-w-2xl mx-auto px-4 relative">
        {/* Back Link */}
        <button
          onClick={() => navigate(`/tournaments/${tournament.slug}`)}
          className="flex items-center gap-2 text-xs text-[#64607A] hover:text-white transition-colors mb-6 group"
        >
          <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
          Back to {tournament.title}
        </button>

        {/* Tournament Banner Card */}
        <div className="flex items-center gap-4 mb-6 p-4 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
          {tournament.banner_url ? (
            <img src={tournament.banner_url} alt="" className="w-14 h-14 rounded-xl object-cover" />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-[#1A1825] border border-[#2A2740] flex items-center justify-center text-2xl">
              🏆
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <StatusBadge status={tournament.status} />
              <span className="text-[10px] text-[#64607A] uppercase tracking-widest font-semibold">{tournament.game.toUpperCase()}</span>
            </div>
            <h1 className="text-base font-bold text-white truncate font-['Syne']">{tournament.title}</h1>
            <p className="text-xs text-[#64607A]">
              {tournament.registered_teams_count ?? 0}/{tournament.max_teams} teams · Prize Pool: {tournament.currency} {tournament.prize_pool.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Tournament Rules Summary Ribbon */}
        <div className="grid grid-cols-3 gap-2.5 p-3.5 mb-6 rounded-xl bg-[#14121F] border border-[#7028E8]/25 text-center text-xs">
          <div>
            <span className="block text-[10px] uppercase font-bold text-[#64607A] tracking-wider">Required Starters</span>
            <span className="text-sm font-bold text-emerald-400 font-mono">{reqStarters} Players</span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold text-[#64607A] tracking-wider">Max Substitutes</span>
            <span className="text-sm font-bold text-orange-400 font-mono">{maxSubs} Players</span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold text-[#64607A] tracking-wider">Roster Capacity</span>
            <span className="text-sm font-bold text-[#8B5CF6] font-mono">{minPlayers}–{maxPlayers} Players</span>
          </div>
        </div>

        {/* Page Title */}
        <div className="mb-6">
          <h2 className="text-xl font-bold text-white font-['Syne']">Tournament Team Registration</h2>
          <p className="text-xs text-[#64607A] mt-0.5">
            Designate your starters and substitutes. The selected roster snapshot will be immutably recorded for tournament history.
          </p>
        </div>

        {/* Profile Completion Alert */}
        {!profileLoading && profileStatus && !profileStatus.complete && (
          <div className="mb-6">
            <ProfileCompletionBanner
              status={profileStatus}
              actionLabel="registering a team for this tournament"
            />
          </div>
        )}

        {/* Step Indicator */}
        <StepDots step={step} />

        {/* Error Alert */}
        {error && (
          <div className="mb-6 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-400 flex items-center gap-2">
            <AlertCircle size={15} className="flex-shrink-0" /> {error}
          </div>
        )}

        {/* ── STEP 1: SQUAD SELECTION ── */}
        {step === 1 && (
          <div className="space-y-5">
            {/* Squad Source Option */}
            <div className="bg-[#101016] border border-[#1E1B2E] rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Shield size={16} className="text-[#8B5CF6]" /> Select Squad Source
              </h3>

              {mySquads.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs text-[#96939F]">
                    Choose from your persistent squads or register a standalone team:
                  </p>
                  <div className="grid grid-cols-1 gap-2.5">
                    {mySquads.map(s => (
                      <div
                        key={s.id}
                        onClick={() => setSelectedSquadId(s.id)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                          selectedSquadId === s.id
                            ? 'bg-[#14121F] border-[#7028E8] shadow-[0_0_20px_rgba(112,40,232,0.2)]'
                            : 'bg-[#0C0C14] border-[#1A1825] hover:border-[#2A2740]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-[#1A1825] border border-[#2A2740] flex items-center justify-center text-lg">
                            {s.logo_url ? <img src={s.logo_url} alt="" className="w-full h-full rounded-lg object-cover" /> : '🛡️'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white">{s.name}</span>
                              {s.tag && <span className="text-xs font-mono text-[#8B5CF6]">[{s.tag}]</span>}
                              {s.is_captain && <Crown size={11} className="text-amber-400" />}
                            </div>
                            <span className="text-xs text-[#64607A]">{s.member_count} roster members · {s.game.toUpperCase()}</span>
                          </div>
                        </div>
                        {selectedSquadId === s.id && <CheckCircle size={18} className="text-[#8B5CF6]" />}
                      </div>
                    ))}

                    <div
                      onClick={() => setSelectedSquadId('manual')}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                        selectedSquadId === 'manual'
                          ? 'bg-[#14121F] border-[#7028E8] shadow-[0_0_20px_rgba(112,40,232,0.2)]'
                          : 'bg-[#0C0C14] border-[#1A1825] hover:border-[#2A2740]'
                      }`}
                    >
                      <div>
                        <span className="text-sm font-semibold text-white">Manual / Standalone Team</span>
                        <p className="text-xs text-[#64607A]">Enter custom team information without linking to a persistent squad</p>
                      </div>
                      {selectedSquadId === 'manual' && <CheckCircle size={18} className="text-[#8B5CF6]" />}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#0C0C14] border border-[#1A1825] text-xs text-[#96939F]">
                  You have not created any persistent squads yet. You can create one in the <Link to="/player/hub" className="text-[#8B5CF6] underline">Player Hub</Link>, or enter custom team info below.
                </div>
              )}
            </div>

            {/* Team Details Form */}
            <div className="bg-[#101016] border border-[#1E1B2E] rounded-2xl p-6 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#64607A]">Team Metadata</h3>
              <Field
                label="Team / Squad Name"
                value={teamName}
                onChange={setTeamName}
                placeholder="e.g. Velocity Esports"
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Team Tag"
                  value={teamTag}
                  onChange={v => setTeamTag(v.toUpperCase().slice(0, 6))}
                  placeholder="VLCY"
                  hint="Up to 6 uppercase characters"
                />
                <Field
                  label="Logo URL"
                  value={logoUrl}
                  onChange={setLogoUrl}
                  placeholder="https://..."
                  hint="Optional image URL"
                />
              </div>
              <Field
                label="Registration Notes (Optional)"
                value={notes}
                onChange={setNotes}
                placeholder="Any special remarks for the tournament organizers..."
              />
            </div>
          </div>
        )}

        {/* ── STEP 2: ROSTER CONFIGURATION ── */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#101016] border border-[#1E1B2E]">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Roster Count: {rosterPlayers.length}/{maxPlayers}
                </span>
                <span className={`text-xs px-2 py-0.5 rounded font-mono font-bold ${currentStarters === reqStarters ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                  Starters: {currentStarters}/{reqStarters}
                </span>
                <span className={`text-xs px-2 py-0.5 rounded font-mono font-bold ${currentSubs <= maxSubs ? 'bg-orange-500/15 text-orange-400' : 'bg-red-500/15 text-red-400'}`}>
                  Substitutes: {currentSubs}/{maxSubs}
                </span>
              </div>
              {rosterPlayers.length < maxPlayers && (
                <button
                  onClick={addPlayer}
                  className="px-3 py-1 rounded-lg bg-[#7028E8]/20 border border-[#7028E8]/40 text-xs font-bold text-[#8B5CF6] hover:bg-[#7028E8]/30 transition-colors flex items-center gap-1"
                >
                  <Plus size={12} /> Add Player
                </button>
              )}
            </div>

            {/* Players List */}
            {rosterPlayers.map((p, idx) => (
              <div
                key={idx}
                className={`bg-[#101016] border rounded-2xl p-5 space-y-3.5 transition-colors ${
                  p.is_captain ? 'border-[#7028E8]/50 shadow-[0_0_20px_rgba(112,40,232,0.1)]' : 'border-[#1E1B2E]'
                }`}
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold uppercase tracking-widest ${p.is_captain ? 'text-amber-400 flex items-center gap-1' : 'text-[#64607A]'}`}>
                      {p.is_captain ? <><Crown size={13} /> Captain</> : `Player ${idx + 1}`}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${p.role_in_tournament === 'starter' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-orange-500/10 text-orange-400 border border-orange-500/30'}`}>
                      {p.role_in_tournament}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {!p.is_captain && (
                      <button
                        onClick={() => updatePlayer(idx, 'is_captain', true)}
                        className="text-[10px] text-[#64607A] hover:text-amber-400 transition-colors font-medium"
                      >
                        Designate Captain
                      </button>
                    )}

                    {/* Role toggle */}
                    <select
                      value={p.role_in_tournament}
                      onChange={e => updatePlayer(idx, 'role_in_tournament', e.target.value)}
                      className="px-2.5 py-1 rounded-lg bg-[#08080D] border border-[#2A2740] text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                    >
                      <option value="starter">Starter</option>
                      <option value="substitute">Substitute</option>
                    </select>

                    {/* Tactical role selector */}
                    <select
                      value={p.tactical_role || 'Assaulter'}
                      onChange={e => updatePlayer(idx, 'tactical_role', e.target.value)}
                      className="px-2.5 py-1 rounded-lg bg-[#08080D] border border-[#2A2740] text-xs text-[#8B5CF6] focus:outline-none focus:border-[#8B5CF6]"
                    >
                      <option value="IGL">IGL</option>
                      <option value="Assaulter">Assaulter</option>
                      <option value="Sniper">Sniper</option>
                      <option value="Support">Support</option>
                      <option value="Anchor">Anchor</option>
                    </select>

                    {rosterPlayers.length > minPlayers && !p.is_captain && (
                      <button
                        onClick={() => removePlayer(idx)}
                        className="p-1 rounded text-[#64607A] hover:text-red-400 transition-colors"
                        title="Remove player from tournament roster"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field
                    label="Player Name"
                    value={p.player_name}
                    onChange={v => updatePlayer(idx, 'player_name', v)}
                    placeholder="Real or Display Name"
                    required
                  />
                  <Field
                    label="In-Game UID / IGN"
                    value={p.in_game_id}
                    onChange={v => updatePlayer(idx, 'in_game_id', v)}
                    placeholder="Official Game UID"
                    required
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── STEP 3: REVIEW & FREEZE SNAPSHOT ── */}
        {step === 3 && (
          <div className="space-y-5">
            {/* Team Summary */}
            <div className="bg-[#101016] border border-[#1E1B2E] rounded-2xl p-5">
              <span className="text-xs font-bold uppercase tracking-widest text-[#64607A] block mb-3">
                Team Overview
              </span>
              <div className="flex items-center gap-3">
                {logoUrl ? (
                  <img src={logoUrl} alt="" className="w-12 h-12 rounded-xl object-cover border border-[#2A2740]" />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#1A1825] border border-[#2A2740] flex items-center justify-center text-xl">
                    🛡️
                  </div>
                )}
                <div>
                  <h4 className="text-base font-bold text-white font-['Syne']">
                    {teamName} {teamTag && <span className="text-sm font-mono text-[#8B5CF6]">[{teamTag}]</span>}
                  </h4>
                  <p className="text-xs text-[#64607A]">
                    {selectedSquadId !== 'manual' ? 'Linked to Persistent Squad' : 'Standalone Registration'} · {tournament.game.toUpperCase()}
                  </p>
                </div>
              </div>
            </div>

            {/* Roster Snapshot Table */}
            <div className="bg-[#101016] border border-[#1E1B2E] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-widest text-[#64607A]">
                  Frozen Roster Snapshot ({rosterPlayers.length} Players)
                </span>
                <span className="text-xs text-[#8B5CF6] font-mono">
                  {currentStarters} Starters · {currentSubs} Substitutes
                </span>
              </div>

              <div className="space-y-2">
                {rosterPlayers.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-[#0C0C14] border border-[#1A1825] text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#1A1825] border border-[#2A2740] flex items-center justify-center text-xs font-bold text-[#8B5CF6]">
                        {p.player_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-white">{p.player_name}</span>
                          {p.is_captain && <Crown size={11} className="text-amber-400" />}
                        </div>
                        <span className="text-[#64607A] font-mono">UID: {p.in_game_id}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#1A1825] text-[#8B5CF6] border border-[#2A2740]">
                        {p.tactical_role || 'Assaulter'}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${p.role_in_tournament === 'starter' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-orange-500/10 text-orange-400 border border-orange-500/20'}`}>
                        {p.role_in_tournament}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Architectural Snapshot Disclaimer */}
            <div className="p-4 rounded-xl bg-[#7028E8]/10 border border-[#7028E8]/30 flex items-start gap-3">
              <Info size={16} className="text-[#8B5CF6] mt-0.5 flex-shrink-0" />
              <div className="text-xs text-[#96939F] leading-relaxed">
                <p className="font-semibold text-white mb-0.5">Immutable Tournament Snapshot</p>
                By confirming, this exact roster of {currentStarters} starters and {currentSubs} substitutes will be permanently frozen into the tournament records. Later changes or member additions to your squad will not alter this tournament's historical record.
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex gap-3 mt-8">
          {step > 1 && (
            <button
              onClick={handleBack}
              className="flex-1 py-3 rounded-xl border border-[#2A2740] text-sm font-semibold text-[#96939F] hover:border-[#7028E8]/40 hover:text-white transition-colors"
            >
              ← Back
            </button>
          )}
          {step < 3 ? (
            <button
              onClick={handleNext}
              className="flex-1 py-3 rounded-xl bg-[#7028E8] text-white text-sm font-bold hover:bg-[#8B5CF6] transition-colors"
            >
              Continue →
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-sm font-bold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(112,40,232,0.3)]"
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Freezing Snapshot & Registering...
                </span>
              ) : (
                'Freeze Snapshot & Submit Registration ✓'
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default TeamRegistrationPage;
