/**
 * JWT session storage. Tokens are obtained from POST /api/auth/login and sent
 * as `Authorization: Bearer <token>` on every API request.
 */
const TOKEN_KEY = 'credit-scoring.token';
const USER_ID_KEY = 'credit-scoring.userId';
export const AUTH_EVENT = 'auth:changed';

export function getToken(): string | null {
  const value = localStorage.getItem(TOKEN_KEY);
  return value && value.trim() ? value : null;
}

export function getUserId(): string | null {
  const value = localStorage.getItem(USER_ID_KEY);
  return value && value.trim() ? value : null;
}

export function loginSession(token: string, userId: string): void {
  localStorage.setItem(TOKEN_KEY, token.trim());
  localStorage.setItem(USER_ID_KEY, userId.trim());
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function logout(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_ID_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}
