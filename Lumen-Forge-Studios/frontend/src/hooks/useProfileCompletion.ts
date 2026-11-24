/**
 * useProfileCompletion — fetches and caches player profile completeness.
 * Returns the profile status so components can decide whether to block
 * squad/tournament registration actions.
 */
import { useState, useEffect, useCallback } from 'react';
import { getProfileStatus } from '../api/endpoints';
import { useAuth } from '../contexts/AuthContext';

export interface ProfileStatus {
  complete: boolean;
  missing: string[];
  missing_labels: string[];
  completion_pct: number;
  phone_valid: boolean;
  phone_verified: boolean;
  fields: Record<string, boolean>;
}

interface UseProfileCompletionResult {
  status: ProfileStatus | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useProfileCompletion(): UseProfileCompletionResult {
  const { isAuthenticated } = useAuth();
  const [status, setStatus] = useState<ProfileStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    getProfileStatus()
      .then(setStatus)
      .catch((err) => {
        setError(err?.response?.data?.detail || 'Could not load profile status');
      })
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { status, loading, error, refresh };
}
