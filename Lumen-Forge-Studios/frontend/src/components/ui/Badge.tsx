import React from 'react';

type BadgeVariant = 'purple' | 'green' | 'yellow' | 'red' | 'muted';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ variant = 'purple', children, className = '' }) => (
  <span className={`badge badge-${variant} ${className}`}>{children}</span>
);

export function gameColor(game: string): BadgeVariant {
  switch (game) {
    case 'BGMI': return 'yellow';
    case 'FreeFire': return 'red';
    case 'Valorant': return 'purple';
    default: return 'muted';
  }
}

export function statusColor(status: string): BadgeVariant {
  switch (status) {
    case 'published': case 'active': case 'completed': return 'green';
    case 'draft': case 'paused': case 'in_progress': return 'yellow';
    case 'archived': case 'expired': return 'muted';
    case 'new': return 'purple';
    case 'contacted': return 'yellow';
    default: return 'muted';
  }
}
