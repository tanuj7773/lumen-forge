import React, { useState, useEffect } from 'react';
import { X, Trophy, AlertCircle, CheckCircle2, Award } from 'lucide-react';
import { getTournamentRegistrations, getMatchDetail, submitMatchScores } from '../../api/endpoints';
import type { RegistrationDetail, MatchScoreEntry } from '../../types';

interface Props {
  matchId: number;
  tournamentId: number;
  scoringPreset?: string;
  onClose: () => void;
  onSaved: () => void;
}

const MATRIX_10PT: Record<number, number> = { 1: 10, 2: 6, 3: 5, 4: 4, 5: 3, 6: 2, 7: 1, 8: 1 };
const MATRIX_15PT: Record<number, number> = { 1: 15, 2: 12, 3: 10, 4: 8, 5: 6, 6: 4, 7: 2, 8: 1 };

function calcPlacementPts(placement: number, preset = 'standard_10pt'): number {
  if (placement <= 0) return 0;
  if (preset === 'standard_15pt') return MATRIX_15PT[placement] ?? 0;
  return MATRIX_10PT[placement] ?? 0;
}

interface TeamRow {
  team_id: number;
  team_name: string;
  team_tag?: string;
  placement: number;
  kill_points: number;
  wwcd: boolean;
  penalties: number;
}

export const MatchScoreModal: React.FC<Props> = ({
  matchId,
  tournamentId,
  scoringPreset = 'standard_10pt',
  onClose,
  onSaved,
}) => {
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const [regs, match] = await Promise.all([
          getTournamentRegistrations(tournamentId),
          getMatchDetail(matchId).catch(() => null),
        ]);

        const approvedRegs = regs.filter(
          (r) => r.status === 'approved' || r.status === 'checked_in'
        );

        const existingScoresMap = new Map<number, MatchScoreEntry>();
        if (match && match.scores) {
          match.scores.forEach((s) => existingScoresMap.set(s.team_id, s));
        }

        const rows: TeamRow[] = approvedRegs.map((r, i) => {
          const ex = existingScoresMap.get(r.team.id);
          return {
            team_id: r.team.id,
            team_name: r.team.name,
            team_tag: r.team.tag,
            placement: ex ? ex.placement : i + 1,
            kill_points: ex ? ex.kill_points : 0,
            wwcd: ex ? ex.wwcd : i === 0,
            penalties: ex ? ex.penalties : 0,
          };
        });

        // Sort by placement
        rows.sort((a, b) => a.placement - b.placement);
        setTeams(rows);
      } catch (err: any) {
        setError('Failed to load teams or match information.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [matchId, tournamentId]);

  const updateRow = (index: number, field: keyof TeamRow, value: any) => {
    setTeams((prev) => {
      const next = [...prev];
      if (field === 'wwcd' && value === true) {
        // Enforce only 1 WWCD
        next.forEach((row, i) => {
          next[i] = { ...row, wwcd: false };
        });
      }
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate placements unique
    const placements = teams.map((t) => t.placement);
    const uniquePlacements = new Set(placements);
    if (uniquePlacements.size !== placements.length) {
      setError('Each team must have a unique placement rank (e.g. 1 to ' + teams.length + ').');
      return;
    }

    setSubmitting(true);
    try {
      await submitMatchScores(
        matchId,
        teams.map((t) => ({
          team_id: t.team_id,
          placement: Number(t.placement),
          kill_points: Number(t.kill_points) || 0,
          wwcd: Boolean(t.wwcd),
          penalties: Number(t.penalties) || 0,
        }))
      );
      setSuccessMsg('Match scores submitted and leaderboard updated!');
      setTimeout(() => {
        onSaved();
      }, 1000);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to submit match scores.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="w-full max-w-4xl bg-[#101016] border border-[#24212D] rounded-3xl p-6 sm:p-8 max-h-[90vh] flex flex-col shadow-[0_10px_50px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#24212D] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#7028E8]/20 border border-[#8B5CF6]/30 flex items-center justify-center text-[#8B5CF6]">
              <Trophy size={20} />
            </div>
            <div>
              <h2 className="text-lg font-black text-white font-display">
                Official Scorekeeper Console
              </h2>
              <p className="text-xs text-[#96939F]">
                Match #{matchId} · Scoring Preset:{' '}
                <span className="text-[#C4B5FD] font-semibold">{scoringPreset}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#96939F] hover:text-white hover:bg-[#181722] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2 my-4">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {successMsg && (
          <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-xs flex items-center gap-2 my-4">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {!loading && (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 mt-4">
            <div className="flex-1 overflow-y-auto pr-1 space-y-2">
              <div className="grid grid-cols-12 gap-3 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-[#96939F] bg-[#0A0A10] rounded-xl border border-[#24212D]">
                <div className="col-span-1 text-center">Place</div>
                <div className="col-span-4">Team Name</div>
                <div className="col-span-2 text-center">WWCD</div>
                <div className="col-span-2 text-center">Kill Pts</div>
                <div className="col-span-1 text-center">Place Pts</div>
                <div className="col-span-2 text-right">Total Pts</div>
              </div>

              {teams.length === 0 ? (
                <div className="text-center py-12 text-xs text-[#96939F]">
                  No approved teams registered for this tournament yet.
                </div>
              ) : (
                teams.map((t, idx) => {
                  const placePts = calcPlacementPts(t.placement, scoringPreset);
                  const total = placePts + (Number(t.kill_points) || 0) - (Number(t.penalties) || 0);

                  return (
                    <div
                      key={t.team_id}
                      className={`grid grid-cols-12 gap-3 items-center px-4 py-3 rounded-xl border transition-colors ${
                        t.wwcd
                          ? 'bg-[#7028E8]/10 border-[#8B5CF6]/50'
                          : 'bg-[#14121F]/60 border-[#24212D]'
                      }`}
                    >
                      {/* Placement */}
                      <div className="col-span-1 flex items-center justify-center">
                        <input
                          type="number"
                          min="1"
                          max={teams.length}
                          value={t.placement}
                          onChange={(e) => updateRow(idx, 'placement', parseInt(e.target.value) || 1)}
                          className="w-12 text-center py-1.5 rounded-lg bg-[#08080D] border border-[#24212D] text-white text-xs font-bold focus:border-[#8B5CF6] focus:outline-none"
                        />
                      </div>

                      {/* Team Name */}
                      <div className="col-span-4 min-w-0">
                        <div className="font-bold text-white text-xs truncate">{t.team_name}</div>
                        {t.team_tag && (
                          <span className="text-[10px] text-[#8B5CF6] font-mono">[{t.team_tag}]</span>
                        )}
                      </div>

                      {/* WWCD Toggle */}
                      <div className="col-span-2 flex justify-center">
                        <button
                          type="button"
                          onClick={() => updateRow(idx, 'wwcd', !t.wwcd)}
                          className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase transition-all flex items-center gap-1 ${
                            t.wwcd
                              ? 'bg-amber-400 text-black shadow-[0_0_15px_rgba(251,191,36,0.5)]'
                              : 'bg-[#181722] text-[#64616F] border border-[#24212D] hover:text-white'
                          }`}
                        >
                          <Award size={12} />
                          <span>WWCD</span>
                        </button>
                      </div>

                      {/* Kill Points */}
                      <div className="col-span-2 flex justify-center">
                        <input
                          type="number"
                          min="0"
                          value={t.kill_points}
                          onChange={(e) =>
                            updateRow(idx, 'kill_points', parseInt(e.target.value) || 0)
                          }
                          className="w-16 text-center py-1.5 rounded-lg bg-[#08080D] border border-[#24212D] text-white text-xs font-bold focus:border-[#8B5CF6] focus:outline-none"
                        />
                      </div>

                      {/* Placement Points (Calculated) */}
                      <div className="col-span-1 text-center font-mono text-xs font-bold text-[#C4B5FD]">
                        {placePts}
                      </div>

                      {/* Total Points */}
                      <div className="col-span-2 text-right font-display text-sm font-black text-white">
                        {Math.max(0, total)} pts
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-[#24212D] flex items-center justify-between shrink-0 mt-4">
              <span className="text-[11px] text-[#96939F]">
                Tiebreaker priority: Total Points → WWCDs → Placement Points → Kill Points
              </span>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-[#96939F] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || teams.length === 0}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 disabled:opacity-50 shadow-[0_0_20px_rgba(112,40,232,0.4)]"
                >
                  {submitting ? 'Submitting Scores...' : 'Lock & Publish Results'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default MatchScoreModal;
