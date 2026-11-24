import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Mail, ArrowRight, AlertCircle, Shield } from 'lucide-react';
import { login } from '../../api/endpoints';
import { useAuth } from '../../contexts/AuthContext';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { saveAuth } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await login(email.trim(), password);
      const user = res.user;
      const allRoles: string[] = (user as any).roles || [user.role];
      const hasAdminPrivilege =
        user.role === 'admin' ||
        user.role === 'super_admin' ||
        user.role === 'owner' ||
        allRoles.some((r: string) => ['admin', 'super_admin', 'owner', 'manager', 'organizer'].includes(r));

      if (!hasAdminPrivilege) {
        setError('Access denied. This console requires administrative credentials.');
        return;
      }

      saveAuth(res);
      navigate('/admin');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen flex items-center justify-center p-6 relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute w-[500px] h-[500px] bg-[#7028E8]/15 blur-[160px] rounded-full pointer-events-none" />

      <div className="relative w-full max-w-md bg-[#101016] border border-[#24212D] rounded-3xl p-8 md:p-10 shadow-[0_0_60px_rgba(112,40,232,0.2)]">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7028E8] to-[#181722] border border-[#8B5CF6]/50 flex items-center justify-center font-black text-white text-lg mx-auto mb-4 shadow-[0_0_20px_rgba(112,40,232,0.4)]">
            LF
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white mb-1 font-['Syne']">
            Lumen Forge Console
          </h1>
          <p className="text-xs text-[#96939F]">
            Internal Operations &amp; Administration Access
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-950/40 border border-red-500/50 flex items-center gap-3 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="text-xs font-semibold text-[#A6A3AF] block mb-2">
              Console ID / Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#64616F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#08080D] border border-[#24212D] focus:border-[#8B5CF6] rounded-xl pl-10 pr-4 py-3 text-xs text-white placeholder-[#64616F] focus:outline-none transition-colors"
                placeholder="operator@lumenforge.studio"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#A6A3AF] block mb-2">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#64616F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#08080D] border border-[#24212D] focus:border-[#8B5CF6] rounded-xl pl-10 pr-4 py-3 text-xs text-white placeholder-[#64616F] focus:outline-none transition-colors"
                placeholder="••••••••••••"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:from-[#6019D5] hover:to-[#7C3AED] shadow-[0_0_20px_rgba(112,40,232,0.4)] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Authenticate &amp; Enter Console</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>

        <div className="mt-8 pt-6 border-t border-[#181722] text-center">
          <Link
            to="/"
            className="text-xs text-[#96939F] hover:text-[#8B5CF6] transition-colors inline-flex items-center gap-1"
          >
            ← Return to public website
          </Link>
        </div>
      </div>
    </div>
  );
};
export default AdminLoginPage;

