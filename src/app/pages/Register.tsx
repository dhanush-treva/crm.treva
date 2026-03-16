import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router';
import { supabase } from '../../lib/supabase';
import { ChefHat, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

export function Register() {
  const navigate = useNavigate();

  const [ownerName,   setOwnerName]   = useState('');
  const [email,       setEmail]       = useState('');
  const [phone,       setPhone]       = useState('');
  const [password,    setPassword]    = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [restName,    setRestName]    = useState('');
  const [showPass,    setShowPass]    = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error,      setError]      = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!ownerName.trim())        { setError('Full name is required');                  return; }
    if (!email.trim())            { setError('Email is required');                       return; }
    if (!phone.trim())            { setError('Phone is required');                       return; }
    if (password.length < 8)      { setError('Password must be at least 8 characters'); return; }
    if (password !== confirmPass) { setError('Passwords do not match');                  return; }
    if (!restName.trim())         { setError('Restaurant name is required');             return; }

    setSubmitting(true);

    // Step 1: Create auth user
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email:    email.trim().toLowerCase(),
      password,
      options: {
        data: { user_type: 'outlet_owner', full_name: ownerName.trim() },
      },
    });

    if (authError || !authData.user) {
      setError(authError?.message ?? 'Failed to create account. Please try again.');
      setSubmitting(false);
      return;
    }

    // Step 2: Sign in immediately to get a session (works when email confirmation is disabled)
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email:    email.trim().toLowerCase(),
      password,
    });

    if (signInError || !signInData.session) {
      // Email confirmation is required — account created, must verify first
      setSubmitting(false);
      toast.success('Check your email to verify your account, then sign in.');
      navigate('/login', { replace: true });
      return;
    }

    // Step 3: Create restaurant + link owner via SECURITY DEFINER RPC (bypasses RLS)
    // const { data: setupData, error: setupError } = await supabase
    //   .rpc('setup_new_restaurant', {
    //     p_name:    restName.trim(),
    //     p_user_id: authData.user.id,
    //   });
    // Step 3: Create restaurant + owner record in one shot
    const { data: setupData, error: setupError } = await supabase
    .rpc('setup_new_restaurant', {
      p_name:       restName.trim(),
      p_user_id:    authData.user.id,
      p_owner_name: ownerName.trim(),
      p_email:      email.trim().toLowerCase(),
      p_phone:      phone.trim(),
    });

    if (setupError || !setupData) {
      await supabase.auth.signOut();
      setError('Account created but restaurant setup failed: ' + (setupError?.message ?? 'unknown error'));
      setSubmitting(false);
      return;
    }

    // Step 4: Save name + phone into the restaurant_users row
    await supabase
      .from('restaurant_users')
      .update({ name: ownerName.trim(), phone: phone.trim() })
      .eq('user_id', authData.user.id);

    // Step 5: Sign out so the user gets a clean login that resolves all context correctly
    await supabase.auth.signOut();

    setSubmitting(false);
    toast.success('Account created! Sign in to complete your restaurant profile.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <div className="relative w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 bg-orange-500 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-orange-500/30">
            <ChefHat className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">TrevaOS</h1>
          <p className="text-slate-400 text-sm mt-1">Restaurant Management Platform</p>
        </div>

        <div className="bg-slate-800/80 backdrop-blur border border-slate-700/60 rounded-2xl p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-white mb-1">Create account</h2>
          <p className="text-slate-400 text-sm mb-6">Register your restaurant on TrevaOS</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Full name</label>
              <input
                type="text"
                value={ownerName}
                onChange={e => { setOwnerName(e.target.value); setError(''); }}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm text-white placeholder-slate-500 bg-slate-700/60 border border-slate-600 hover:border-slate-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/50 outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setError(''); }}
                placeholder="you@restaurant.com"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm text-white placeholder-slate-500 bg-slate-700/60 border border-slate-600 hover:border-slate-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/50 outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={e => { setPhone(e.target.value); setError(''); }}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm text-white placeholder-slate-500 bg-slate-700/60 border border-slate-600 hover:border-slate-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/50 outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  placeholder="Min. 8 characters"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg text-sm text-white placeholder-slate-500 bg-slate-700/60 border border-slate-600 hover:border-slate-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/50 outline-none transition-colors"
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

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Confirm password</label>
              <input
                type="password"
                value={confirmPass}
                onChange={e => { setConfirmPass(e.target.value); setError(''); }}
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm text-white placeholder-slate-500 bg-slate-700/60 border border-slate-600 hover:border-slate-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/50 outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Restaurant name</label>
              <input
                type="text"
                value={restName}
                onChange={e => { setRestName(e.target.value); setError(''); }}
                placeholder="Enter restaurant name"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm text-white placeholder-slate-500 bg-slate-700/60 border border-slate-600 hover:border-slate-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/50 outline-none transition-colors"
              />
            </div>

            {error && <p className="text-red-400 text-xs">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-orange-500/20 mt-2"
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Creating account…
                </span>
              ) : 'Create my restaurant'}
            </button>
          </form>

          <p className="text-center text-slate-500 text-xs mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-orange-400 hover:text-orange-300 font-medium transition-colors">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
