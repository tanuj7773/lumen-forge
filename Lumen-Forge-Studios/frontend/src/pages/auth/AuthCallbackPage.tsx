import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getMe } from '../../api/endpoints';

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get('token');
    const err = searchParams.get('error');

    if (err) {
      setError(decodeURIComponent(err).replace(/_/g, ' '));
      const timer = setTimeout(() => navigate('/login'), 3000);
      return () => clearTimeout(timer);
    }

    if (!token) {
      setError('No authentication token received from Google callback.');
      const timer = setTimeout(() => navigate('/login'), 2500);
      return () => clearTimeout(timer);
    }

    // Persist JWT to all local storage keys
    localStorage.setItem('lumen_token', token);
    localStorage.setItem('lf_token', token);
    localStorage.setItem('pulsecast_token', token);

    // Fetch verified user profile and sync AuthContext
    getMe()
      .then((user) => {
        localStorage.setItem('lumen_user', JSON.stringify(user));
        localStorage.setItem('lf_user', JSON.stringify(user));
        refreshUser().finally(() => {
          // Immediately redirect to home page as requested
          navigate('/', { replace: true });
        });
      })
      .catch((e) => {
        console.error('Failed to load user info after Google OAuth callback:', e);
        setError('Verification failed. Redirecting to login...');
        setTimeout(() => navigate('/login'), 2500);
      });
  }, [searchParams, navigate, refreshUser]);

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#08080D',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        gap: 16,
        padding: '2rem',
        color: '#FFFFFF',
      }}
    >
      {error ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: '#F87171',
            padding: '1rem 1.5rem',
            background: 'rgba(239, 68, 68, 0.12)',
            borderRadius: 12,
            border: '1px solid rgba(239, 68, 68, 0.25)',
          }}
        >
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, color: '#CBD5E1' }}>
          <Loader2 size={24} className="animate-spin text-[#8B5CF6]" />
          <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 600, fontSize: '1.05rem', color: '#FFFFFF' }}>
            Completing Google Sign-In...
          </span>
        </div>
      )}
    </main>
  );
}
