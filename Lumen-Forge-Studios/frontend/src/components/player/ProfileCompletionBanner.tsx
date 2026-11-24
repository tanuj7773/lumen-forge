/**
 * ProfileCompletionBanner — shows an inline warning when required player
 * profile fields are missing. Used before squad creation and tournament
 * registration actions. Does NOT block general account access or browsing.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ChevronRight, CheckCircle } from 'lucide-react';
import type { ProfileStatus } from '../../hooks/useProfileCompletion';

interface Props {
  status: ProfileStatus | null;
  loading?: boolean;
  /** If provided, shown as context-specific action label */
  actionLabel?: string;
  className?: string;
}

export const ProfileCompletionBanner: React.FC<Props> = ({
  status,
  loading,
  actionLabel = 'creating a squad',
  className = '',
}) => {
  if (loading || !status) return null;
  if (status.complete) return null;

  return (
    <div
      className={`rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col gap-3 ${className}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertCircle size={18} className="text-amber-400 mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-amber-300">
            Complete your player profile before {actionLabel}
          </p>
          <p className="text-xs text-amber-400/80 mt-0.5">
            The following information is required:
          </p>
        </div>
        {/* Completion bar */}
        <span className="text-xs font-bold text-amber-300 flex-shrink-0">
          {status.completion_pct}%
        </span>
      </div>

      {/* Missing fields list */}
      <ul className="flex flex-wrap gap-2 ml-6">
        {status.missing_labels.map((label) => (
          <li
            key={label}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/25 text-amber-300 text-xs font-medium"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />
            {label}
          </li>
        ))}
        {!status.phone_valid && status.fields.phone && (
          <li className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/25 text-amber-300 text-xs font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />
            Valid Mobile Number
          </li>
        )}
      </ul>

      {/* Progress bar */}
      <div className="ml-6">
        <div className="h-1.5 w-full rounded-full bg-[#2A2740] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-400 transition-all duration-500"
            style={{ width: `${status.completion_pct}%` }}
          />
        </div>
      </div>

      <div className="ml-6">
        <Link
          to="/profile?tab=gaming&complete=1"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors group"
        >
          Complete Your Profile
          <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>
    </div>
  );
};

/** Compact check-mark shown when profile IS complete */
export const ProfileCompleteCheck: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center gap-2 text-emerald-400 text-xs font-medium ${className}`}>
    <CheckCircle size={14} />
    <span>Player profile complete</span>
  </div>
);
