import { useState, FormEvent, useEffect } from 'react';
import { useNavigate, Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';
import { Eye, EyeOff, ChefHat } from 'lucide-react';

function roleToRoute(role: string): string {
  const r = role.toLowerCase();
  if (r === 'owner' || r === 'admin' || r === 'manager') return '/';
  if (r === 'captain' || r === 'steward') return '/pos';
  if (r === 'chef') return '/kitchens';
  if (r === 'cashier') return '/payments';
  if (r === 'bartender') return '/bar';
  return '/';
}

export function Login() {
  const { signIn, signInWithPhone, authUser, userType, staffRecord, outlets, selectedOutletId, loading } = useAuth();
  const navigate = useNavigate();

  const [identifier,  setIdentifier]  = useState('');
  const [password,    setPassword]    = useState('');
  const [showPass,    setShowPass]    = useState(false);
  const [submitting,  setSubmitting]  = useState(false);
  const [fieldError,  setFieldError]  = useState('');

  // Redirect once email-based auth resolves
useEffect(() => {

  if (loading || !authUser) return;

  if (userType === 'super_admin') {

    navigate('/superadmin/dashboard', { replace: true });

  } else if (staffRecord) {

    navigate(roleToRoute(staffRecord.role), { replace: true });

  } else if (userType === 'outlet_owner') {

    if (outlets.length > 1 && !selectedOutletId) {
      navigate('/select-outlet', { replace: true });
    } else {
      navigate('/', { replace: true });
    }

  } else {

    navigate('/', { replace: true });

  }

}, [loading, authUser, userType, staffRecord, outlets, selectedOutletId, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFieldError('');

    const id = identifier.trim();
    if (!id)             { setFieldError('Email or Phone is required');    return; }
    if (!password.trim()) { setFieldError('Password or PIN is required'); return; }

    setSubmitting(true);

    const isPhone = /^\d+$/.test(id);

    if (isPhone) {
      const { error, role } = await signInWithPhone(id, password);
      setSubmitting(false);
      if (error) { setFieldError(error); return; }
      toast.success('Welcome back!');
      navigate(roleToRoute(role ?? ''), { replace: true });
    } else {
      const { error } = await signIn(id, password);
      setSubmitting(false);
      if (error) {
        setFieldError('Invalid email or password. Please try again.');
        return;
      }
      toast.success('Welcome back!');
      // useEffect above handles the redirect once userType resolves
    }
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

      <div className="relative w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 bg-orange-500 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-orange-500/30">
            <ChefHat className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">TrevaOS</h1>
          <p className="text-slate-400 text-sm mt-1">Restaurant Management Platform</p>
        </div>

        {/* Card */}
        <div className="bg-slate-800/80 backdrop-blur border border-slate-700/60 rounded-2xl p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-white mb-1">Sign in</h2>
          <p className="text-slate-400 text-sm mb-6">
            Enter your credentials to access your account
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email or Phone */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                Email or Phone
              </label>
              <input
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={e => { setIdentifier(e.target.value); setFieldError(''); }}
                placeholder="you@restaurant.com or 9876543210"
                className={`
                  w-full px-3.5 py-2.5 rounded-lg text-sm text-white placeholder-slate-500
                  bg-slate-700/60 border transition-colors outline-none
                  focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500
                  ${fieldError ? 'border-red-500' : 'border-slate-600 hover:border-slate-500'}
                `}
              />
            </div>

            {/* Password / PIN */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                Password / PIN
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setFieldError(''); }}
                  placeholder="••••••••"
                  className={`
                    w-full px-3.5 py-2.5 pr-10 rounded-lg text-sm text-white placeholder-slate-500
                    bg-slate-700/60 border transition-colors outline-none
                    focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500
                    ${fieldError ? 'border-red-500' : 'border-slate-600 hover:border-slate-500'}
                  `}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error */}
            {fieldError && (
              <p className="text-red-400 text-xs flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-red-400 inline-block" />
                {fieldError}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="
                w-full py-2.5 rounded-lg text-sm font-semibold text-white
                bg-orange-500 hover:bg-orange-600 active:bg-orange-700
                transition-colors disabled:opacity-60 disabled:cursor-not-allowed
                shadow-lg shadow-orange-500/20 mt-2
              "
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Signing in…
                </span>
              ) : 'Sign in'}
            </button>
          </form>

          {/* Register link */}
          <p className="text-center text-slate-500 text-xs mt-6">
            New restaurant owner?{' '}
            <Link
              to="/register"
              className="text-orange-400 hover:text-orange-300 font-medium transition-colors"
            >
              Create an account
            </Link>
          </p>
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          © {new Date().getFullYear()} TrevaOS · All rights reserved
        </p>
      </div>
    </div>
  );
}
