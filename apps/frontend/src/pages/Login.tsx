import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toErrorMessage } from '../lib/api';

const DEMO_USERS = [
  { id: 'demo-user-1', label: 'Demo User 1 (9 applicants)' },
  { id: 'demo-user-2', label: 'Demo User 2 (1 applicant)' },
];

interface LocationState {
  from?: { pathname: string };
}

/**
 * Sign in via POST /api/auth/login. The backend validates credentials and
 * returns a signed JWT sent as Authorization: Bearer on every API request.
 */
export function Login() {
  const { userId: activeUserId, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState('demo-user-1');
  const [password, setPassword] = useState('demo');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const redirectTo =
    (location.state as LocationState | null)?.from?.pathname ?? '/';

  const submit = async (id: string, pwd: string) => {
    const next = id.trim();
    if (!next) {
      setError('Please enter a user id.');
      return;
    }
    if (!pwd) {
      setError('Please enter a password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if (next !== activeUserId) {
        queryClient.clear();
      }
      await login(next, pwd);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-white">
            <span className="text-brand-500">AI</span> Credit Scoring
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Sign in to assess applicants
          </p>
        </div>

        <div className="card space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(userId, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="label" htmlFor="userId">
                User ID
              </label>
              <input
                id="userId"
                className="input"
                placeholder="e.g. demo-user-1"
                value={userId}
                onChange={(e) => {
                  setUserId(e.target.value);
                  setError(null);
                }}
                autoFocus
              />
            </div>

            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="input pr-10"
                  placeholder="demo"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  tabIndex={-1}
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Demo password defaults to <code className="text-slate-500">demo</code>{' '}
                (see AUTH_DEMO_PASSWORD in .env).
              </p>
            </div>

            {error && <p className="error-text">{error}</p>}

            <button
              type="submit"
              className="btn-primary w-full"
              disabled={submitting}
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="border-t border-slate-100 pt-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">
              Quick demo accounts
            </p>
            <div className="flex flex-col gap-2">
              {DEMO_USERS.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="btn-secondary justify-between"
                  disabled={submitting}
                  onClick={() => void submit(u.id, password)}
                >
                  <span>{u.label}</span>
                  <span className="text-xs text-slate-400">{u.id}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          Each user only ever sees their own applicants and assessments.
        </p>
      </div>
    </div>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {open ? (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <>
          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
          <line x1="2" x2="22" y1="2" y2="22" />
        </>
      )}
    </svg>
  );
}
