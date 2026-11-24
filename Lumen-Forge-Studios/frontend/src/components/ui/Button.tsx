import React from 'react';
import { Link } from 'react-router-dom';

type Variant = 'primary' | 'outline' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  as?: 'button' | 'a' | typeof Link;
  href?: string;
  to?: string;
  loading?: boolean;
  children: React.ReactNode;
}

const sizeClasses: Record<Size, string> = {
  sm: 'px-4 py-2 text-xs',
  md: 'px-6 py-3 text-sm',
  lg: 'px-8 py-4 text-base',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', as: As, href, to, loading, children, className = '', disabled, ...props }, ref) => {
    const base = `btn btn-${variant} ${sizeClasses[size]} ${className}`;

    if (to) {
      return (
        <Link to={to} className={base}>
          {children}
        </Link>
      );
    }

    if (href) {
      return (
        <a href={href} className={base} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      );
    }

    return (
      <button ref={ref} className={base} disabled={disabled || loading} {...props}>
        {loading ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              width: 14, height: 14, border: '2px solid currentColor',
              borderTopColor: 'transparent', borderRadius: '50%',
              animation: 'spin 0.6s linear infinite', display: 'inline-block',
            }} />
            {children}
          </span>
        ) : children}
      </button>
    );
  }
);

Button.displayName = 'Button';
