import React, { useEffect, useState, useCallback } from 'react';
import {
  BarChart3,
  Users,
  Gamepad2,
  Building2,
  Trophy,
  DollarSign,
  Globe2,
  TrendingUp,
  Download,
  Calendar,
  Filter,
  RefreshCw,
  Shield,
  AlertCircle,
  CheckCircle,
  XCircle,
  HelpCircle,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Search,
  MapPin,
} from 'lucide-react';
import {
  getExecutiveIntelligence,
  getUserAnalytics,
  getPlayerAnalytics,
  getOrganizationAnalytics,
  getOrganizationDetailAnalytics,
  getTournamentAnalytics,
  getFinancialIntelligence,
  getGeographicIntelligence,
  getGeographicPlayers,
  getGrowthEngagement,
  getIntelligenceExportUrl,
} from '../../api/endpoints';
import type {
  ExecutiveIntelligenceData,
  UserAnalyticsData,
  PlayerAnalyticsData,
  OrganizationAnalyticsData,
  TournamentAnalyticsData,
  FinancialIntelligenceData,
  GeographicIntelligenceData,
  GeographicPlayersResponse,
  GeographicPlayerRecord,
  GrowthEngagementData,
  GrowthIndicator,
} from '../../types';

// ─── Constants & Presets ──────────────────────────────────────────────────────

const PRESETS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'previous_month', label: 'Prev Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'this_year', label: 'This Year' },
  { value: 'previous_year', label: 'Prev Year' },
  { value: 'all_time', label: 'All Time' },
];

const TABS = [
  { id: 'executive', label: 'Executive Intelligence', icon: BarChart3 },
  { id: 'users', label: 'User Analytics', icon: Users },
  { id: 'players', label: 'Player Analytics', icon: Gamepad2 },
  { id: 'organizations', label: 'Organization Analytics', icon: Building2 },
  { id: 'tournaments', label: 'Tournament Analytics', icon: Trophy },
  { id: 'financial', label: 'Financial Intelligence', icon: DollarSign },
  { id: 'geographic', label: 'Geographic Intelligence', icon: Globe2 },
  { id: 'growth', label: 'Growth & Engagement', icon: TrendingUp },
  { id: 'reports', label: 'Reports & Exports', icon: Download },
];

// ─── Sub-Components ──────────────────────────────────────────────────────────

function GrowthBadge({ growth }: { growth?: GrowthIndicator | null }) {
  if (!growth) return null;
  const isUp = growth.direction === 'up';
  const isDown = growth.direction === 'down';
  const colorClass = isUp
    ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
    : isDown
    ? 'text-rose-400 bg-rose-500/10 border-rose-500/20'
    : 'text-[#96939F] bg-[#1A1825] border-[#2A2740]';

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${colorClass}`}
      title={growth.has_baseline ? `Previous period: ${growth.previous}` : 'No previous baseline'}
    >
      {isUp && <ArrowUpRight size={12} />}
      {isDown && <ArrowDownRight size={12} />}
      {growth.label}
    </span>
  );
}

function MetricCard({
  title,
  value,
  sub,
  growth,
  icon: Icon,
  variant = 'default',
}: {
  title: string;
  value: string | number;
  sub?: string;
  growth?: GrowthIndicator | null;
  icon: React.ElementType;
  variant?: 'default' | 'violet' | 'emerald' | 'amber';
}) {
  const borderMap = {
    default: 'border-[#24212D]',
    violet: 'border-[#7028E8]/40 shadow-[0_0_25px_rgba(112,40,232,0.12)]',
    emerald: 'border-emerald-500/40 shadow-[0_0_25px_rgba(16,185,129,0.12)]',
    amber: 'border-amber-500/40 shadow-[0_0_25px_rgba(245,158,11,0.12)]',
  };

  const iconColor = {
    default: 'text-[#8B5CF6]',
    violet: 'text-[#8B5CF6]',
    emerald: 'text-emerald-400',
    amber: 'text-amber-400',
  };

  return (
    <div className={`p-5 rounded-2xl bg-[#101016] border ${borderMap[variant]} space-y-3 relative overflow-hidden`}>
      <div className="flex items-center justify-between text-[#96939F]">
        <span className="text-xs font-semibold uppercase tracking-wider">{title}</span>
        <div className={`p-2 rounded-xl bg-[#08080D] border border-[#24212D] ${iconColor[variant]}`}>
          <Icon size={16} />
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-2xl font-black text-white font-['Syne']">{value}</div>
        {growth && <GrowthBadge growth={growth} />}
      </div>
      {sub && <div className="text-xs text-[#96939F]">{sub}</div>}
    </div>
  );
}

// ─── Main Lumen Intelligence Component ───────────────────────────────────────

export const AdminLumenIntelligence: React.FC = () => {
  const [activeTab, setActiveTab] = useState('executive');
  const [preset, setPreset] = useState('last_30_days');
  const [gameFilter, setGameFilter] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Analytics states
  const [executiveData, setExecutiveData] = useState<ExecutiveIntelligenceData | null>(null);
  const [userData, setUserData] = useState<UserAnalyticsData | null>(null);
  const [playerData, setPlayerData] = useState<PlayerAnalyticsData | null>(null);
  const [orgData, setOrgData] = useState<OrganizationAnalyticsData | null>(null);
  const [tourneyData, setTourneyData] = useState<TournamentAnalyticsData | null>(null);
  const [financialData, setFinancialData] = useState<FinancialIntelligenceData | null>(null);
  const [geoData, setGeoData] = useState<GeographicIntelligenceData | null>(null);
  const [growthData, setGrowthData] = useState<GrowthEngagementData | null>(null);

  // Geographic Drill-down Player Discovery
  const [geoCountry, setGeoCountry] = useState<string | null>(null);
  const [geoState, setGeoState] = useState<string | null>(null);
  const [geoCity, setGeoCity] = useState<string | null>(null);
  const [geoPlayerSearch, setGeoPlayerSearch] = useState('');
  const [geoPlayerGame, setGeoPlayerGame] = useState('');
  const [geoPlayerPage, setGeoPlayerPage] = useState(1);
  const [geoPlayersData, setGeoPlayersData] = useState<GeographicPlayersResponse | null>(null);
  const [geoPlayersLoading, setGeoPlayersLoading] = useState(false);

  // Selected org drilldown
  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null);
  const [orgDetail, setOrgDetail] = useState<any | null>(null);

  const loadGeoPlayers = useCallback(async () => {
    if (activeTab !== 'geographic') return;
    setGeoPlayersLoading(true);
    try {
      const d = await getGeographicPlayers({
        country: geoCountry || undefined,
        state: geoState || undefined,
        city: geoCity || undefined,
        game: geoPlayerGame || undefined,
        search: geoPlayerSearch || undefined,
        page: geoPlayerPage,
        page_size: 15,
      });
      setGeoPlayersData(d);
    } catch {
      setGeoPlayersData(null);
    } finally {
      setGeoPlayersLoading(false);
    }
  }, [activeTab, geoCountry, geoState, geoCity, geoPlayerGame, geoPlayerSearch, geoPlayerPage]);

  useEffect(() => {
    if (activeTab === 'geographic') {
      loadGeoPlayers();
    }
  }, [loadGeoPlayers, activeTab]);

  // Load Tab Data
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        preset,
        game: gameFilter || undefined,
      };

      if (activeTab === 'executive') {
        const d = await getExecutiveIntelligence(params);
        setExecutiveData(d);
      } else if (activeTab === 'users') {
        const d = await getUserAnalytics(params);
        setUserData(d);
      } else if (activeTab === 'players') {
        const d = await getPlayerAnalytics(params);
        setPlayerData(d);
      } else if (activeTab === 'organizations') {
        const d = await getOrganizationAnalytics(params);
        setOrgData(d);
      } else if (activeTab === 'tournaments') {
        const d = await getTournamentAnalytics(params);
        setTourneyData(d);
      } else if (activeTab === 'financial') {
        const d = await getFinancialIntelligence(params);
        setFinancialData(d);
      } else if (activeTab === 'geographic') {
        const d = await getGeographicIntelligence(params);
        setGeoData(d);
      } else if (activeTab === 'growth') {
        const d = await getGrowthEngagement(params);
        setGrowthData(d);
      }
    } catch (err: any) {
      if (err.response?.status === 403) {
        setError('Access Forbidden: Lumen Intelligence requires Owner or Super Admin privileges.');
      } else {
        setError(err.response?.data?.detail || 'Failed to load intelligence data');
      }
    } finally {
      setLoading(false);
    }
  }, [activeTab, preset, gameFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOrgDrilldown = async (orgId: number) => {
    setSelectedOrgId(orgId);
    try {
      const detail = await getOrganizationDetailAnalytics(orgId);
      setOrgDetail(detail);
    } catch (err) {
      alert('Failed to load organization detail analytics');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Global Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-[#0F0E17] border border-[#24212D]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#7028E8]/20 text-[#8B5CF6] border border-[#7028E8]/30">
              Executive Suite
            </span>
            <span className="text-xs text-[#96939F]">Database-Verified Analytics</span>
          </div>
          <h1 className="text-2xl font-black text-white font-['Syne'] flex items-center gap-2.5">
            <Sparkles className="text-[#8B5CF6]" size={22} />
            Lumen Intelligence
          </h1>
          <p className="text-xs text-[#96939F] mt-1">
            Authoritative platform business intelligence, tournament operations, and verified financial reporting.
          </p>
        </div>

        {/* Global Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Preset Selector */}
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D]">
            <Calendar size={14} className="text-[#8B5CF6]" />
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              {PRESETS.map((p) => (
                <option key={p.value} value={p.value} className="bg-[#101016] text-white">
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Game Filter */}
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#08080D] border border-[#24212D]">
            <Filter size={14} className="text-[#8B5CF6]" />
            <select
              value={gameFilter}
              onChange={(e) => setGameFilter(e.target.value)}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              <option value="" className="bg-[#101016] text-white">All Games</option>
              <option value="bgmi" className="bg-[#101016] text-white">BGMI</option>
              <option value="free_fire" className="bg-[#101016] text-white">Free Fire MAX</option>
              <option value="valorant" className="bg-[#101016] text-white">VALORANT</option>
              <option value="custom" className="bg-[#101016] text-white">Custom</option>
            </select>
          </div>

          {/* Refresh Button */}
          <button
            onClick={loadData}
            disabled={loading}
            className="p-2.5 rounded-xl bg-[#08080D] border border-[#24212D] text-[#96939F] hover:text-white transition-colors"
            title="Refresh Intelligence Data"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[#8B5CF6]' : ''} />
          </button>
        </div>
      </div>

      {/* Structured Sub-Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none border-b border-[#24212D]">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedOrgId(null);
                setOrgDetail(null);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                isActive
                  ? 'bg-[#7028E8] text-white shadow-[0_0_20px_rgba(112,40,232,0.35)]'
                  : 'text-[#96939F] hover:text-white hover:bg-[#101016]'
              }`}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-3">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Indicator */}
      {loading && (
        <div className="flex items-center justify-center p-12">
          <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────────
          TAB 1: EXECUTIVE INTELLIGENCE
      ─────────────────────────────────────────────────────────────────────── */}
      {!loading && activeTab === 'executive' && executiveData && (
        <div className="space-y-6">
          {/* Executive Overview Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Total Accounts"
              value={executiveData.overview.total_accounts}
              sub={`${executiveData.overview.new_accounts_in_period} new in selected period`}
              growth={executiveData.growth.accounts}
              icon={Users}
              variant="violet"
            />
            <MetricCard
              title="Active Users"
              value={executiveData.overview.active_users}
              sub={`${executiveData.overview.verified_users} email-verified`}
              icon={Activity}
            />
            <MetricCard
              title="Total Tournaments"
              value={executiveData.overview.total_tournaments}
              sub={`${executiveData.overview.live_tournaments} live, ${executiveData.overview.upcoming_tournaments} open`}
              growth={executiveData.growth.tournaments}
              icon={Trophy}
              variant="amber"
            />
            <MetricCard
              title="Total Registrations"
              value={executiveData.overview.total_registrations}
              sub={`${executiveData.overview.unique_participating_players} unique players`}
              growth={executiveData.growth.registrations}
              icon={Building2}
              variant="emerald"
            />
          </div>

          {/* Secondary Indicators */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center justify-between">
                <span>Game-Wise Participation</span>
                <Gamepad2 size={16} className="text-[#8B5CF6]" />
              </h3>
              <div className="space-y-2.5">
                {executiveData.charts.game_breakdown.map((g) => (
                  <div key={g.game} className="flex items-center justify-between text-xs">
                    <span className="text-[#96939F] uppercase">{g.game}</span>
                    <span className="font-bold text-white">{g.count} tournaments</span>
                  </div>
                ))}
                {executiveData.charts.game_breakdown.length === 0 && (
                  <p className="text-xs text-[#64607A]">No tournament participation records in period.</p>
                )}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center justify-between">
                <span>Tournament Status Distribution</span>
                <Trophy size={16} className="text-[#8B5CF6]" />
              </h3>
              <div className="space-y-2.5">
                {executiveData.charts.tournament_status_distribution.map((s) => (
                  <div key={s.status} className="flex items-center justify-between text-xs">
                    <span className="text-[#96939F] capitalize">{s.status.replace(/_/g, ' ')}</span>
                    <span className="font-bold text-white">{s.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center justify-between">
                <span>User Role Distribution</span>
                <Shield size={16} className="text-[#8B5CF6]" />
              </h3>
              <div className="space-y-2.5">
                {executiveData.charts.user_role_distribution.map((r) => (
                  <div key={r.role} className="flex items-center justify-between text-xs">
                    <span className="text-[#96939F] capitalize">{r.role.replace(/_/g, ' ')}</span>
                    <span className="font-bold text-white">{r.count} users</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top Organizations Ranking */}
          <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
            <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center justify-between">
              <span>Top Organization Activity Ranking</span>
              <Building2 size={16} className="text-[#8B5CF6]" />
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#24212D] text-[#64607A] uppercase tracking-wider">
                    <th className="pb-3">Organization</th>
                    <th className="pb-3">Tournaments Hosted</th>
                    <th className="pb-3">Total Registrations</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1825]">
                  {executiveData.charts.top_organizations.map((org) => (
                    <tr key={org.id} className="text-[#96939F] hover:text-white">
                      <td className="py-3 font-semibold text-white">{org.name}</td>
                      <td className="py-3">{org.tournaments_count}</td>
                      <td className="py-3">{org.registrations_count}</td>
                    </tr>
                  ))}
                  {executiveData.charts.top_organizations.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-4 text-center text-[#64607A]">
                        No active organization activity recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────────
          TAB 2: USER ANALYTICS
      ─────────────────────────────────────────────────────────────────────── */}
      {!loading && activeTab === 'users' && userData && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Unique Accounts"
              value={userData.metrics.total_unique_accounts}
              sub={`${userData.metrics.new_accounts_in_period} new in period`}
              growth={userData.metrics.growth}
              icon={Users}
              variant="violet"
            />
            <MetricCard
              title="Daily Active (DAU)"
              value={userData.metrics.dau}
              sub="Active in last 24 hours"
              icon={Activity}
            />
            <MetricCard
              title="Weekly Active (WAU)"
              value={userData.metrics.wau}
              sub="Active in last 7 days"
              icon={TrendingUp}
            />
            <MetricCard
              title="Monthly Active (MAU)"
              value={userData.metrics.mau}
              sub="Active in last 30 days"
              icon={CheckCircle}
              variant="emerald"
            />
          </div>

          {/* Account Status Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-3">
              <span className="text-xs font-semibold text-[#96939F] uppercase">Verification Status</span>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-emerald-400">Verified</span>
                  <span className="font-bold text-white">{userData.metrics.verified_accounts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-400">Unverified</span>
                  <span className="font-bold text-white">{userData.metrics.unverified_accounts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-400">Suspended</span>
                  <span className="font-bold text-white">{userData.metrics.suspended_accounts}</span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-3">
              <span className="text-xs font-semibold text-[#96939F] uppercase">Engagement Status</span>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-cyan-400">Active (30d)</span>
                  <span className="font-bold text-white">{userData.metrics.active_accounts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64607A]">Inactive (&gt;30d)</span>
                  <span className="font-bold text-white">{userData.metrics.inactive_accounts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-400">Returning Sessions</span>
                  <span className="font-bold text-white">{userData.metrics.returning_users}</span>
                </div>
              </div>
            </div>

            {/* Multi-role rule disclosure card */}
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#7028E8]/30 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#8B5CF6]">
                <Shield size={14} />
                Multi-Role Counting Rule
              </div>
              <p className="text-[11px] text-[#96939F] leading-relaxed">
                {userData.multi_role_breakdown.rule}
              </p>
            </div>
          </div>

          {/* Multi-Role Separation Table */}
          <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
            <h3 className="text-sm font-bold text-white font-['Syne']">
              Role Distribution: Unique Users vs. Total Role Assignments
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="text-xs font-semibold text-[#8B5CF6] mb-3 uppercase">Unique Users by Primary Role</h4>
                <div className="space-y-2 text-xs">
                  {userData.multi_role_breakdown.unique_users_by_role.map((r) => (
                    <div key={r.role} className="flex justify-between py-1.5 border-b border-[#1A1825]">
                      <span className="text-[#96939F] capitalize">{r.role.replace(/_/g, ' ')}</span>
                      <span className="font-bold text-white">{r.unique_users}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-[#8B5CF6] mb-3 uppercase">Total Role Assignments</h4>
                <div className="space-y-2 text-xs">
                  {userData.multi_role_breakdown.total_role_assignments.map((r) => (
                    <div key={r.role} className="flex justify-between py-1.5 border-b border-[#1A1825]">
                      <span className="text-[#96939F] capitalize">{r.role.replace(/_/g, ' ')}</span>
                      <span className="font-bold text-white">{r.total_assignments}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────────
          TAB 3: PLAYER ANALYTICS
      ─────────────────────────────────────────────────────────────────────── */}
      {!loading && activeTab === 'players' && playerData && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Registered Player Profiles"
              value={playerData.metrics.total_player_profiles}
              sub="IGN or Roster configured"
              icon={Gamepad2}
              variant="violet"
            />
            <MetricCard
              title="Verified Players"
              value={playerData.metrics.verified_players}
              sub="Email verified"
              icon={CheckCircle}
              variant="emerald"
            />
            <MetricCard
              title="Active Players (30d)"
              value={playerData.metrics.active_players}
              sub="Recent tournament/roster activity"
              icon={Activity}
            />
            <MetricCard
              title="Recorded Eliminations"
              value={playerData.metrics.total_recorded_eliminations}
              sub={`${playerData.metrics.total_match_score_records} match score records`}
              icon={Trophy}
              variant="amber"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <h3 className="text-sm font-bold text-white font-['Syne']">Players by Primary Game</h3>
              <div className="space-y-2 text-xs">
                {playerData.breakdowns.by_game.map((g) => (
                  <div key={g.game} className="flex justify-between py-1.5 border-b border-[#1A1825]">
                    <span className="text-[#96939F] uppercase">{g.game}</span>
                    <span className="font-bold text-white">{g.player_count} players</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <h3 className="text-sm font-bold text-white font-['Syne']">Tournament Participation Frequency</h3>
              <div className="space-y-2 text-xs">
                {playerData.breakdowns.participation_frequency.map((f) => (
                  <div key={f.bracket} className="flex justify-between py-1.5 border-b border-[#1A1825]">
                    <span className="text-[#96939F]">{f.bracket}</span>
                    <span className="font-bold text-white">{f.players} players</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────────
          TAB 4: ORGANIZATION ANALYTICS
      ─────────────────────────────────────────────────────────────────────── */}
      {!loading && activeTab === 'organizations' && orgData && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Total Organizations"
              value={orgData.metrics.total_organizations}
              sub={`${orgData.metrics.new_organizations_in_period} new in period`}
              growth={orgData.metrics.growth}
              icon={Building2}
              variant="violet"
            />
            <MetricCard
              title="Verified Organizations"
              value={orgData.metrics.verified_organizations}
              sub="Platform verified"
              icon={CheckCircle}
              variant="emerald"
            />
            <MetricCard
              title="Pending Verification"
              value={orgData.metrics.pending_organizations}
              sub="Awaiting admin review"
              icon={AlertCircle}
              variant="amber"
            />
            <MetricCard
              title="Orgs Hosting Tournaments"
              value={orgData.metrics.organizations_with_tournaments}
              sub="Active tournament hosts"
              icon={Trophy}
            />
          </div>

          {/* Organization Ranking & Drilldown */}
          <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
            <h3 className="text-sm font-bold text-white font-['Syne']">Organization Performance & Ranking</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#24212D] text-[#64607A] uppercase tracking-wider">
                    <th className="pb-3">Organization Name</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Tournaments</th>
                    <th className="pb-3">Registrations</th>
                    <th className="pb-3">Members</th>
                    <th className="pb-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1825]">
                  {orgData.ranking.map((org) => (
                    <tr key={org.id} className="text-[#96939F] hover:text-white">
                      <td className="py-3 font-semibold text-white">{org.name}</td>
                      <td className="py-3">
                        {org.verified ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20">
                            Verified
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="py-3">{org.tournaments_count}</td>
                      <td className="py-3">{org.registrations_count}</td>
                      <td className="py-3">{org.members_count}</td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => handleOrgDrilldown(org.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#1A1825] hover:bg-[#7028E8] text-white text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                        >
                          Drilldown <ChevronRight size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Drilldown modal/view if an org is selected */}
          {selectedOrgId && orgDetail && (
            <div className="p-6 rounded-2xl bg-[#08080D] border border-[#7028E8]/40 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-bold text-white font-['Syne']">
                    {orgDetail.organization.name} — Detailed Analytics
                  </h4>
                  <p className="text-xs text-[#96939F]">
                    Slug: {orgDetail.organization.slug} &bull; Total Committed Prize Pool: ₹
                    {orgDetail.metrics.total_committed_prize_pool.toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedOrgId(null);
                    setOrgDetail(null);
                  }}
                  className="px-3 py-1 rounded-lg bg-[#101016] border border-[#24212D] text-xs text-[#96939F] hover:text-white"
                >
                  Close Drilldown
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#101016] border border-[#24212D]">
                  <span className="text-[#96939F] block">Total Tournaments</span>
                  <span className="text-lg font-bold text-white">{orgDetail.metrics.total_tournaments}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#101016] border border-[#24212D]">
                  <span className="text-[#96939F] block">Completed</span>
                  <span className="text-lg font-bold text-white">{orgDetail.metrics.completed_tournaments}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#101016] border border-[#24212D]">
                  <span className="text-[#96939F] block">Registrations</span>
                  <span className="text-lg font-bold text-white">{orgDetail.metrics.total_registrations}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#101016] border border-[#24212D]">
                  <span className="text-[#96939F] block">Approved Teams</span>
                  <span className="text-lg font-bold text-white">{orgDetail.metrics.approved_registrations}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────────
          TAB 5: TOURNAMENT ANALYTICS
      ─────────────────────────────────────────────────────────────────────── */}
      {!loading && activeTab === 'tournaments' && tourneyData && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Total Tournaments"
              value={tourneyData.overview.total_tournaments}
              sub={`${tourneyData.overview.average_registrations_per_tournament} avg teams / tournament`}
              icon={Trophy}
              variant="violet"
            />
            <MetricCard
              title="Registration Conversion"
              value={`${tourneyData.registrations.registration_conversion_pct}%`}
              sub={`${tourneyData.registrations.approved} approved of ${tourneyData.registrations.total} registered`}
              icon={CheckCircle}
              variant="emerald"
            />
            <MetricCard
              title="Check-In Rate"
              value={`${tourneyData.registrations.check_in_pct}%`}
              sub={`${tourneyData.registrations.checked_in} checked-in teams`}
              icon={Activity}
            />
            <MetricCard
              title="Matches Scheduled"
              value={tourneyData.operational.total_matches}
              sub={`${tourneyData.operational.completed_matches} completed, ${tourneyData.operational.pending_matches} pending`}
              icon={Gamepad2}
              variant="amber"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-3">
              <h3 className="text-sm font-bold text-white font-['Syne']">Tournament Lifecycle Stages</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#96939F]">Draft</span>
                  <span className="font-bold text-white">{tourneyData.overview.draft}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cyan-400">Published / Upcoming</span>
                  <span className="font-bold text-white">{tourneyData.overview.published}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-400">Open Registrations</span>
                  <span className="font-bold text-white">{tourneyData.overview.registration_open}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-400">Live Running</span>
                  <span className="font-bold text-white">{tourneyData.overview.live}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8B5CF6]">Completed</span>
                  <span className="font-bold text-white">{tourneyData.overview.completed}</span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-3">
              <h3 className="text-sm font-bold text-white font-['Syne']">Registration Status Breakdown</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-emerald-400">Approved</span>
                  <span className="font-bold text-white">{tourneyData.registrations.approved}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cyan-400">Checked In</span>
                  <span className="font-bold text-white">{tourneyData.registrations.checked_in}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-400">Pending Review</span>
                  <span className="font-bold text-white">{tourneyData.registrations.pending}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-400">Rejected</span>
                  <span className="font-bold text-white">{tourneyData.registrations.rejected}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-orange-400">Waitlisted</span>
                  <span className="font-bold text-white">{tourneyData.registrations.waitlisted}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────────
          TAB 6: FINANCIAL INTELLIGENCE (Strict Accounting Separation)
      ─────────────────────────────────────────────────────────────────────── */}
      {!loading && activeTab === 'financial' && financialData && (
        <div className="space-y-6">
          {/* Critical Accounting Banner */}
          <div className="p-5 rounded-2xl bg-[#160E10] border border-rose-500/30 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-400">
              <Shield size={16} />
              CRITICAL ACCOUNTING PRINCIPLE & STRICT SEPARATION
            </div>
            <p className="text-xs text-[#96939F] leading-relaxed">
              {financialData.critical_accounting_separation.accounting_note}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Net Revenue"
              value={`₹${financialData.summary.net_revenue.toLocaleString()}`}
              sub="Confirmed collections minus refunds"
              growth={financialData.summary.growth}
              icon={DollarSign}
              variant="emerald"
            />
            <MetricCard
              title="Confirmed Service Payments"
              value={`₹${financialData.summary.confirmed_payments_received.toLocaleString()}`}
              sub="Broadcast session payments"
              icon={CheckCircle}
              variant="violet"
            />
            <MetricCard
              title="Registration Collections"
              value={`₹${financialData.summary.registration_fee_collections.toLocaleString()}`}
              sub="Paid tournament entry fees"
              icon={TrendingUp}
            />
            <MetricCard
              title="Committed Prize Pools"
              value={`₹${financialData.critical_accounting_separation.tournament_prize_pools_committed.toLocaleString()}`}
              sub="Player allocations (EXCLUDED from revenue)"
              icon={Trophy}
              variant="amber"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-2">
              <span className="text-xs text-[#96939F] uppercase">Outstanding Invoiced</span>
              <div className="text-xl font-bold text-amber-400">
                ₹{financialData.summary.outstanding_amount.toLocaleString()}
              </div>
              <p className="text-[11px] text-[#64607A]">Pending payment collection</p>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-2">
              <span className="text-xs text-[#96939F] uppercase">Refunds Issued</span>
              <div className="text-xl font-bold text-rose-400">
                ₹{financialData.summary.refunds_issued.toLocaleString()}
              </div>
              <p className="text-[11px] text-[#64607A]">Deducted from gross collections</p>
            </div>

            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-2">
              <span className="text-xs text-[#96939F] uppercase">Recorded Expenses</span>
              <div className="text-xl font-bold text-white">
                ₹{financialData.summary.expenses.toLocaleString()}
              </div>
              <p className="text-[11px] text-[#64607A]">{financialData.critical_accounting_separation.expenses_note}</p>
            </div>
          </div>

          {/* Recent Financial Transactions */}
          <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
            <h3 className="text-sm font-bold text-white font-['Syne']">Recent Payment Transactions</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#24212D] text-[#64607A] uppercase tracking-wider">
                    <th className="pb-3">Order ID</th>
                    <th className="pb-3">Amount</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Created At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1825]">
                  {financialData.recent_transactions.map((tx) => (
                    <tr key={tx.id} className="text-[#96939F] hover:text-white">
                      <td className="py-3 font-mono text-white">{tx.order_id}</td>
                      <td className="py-3 font-bold text-emerald-400">₹{tx.amount_inr.toLocaleString()}</td>
                      <td className="py-3 capitalize">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20">
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-3">{tx.created_at ? new Date(tx.created_at).toLocaleDateString() : '-'}</td>
                    </tr>
                  ))}
                  {financialData.recent_transactions.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-[#64607A]">
                        No recorded transactions in period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────────
          TAB 7: GEOGRAPHIC INTELLIGENCE & PLAYER DISCOVERY
      ─────────────────────────────────────────────────────────────────────── */}
      {!loading && activeTab === 'geographic' && geoData && (
        <div className="space-y-6">
          {/* Geographic Breakdown Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Country Column */}
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white font-['Syne']">Country Distribution</h3>
                <span className="text-[10px] text-[#8B5CF6] font-semibold uppercase tracking-wider">Click to filter</span>
              </div>
              <div className="space-y-1.5 text-xs max-h-72 overflow-y-auto pr-1">
                {geoData.countries.map((c) => {
                  const isSelected = geoCountry === c.country;
                  return (
                    <button
                      key={c.country}
                      onClick={() => {
                        if (isSelected) {
                          setGeoCountry(null);
                        } else {
                          setGeoCountry(c.country);
                        }
                        setGeoState(null);
                        setGeoCity(null);
                        setGeoPlayerPage(1);
                      }}
                      className={`w-full flex justify-between items-center px-3 py-2 rounded-xl transition-all ${
                        isSelected
                          ? 'bg-[#7028E8]/20 border border-[#8B5CF6] text-white shadow-[0_0_15px_rgba(112,40,232,0.3)]'
                          : 'hover:bg-[#1A1825] border border-transparent text-[#96939F] hover:text-white'
                      }`}
                    >
                      <span className="font-medium truncate">{c.country}</span>
                      <span className="font-bold text-white ml-2 bg-[#1E1B2E] px-2 py-0.5 rounded-full text-[11px]">
                        {c.users}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* State Column */}
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white font-['Syne']">Top States / Regions</h3>
                <span className="text-[10px] text-[#8B5CF6] font-semibold uppercase tracking-wider">Click to drill-down</span>
              </div>
              <div className="space-y-1.5 text-xs max-h-72 overflow-y-auto pr-1">
                {geoData.states.map((s) => {
                  const isSelected = geoState === s.state;
                  return (
                    <button
                      key={s.state}
                      onClick={() => {
                        if (isSelected) {
                          setGeoState(null);
                        } else {
                          setGeoState(s.state);
                        }
                        setGeoCity(null);
                        setGeoPlayerPage(1);
                      }}
                      className={`w-full flex justify-between items-center px-3 py-2 rounded-xl transition-all ${
                        isSelected
                          ? 'bg-[#7028E8]/20 border border-[#8B5CF6] text-white shadow-[0_0_15px_rgba(112,40,232,0.3)]'
                          : 'hover:bg-[#1A1825] border border-transparent text-[#96939F] hover:text-white'
                      }`}
                    >
                      <span className="font-medium truncate">{s.state}</span>
                      <span className="font-bold text-white ml-2 bg-[#1E1B2E] px-2 py-0.5 rounded-full text-[11px]">
                        {s.users}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* City Column */}
            <div className="p-5 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white font-['Syne']">Top Cities</h3>
                <span className="text-[10px] text-[#8B5CF6] font-semibold uppercase tracking-wider">Click to isolate</span>
              </div>
              <div className="space-y-1.5 text-xs max-h-72 overflow-y-auto pr-1">
                {geoData.cities.map((ci) => {
                  const isSelected = geoCity === ci.city;
                  return (
                    <button
                      key={ci.city}
                      onClick={() => {
                        if (isSelected) {
                          setGeoCity(null);
                        } else {
                          setGeoCity(ci.city);
                        }
                        setGeoPlayerPage(1);
                      }}
                      className={`w-full flex justify-between items-center px-3 py-2 rounded-xl transition-all ${
                        isSelected
                          ? 'bg-[#7028E8]/20 border border-[#8B5CF6] text-white shadow-[0_0_15px_rgba(112,40,232,0.3)]'
                          : 'hover:bg-[#1A1825] border border-transparent text-[#96939F] hover:text-white'
                      }`}
                    >
                      <span className="font-medium truncate">{ci.city}</span>
                      <span className="font-bold text-white ml-2 bg-[#1E1B2E] px-2 py-0.5 rounded-full text-[11px]">
                        {ci.users}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Drill-Down Filter Pill & Clear Button */}
          {(geoCountry || geoState || geoCity || geoPlayerSearch || geoPlayerGame) && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#101016] border border-[#24212D]">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#64616F] font-semibold uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin size={13} className="text-[#8B5CF6]" /> Active Filter:
                </span>
                {geoCountry && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7028E8]/20 border border-[#8B5CF6]/40 text-xs font-semibold text-white">
                    Country: {geoCountry}
                  </span>
                )}
                {geoState && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7028E8]/20 border border-[#8B5CF6]/40 text-xs font-semibold text-white">
                    State: {geoState}
                  </span>
                )}
                {geoCity && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7028E8]/20 border border-[#8B5CF6]/40 text-xs font-semibold text-white">
                    City: {geoCity}
                  </span>
                )}
                {geoPlayerGame && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#181722] border border-[#2A2740] text-xs font-semibold text-[#C4B5FD]">
                    Game: {geoPlayerGame.toUpperCase()}
                  </span>
                )}
                {geoPlayerSearch && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#181722] border border-[#2A2740] text-xs font-semibold text-[#CBD5E1]">
                    Query: "{geoPlayerSearch}"
                  </span>
                )}
              </div>
              <button
                onClick={() => {
                  setGeoCountry(null);
                  setGeoState(null);
                  setGeoCity(null);
                  setGeoPlayerSearch('');
                  setGeoPlayerGame('');
                  setGeoPlayerPage(1);
                }}
                className="text-xs font-semibold text-[#8B5CF6] hover:text-[#C4B5FD] transition-colors"
              >
                Clear all filters
              </button>
            </div>
          )}

          {/* Player Discovery Directory Table */}
          <div className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center gap-2">
                  <Users size={16} className="text-[#8B5CF6]" />
                  Verified Player Directory & Talent Discovery
                </h3>
                <p className="text-xs text-[#96939F] mt-0.5">
                  Real player accounts registered in Lumen Forge Studios database with geographic affiliation.
                </p>
              </div>

              {/* Search & Filter Bar */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search size={14} className="text-[#64616F] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={geoPlayerSearch}
                    onChange={(e) => {
                      setGeoPlayerSearch(e.target.value);
                      setGeoPlayerPage(1);
                    }}
                    placeholder="Search IGN, name, UID..."
                    className="w-48 sm:w-64 bg-[#08080D] border border-[#24212D] focus:border-[#7028E8] rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-[#64616F] focus:outline-none transition-colors"
                  />
                </div>
                <select
                  value={geoPlayerGame}
                  onChange={(e) => {
                    setGeoPlayerGame(e.target.value);
                    setGeoPlayerPage(1);
                  }}
                  className="bg-[#08080D] border border-[#24212D] focus:border-[#7028E8] rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none transition-colors"
                >
                  <option value="">All Games</option>
                  <option value="bgmi">BGMI</option>
                  <option value="free_fire">Free Fire</option>
                  <option value="valorant">VALORANT</option>
                </select>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              {geoPlayersLoading ? (
                <div className="py-12 flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : !geoPlayersData || geoPlayersData.players.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#64616F]">
                  No player records match the current geographic drill-down criteria.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1E1B2E] text-[10px] font-bold text-[#64616F] uppercase tracking-wider">
                      <th className="py-3 px-3">Player</th>
                      <th className="py-3 px-3">In-Game Identity</th>
                      <th className="py-3 px-3">Primary Game</th>
                      <th className="py-3 px-3">Location</th>
                      <th className="py-3 px-3">Squad / Team</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#181722]">
                    {geoPlayersData.players.map((p) => (
                      <tr key={p.id} className="hover:bg-[#14141E] transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-semibold text-white">{p.name}</div>
                          <div className="text-[11px] text-[#64616F] truncate max-w-[180px]">{p.email}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-mono text-white text-[11px]">{p.in_game_name}</div>
                          <div className="text-[10px] font-mono text-[#64616F]">UID: {p.game_uid}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#181722] border border-[#2A2740] text-[#C4B5FD]">
                            {p.primary_game}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1">
                            <span className="text-white">
                              {p.city !== 'Unspecified' ? p.city : (
                                <span className="text-[#64616F] italic">Unspecified City</span>
                              )}
                            </span>
                            <span className="text-[#4E4B59]">,</span>
                            <span className="text-[#96939F]">
                              {p.state !== 'Unspecified' ? p.state : (
                                <span className="text-[#64616F] italic">Unspecified State</span>
                              )}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#64616F] uppercase tracking-wider">{p.country}</div>
                        </td>
                        <td className="py-3 px-3">
                          {p.team_name ? (
                            <span className="text-white font-medium">{p.team_name}</span>
                          ) : (
                            <span className="text-[#64616F] italic">Free Agent</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            p.status === 'active'
                              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                              : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                          }`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-[11px] text-[#64616F]">
                          {p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination Controls */}
            {geoPlayersData && geoPlayersData.total > 15 && (
              <div className="flex items-center justify-between pt-3 border-t border-[#1E1B2E] text-xs">
                <span className="text-[#64616F]">
                  Showing {Math.min((geoPlayerPage - 1) * 15 + 1, geoPlayersData.total)} to{' '}
                  {Math.min(geoPlayerPage * 15, geoPlayersData.total)} of {geoPlayersData.total} players
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={geoPlayerPage <= 1}
                    onClick={() => setGeoPlayerPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span className="text-white font-semibold px-2">
                    {geoPlayerPage} / {Math.ceil(geoPlayersData.total / 15)}
                  </span>
                  <button
                    disabled={geoPlayerPage * 15 >= geoPlayersData.total}
                    onClick={() => setGeoPlayerPage((p) => p + 1)}
                    className="p-1.5 rounded-lg border border-[#24212D] text-[#96939F] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────────
          TAB 8: GROWTH & ENGAGEMENT
      ─────────────────────────────────────────────────────────────────────── */}
      {!loading && activeTab === 'growth' && growthData && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Total Users"
              value={growthData.metrics.total_users}
              sub={`${growthData.metrics.active_users_30d} active within 30 days`}
              icon={Users}
              variant="violet"
            />
            <MetricCard
              title="User Retention Rate"
              value={`${growthData.metrics.user_retention_rate_pct}%`}
              sub="30-day active user ratio"
              icon={TrendingUp}
              variant="emerald"
            />
            <MetricCard
              title="Total Competing Teams"
              value={growthData.metrics.total_teams}
              sub="Registered squads & teams"
              icon={Building2}
            />
            <MetricCard
              title="Team Retention Rate"
              value={`${growthData.metrics.team_retention_rate_pct}%`}
              sub={`${growthData.metrics.repeat_competing_teams} repeat competing teams`}
              icon={CheckCircle}
              variant="amber"
            />
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────────────
          TAB 9: REPORTS & EXPORTS (Audit-Logged)
      ─────────────────────────────────────────────────────────────────────── */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
            <div>
              <h3 className="text-base font-bold text-white font-['Syne'] flex items-center gap-2">
                <Download className="text-[#8B5CF6]" size={18} />
                Audit-Logged Intelligence Exports
              </h3>
              <p className="text-xs text-[#96939F] mt-1">
                Generate verified database extracts in CSV, JSON, or print-ready format. Every export is recorded
                in the platform audit log.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
              {[
                { type: 'executive', label: 'Executive Intelligence Report', desc: 'Platform summary, growth comparisons, and rankings' },
                { type: 'users', label: 'User Analytics Report', desc: 'Account metrics, multi-role counts, and DAU/WAU/MAU' },
                { type: 'players', label: 'Player Analytics Report', desc: 'Player profiles, game distributions, and participation frequencies' },
                { type: 'organizations', label: 'Organization Performance Report', desc: 'Organization rankings, hosted tournaments, and team registrations' },
                { type: 'tournaments', label: 'Tournament Operational Report', desc: 'Tournament lifecycle breakdown, registrations, and match stats' },
                { type: 'financial', label: 'Financial Intelligence Report', desc: 'Strictly separated revenue collections, prize pools, and refunds' },
                { type: 'geographic', label: 'Geographic Distribution Report', desc: 'Country, state, and city verified location counts' },
                { type: 'growth', label: 'Growth & Retention Report', desc: 'User retention rate and repeat competing team cohorts' },
              ].map((rep) => (
                <div key={rep.type} className="p-4 rounded-xl bg-[#08080D] border border-[#24212D] space-y-3">
                  <div>
                    <h4 className="text-xs font-bold text-white">{rep.label}</h4>
                    <p className="text-[11px] text-[#64607A] mt-0.5">{rep.desc}</p>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={getIntelligenceExportUrl({
                        report_type: rep.type,
                        format: 'csv',
                        preset,
                      })}
                      download
                      className="px-2.5 py-1.5 rounded-lg bg-[#1A1825] hover:bg-[#7028E8] text-white text-[10px] font-bold uppercase transition-colors"
                    >
                      CSV
                    </a>
                    <a
                      href={getIntelligenceExportUrl({
                        report_type: rep.type,
                        format: 'json',
                        preset,
                      })}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-[#1A1825] hover:bg-[#2A2740] text-[#96939F] hover:text-white text-[10px] font-bold uppercase transition-colors"
                    >
                      JSON
                    </a>
                    <a
                      href={getIntelligenceExportUrl({
                        report_type: rep.type,
                        format: 'html',
                        preset,
                      })}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-[#1A1825] hover:bg-[#2A2740] text-[#96939F] hover:text-white text-[10px] font-bold uppercase transition-colors"
                    >
                      Print / PDF
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminLumenIntelligence;
