import { useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { ChefHat, MapPin, Store, ArrowRight, LogOut } from 'lucide-react';

const STATUS_STYLES: Record<string, { dot: string; label: string; text: string }> = {
  open:      { dot: 'bg-green-400',  label: 'Open',     text: 'text-green-400' },
  'pre-open':{ dot: 'bg-yellow-400', label: 'Pre-open', text: 'text-yellow-400' },
  closed:    { dot: 'bg-red-400',    label: 'Closed',   text: 'text-red-400'   },
};

export function OutletSelector() {
  const { outlets, setSelectedOutletId, authUser, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSelect = (outletId: number) => {
    setSelectedOutletId(outletId);
    navigate('/', { replace: true });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      {/* Background grid */}
      <div
        className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <div className="relative w-full max-w-lg">
        {/* Header */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-14 h-14 bg-orange-500 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-orange-500/30">
            <ChefHat className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Select Outlet</h1>
          <p className="text-slate-400 text-sm mt-1">
            {authUser?.user_metadata?.full_name
              ? `Welcome back, ${authUser.user_metadata.full_name}`
              : 'Choose which restaurant to manage'}
          </p>
        </div>

        {/* Outlet cards */}
        <div className="space-y-3">
          {outlets.map(outlet => {
            const s = STATUS_STYLES[outlet.status] ?? STATUS_STYLES['open'];
            return (
              <button
                key={outlet.id}
                onClick={() => handleSelect(outlet.id)}
                className="
                  w-full bg-slate-800/80 backdrop-blur border border-slate-700/60
                  hover:border-orange-500/60 hover:bg-slate-700/60
                  rounded-2xl p-5 text-left group transition-all duration-200
                  focus:outline-none focus:ring-2 focus:ring-orange-500/50
                "
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {/* Icon */}
                    <div className="w-12 h-12 bg-slate-700 group-hover:bg-orange-500/20 rounded-xl flex items-center justify-center transition-colors">
                      <Store className="w-6 h-6 text-slate-400 group-hover:text-orange-400 transition-colors" />
                    </div>
                    {/* Info */}
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <h3 className="text-white font-semibold text-base group-hover:text-orange-50 transition-colors">
                          {outlet.name}
                        </h3>
                        <span className={`flex items-center gap-1 text-xs ${s.text}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${s.dot} animate-pulse`} />
                          {s.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-slate-400 text-sm">
                        {(outlet.address || outlet.city) && (
                          <>
                            <MapPin className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">
                              {[outlet.address, outlet.city].filter(Boolean).join(', ')}
                            </span>
                          </>
                        )}
                        {!outlet.address && !outlet.city && (
                          <span className="text-slate-500">{outlet.type}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-slate-600 group-hover:text-orange-400 group-hover:translate-x-0.5 transition-all" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Sign out */}
        <div className="mt-8 flex justify-center">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-300 text-sm transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
