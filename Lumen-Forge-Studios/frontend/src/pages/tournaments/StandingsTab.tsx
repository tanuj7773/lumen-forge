import React, { useEffect, useState } from 'react';
import { getTournamentStandings } from '../../api/endpoints';
import type { TournamentStandings, StandingsEntry } from '../../types';

const PRESET_LABELS: Record<string, string> = {
  standard_10pt: 'BGMI 10-pt',
  standard_15pt: 'BGMI 15-pt (PMCO)',
  free_fire: 'Free Fire',
  valorant: 'Valorant',
  custom: 'Custom',
};

function MedalIcon({ rank }: { rank: number }) {
  if (rank === 1) return <span className="text-base">🥇</span>;
  if (rank === 2) return <span className="text-base">🥈</span>;
  if (rank === 3) return <span className="text-base">🥉</span>;
  return <span className="text-sm font-bold text-[#64607A]">#{rank}</span>;
}

interface Props {
  tournamentId: number;
  stages?: { id: number; name: string }[];
}

export function StandingsTab({ tournamentId, stages }: Props) {
  const [standings, setStandings] = useState<TournamentStandings | null>(null);
  const [selectedStage, setSelectedStage] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    getTournamentStandings(tournamentId, selectedStage)
      .then(setStandings)
      .catch(() => setError('Failed to load standings'))
      .finally(() => setLoading(false));
  }, [tournamentId, selectedStage]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-7 h-7 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12 text-sm text-red-400">{error}</div>
    );
  }

  if (!standings || standings.matches_played === 0) {
    return (
      <div className="text-center py-16 bg-[#101016] border border-[#1E1B2E] rounded-2xl">
        <div className="text-4xl mb-3">📊</div>
        <p className="text-sm font-semibold text-white mb-1">No matches played yet</p>
        <p className="text-xs text-[#64607A]">Standings will appear after the first match results are submitted.</p>
      </div>
    );
  }

  return (
    <div>
      {/* Controls */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <span className="text-xs text-[#64607A]">
            Scoring: <span className="text-[#8B5CF6] font-semibold">{PRESET_LABELS[standings.scoring_preset] ?? standings.scoring_preset}</span>
            {' · '}
            <span className="text-white">{standings.matches_played} matches</span>
          </span>
        </div>

        {stages && stages.length > 1 && (
          <div className="flex gap-1 p-1 bg-[#101016] border border-[#1E1B2E] rounded-lg">
            <button
              onClick={() => setSelectedStage(undefined)}
              className={`px-3 py-1.5 rounded text-[11px] font-semibold transition-colors ${!selectedStage ? 'bg-[#7028E8] text-white' : 'text-[#64607A] hover:text-white'}`}
            >
              Overall
            </button>
            {stages.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedStage(s.id)}
                className={`px-3 py-1.5 rounded text-[11px] font-semibold transition-colors ${selectedStage === s.id ? 'bg-[#7028E8] text-white' : 'text-[#64607A] hover:text-white'}`}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-[#101016] border border-[#1E1B2E] rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[48px_1fr_60px_80px_80px_80px_80px] gap-3 px-5 py-3 border-b border-[#1A1825]">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[#3D3A52]">Rank</span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[#3D3A52]">Team</span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[#3D3A52] text-center">MP</span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[#3D3A52] text-center">WWCD</span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[#3D3A52] text-center">Place Pts</span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[#3D3A52] text-center">Kill Pts</span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[#8B5CF6] text-right">Total</span>
        </div>

        {/* Rows */}
        {standings.standings.map((entry: StandingsEntry, i) => (
          <div
            key={entry.team_id}
            className={`grid grid-cols-[48px_1fr_60px_80px_80px_80px_80px] gap-3 px-5 py-3.5 border-b border-[#1A1825] last:border-0 transition-colors hover:bg-[#1A1825]/50 ${
              entry.rank <= 3 ? 'bg-gradient-to-r from-[#7028E8]/3 to-transparent' : ''
            }`}
          >
            <div className="flex items-center">
              <MedalIcon rank={entry.rank} />
            </div>

            <div className="flex items-center gap-2 min-w-0">
              {entry.team_logo ? (
                <img src={entry.team_logo} alt="" className="w-7 h-7 rounded object-cover flex-shrink-0" />
              ) : (
                <div className="w-7 h-7 rounded bg-[#1A1825] border border-[#2A2740] flex items-center justify-center text-xs flex-shrink-0">
                  {(entry.team_name?.[0] ?? '?').toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className={`text-sm font-semibold truncate ${entry.rank <= 3 ? 'text-white' : 'text-[#C4C0D4]'}`}>
                  {entry.team_name}
                </p>
                {entry.team_tag && (
                  <span className="text-[10px] font-mono text-[#64607A]">[{entry.team_tag}]</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-center">
              <span className="text-sm text-[#64607A]">{entry.matches_played}</span>
            </div>
            <div className="flex items-center justify-center">
              <span className={`text-sm font-semibold ${entry.wwcd > 0 ? 'text-amber-400' : 'text-[#64607A]'}`}>
                {entry.wwcd > 0 ? `${entry.wwcd}×` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-center">
              <span className="text-sm text-[#96939F]">{entry.placement_points}</span>
            </div>
            <div className="flex items-center justify-center">
              <span className="text-sm text-[#96939F]">{entry.kill_points}</span>
            </div>
            <div className="flex items-center justify-end">
              <span className={`text-sm font-bold ${entry.rank === 1 ? 'text-[#8B5CF6]' : 'text-white'}`}>
                {entry.total_points}
              </span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-[10px] text-[#3D3A52] mt-3 text-center">
        Tiebreaker order: Total Points → WWCD Count → Placement Points → Kill Points
      </p>
    </div>
  );
}

export default StandingsTab;
