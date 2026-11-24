import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  size?: number;
  text?: string;
  fullPage?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ size = 24, text, fullPage }) => {
  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <Loader2 size={size} style={{ color: 'var(--accent-purple)', animation: 'spin 1s linear infinite' }} />
      {text && <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: 0 }}>{text}</p>}
    </div>
  );

  if (fullPage) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {content}
      </div>
    );
  }

  return content;
};

export const EmptyState: React.FC<{ title: string; description?: string; action?: React.ReactNode }> = ({
  title, description, action,
}) => (
  <div style={{ textAlign: 'center', padding: '80px 24px' }}>
    <div style={{
      width: 64, height: 64, borderRadius: '50%',
      background: 'rgba(112, 40, 232, 0.1)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      margin: '0 auto 20px',
    }}>
      <div style={{ width: 24, height: 24, background: 'var(--accent-purple)', borderRadius: 4, opacity: 0.6 }} />
    </div>
    <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>{title}</h3>
    {description && <p style={{ color: 'var(--text-muted)', fontSize: 14, maxWidth: 320, margin: '0 auto 24px' }}>{description}</p>}
    {action}
  </div>
);
