import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { can, type Actor, type Permission } from '@semear/contracts/permissions';
import { demoActors, session, type DemoProfile } from '../lib/api';

interface SessionValue {
  actor: Actor;
  profile: DemoProfile;
  displayName: string;
  setProfile: (p: DemoProfile) => void;
  /** Usado apenas para ocultar ações na interface. A decisão real ocorre na API. */
  can: (p: Permission, scope?: { classId?: string; studentId?: string }) => boolean;
}

const SessionContext = createContext<SessionValue | null>(null);

const names: Record<DemoProfile, string> = {
  gestor: 'Gestão (demonstração)',
  professor: 'Eduardo Machado (docente fictício)',
  familia: 'Adriana Santana (responsável fictícia)',
};

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [profile, setProfileState] = useState<DemoProfile>('gestor');
  const setProfile = useCallback(
    (p: DemoProfile) => {
      session.actor = demoActors[p];
      setProfileState(p);
      qc.clear(); // nenhum dado de outro perfil permanece em cache
    },
    [qc],
  );
  const value = useMemo<SessionValue>(() => {
    const actor = demoActors[profile];
    return {
      actor,
      profile,
      displayName: names[profile],
      setProfile,
      can: (p, scope) => can(actor, p, scope ? { institutionId: actor.institutionId, ...scope } : undefined),
    };
  }, [profile, setProfile]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession fora do SessionProvider');
  return ctx;
}
