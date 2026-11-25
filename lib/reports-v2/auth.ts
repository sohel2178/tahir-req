/**
 * Shim of sultan's store/authStore for the ported report screens.
 * Maps `firebaseUser` → tiktiki JWT token and `loading` → !hydrated.
 */
import { useAuthStore as useTiktikiAuth } from "@/store/auth";

type ShimState = { firebaseUser: string | null; loading: boolean };

export function useAuthStore<T>(selector: (state: ShimState) => T): T {
  const token = useTiktikiAuth((s) => s.token);
  const hydrated = useTiktikiAuth((s) => s.hydrated);
  return selector({ firebaseUser: token, loading: !hydrated });
}
