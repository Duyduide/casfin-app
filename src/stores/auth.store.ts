import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface AuthUser {
  id: string;
  cassoSub: string;
  email: string;
  orgId: string;
  orgName: string;
  orgType: string;
  orgStatus: string;
  orgKycLevel: string | null;
  orgLegalId: string;
  role: string;
}

interface AuthState {
  user: AuthUser | null;
  // sessionId trả về từ /auth/handoff — gửi kèm mọi request qua header X-Session-Id.
  // Đây là nguồn auth thật sự, thay cho việc dựa vào cookie jar của React Native.
  sessionId: string | null;
  _hasHydrated: boolean;
  setAuth: (user: AuthUser, sessionId: string) => void;
  logout: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      sessionId: null,
      _hasHydrated: false,
      setAuth: (user, sessionId) => set({ user, sessionId }),
      logout: () => set({ user: null, sessionId: null }),
      setHasHydrated: (value) => set({ _hasHydrated: value }),
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() => AsyncStorage),
      // Persist user + sessionId; không persist _hasHydrated
      partialize: (state) => ({ user: state.user, sessionId: state.sessionId }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
