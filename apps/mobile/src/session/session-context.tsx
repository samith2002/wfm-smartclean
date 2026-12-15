import AsyncStorage from '@react-native-async-storage/async-storage';
import { type Language, languageSchema } from '@wfm/shared';
import { createContext, type ReactNode, use, useEffect, useState } from 'react';
import { z } from 'zod';

import { STRINGS, type Strings } from '@/i18n/strings';

export const roleSchema = z.enum(['employee', 'supervisor', 'manager']);
export type Role = z.infer<typeof roleSchema>;

const STORAGE_KEY = 'wfm.session.v1';
const storedSessionSchema = z.object({ role: roleSchema.nullable(), language: languageSchema });

type Session = Readonly<{
  /** Null until a role is chosen. Stands in for real sign-in during the proof of concept. */
  role: Role | null;
  language: Language;
  strings: Strings;
  /** False until the saved session has been read from the device. */
  ready: boolean;
  setRole: (role: Role | null) => void;
  setLanguage: (language: Language) => void;
}>;

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role | null>(null);
  const [language, setLanguageState] = useState<Language>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled || raw === null) return;
        const parsed = storedSessionSchema.safeParse(JSON.parse(raw));
        if (parsed.success) {
          setRoleState(parsed.data.role);
          setLanguageState(parsed.data.language);
        }
      })
      .catch(() => {
        // A missing or corrupt saved session is not an error: start fresh.
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = (next: { role: Role | null; language: Language }) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {
      // Losing the saved preference only means the user picks it again next launch.
    });
  };

  const setRole = (next: Role | null) => {
    setRoleState(next);
    persist({ role: next, language });
  };

  const setLanguage = (next: Language) => {
    setLanguageState(next);
    persist({ role, language: next });
  };

  return (
    <SessionContext
      value={{ role, language, strings: STRINGS[language], ready, setRole, setLanguage }}
    >
      {children}
    </SessionContext>
  );
}

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession must be used inside <SessionProvider>');
  return session;
}
