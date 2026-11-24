import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Trophy,
  Calendar,
  Users,
  Shield,
  ArrowLeft,
  Gamepad2,
  FileText,
  CheckCircle2,
  Clock,
  Share2,
  Swords,
  MapPin,
  Hash,
  QrCode,
  Key,
  Gavel,
  Copy,
  Check,
  AlertCircle,
  Eye,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getTournamentDetail,
  generateCheckinToken,
  listTournamentMatchRooms,
  listTournamentDisputes,
  submitDispute,
  getCheckinConfig,
} from '../../api/endpoints';
import type { TournamentDetail } from '../../types';
import { StandingsTab } from './StandingsTab';
import apiClient from '../../api/client';

type ActiveTab = 'overview' | 'standings' | 'matches' | 'stages' | 'teams' | 'rules' | 'checkin' | 'rooms' | 'disputes';

interface MatchEntry {
  id: number;
  round_number?: number;
  match_number: number;
  map_name?: string;
  match_type?: string;
  start_time?: string;
  status: string;
  scores?: {
    id: number;
    team_id: number;
    team_name: string;
    team_tag?: string;
    placement: number;
    kill_points: number;
    placement_points: number;
    total_points: number;
    wwcd: boolean;
    verified?: boolean;
  }[];
}

export const TournamentDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const [tournament, setTournament] = useState<TournamentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [matches, setMatches] = useState<MatchEntry[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [expandedMatch, setExpandedMatch] = useState<number | null>(null);

  // Chunk 9 State
  const [qrTokenData, setQrTokenData] = useState<any | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrCopied, setQrCopied] = useState(false);
  const [checkinConfig, setCheckinConfig] = useState<any | null>(null);

  const [matchRooms, setMatchRooms] = useState<any[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [copiedCreds, setCopiedCreds] = useState<number | null>(null);

  const [disputes, setDisputes] = useState<any[]>([]);
  const [disputesLoading, setDisputesLoading] = useState(false);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeCategory, setDisputeCategory] = useState('result_disagreement');
  const [disputeTitle, setDisputeTitle] = useState('');
  const [disputeDesc, setDisputeDesc] = useState('');
  const [disputeSubmitting, setDisputeSubmitting] = useState(false);
  const [disputeMsg, setDisputeMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    getTournamentDetail(slug)
      .then(setTournament)
      .catch((err) => {
        setError(err?.response?.data?.detail || 'Tournament not found.');
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const loadMatches = useCallback(() => {
    if (!tournament) return;
    setMatchesLoading(true);
    apiClient.get(`/api/tms/tournaments/${tournament.id}/matches`)
      .then(r => setMatches(r.data ?? []))
      .catch(() => setMatches([]))
      .finally(() => setMatchesLoading(false));
  }, [tournament]);

  const loadCheckin = useCallback(() => {
    if (!tournament) return;
    getCheckinConfig(tournament.id)
      .then(setCheckinConfig)
      .catch(() => setCheckinConfig(null));
  }, [tournament]);

  const handleGenerateQrToken = async () => {
    if (!tournament) return;
    setQrLoading(true);
    try {
      const res = await generateCheckinToken(tournament.id);
      setQrTokenData(res);
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Could not generate check-in token. Please ensure your team registration is approved.');
    } finally {
      setQrLoading(false);
    }
  };

  const loadRooms = useCallback(() => {
    if (!tournament) return;
    setRoomsLoading(true);
    listTournamentMatchRooms(tournament.id)
      .then(res => setMatchRooms(res.match_rooms ?? []))
      .catch(() => setMatchRooms([]))
      .finally(() => setRoomsLoading(false));
  }, [tournament]);

  const loadDisputes = useCallback(() => {
    if (!tournament) return;
    setDisputesLoading(true);
    listTournamentDisputes(tournament.id)
      .then(res => setDisputes(res.disputes ?? []))
      .catch(() => setDisputes([]))
      .finally(() => setDisputesLoading(false));
  }, [tournament]);

  useEffect(() => {
    if (!tournament) return;
    if (activeTab === 'matches') loadMatches();
    if (activeTab === 'checkin') loadCheckin();
    if (activeTab === 'rooms') loadRooms();
    if (activeTab === 'disputes') loadDisputes();
  }, [tournament, activeTab, loadMatches, loadCheckin, loadRooms, loadDisputes]);

  const handleCopyCredentials = (roomId: number, creds: string) => {
    navigator.clipboard.writeText(creds);
    setCopiedCreds(roomId);
    setTimeout(() => setCopiedCreds(null), 2000);
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament || !disputeTitle.trim() || !disputeDesc.trim()) return;
    setDisputeSubmitting(true);
    setDisputeMsg(null);
    try {
      // Find user's registered team for this tournament
      const myTeam = tournament.teams?.find((t: any) => t.captain_id === user?.id) || tournament.teams?.[0];
      if (!myTeam) {
        throw new Error('No team registration found for this user in this tournament.');
      }
      await submitDispute(tournament.id, {
        team_id: myTeam.team_id || myTeam.id,
        category: disputeCategory,
        title: disputeTitle,
        description: disputeDesc,
      });
      setDisputeMsg({ text: 'Dispute submitted successfully to tournament officials.', ok: true });
      setDisputeTitle('');
      setDisputeDesc('');
      setShowDisputeModal(false);
      loadDisputes();
    } catch (err: any) {
      setDisputeMsg({ text: err?.response?.data?.detail || err.message || 'Failed to submit dispute.', ok: false });
    } finally {
      setDisputeSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#08080D] pt-32 pb-20 flex items-center justify-center">
        <div className="text-center text-[#96939F]">
          <div className="w-8 h-8 mx-auto border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin mb-3" />
          Loading championship arena...
        </div>
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="min-h-screen bg-[#08080D] pt-32 pb-20 px-4">
        <div className="max-w-md mx-auto text-center rounded-2xl bg-[#101016] border border-[#24212D] p-8">
          <Trophy size={40} className="mx-auto mb-3 text-[#EF4444]" />
          <h2 className="text-lg font-bold text-white font-display">Tournament Not Found</h2>
          <p className="text-xs text-[#96939F] mt-1">{error || 'This tournament could not be loaded.'}</p>
          <Link
            to="/tournaments"
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-colors"
          >
            <ArrowLeft size={14} /> Back to Tournaments
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08080D] text-[#F5F4F8] pt-24 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Back Link */}
        <Link
          to="/tournaments"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#96939F] hover:text-[#C4B5FD] transition-colors"
        >
          <ArrowLeft size={14} />
          <span>All Tournaments</span>
        </Link>

        {/* Hero Banner */}
        <div className="relative rounded-3xl bg-[#101016] border border-[#24212D] overflow-hidden shadow-[0_10px_40px_rgba(0,0,0,0.7)]">
          <div className="h-64 sm:h-80 w-full relative bg-gradient-to-br from-[#1C1A27] via-[#101016] to-[#08080D]">
            {tournament.banner_url ? (
              <img
                src={tournament.banner_url}
                alt={tournament.title}
                className="w-full h-full object-cover opacity-60"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Trophy size={80} className="text-[#8B5CF6]/20" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#101016] via-[#101016]/40 to-transparent" />
          </div>

          <div className="relative p-6 sm:p-8 -mt-20">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#8B5CF6] px-2.5 py-1 rounded bg-[#8B5CF6]/10 border border-[#8B5CF6]/20">
                  {tournament.game} · {tournament.format?.replace('_', ' ').toUpperCase()}
                </span>
                <h1 className="text-2xl sm:text-4xl font-black text-white mt-2 font-display">
                  {tournament.title}
                </h1>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  to={`/tournaments/${tournament.slug}/register`}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider shadow-[0_0_20px_rgba(112,40,232,0.5)] hover:shadow-[0_0_25px_rgba(112,40,232,0.8)] transition-all"
                >
                  Register Team
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-[#24212D]">
              <div>
                <span className="block text-[11px] text-[#96939F]">Prize Pool</span>
                <span className="text-lg font-black text-[#8B5CF6]">
                  {tournament.prize_pool ? `₹${tournament.prize_pool.toLocaleString()}` : 'Trophy Only'}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-[#96939F]">Registered Teams</span>
                <span className="text-lg font-black text-white">
                  {tournament.registered_teams_count || 0} / {tournament.max_teams}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-[#96939F]">Team Size</span>
                <span className="text-lg font-black text-white">
                  {tournament.min_players_per_team} - {tournament.max_players_per_team} Players
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-[#96939F]">Status</span>
                <span className="text-lg font-black text-[#00F0FF] uppercase tracking-wider">
                  {tournament.status.replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-[#24212D] pb-1 overflow-x-auto">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'checkin', label: 'QR Check-In', icon: <QrCode size={13} className="text-[#8B5CF6]" /> },
            { id: 'rooms', label: 'Match Rooms', icon: <Key size={13} className="text-[#8B5CF6]" /> },
            { id: 'disputes', label: 'Disputes Desk', icon: <Gavel size={13} className="text-[#8B5CF6]" /> },
            { id: 'standings', label: 'Leaderboard' },
            { id: 'matches', label: 'Matches' },
            { id: 'stages', label: `Stages (${tournament.stages?.length || 0})` },
            { id: 'teams', label: `Teams (${tournament.teams?.length || 0})` },
            { id: 'rules', label: 'Rules' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold tracking-wider uppercase transition-all relative ${
                activeTab === tab.id
                  ? 'text-white border-b-2 border-[#8B5CF6]'
                  : 'text-[#96939F] hover:text-white'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="rounded-2xl bg-[#101016] border border-[#24212D] p-6 sm:p-8">
          {/* TAB: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white font-display">About This Championship</h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed whitespace-pre-line">
                {tournament.description || 'Welcome to Lumen Forge Studios tournament arena.'}
              </p>
            </div>
          )}

          {/* TAB: QR CHECK-IN */}
          {activeTab === 'checkin' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
                    <QrCode size={16} className="text-[#8B5CF6]" />
                    Participant QR Check-In & Verification
                  </h3>
                  <p className="text-xs text-[#96939F] mt-1">
                    Generate your secure check-in pass. Present this token to match referees at the tournament desk or online lobby.
                  </p>
                </div>
                <button
                  onClick={handleGenerateQrToken}
                  disabled={qrLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6] disabled:opacity-50 transition-colors flex items-center gap-2"
                >
                  {qrLoading ? <RefreshCw size={13} className="animate-spin" /> : <QrCode size={13} />}
                  Generate My Check-In Pass
                </button>
              </div>

              {/* QR Token Card */}
              {qrTokenData && (
                <div className="p-6 rounded-2xl bg-[#0D0D14] border border-[#8B5CF6]/40 max-w-lg mx-auto text-center space-y-4 shadow-[0_0_30px_rgba(112,40,232,0.2)]">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#8B5CF6]">Active Tournament Pass</div>
                  <div className="w-44 h-44 mx-auto bg-white p-3 rounded-2xl flex flex-col items-center justify-center text-black font-mono text-[9px] shadow-lg">
                    <QrCode size={120} className="text-black" />
                    <span className="font-bold mt-1 tracking-widest">{qrTokenData.token.slice(0, 12)}...</span>
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-white">{qrTokenData.team_name}</div>
                    <div className="text-xs font-mono text-[#C4B5FD] break-all bg-[#101016] p-2 rounded-lg border border-[#24212D]">
                      {qrTokenData.token}
                    </div>
                    <div className="text-[10px] text-[#96939F]">Expires: {new Date(qrTokenData.expires_at).toLocaleTimeString()}</div>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(qrTokenData.token);
                      setQrCopied(true);
                      setTimeout(() => setQrCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#181722] border border-[#24212D] text-xs font-semibold text-white hover:border-[#8B5CF6]"
                  >
                    {qrCopied ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
                    {qrCopied ? 'Token Copied!' : 'Copy Token Code'}
                  </button>
                </div>
              )}

              {/* Checkin Rules Information */}
              {checkinConfig && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#24212D]">
                  <div className="p-4 rounded-xl bg-[#0D0D14] border border-[#24212D]">
                    <div className="text-xs text-[#96939F]">Check-In Scope</div>
                    <div className="text-sm font-bold text-white capitalize">{checkinConfig.checkin_type} Verification</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0D0D14] border border-[#24212D]">
                    <div className="text-xs text-[#96939F]">Starters Required</div>
                    <div className="text-sm font-bold text-white">{checkinConfig.min_starters_required || 'All Starters'} Present</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0D0D14] border border-[#24212D]">
                    <div className="text-xs text-[#96939F]">Late Grace Period</div>
                    <div className="text-sm font-bold text-white">{checkinConfig.grace_period_minutes} Minutes</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: MATCH ROOMS */}
          {activeTab === 'rooms' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
                    <Key size={16} className="text-[#8B5CF6]" />
                    Match Lobbies & Custom Room Credentials
                  </h3>
                  <p className="text-xs text-[#96939F] mt-1">
                    Room credentials are published 15 minutes before match start time and isolated to verified match participants.
                  </p>
                </div>
                <button onClick={loadRooms} className="p-2 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white">
                  <RefreshCw size={13} className={roomsLoading ? 'animate-spin' : ''} />
                </button>
              </div>

              {roomsLoading ? (
                <div className="py-12 text-center text-xs text-[#96939F]">Checking match rooms...</div>
              ) : matchRooms.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#6B6875]">No active match rooms published for this event yet.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {matchRooms.map(r => (
                    <div key={r.id} className="p-5 rounded-2xl bg-[#0D0D14] border border-[#24212D] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-[#8B5CF6]">Match #{r.match_id}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          r.status === 'published' ? 'bg-green-500/10 text-green-400 border border-green-500/30' : 'bg-[#181722] text-[#96939F]'
                        }`}>
                          {r.status}
                        </span>
                      </div>

                      {r.status === 'published' ? (
                        <div className="space-y-2 p-3 rounded-xl bg-[#101016] border border-[#1D1B26] text-xs">
                          <div className="flex justify-between">
                            <span className="text-[#96939F]">Room ID:</span>
                            <span className="font-mono text-white font-bold">{r.room_number}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#96939F]">Password:</span>
                            <span className="font-mono text-white font-bold">{r.room_password}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#96939F]">Map:</span>
                            <span className="text-white">{r.map_name || 'Official'}</span>
                          </div>
                          <button
                            onClick={() => handleCopyCredentials(r.id, `Room: ${r.room_number} | Pass: ${r.room_password}`)}
                            className="w-full mt-2 py-1.5 rounded-lg bg-[#181722] border border-[#24212D] text-[11px] font-semibold text-white flex items-center justify-center gap-1.5 hover:border-[#8B5CF6]"
                          >
                            {copiedCreds === r.id ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                            {copiedCreds === r.id ? 'Copied to Clipboard' : 'Copy Room & Password'}
                          </button>
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl bg-[#101016] border border-[#1D1B26] text-center text-xs text-[#6B6875]">
                          Lobby credentials are in preparation and will be published by match referee shortly.
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: DISPUTES */}
          {activeTab === 'disputes' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
                    <Gavel size={16} className="text-[#8B5CF6]" />
                    Competitive Disputes & Appeals Desk
                  </h3>
                  <p className="text-xs text-[#96939F] mt-1">
                    Captains may file official disputes regarding match outcomes, incorrect scoring, or player eligibility.
                  </p>
                </div>
                <button
                  onClick={() => setShowDisputeModal(true)}
                  className="px-4 py-2 rounded-xl bg-[#7028E8] text-white text-xs font-bold hover:bg-[#8B5CF6] transition-colors"
                >
                  File a Dispute
                </button>
              </div>

              {disputeMsg && (
                <div className={`p-4 rounded-xl border text-xs ${
                  disputeMsg.ok ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}>
                  {disputeMsg.text}
                </div>
              )}

              {/* Disputes List */}
              {disputesLoading ? (
                <div className="py-12 text-center text-xs text-[#96939F]">Loading tournament disputes...</div>
              ) : disputes.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#6B6875]">No active disputes filed for this tournament.</div>
              ) : (
                <div className="divide-y divide-[#1A1825]">
                  {disputes.map(d => (
                    <div key={d.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono font-bold text-[#8B5CF6]">{d.dispute_ref}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#181722] text-[#96939F]">
                            {d.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white mt-1">{d.title}</h4>
                        <div className="text-[11px] text-[#96939F]">Team: {d.team_name} · Category: {d.category}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Dispute Modal */}
              {showDisputeModal && (
                <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                  <div className="bg-[#101016] border border-[#24212D] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white uppercase">Submit Official Dispute</h3>
                      <button onClick={() => setShowDisputeModal(false)} className="text-[#96939F] hover:text-white">✕</button>
                    </div>

                    <form onSubmit={handleSubmitDispute} className="space-y-3 text-xs">
                      <div>
                        <label className="text-[#96939F] block mb-1">Dispute Category</label>
                        <select
                          value={disputeCategory}
                          onChange={e => setDisputeCategory(e.target.value)}
                          className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                        >
                          <option value="result_disagreement">Result Disagreement / Outcome</option>
                          <option value="incorrect_score">Incorrect Score / Kill Points</option>
                          <option value="player_eligibility">Player Eligibility / Roster Violation</option>
                          <option value="cheating_allegation">Cheating Allegation</option>
                          <option value="rule_violation">Rule Violation / Exploits</option>
                          <option value="tech_issue">Technical Disconnection / Server Crash</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[#96939F] block mb-1">Title / Brief Summary</label>
                        <input
                          value={disputeTitle}
                          onChange={e => setDisputeTitle(e.target.value)}
                          placeholder="e.g. Match 2 placement recorded as 4th instead of 2nd"
                          required
                          className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                        />
                      </div>

                      <div>
                        <label className="text-[#96939F] block mb-1">Detailed Explanation & Claims</label>
                        <textarea
                          value={disputeDesc}
                          onChange={e => setDisputeDesc(e.target.value)}
                          placeholder="Provide all facts, relevant timestamps, and description of the incident..."
                          rows={4}
                          required
                          className="w-full bg-[#0D0D14] border border-[#24212D] text-white rounded-xl p-3"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setShowDisputeModal(false)} className="px-4 py-2 text-[#96939F]">Cancel</button>
                        <button
                          type="submit"
                          disabled={disputeSubmitting}
                          className="px-5 py-2.5 rounded-xl bg-[#7028E8] text-white font-bold hover:bg-[#8B5CF6] disabled:opacity-50"
                        >
                          {disputeSubmitting ? 'Filing...' : 'Submit to Officials'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: STANDINGS */}
          {activeTab === 'standings' && (
            <StandingsTab tournamentId={tournament.id} stages={tournament.stages} />
          )}

          {/* TAB: MATCHES */}
          {activeTab === 'matches' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-white font-display">Match Schedule & Results</h3>
                <button
                  onClick={loadMatches}
                  className="px-3 py-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white text-xs font-semibold transition-colors"
                >
                  Refresh
                </button>
              </div>
              {matchesLoading ? (
                <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#96939F]">
                  <div className="w-5 h-5 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
                  Loading matches...
                </div>
              ) : matches.length === 0 ? (
                <div className="text-xs text-[#96939F]">No matches recorded yet.</div>
              ) : (
                <div className="space-y-3">
                  {matches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl bg-[#0D0D14] border border-[#24212D] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Swords size={14} className="text-[#8B5CF6]" />
                          <span className="text-xs font-bold text-white uppercase">Match #{m.match_number}</span>
                          {m.map_name && <span className="text-[10px] text-[#96939F]">({m.map_name})</span>}
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#181722] text-[#96939F] uppercase font-bold">
                          {m.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: STAGES */}
          {activeTab === 'stages' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-2 font-display">
                Tournament Stages & Format Structure
              </h3>
              {tournament.stages && tournament.stages.length > 0 ? (
                <div className="space-y-3">
                  {tournament.stages.map((stg) => (
                    <div
                      key={stg.id}
                      className="p-4 rounded-xl bg-[#0D0D14] border border-[#24212D] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#8B5CF6]">Stage {stg.stage_order}</span>
                          <h4 className="text-sm font-bold text-white">{stg.name}</h4>
                        </div>
                        <p className="text-xs text-[#96939F] mt-1 capitalize">{stg.stage_type.replace('_', ' ')} format</p>
                      </div>
                      <span className="text-[10px] px-2.5 py-1 rounded bg-[#181722] border border-[#24212D] text-[#96939F] uppercase font-bold">
                        {stg.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-[#96939F]">No stages configured yet.</div>
              )}
            </div>
          )}

          {/* TAB: TEAMS */}
          {activeTab === 'teams' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-2 font-display">
                Registered Squads & Contenders
              </h3>
              {tournament.teams && tournament.teams.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {tournament.teams.map((tm) => (
                    <div
                      key={tm.registration_id}
                      className="p-4 rounded-xl bg-[#0D0D14] border border-[#24212D] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#7028E8]/20 border border-[#8B5CF6]/30 flex items-center justify-center text-xs font-bold text-white">
                          {tm.tag || tm.team_name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white truncate">{tm.team_name}</h4>
                          <span className="text-[10px] text-[#96939F]">Slot #{tm.slot_number || '-'}</span>
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-green-500/10 text-green-400 border border-green-500/30 uppercase font-bold">
                        {tm.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-[#96939F]">No teams registered yet. Be the first to register!</div>
              )}
            </div>
          )}

          {/* TAB: RULES */}
          {activeTab === 'rules' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-2 font-display">
                Official Competitive Rulebook
              </h3>
              <div className="p-4 sm:p-6 rounded-xl bg-[#0D0D14] border border-[#24212D] font-mono text-xs text-[#CBD5E1] whitespace-pre-line leading-relaxed">
                {tournament.rules || 'Standard fair play rules apply.'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TournamentDetailPage;
