import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Inbox,
  Layers,
  Briefcase,
  DollarSign,
  Users,
  ArrowRight,
  Clock,
  Sparkles,
  TrendingUp,
  Trophy,
  Building2,
  Gamepad2,
} from 'lucide-react';
import apiClient from '../../api/client';
import { adminGetStats, adminGetEnquiries } from '../../api/endpoints';
import type { AdminStats, Enquiry } from '../../types';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [tmsStats, setTmsStats] = useState<any>(null);
  const [recentEnquiries, setRecentEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      adminGetStats().then(setStats).catch((err) => console.error('Stats error:', err)),
      adminGetEnquiries()
        .then((res) => setRecentEnquiries(Array.isArray(res) ? res.slice(0, 5) : []))
        .catch((err) => console.error('Enquiries error:', err)),
      apiClient
        .get('/api/tms/analytics/overview')
        .then((res) => setTmsStats(res.data?.metrics))
        .catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  const statCards = [
    {
      title: 'Total Enquiries',
      value: stats?.enquiries?.total ?? 0,
      sub: `${stats?.enquiries?.new ?? 0} new incoming`,
      icon: Inbox,
      color: 'from-blue-600 to-indigo-600',
      link: '/admin/enquiries',
    },
    {
      title: 'Published Templates',
      value: stats?.templates_published ?? 0,
      sub: 'OBS-ready overlays',
      icon: Layers,
      color: 'from-purple-600 to-violet-600',
      link: '/admin/templates',
    },
    {
      title: 'Active Portfolio',
      value: stats?.portfolio_published ?? 0,
      sub: 'Production case studies',
      icon: Briefcase,
      color: 'from-emerald-600 to-teal-600',
      link: '/admin/portfolio',
    },
    {
      title: 'Pricing Packages',
      value: stats?.active_packages ?? 0,
      sub: 'Tier offerings active',
      icon: DollarSign,
      color: 'from-amber-600 to-orange-600',
      link: '/admin/pricing',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
            Command Center
          </h1>
          <p className="text-xs text-[#96939F]">
            Platform intelligence across tournament operations, esports organizations & studio assets.
          </p>
        </div>

        <Link
          to="/admin/tournaments"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 shadow-[0_0_15px_rgba(112,40,232,0.4)]"
        >
          <Trophy size={14} />
          <span>Tournaments Operations</span>
        </Link>
      </div>

      {/* TMS Tournament Management Highlight */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-[#120F1F] via-[#101016] to-[#0A0A10] border border-[#7028E8]/30 shadow-[0_0_30px_rgba(112,40,232,0.15)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Trophy className="text-[#8B5CF6]" size={18} />
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">
              TMS Competitive Operations
            </h2>
          </div>
          <Link
            to="/admin/tms-analytics"
            className="text-[11px] font-semibold text-[#C4B5FD] hover:text-white"
          >
            Full Intelligence →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Link
            to="/admin/tournaments"
            className="p-4 rounded-xl bg-[#08080D]/70 border border-[#24212D] hover:border-[#8B5CF6]/50 transition-colors"
          >
            <span className="text-[10px] uppercase tracking-wider text-[#96939F] block">Tournaments</span>
            <span className="text-xl font-bold text-white mt-1 block">
              {tmsStats?.total_tournaments ?? 0}
            </span>
            <span className="text-[10px] text-[#00F0FF] mt-0.5 block">
              {tmsStats?.live_tournaments ?? 0} live now
            </span>
          </Link>

          <Link
            to="/admin/organizations"
            className="p-4 rounded-xl bg-[#08080D]/70 border border-[#24212D] hover:border-[#8B5CF6]/50 transition-colors"
          >
            <span className="text-[10px] uppercase tracking-wider text-[#96939F] block">Organizations</span>
            <span className="text-xl font-bold text-white mt-1 block">
              {tmsStats?.total_organizations ?? 0}
            </span>
            <span className="text-[10px] text-[#A6A3AF] mt-0.5 block">Verified hubs</span>
          </Link>

          <div className="p-4 rounded-xl bg-[#08080D]/70 border border-[#24212D]">
            <span className="text-[10px] uppercase tracking-wider text-[#96939F] block">Teams Registered</span>
            <span className="text-xl font-bold text-white mt-1 block">
              {tmsStats?.total_teams ?? 0}
            </span>
            <span className="text-[10px] text-[#A6A3AF] mt-0.5 block">
              {tmsStats?.total_players ?? 0} roster players
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#08080D]/70 border border-[#24212D]">
            <span className="text-[10px] uppercase tracking-wider text-[#96939F] block">Prize Pool Volume</span>
            <span className="text-xl font-bold text-white mt-1 block">
              ₹{(tmsStats?.total_prize_pool_inr ?? 0).toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] text-[#10B981] mt-0.5 block">Competitive stakes</span>
          </div>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.link}
              className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] hover:border-[#8B5CF6]/50 transition-all duration-300 group shadow-[0_0_20px_rgba(0,0,0,0.3)]"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-[#96939F] group-hover:text-white transition-colors">
                  {card.title}
                </span>
                <div className={`p-2 rounded-xl bg-gradient-to-br ${card.color} text-white shadow-md`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-white mb-1">{card.value}</div>
              <div className="text-[11px] text-[#8B5CF6] font-semibold">{card.sub}</div>
            </Link>
          );
        })}
      </div>

      {/* Quick Action Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-[#181722] to-[#101016] border border-[#7028E8]/30 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-xl bg-[#7028E8] text-white shadow-[0_0_15px_#7028E8]">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">Broadcast Overlay Operator Studio</h4>
            <p className="text-xs text-[#96939F]">
              Launch or manage live WebSocket scoreboard & veto sessions for OBS Browser Sources.
            </p>
          </div>
        </div>
        <Link
          to="/admin/templates"
          className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all whitespace-nowrap"
        >
          Manage Templates
        </Link>
      </div>

      {/* Recent Enquiries Table */}
      <div className="rounded-2xl bg-[#101016] border border-[#24212D] overflow-hidden">
        <div className="p-6 border-b border-[#24212D] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">Recent Project Enquiries</h3>
            <p className="text-xs text-[#96939F]">Direct leads submitted via the public contact form</p>
          </div>
          <Link
            to="/admin/enquiries"
            className="text-xs font-semibold text-[#8B5CF6] hover:text-[#A78BFA] flex items-center gap-1 transition-colors"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentEnquiries.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#96939F]">
            No enquiries received yet. Form submissions will appear here automatically.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0A0A10] text-[#64616F] uppercase tracking-wider text-[10px] border-b border-[#24212D]">
                <tr>
                  <th className="py-3 px-6">Client / Org</th>
                  <th className="py-3 px-6">Service</th>
                  <th className="py-3 px-6">Budget</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#181722]">
                {recentEnquiries.map((enq) => (
                  <tr key={enq.id} className="hover:bg-[#181722]/40 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-bold text-white">{enq.name}</div>
                      <div className="text-[11px] text-[#96939F]">{enq.organization || enq.email}</div>
                    </td>
                    <td className="py-4 px-6 capitalize text-[#A6A3AF]">{enq.service_required}</td>
                    <td className="py-4 px-6 text-white font-mono text-[11px]">{enq.estimated_budget || '—'}</td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          enq.status === 'new'
                            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            : enq.status === 'in_progress'
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {enq.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-[#64616F] font-mono text-[11px]">
                      {new Date(enq.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <Link
                        to="/admin/enquiries"
                        className="text-xs font-semibold text-[#8B5CF6] hover:underline"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
export default AdminDashboard;

