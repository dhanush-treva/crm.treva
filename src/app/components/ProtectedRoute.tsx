import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { ChefHat, AlertCircle } from 'lucide-react';

function LoadingScreen() {
  return (
    <div className="h-screen w-screen bg-slate-900 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-400 text-sm tracking-widest uppercase">Loading TrevaOS…</p>
      </div>
    </div>
  );
}

function NoOutletScreen({ onSignOut }: { onSignOut: () => void }) {
  return (
    <div className="h-screen w-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-800/80 border border-slate-700/60 rounded-2xl p-8 shadow-2xl flex flex-col items-center text-center gap-4">
        <div className="w-14 h-14 bg-orange-500 rounded-2xl flex items-center justify-center">
          <ChefHat className="w-8 h-8 text-white" />
        </div>

        <div>
          <h2 className="text-lg font-bold text-white mb-1">
            Restaurant setup incomplete
          </h2>

          <p className="text-slate-400 text-sm leading-relaxed">
            Your account was created but your restaurant wasn't linked.
          </p>
        </div>

        <div className="w-full p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-left">
          <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-amber-300 text-xs">
            Please contact support or sign out and register again.
          </p>
        </div>

        <button
          onClick={onSignOut}
          className="w-full py-2.5 rounded-lg text-sm font-semibold text-white bg-slate-700 hover:bg-slate-600"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

export function ProtectedRoute() {

  const {
    authUser,
    loading,
    userType,
    outlets,
    selectedOutletId,
    signOut,
    phoneLoggedIn
  } = useAuth();

  // Wait while session loads
  if (loading) return <LoadingScreen />;

  // Not logged in
  if (!authUser && !phoneLoggedIn)
    return <Navigate to="/login" replace />;

  // Role still loading
  if (!userType)
    return <LoadingScreen />;

  // Super admin goes to admin panel
  if (userType === 'super_admin')
    return <Navigate to="/superadmin" replace />;

  // Owner but no outlet created
  if (userType === 'outlet_owner' && outlets.length === 0) {
    return (
      <NoOutletScreen
        onSignOut={async () => {
          await signOut();
          window.location.href = '/login';
        }}
      />
    );
  }

  // Owner with multiple outlets but none selected
  if (userType === 'outlet_owner' && outlets.length > 1 && !selectedOutletId)
    return <Navigate to="/select-outlet" replace />;

  return <Outlet />;
}

export function AdminRoute() {

  const { authUser, loading, userType } = useAuth();

  if (loading)
    return <LoadingScreen />;

  if (!authUser)
    return <Navigate to="/login" replace />;

  if (!userType)
    return <LoadingScreen />;

  if (userType !== 'super_admin')
    return <Navigate to="/" replace />;

  return <Outlet />;
}