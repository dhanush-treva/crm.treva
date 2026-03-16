// import {
//   createContext, useContext, useEffect, useState, ReactNode,
// } from 'react';
// import { User, Session } from '@supabase/supabase-js';
// import { supabase } from '@/lib/supabase';

// export type AuthUserType = 'outlet_owner' | 'staff' | 'super_admin';

// // Matches actual `restaurants` table columns:
// // id, uuid, name, phone, email, created_at, is_active
// export interface Outlet {
//   id: number;
//   uuid?: string;
//   name: string;
//   phone?: string;
//   email?: string;
//   is_active?: boolean;
//   // UI-derived fields (not stored in DB)
//   status: 'open' | 'closed';
//   type: string;
//   currency: string;
//   timezone: string;
//   service_charge: number;
// }

// // Matches actual `restaurant_users` table columns:
// // id, restaurant_id, user_id, role, created_at
// // All extra fields (name, avatar, etc.) are derived from auth user at runtime.
// export interface StaffRecord {
//   id: number;
//   outlet_id: number;       // maps to restaurant_id
//   role: string;
//   auth_user_id: string;    // maps to user_id
//   // Derived from auth.user at runtime (not DB columns)
//   name: string;
//   avatar: string;
// }

// interface AuthContextValue {
//   session:  Session | null;
//   authUser: User    | null;
//   loading:  boolean;
//   userType:    AuthUserType | null;
//   outlets:     Outlet[];
//   staffRecord: StaffRecord | null;
//   selectedOutletId: number | null;
//   setSelectedOutletId: (id: number) => void;
//   phoneLoggedIn: boolean;
//   signIn:  (email: string, password: string) => Promise<{ error: string | null }>;
//   signInWithPhone: (phone: string, pin: string) => Promise<{ error: string | null; role?: string }>;
//   signOut: () => Promise<void>;
// }

// const OUTLET_KEY = 'trevaos_selected_outlet_id';

// const AuthContext = createContext<AuthContextValue | null>(null);

// export function AuthProvider({ children }: { children: ReactNode }) {
//   const [session,          setSession]          = useState<Session | null>(null);
//   const [authUser,         setAuthUser]          = useState<User    | null>(null);
//   const [loading,          setLoading]           = useState(true);
//   const [userType,         setUserType]          = useState<AuthUserType | null>(null);
//   const [outlets,          setOutlets]           = useState<Outlet[]>([]);
//   const [staffRecord,      setStaffRecord]       = useState<StaffRecord | null>(null);
//   const [phoneLoggedIn,    setPhoneLoggedIn]     = useState(false);
//   const [selectedOutletId, setSelectedOutletIdState] = useState<number | null>(() => {
//     const stored = localStorage.getItem(OUTLET_KEY);
//     return stored ? parseInt(stored, 10) : null;
//   });

//   const setSelectedOutletId = (id: number) => {
//     localStorage.setItem(OUTLET_KEY, String(id));
//     setSelectedOutletIdState(id);
//   };

//   async function resolveUser(user: User) {
//     // Check restaurant_users — only select columns that exist in schema
//     const { data: ruRows } = await supabase
//       .from('restaurant_users')
//       .select('id, restaurant_id, user_id, role')
//       .eq('user_id', user.id)
//       .order('id');

//     if (ruRows && ruRows.length > 0) {
//       const restaurantIds = ruRows.map((r: { restaurant_id: number }) => r.restaurant_id);
//       const { data: restaurants } = await supabase
//         .from('restaurants')
//         .select('id, uuid, name, phone, email, is_active, created_at')
//         .in('id', restaurantIds);

//       if (restaurants && restaurants.length > 0) {
//         const mappedOutlets: Outlet[] = restaurants.map((r: {
//           id: number; uuid?: string; name: string; phone?: string | null;
//           email?: string | null; is_active?: boolean;
//         }) => ({
//           id: r.id,
//           uuid: r.uuid,
//           name: r.name,
//           phone: r.phone ?? undefined,
//           email: r.email ?? undefined,
//           is_active: r.is_active,
//           status: (r.is_active !== false ? 'open' : 'closed') as 'open' | 'closed',
//           type: 'Restaurant',
//           currency: 'INR',
//           timezone: 'Asia/Kolkata',
//           service_charge: 0,
//         }));

//         const primaryRu = ruRows[0];
//         const role = primaryRu.role as string;

//         if (role === 'owner' || role === 'admin' || role === 'Admin') {
//           setUserType('outlet_owner');
//         } else {
//           setUserType('staff');
//         }

//         setOutlets(mappedOutlets);

//         // StaffRecord: only use what we actually have from DB + auth
//         const staffRec: StaffRecord = {
//           id:           primaryRu.id,
//           outlet_id:    primaryRu.restaurant_id,
//           role:         primaryRu.role,
//           auth_user_id: user.id,
//           name:         user.email ?? 'User',
//           avatar:       (user.email ?? 'U').substring(0, 2).toUpperCase(),
//         };
//         setStaffRecord(staffRec);

//         if (mappedOutlets.length === 1) {
//           setSelectedOutletId(mappedOutlets[0].id);
//         }
//         return;
//       }
//     }

//     // Super admin via metadata
//     if (user.user_metadata?.user_type === 'super_admin') {
//       setUserType('super_admin');
//       setOutlets([]);
//       setStaffRecord(null);
//       return;
//     }

//     // Fallback for owner with no restaurant yet
//     setUserType('outlet_owner');
//     setOutlets([]);
//     setStaffRecord(null);
//   }

//   useEffect(() => {
//     setLoading(true);

//     supabase.auth.getUser().then(({ data: { user }, error }) => {
//       if (error || !user) {
//         supabase.auth.signOut();
//         setSession(null);
//         setAuthUser(null);
//         setLoading(false);
//         return;
//       }
//       supabase.auth.getSession().then(({ data: { session: s } }) => {
//         setSession(s);
//         setAuthUser(user);
//         resolveUser(user).finally(() => setLoading(false));
//       });
//     });

//     const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
//       setSession(s);
//       setAuthUser(s?.user ?? null);
//       if (s?.user) {
//         setLoading(true);
//         resolveUser(s.user).finally(() => setLoading(false));
//       } else {
//         setUserType(null);
//         setOutlets([]);
//         setStaffRecord(null);
//         setSelectedOutletIdState(null);
//         setLoading(false);
//       }
//     });

//     return () => subscription.unsubscribe();
//   // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, []);

//   const signIn = async (email: string, password: string): Promise<{ error: string | null }> => {
//     const { error } = await supabase.auth.signInWithPassword({ email, password });
//     if (error) return { error: error.message };
//     return { error: null };
//   };

//   const signInWithPhone = async (phone: string, pin: string): Promise<{ error: string | null; role?: string }> => {
//     // Hash PIN with SHA-256
//     const msgBuffer = new TextEncoder().encode(pin);
//     const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
//     const hashArray = Array.from(new Uint8Array(hashBuffer));
//     const pinHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

//     const { data: ru, error } = await supabase
//       .from('restaurant_users')
//       .select('id, restaurant_id, user_id, role, pin_hash, name')
//       .eq('phone', phone)
//       .maybeSingle();

//     if (error || !ru) return { error: 'Phone number not found' };
//     if (ru.pin_hash !== pinHash) return { error: 'Invalid PIN' };

//     const { data: restaurants } = await supabase
//       .from('restaurants')
//       .select('id, uuid, name, phone, email, is_active')
//       .eq('id', ru.restaurant_id);

//     const mappedOutlets: Outlet[] = (restaurants ?? []).map((r: {
//       id: number; uuid?: string; name: string; phone?: string | null;
//       email?: string | null; is_active?: boolean;
//     }) => ({
//       id: r.id,
//       uuid: r.uuid,
//       name: r.name,
//       phone: r.phone ?? undefined,
//       email: r.email ?? undefined,
//       is_active: r.is_active,
//       status: (r.is_active !== false ? 'open' : 'closed') as 'open' | 'closed',
//       type: 'Restaurant',
//       currency: 'INR',
//       timezone: 'Asia/Kolkata',
//       service_charge: 0,
//     }));

//     const staffRec: StaffRecord = {
//       id:           ru.id,
//       outlet_id:    ru.restaurant_id,
//       role:         ru.role,
//       auth_user_id: ru.user_id ?? '',
//       name:         ru.name ?? phone,
//       avatar:       (ru.name ?? phone).substring(0, 2).toUpperCase(),
//     };

//     setStaffRecord(staffRec);
//     setUserType('staff');
//     setOutlets(mappedOutlets);
//     setSelectedOutletId(ru.restaurant_id);
//     setPhoneLoggedIn(true);
//     return { error: null, role: ru.role };
//   };

//   const signOut = async () => {
//     localStorage.removeItem(OUTLET_KEY);
//     setPhoneLoggedIn(false);
//     setStaffRecord(null);
//     setUserType(null);
//     setOutlets([]);
//     setSelectedOutletIdState(null);
//     await supabase.auth.signOut();
//   };

//   return (
//     <AuthContext.Provider value={{
//       session, authUser, loading,
//       userType, outlets, staffRecord,
//       selectedOutletId, setSelectedOutletId,
//       phoneLoggedIn,
//       signIn, signInWithPhone, signOut,
//     }}>
//       {children}
//     </AuthContext.Provider>
//   );
// }

// export function useAuth() {
//   const ctx = useContext(AuthContext);
//   if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
//   return ctx;
// }


//UPDATED


import {
  createContext, useContext, useEffect, useState, ReactNode,
} from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export type AuthUserType = 'outlet_owner' | 'staff' | 'super_admin';

// Matches actual `restaurants` table columns:
// id, uuid, name, phone, email, created_at, is_active
export interface Outlet {
  id: number;
  uuid?: string;
  name: string;
  phone?: string;
  email?: string;
  is_active?: boolean;
  // UI-derived fields (not stored in DB)
  status: 'open' | 'closed';
  type: string;
  currency: string;
  timezone: string;
  service_charge: number;
}

// Matches actual `restaurant_users` table columns:
// id, restaurant_id, user_id, role, created_at
// All extra fields (name, avatar, etc.) are derived from auth user at runtime.
export interface StaffRecord {
  id: number;
  outlet_id: number;       // maps to restaurant_id
  role: string;
  auth_user_id: string;    // maps to user_id
  // Derived from auth.user at runtime (not DB columns)
  name: string;
  avatar: string;
}

interface AuthContextValue {
  session:  Session | null;
  authUser: User    | null;
  loading:  boolean;
  userType:    AuthUserType | null;
  outlets:     Outlet[];
  staffRecord: StaffRecord | null;
  selectedOutletId: number | null;
  setSelectedOutletId: (id: number) => void;
  phoneLoggedIn: boolean;
  signIn:  (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithPhone: (phone: string, pin: string) => Promise<{ error: string | null; role?: string }>;
  signOut: () => Promise<void>;
}

const OUTLET_KEY = 'trevaos_selected_outlet_id';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session,          setSession]          = useState<Session | null>(null);
  const [authUser,         setAuthUser]          = useState<User    | null>(null);
  const [loading,          setLoading]           = useState(true);
  const [userType,         setUserType]          = useState<AuthUserType | null>(null);
  const [outlets,          setOutlets]           = useState<Outlet[]>([]);
  const [staffRecord,      setStaffRecord]       = useState<StaffRecord | null>(null);
  const [phoneLoggedIn,    setPhoneLoggedIn]     = useState(false);
  const [selectedOutletId, setSelectedOutletIdState] = useState<number | null>(() => {
    const stored = localStorage.getItem(OUTLET_KEY);
    return stored ? parseInt(stored, 10) : null;
  });

  const setSelectedOutletId = (id: number) => {
    localStorage.setItem(OUTLET_KEY, String(id));
    setSelectedOutletIdState(id);
  };

  async function resolveUser(user: User) {
    // Check restaurant_users — only select columns that exist in schema
    
    const { data: ruRows } = await supabase
      .from('restaurant_users')
      .select('id, restaurant_id, user_id, role')
      .eq('user_id', user.id)
      .order('id');

    if (ruRows && ruRows.length > 0) {
      const restaurantIds = ruRows.map((r: { restaurant_id: number }) => r.restaurant_id);
      const { data: restaurants } = await supabase
        .from('restaurants')
        .select('id, uuid, name, phone, email, is_active, created_at')
        .in('id', restaurantIds);

      if (restaurants && restaurants.length > 0) {
        const mappedOutlets: Outlet[] = restaurants.map((r: {
          id: number; uuid?: string; name: string; phone?: string | null;
          email?: string | null; is_active?: boolean;
        }) => ({
          id: r.id,
          uuid: r.uuid,
          name: r.name,
          phone: r.phone ?? undefined,
          email: r.email ?? undefined,
          is_active: r.is_active,
          status: (r.is_active !== false ? 'open' : 'closed') as 'open' | 'closed',
          type: 'Restaurant',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          service_charge: 0,
        }));

        const primaryRu = ruRows[0];
        const role = primaryRu.role as string;

        if (role === 'owner' || role === 'admin' || role === 'Admin') {
          setUserType('outlet_owner');
        } else {
          setUserType('staff');
        }

        setOutlets(mappedOutlets);

        // StaffRecord: only use what we actually have from DB + auth
        const staffRec: StaffRecord = {
          id:           primaryRu.id,
          outlet_id:    primaryRu.restaurant_id,
          role:         primaryRu.role,
          auth_user_id: user.id,
          name:         user.email ?? 'User',
          avatar:       (user.email ?? 'U').substring(0, 2).toUpperCase(),
        };
        setStaffRecord(staffRec);

        if (mappedOutlets.length === 1) {
          setSelectedOutletId(mappedOutlets[0].id);
        }
        return;
      }
    }

    // Check trevaos_users — internal platform team
// Check CRM platform admin
const { data: crmUser } = await supabase
  .from('crm_users')
  .select('role, status')
  .eq('auth_id', user.id)
  .eq('status', true)
  .maybeSingle();

if (crmUser && crmUser.role === 'super_admin') {
  setUserType('super_admin');
  setOutlets([]);
  setStaffRecord(null);
  return;
}

    // Super admin via metadata (legacy fallback)
    if (user.user_metadata?.user_type === 'super_admin') {
      setUserType('super_admin');
      setOutlets([]);
      setStaffRecord(null);
      return;
    }

    // Fallback for owner with no restaurant yet
    setUserType('outlet_owner');
    setOutlets([]);
    setStaffRecord(null);
  }

  useEffect(() => {
    setLoading(true);

    supabase.auth.getUser().then(({ data: { user }, error }) => {
      if (error || !user) {
        supabase.auth.signOut();
        setSession(null);
        setAuthUser(null);
        setLoading(false);
        return;
      }
      supabase.auth.getSession().then(({ data: { session: s } }) => {
        setSession(s);
        setAuthUser(user);
        resolveUser(user).finally(() => setLoading(false));
      });
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setAuthUser(s?.user ?? null);
      if (s?.user) {
        setLoading(true);
        resolveUser(s.user).finally(() => setLoading(false));
      } else {
        setUserType(null);
        setOutlets([]);
        setStaffRecord(null);
        setSelectedOutletIdState(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = async (email: string, password: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  };

  const signInWithPhone = async (phone: string, pin: string): Promise<{ error: string | null; role?: string }> => {
    // Hash PIN with SHA-256
    const msgBuffer = new TextEncoder().encode(pin);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const pinHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    const { data: ru, error } = await supabase
      .from('restaurant_users')
      .select('id, restaurant_id, user_id, role, pin_hash, name')
      .eq('phone', phone)
      .maybeSingle();

    if (error || !ru) return { error: 'Phone number not found' };
    if (ru.pin_hash !== pinHash) return { error: 'Invalid PIN' };

    const { data: restaurants } = await supabase
      .from('restaurants')
      .select('id, uuid, name, phone, email, is_active')
      .eq('id', ru.restaurant_id);

    const mappedOutlets: Outlet[] = (restaurants ?? []).map((r: {
      id: number; uuid?: string; name: string; phone?: string | null;
      email?: string | null; is_active?: boolean;
    }) => ({
      id: r.id,
      uuid: r.uuid,
      name: r.name,
      phone: r.phone ?? undefined,
      email: r.email ?? undefined,
      is_active: r.is_active,
      status: (r.is_active !== false ? 'open' : 'closed') as 'open' | 'closed',
      type: 'Restaurant',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      service_charge: 0,
    }));

    const staffRec: StaffRecord = {
      id:           ru.id,
      outlet_id:    ru.restaurant_id,
      role:         ru.role,
      auth_user_id: ru.user_id ?? '',
      name:         ru.name ?? phone,
      avatar:       (ru.name ?? phone).substring(0, 2).toUpperCase(),
    };

    setStaffRecord(staffRec);
    setUserType('staff');
    setOutlets(mappedOutlets);
    setSelectedOutletId(ru.restaurant_id);
    setPhoneLoggedIn(true);
    return { error: null, role: ru.role };
  };

  const signOut = async () => {
    localStorage.removeItem(OUTLET_KEY);
    setPhoneLoggedIn(false);
    setStaffRecord(null);
    setUserType(null);
    setOutlets([]);
    setSelectedOutletIdState(null);
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{
      session, authUser, loading,
      userType, outlets, staffRecord,
      selectedOutletId, setSelectedOutletId,
      phoneLoggedIn,
      signIn, signInWithPhone, signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}