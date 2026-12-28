import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { watchUser, type User } from '@/lib/firebase';

const AuthContext = createContext<{ user: User | null; initializing: boolean }>({ user: null, initializing: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  useEffect(
    () =>
      watchUser((u) => {
        setUser(u);
        setInitializing(false);
      }),
    [],
  );
  return <AuthContext value={{ user, initializing }}>{children}</AuthContext>;
}

export const useAuth = () => use(AuthContext);

/** True for someone trying Margo without an account. */
export const useIsGuest = () => !!useAuth().user?.isAnonymous;
