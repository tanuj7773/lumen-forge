import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogIn, LogOut, LayoutDashboard, Shield, User as UserIcon, ChevronDown, Trophy, Gamepad2 } from 'lucide-react';
import { getSettings } from '../../api/endpoints';
import { useAuth } from '../../contexts/AuthContext';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { NotificationBell } from '../notifications/NotificationBell';
import type { SiteSettings } from '../../types';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, isAdmin, roles, hasRole } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatar_url]);

  useEffect(() => {
    getSettings().then(setSettings).catch(() => {});
    const onScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close user dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isOperator = !!user && (
    roles.includes('broadcast_operator') ||
    roles.includes('operator') ||
    roles.includes('event_staff') ||
    user.role === 'super_admin' ||
    user.role === 'admin' ||
    roles.includes('admin')
  );

  const navLinks = [
    { name: 'HOME', path: '/' },
    ...(isOperator ? [{ name: 'TEMPLATES', path: '/templates' }] : []),
    { name: 'TOURNAMENTS', path: '/tournaments' },
    { name: 'PORTFOLIO', path: '/portfolio' },
    { name: 'PRICING', path: '/pricing' },
    { name: 'CONTACT', path: '/contact' },
  ];

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const handleSignOut = () => {
    setUserMenuOpen(false);
    logout();
    navigate('/');
  };

  const initial = user?.name ? user.name[0].toUpperCase() : 'U';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-[#08080D]/95 backdrop-blur-md border-b border-[#24212D] py-3.5 shadow-[0_4px_30px_rgba(0,0,0,0.5)]'
          : 'bg-[#08080D]/60 backdrop-blur-sm border-b border-[#24212D]/60 py-5'
      }`}
    >
      <div className="w-full max-w-[1440px] 2xl:max-w-[1600px] mx-auto px-6 sm:px-8 md:px-12 lg:px-16 xl:px-20 flex items-center justify-between">
        {/* Brand Logo matching reference */}
        <Link to="/" className="flex items-center gap-3 group">
          <img
            src="/logo-mark.png"
            alt="Lumen Forge Studios"
            className="w-9 h-9 object-contain drop-shadow-[0_0_14px_rgba(112,40,232,0.5)] transition-transform group-hover:scale-105"
          />
          <div className="flex flex-col">
            <span className="font-extrabold tracking-wider text-base text-[#F5F4F8] leading-none">
              {settings?.site_name || 'LUMEN FORGE'}
            </span>
            <span className="text-[9px] tracking-[0.25em] text-[#96939F] font-semibold mt-1">
              STUDIOS
            </span>
          </div>
        </Link>

        {/* Center Nav Links with purple active indicator */}
        <nav className="hidden md:flex items-center gap-9">
          {navLinks.map((item) => {
            const active = isActive(item.path);
            return (
              <Link
                key={item.name}
                to={item.path}
                className="relative py-1 text-xs font-semibold tracking-widest text-[#96939F] hover:text-[#F5F4F8] transition-colors"
              >
                {item.name}
                {active && (
                  <span className="absolute bottom-[-6px] left-0 right-0 h-[2px] bg-[#7028E8] rounded-full shadow-[0_0_8px_#7028E8]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Authentication-Aware Actions */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            /* Logged in state: dashboard link + user profile menu */
            <div className="flex items-center gap-3">
              {isAdmin ? (
                <Link
                  to="/admin"
                  className={`text-xs font-semibold tracking-wider px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-all ${
                    location.pathname.startsWith('/admin')
                      ? 'text-white bg-[#7028E8]/20 border border-[#8B5CF6]/50 shadow-[0_0_12px_rgba(112,40,232,0.3)]'
                      : 'text-[#A6A3AF] hover:text-white hover:bg-[#101016] border border-transparent'
                  }`}
                >
                  <Shield size={13} className="text-[#8B5CF6]" />
                  <span>Admin Panel</span>
                </Link>
              ) : isOperator ? (
                <Link
                  to="/dashboard"
                  className={`text-xs font-semibold tracking-wider px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-all ${
                    location.pathname.startsWith('/dashboard')
                      ? 'text-white bg-[#7028E8]/20 border border-[#8B5CF6]/50 shadow-[0_0_12px_rgba(112,40,232,0.3)]'
                      : 'text-[#A6A3AF] hover:text-white hover:bg-[#101016] border border-transparent'
                  }`}
                >
                  <LayoutDashboard size={13} className="text-[#8B5CF6]" />
                  <span>Operator Studio</span>
                </Link>
              ) : (
                <Link
                  to="/player/hub"
                  className={`text-xs font-semibold tracking-wider px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-all ${
                    location.pathname.startsWith('/player/hub')
                      ? 'text-white bg-[#7028E8]/20 border border-[#8B5CF6]/50 shadow-[0_0_12px_rgba(112,40,232,0.3)]'
                      : 'text-[#A6A3AF] hover:text-white hover:bg-[#101016] border border-transparent'
                  }`}
                >
                  <Gamepad2 size={13} className="text-[#10B981]" />
                  <span>Player Hub</span>
                </Link>
              )}

              {/* Lumen Notify Bell */}
              <NotificationBell />

              {/* User Dropdown Menu */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#101016] border border-[#24212D] hover:border-[#8B5CF6]/50 transition-all text-xs text-[#F5F4F8]"
                >
                  {user.avatar_url && !avatarError ? (
                    <img
                      src={user.avatar_url}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-6 h-6 rounded-full object-cover border border-[#8B5CF6]/40"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#7028E8] to-[#8B5CF6] text-white flex items-center justify-center text-[11px] font-bold shadow-[0_0_8px_rgba(112,40,232,0.4)]">
                      {initial}
                    </div>
                  )}
                  <span className="max-w-[100px] truncate font-medium text-xs text-[#E2E8F0]">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown size={12} className={`text-[#96939F] transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#0D0D14] border border-[#24212D] shadow-[0_10px_30px_rgba(0,0,0,0.7)] py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-4 py-2 border-b border-[#24212D]">
                      <div className="text-xs font-semibold text-white truncate">{user.name}</div>
                      <div className="text-[11px] text-[#96939F] truncate">{user.email}</div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {(roles && roles.length > 0 ? roles : [user.role]).map((r) => (
                          <span
                            key={r}
                            className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-[#7028E8]/20 text-[#C4B5FD] border border-[#8B5CF6]/30"
                          >
                            {r.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="py-1">
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-4 py-2 text-xs text-[#CBD5E1] hover:text-white hover:bg-[#7028E8]/10 transition-colors"
                        >
                          <Shield size={14} className="text-[#8B5CF6]" />
                          <span>Admin Control Panel</span>
                        </Link>
                      )}

                      {isOperator && !isAdmin && (
                        <Link
                          to="/dashboard"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-4 py-2 text-xs text-[#CBD5E1] hover:text-white hover:bg-[#7028E8]/10 transition-colors"
                        >
                          <LayoutDashboard size={14} className="text-[#8B5CF6]" />
                          <span>Operator Studio</span>
                        </Link>
                      )}

                      <Link
                        to="/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#CBD5E1] hover:text-white hover:bg-[#7028E8]/10 transition-colors"
                      >
                        <UserIcon size={14} className="text-[#8B5CF6]" />
                        <span>My Profile &amp; Account</span>
                      </Link>

                      <Link
                        to="/player/hub"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#CBD5E1] hover:text-white hover:bg-[#7028E8]/10 transition-colors"
                      >
                        <Gamepad2 size={14} className="text-[#10B981]" />
                        <span>Player Hub &amp; My Squad</span>
                      </Link>

                      <Link
                        to="/tournaments"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#CBD5E1] hover:text-white hover:bg-[#7028E8]/10 transition-colors"
                      >
                        <Trophy size={14} className="text-[#00F0FF]" />
                        <span>Tournaments &amp; Events</span>
                      </Link>

                      <Link
                        to="/contact"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-[#CBD5E1] hover:text-white hover:bg-[#7028E8]/10 transition-colors"
                      >
                        <UserIcon size={14} className="text-[#8B5CF6]" />
                        <span>Support &amp; Contact</span>
                      </Link>
                    </div>

                    <WorkspaceSwitcher onClose={() => setUserMenuOpen(false)} />

                    <div className="border-t border-[#24212D] pt-1">
                      <button
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2 px-4 py-2 text-xs text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors text-left"
                      >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Logged out state: Premium Sign In button (no broken dashboard link) */
            <Link
              to="/login"
              className="group relative inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold tracking-wide text-[#F5F4F8] bg-[#101016]/90 border border-[#8B5CF6]/40 hover:border-[#8B5CF6] hover:bg-[#7028E8]/15 transition-all shadow-[0_0_15px_rgba(112,40,232,0.15)] hover:shadow-[0_0_20px_rgba(112,40,232,0.35)]"
            >
              <LogIn className="w-3.5 h-3.5 text-[#8B5CF6] group-hover:scale-110 transition-transform" />
              <span>Sign In</span>
            </Link>
          )}
        </div>

        {/* Mobile Hamburger Button */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="md:hidden p-2 text-[#96939F] hover:text-white"
          aria-label="Toggle navigation"
        >
          {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {isOpen && (
        <div className="md:hidden bg-[#08080D] border-b border-[#24212D] px-6 py-6 flex flex-col gap-4 animate-in slide-in-from-top duration-200">
          {navLinks.map((item) => (
            <Link
              key={item.name}
              to={item.path}
              onClick={() => setIsOpen(false)}
              className={`py-2 text-sm font-semibold tracking-wider ${
                isActive(item.path) ? 'text-[#8B5CF6]' : 'text-[#96939F] hover:text-white'
              }`}
            >
              {item.name}
            </Link>
          ))}

          <div className="border-t border-[#24212D] pt-4 mt-2 flex flex-col gap-3">
            {user ? (
              <>
                <div className="flex items-center gap-3 py-2">
                  {user.avatar_url && !avatarError ? (
                    <img
                      src={user.avatar_url}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-8 h-8 rounded-full object-cover border border-[#8B5CF6]/40"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7028E8] to-[#8B5CF6] text-white flex items-center justify-center font-bold text-xs">
                      {initial}
                    </div>
                  )}
                  <div>
                    <div className="text-sm font-semibold text-white">{user.name}</div>
                    <div className="text-xs text-[#96939F]">{user.email}</div>
                  </div>
                </div>

                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold bg-[#7028E8]/20 border border-[#8B5CF6]/50 text-white"
                  >
                    <Shield size={16} /> Admin Panel
                  </Link>
                )}

                {isOperator && !isAdmin && (
                  <Link
                    to="/dashboard"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold bg-[#7028E8]/20 border border-[#8B5CF6]/50 text-white"
                  >
                    <LayoutDashboard size={16} /> Operator Studio
                  </Link>
                )}

                <Link
                  to="/profile"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold bg-[#181722] border border-[#24212D] text-white"
                >
                  <UserIcon size={16} className="text-[#8B5CF6]" /> My Profile
                </Link>

                <Link
                  to="/player/hub"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold bg-[#181722] border border-[#24212D] text-white"
                >
                  <Gamepad2 size={16} className="text-[#10B981]" /> Player Hub &amp; My Squad
                </Link>

                <button
                  onClick={() => {
                    setIsOpen(false);
                    handleSignOut();
                  }}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/20"
                >
                  <LogOut size={16} /> Sign Out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setIsOpen(false)}
                className="flex items-center justify-center gap-2 text-center py-3 rounded-full text-sm font-semibold bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white shadow-[0_0_15px_rgba(112,40,232,0.3)]"
              >
                <LogIn size={16} />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
export default Navbar;
