import {
  createContext, useContext, ReactNode,
} from 'react';
import { useAuth, Outlet } from './AuthContext';

interface OutletContextValue {
  currentOutlet: Outlet | null;
}

const OutletContext = createContext<OutletContextValue | null>(null);

export function OutletProvider({ children }: { children: ReactNode }) {
  const { outlets, selectedOutletId } = useAuth();

  const currentOutlet = selectedOutletId
    ? (outlets.find(o => o.id === selectedOutletId) ?? null)
    : (outlets[0] ?? null);

  return (
    <OutletContext.Provider value={{ currentOutlet }}>
      {children}
    </OutletContext.Provider>
  );
}

export function useOutlet() {
  const ctx = useContext(OutletContext);
  if (!ctx) throw new Error('useOutlet must be used inside OutletProvider');
  return ctx;
}

// Re-export Outlet type for convenience
export type { Outlet };
