import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Radio,
  Plus,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  Play,
  Pause,
  ArrowLeft,
  Users,
  Shield,
  RefreshCw,
} from 'lucide-react';
import apiClient from '../../api/client';
import type { BroadcastSession } from '../../types';

interface TeamEntry {
  id: string;
  name: string;
  kills: number;
  alive: number;
  placement?: number;
  eliminated?: boolean;
}

export const SessionControlPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [session, setSession] = useState<BroadcastSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [activeTab, setActiveTab] = useState<'control' | 'preview'>('control');

  // Match / Team state
  const [matchTitle, setMatchTitle] = useState('MATCH 1 — ERANGEL');
  const [teams, setTeams] = useState<TeamEntry[]>([
    { id: '1', name: 'SOUL', kills: 7, alive: 4, placement: 1, eliminated: false },
    { id: '2', name: 'GODLIKE', kills: 5, alive: 3, placement: 2, eliminated: false },
    { id: '3', name: 'TEAM XSPARK', kills: 4, alive: 2, placement: 3, eliminated: false },
    { id: '4', name: 'REVENANT', kills: 3, alive: 0, placement: 4, eliminated: true },
  ]);

  const wsRef = useRef<WebSocket | null>(null);

  // Fetch session details from API
  useEffect(() => {
    if (!sessionId) return;
    setLoading(true);
    apiClient
      .get<BroadcastSession>(`/api/sessions/${sessionId}`)
      .then((res) => {
        setSession(res.data);
        if (res.data.team_data?.teams) {
          setTeams(res.data.team_data.teams);
        }
        if (res.data.team_data?.match_title) {
          setMatchTitle(res.data.team_data.match_title);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [sessionId]);

  // Connect WebSocket
  useEffect(() => {
    if (!sessionId) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    // Use backend host (default 8000)
    const wsUrl = `${protocol}//${window.location.hostname}:8000/ws/${sessionId}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      // Subscribe as operator
      ws.send(JSON.stringify({ type: 'subscribe', role: 'operator' }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'init' && data.payload?.teams) {
          setTeams(data.payload.teams);
          if (data.payload.match_title) setMatchTitle(data.payload.match_title);
        }
      } catch (err) {
        console.error('WS parse error:', err);
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    return () => {
      ws.close();
    };
  }, [sessionId]);

  // Push updates over WebSocket
  const broadcastUpdate = (newTeams: TeamEntry[], title = matchTitle) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'team_data_update',
          payload: {
            match_title: title,
            teams: newTeams,
          },
        })
      );
    }
  };

  const handleKillsChange = (id: string, delta: number) => {
    const updated = teams.map((t) =>
      t.id === id ? { ...t, kills: Math.max(0, t.kills + delta) } : t
    );
    setTeams(updated);
    broadcastUpdate(updated);
  };

  const handleAliveChange = (id: string, delta: number) => {
    const updated = teams.map((t) => {
      if (t.id === id) {
        const nextAlive = Math.max(0, Math.min(4, t.alive + delta));
        return { ...t, alive: nextAlive, eliminated: nextAlive === 0 };
      }
      return t;
    });
    setTeams(updated);
    broadcastUpdate(updated);
  };

  const handleAddTeam = () => {
    const newTeam: TeamEntry = {
      id: Date.now().toString(),
      name: `TEAM ${teams.length + 1}`,
      kills: 0,
      alive: 4,
      eliminated: false,
    };
    const updated = [...teams, newTeam];
    setTeams(updated);
    broadcastUpdate(updated);
  };

  const handleRemoveTeam = (id: string) => {
    const updated = teams.filter((t) => t.id !== id);
    setTeams(updated);
    broadcastUpdate(updated);
  };

  const handleStatusToggle = (status: 'active' | 'paused') => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'state_update',
          payload: { status },
        })
      );
    }
  };

  const obsUrl = `http://localhost:8000/overlay/${sessionId}`;

  const handleCopyObsUrl = () => {
    navigator.clipboard.writeText(obsUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  if (loading) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-36 pb-24 text-center">
        <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-[#96939F]">Connecting to broadcast session...</p>
      </div>
    );
  }

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen flex flex-col">
      {/* Top Header */}
      <header className="bg-[#0A0A10] border-b border-[#24212D] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-4">
          <Link
            to="/admin/templates"
            className="p-2 rounded-xl bg-[#101016] border border-[#24212D] text-[#96939F] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base text-white">
                {session?.session_name || 'Broadcast Session Studio'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase flex items-center gap-1.5 ${
                  wsConnected
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-red-500/20 text-red-400 border border-red-500/30'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    wsConnected ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'
                  }`}
                />
                <span>{wsConnected ? 'LIVE SYNCED' : 'DISCONNECTED'}</span>
              </span>
            </div>
            <span className="text-[10px] font-mono text-[#64616F]">
              SESSION ID: {sessionId}
            </span>
          </div>
        </div>

        {/* OBS Browser Source URL Bar */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#08080D] border border-[#24212D] rounded-xl px-3 py-1.5 text-xs">
            <span className="text-[10px] font-bold text-[#8B5CF6] uppercase">OBS URL:</span>
            <span className="font-mono text-[#A6A3AF] truncate max-w-[200px] sm:max-w-xs">
              {obsUrl}
            </span>
            <button
              onClick={handleCopyObsUrl}
              className="text-[#96939F] hover:text-white transition-colors"
              title="Copy OBS URL"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <a
            href={obsUrl}
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-xl bg-[#101016] border border-[#24212D] text-[#8B5CF6] hover:bg-[#7028E8]/20 transition-colors"
            title="Open Overlay in New Tab"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </header>

      {/* Main Split Layout: Operator Control Panel on Left, Real-time Overlay Preview on Right */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Column: Operator Scoreboard & State Controls */}
        <div className="lg:col-span-7 p-6 md:p-8 overflow-y-auto space-y-6 border-r border-[#24212D]">
          {/* Match Config */}
          <div className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="w-full sm:w-2/3">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#64616F] block mb-1">
                Tournament Match Title
              </label>
              <input
                type="text"
                value={matchTitle}
                onChange={(e) => {
                  setMatchTitle(e.target.value);
                  broadcastUpdate(teams, e.target.value);
                }}
                className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => handleStatusToggle('active')}
                className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/30 flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>On Air</span>
              </button>
              <button
                onClick={() => handleStatusToggle('paused')}
                className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold bg-amber-600/20 text-amber-300 border border-amber-500/40 hover:bg-amber-600/30 flex items-center gap-1.5"
              >
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </button>
            </div>
          </div>

          {/* Teams Table */}
          <div className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden">
            <div className="p-5 border-b border-[#24212D] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#8B5CF6]" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Live Teams Roster & Kill Tracker
                </h3>
              </div>
              <button
                onClick={handleAddTeam}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Team</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0A0A10] text-[#64616F] uppercase text-[10px] tracking-wider border-b border-[#24212D]">
                  <tr>
                    <th className="py-3 px-4">Team Name</th>
                    <th className="py-3 px-4 text-center">Kills</th>
                    <th className="py-3 px-4 text-center">Alive Count</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#181722]">
                  {teams.map((team) => (
                    <tr
                      key={team.id}
                      className={`hover:bg-[#181722]/40 transition-colors ${
                        team.eliminated ? 'opacity-40' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={team.name}
                          onChange={(e) => {
                            const updated = teams.map((t) =>
                              t.id === team.id ? { ...t, name: e.target.value } : t
                            );
                            setTeams(updated);
                            broadcastUpdate(updated);
                          }}
                          className="bg-[#08080D] border border-[#24212D] rounded-lg px-2.5 py-1 text-xs font-bold text-white focus:outline-none focus:border-[#8B5CF6]"
                        />
                      </td>

                      {/* Kills control */}
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => handleKillsChange(team.id, -1)}
                            className="w-6 h-6 rounded bg-[#08080D] border border-[#24212D] text-white hover:border-[#8B5CF6] flex items-center justify-center font-bold"
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-mono font-bold text-sm text-[#8B5CF6]">
                            {team.kills}
                          </span>
                          <button
                            onClick={() => handleKillsChange(team.id, 1)}
                            className="w-6 h-6 rounded bg-[#08080D] border border-[#24212D] text-white hover:border-[#8B5CF6] flex items-center justify-center font-bold"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* Alive control */}
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => handleAliveChange(team.id, -1)}
                            className="w-6 h-6 rounded bg-[#08080D] border border-[#24212D] text-white hover:border-[#8B5CF6] flex items-center justify-center font-bold"
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-mono font-bold text-sm text-emerald-400">
                            {team.alive}
                          </span>
                          <button
                            onClick={() => handleAliveChange(team.id, 1)}
                            className="w-6 h-6 rounded bg-[#08080D] border border-[#24212D] text-white hover:border-[#8B5CF6] flex items-center justify-center font-bold"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            team.eliminated
                              ? 'bg-red-500/20 text-red-400'
                              : 'bg-emerald-500/20 text-emerald-400'
                          }`}
                        >
                          {team.eliminated ? 'Eliminated' : 'Alive'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleRemoveTeam(team.id)}
                          className="p-1 rounded text-red-400 hover:bg-red-950/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Live OBS Overlay Mirror Preview */}
        <div className="lg:col-span-5 p-6 md:p-8 flex flex-col bg-[#060609]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#8B5CF6] animate-pulse" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                Live OBS Browser Source Mirror
              </h3>
            </div>
            <span className="text-[10px] font-mono text-[#64616F]">1920 × 1080 (Scaled)</span>
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-[#24212D] bg-[#000] aspect-video shadow-[0_0_40px_rgba(112,40,232,0.15)] flex-1">
            <iframe
              src={obsUrl}
              title="OBS Overlay Preview"
              className="w-full h-full border-0 pointer-events-none"
            />
          </div>

          <div className="mt-4 p-4 rounded-xl bg-[#101016] border border-[#24212D] text-[11px] text-[#96939F] leading-relaxed">
            <span className="text-white font-bold block mb-1">OBS Studio Setup Instructions:</span>
            Add a new <span className="text-[#8B5CF6] font-semibold">Browser Source</span> in OBS, paste the URL above, set width to <span className="font-mono text-white">1920</span> and height to <span className="font-mono text-white">1080</span>. Check "Shutdown source when not visible" for optimal GPU performance.
          </div>
        </div>
      </div>
    </div>
  );
};
export default SessionControlPage;

