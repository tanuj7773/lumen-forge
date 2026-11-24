import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Layers,
  Briefcase,
  DollarSign,
  Users,
  Image,
  Inbox,
  Settings,
  Shield,
  Radio,
  Mail,
  Brain,
  Trophy,
  Building2,
  BarChart2,
  LogOut,
  ExternalLink,
  Menu,
  X,
  ClipboardList,
  Database,
  UserSearch,
  Activity,
  Server,
} from 'lucide-react';
import type { User } from '../../types';

export const AdminLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem('lumen_user') || localStorage.getItem('lf_user');
    const token = localStorage.getItem('lumen_token') || localStorage.getItem('lf_token');
    if (!token || !raw) {
      setCheckingAuth(false);
      navigate('/console');
      return;
    }
    try {
      const parsedUser = JSON.parse(raw);
      const allRoles: string[] = (parsedUser as any).roles || [parsedUser.role];
      const hasAdminPrivilege =
        parsedUser.role === 'admin' ||
        parsedUser.role === 'super_admin' ||
        parsedUser.role === 'owner' ||
        allRoles.some((r: string) => ['admin', 'super_admin', 'owner', 'manager', 'organizer'].includes(r));

      if (!hasAdminPrivilege) {
        setCheckingAuth(false);
        navigate('/console');
        return;
      }
      setUser(parsedUser);
    } catch {
      navigate('/console');
    } finally {
      setCheckingAuth(false);
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('lumen_token');
    localStorage.removeItem('lf_token');
    localStorage.removeItem('lumen_user');
    localStorage.removeItem('lf_user');
    navigate('/console');
  };

  const navItems = [
    { label: 'Overview', path: '/admin', icon: LayoutDashboard },
    { label: 'Lumen Intelligence', path: '/admin/intelligence', icon: BarChart2 },
    { label: 'Commercial CRM', path: '/admin/crm', icon: Briefcase },
    { label: 'Finance & Invoicing', path: '/admin/finance', icon: DollarSign },
    { label: 'Tournaments', path: '/admin/tournaments', icon: Trophy },
    { label: 'Organizations', path: '/admin/organizations', icon: Building2 },
    { label: 'Templates', path: '/admin/templates', icon: Layers },
    { label: 'Portfolio', path: '/admin/portfolio', icon: Briefcase },
    { label: 'Pricing Tiers', path: '/admin/pricing', icon: DollarSign },
    { label: 'Client Logos', path: '/admin/clients', icon: Users },
    { label: 'Services', path: '/admin/services', icon: Radio },
    { label: 'Enquiries & CRM', path: '/admin/enquiries', icon: Inbox },
    { label: 'Media Library', path: '/admin/media', icon: Image },
    { label: 'Gmail API', path: '/admin/gmail', icon: Mail },
    { label: 'Lumen AI & Knowledge', path: '/admin/knowledge', icon: Brain },
    { label: 'Site Settings', path: '/admin/settings', icon: Settings },
    { label: 'User Roles & Staff', path: '/admin/users', icon: Shield },
    { label: 'Registrations', path: '/admin/registrations', icon: ClipboardList },
    { label: 'Players Directory', path: '/admin/players', icon: UserSearch },
    { label: 'Backups & Recovery', path: '/admin/backups', icon: Database },
    { label: 'System Health', path: '/admin/system-health', icon: Server },
    { label: 'Audit & Sync Logs', path: '/admin/logs', icon: Activity },
  ];

  if (checkingAuth || !user) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0A0A10] border-r border-[#24212D] flex flex-col justify-between transition-transform duration-300 md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Brand Logo */}
          <div className="p-6 border-b border-[#24212D] flex items-center justify-between">
            <Link to="/admin" className="flex items-center gap-3">
              <img
                src="/logo-mark.png"
                alt="Lumen Forge"
                className="w-8 h-8 object-contain drop-shadow-[0_0_10px_rgba(112,40,232,0.5)]"
              />
              <div>
                <span className="font-extrabold text-sm tracking-wider block text-white">
                  LUMEN FORGE
                </span>
                <span className="text-[9px] tracking-widest text-[#8B5CF6] font-bold">
                  CONTROL PANEL
                </span>
              </div>
            </Link>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden text-[#96939F] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Nav Items */}
          <nav className="p-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.path === '/admin'
                  ? location.pathname === '/admin'
                  : location.pathname.startsWith(item.path);

              return (
                <Link
                  key={item.label}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                    isActive
                      ? 'bg-[#7028E8] text-white shadow-[0_0_15px_rgba(112,40,232,0.4)]'
                      : 'text-[#96939F] hover:text-white hover:bg-[#101016]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Card & Logout */}
        <div className="p-4 border-t border-[#24212D] bg-[#08080D]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-7 h-7 rounded-full bg-[#181722] border border-[#8B5CF6]/40 flex items-center justify-center text-xs font-bold text-[#8B5CF6]">
                {user?.name?.charAt(0) || 'A'}
              </div>
              <div className="overflow-hidden">
                <span className="text-xs font-bold text-white block truncate">
                  {user?.name || 'Admin'}
                </span>
                <span className="text-[10px] text-[#8B5CF6] font-semibold uppercase tracking-wider block">
                  {user?.role || 'editor'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              target="_blank"
              className="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold text-[#96939F] hover:text-white bg-[#101016] border border-[#24212D] flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Live Site</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-[#96939F] hover:text-red-400 bg-[#101016] border border-[#24212D] transition-colors"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Backdrop Overlay */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-30 md:hidden"
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:ml-64 flex flex-col min-h-screen">
        {/* Top bar on mobile */}
        <header className="md:hidden bg-[#0A0A10] border-b border-[#24212D] p-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-1.5 rounded text-[#96939F] hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-extrabold text-sm text-white">LUMEN FORGE CMS</span>
          </div>
          <Link
            to="/"
            target="_blank"
            className="text-xs font-semibold text-[#8B5CF6] flex items-center gap-1"
          >
            <span>Live Site</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </header>

        {/* Child Page Outlet */}
        <main className="p-4 sm:p-6 md:p-8 flex-1 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
export default AdminLayout;

