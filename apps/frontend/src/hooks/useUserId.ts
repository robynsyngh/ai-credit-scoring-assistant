import { useAuth } from '../context/AuthContext';

/** Current authenticated user id (null when logged out). Used in query keys. */
export function useUserId(): string | null {
  return useAuth().userId;
}
