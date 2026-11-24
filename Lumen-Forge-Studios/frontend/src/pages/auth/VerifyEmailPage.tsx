import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { verifyEmail } from '../../api/endpoints';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Verification token is missing. Please check your verification link.');
      setLoading(false);
      return;
    }
    verifyEmail(token)
      .then(() => {
        setSuccess(true);
      })
      .catch((err: unknown) => {
        const errorObj = err as { response?: { data?: { detail?: string } } };
        setError(errorObj.response?.data?.detail || 'Verification failed. Link may be expired or already used.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  return (
    <main
      style={{
        minHeight: '100vh',
        paddingTop: '80px',
        background: '#08080D',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '5rem 1.5rem',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: '20%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '600px',
          height: '400px',
          background: 'radial-gradient(ellipse, rgba(112,40,232,0.18) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      <div style={{ width: '100%', maxWidth: '440px', position: 'relative', zIndex: 1 }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 14, textDecoration: 'none' }}>
            <img
              src="/logo-mark.png"
              alt="Lumen Forge Studios"
              style={{
                width: 44,
                height: 44,
                objectFit: 'contain',
                filter: 'drop-shadow(0 0 16px rgba(112,40,232,0.6))',
              }}
            />
            <div style={{ textAlign: 'left' }}>
              <div
                style={{
                  fontFamily: 'Syne, sans-serif',
                  fontWeight: 800,
                  fontSize: '1.25rem',
                  letterSpacing: '0.04em',
                  color: '#FFFFFF',
                  lineHeight: 1.1,
                }}
              >
                LUMEN FORGE
              </div>
              <div
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 600,
                  fontSize: '0.68rem',
                  letterSpacing: '0.2em',
                  color: '#8B5CF6',
                }}
              >
                STUDIOS
              </div>
            </div>
          </Link>
        </div>

        <div
          style={{
            background: 'rgba(17, 17, 24, 0.85)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '16px',
            padding: '2.5rem',
            boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
            textAlign: 'center',
          }}
        >
          {loading && (
            <div style={{ padding: '2rem 0' }}>
              <Loader2 size={40} className="animate-spin" color="#8B5CF6" style={{ margin: '0 auto 16px' }} />
              <h2 style={{ color: '#FFFFFF', fontFamily: 'Syne, sans-serif', fontSize: '1.3rem', marginBottom: '8px' }}>
                Verifying Email Address
              </h2>
              <p style={{ color: '#94A3B8', fontSize: '0.85rem' }}>Please wait while we confirm your credentials...</p>
            </div>
          )}

          {!loading && success && (
            <div>
              <CheckCircle2 size={44} color="#22C55E" style={{ margin: '0 auto 16px' }} />
              <h2 style={{ color: '#FFFFFF', fontFamily: 'Syne, sans-serif', fontSize: '1.4rem', marginBottom: '8px' }}>
                Email Verified!
              </h2>
              <p style={{ color: '#94A3B8', fontSize: '0.88rem', lineHeight: 1.6, marginBottom: '24px' }}>
                Your email address has been verified. You now have full access to your client dashboard and broadcast overlays.
              </p>
              <Link
                to="/dashboard"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '0.85rem',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #7028E8, #8B5CF6)',
                  color: '#FFFFFF',
                  fontWeight: 600,
                  textDecoration: 'none',
                  fontSize: '0.92rem',
                  boxShadow: '0 4px 15px rgba(112,40,232,0.35)',
                }}
              >
                Go to Dashboard <ArrowRight size={16} />
              </Link>
            </div>
          )}

          {!loading && error && (
            <div>
              <AlertCircle size={44} color="#EF4444" style={{ margin: '0 auto 16px' }} />
              <h2 style={{ color: '#FFFFFF', fontFamily: 'Syne, sans-serif', fontSize: '1.4rem', marginBottom: '8px' }}>
                Verification Failed
              </h2>
              <p style={{ color: '#F87171', fontSize: '0.88rem', lineHeight: 1.6, marginBottom: '24px' }}>
                {error}
              </p>
              <Link
                to="/login"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '0.85rem',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#FFFFFF',
                  fontWeight: 600,
                  textDecoration: 'none',
                  fontSize: '0.92rem',
                }}
              >
                Back to Sign In
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
