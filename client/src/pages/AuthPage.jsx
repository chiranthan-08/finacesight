import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  Lock,
  Mail,
  User,
  Phone,
  Sparkles,
  CheckCircle2,
  FlaskConical,
  KeyRound,
  TrendingUp,
  Eye,
  EyeOff,
  Zap,
  Globe,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage, getApiMode } from '../lib/api';

export default function AuthPage({ initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode); // login | register | forgot | reset | verify
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    token: '',
    newPassword: '',
  });
  const [simulatedInfo, setSimulatedInfo] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const { login, register, refreshMe } = useAuth();
  const navigate = useNavigate();

  const update = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const instantDemoLogin = async (email, password, label) => {
    setMode('login');
    setForm((prev) => ({ ...prev, email, password }));
    setLoading(true);
    try {
      await login(email, password);
      toast.success(`Signed in as ${label}!`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success('Welcome back to Finova!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await register({
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
      });
      toast.success('Account created with $1,000 simulated balance!');
      setSimulatedInfo({
        type: 'verify',
        token: res.simulatedVerificationToken,
        message: 'Simulated email verification token generated (no SMTP needed):',
      });
      setForm((prev) => ({ ...prev, token: res.simulatedVerificationToken || '' }));
      setMode('verify');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/verify-email', { token: form.token });
      await refreshMe();
      toast.success('Email verified successfully!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: form.email });
      toast.success(data.message);
      if (data.simulatedResetToken) {
        setSimulatedInfo({
          type: 'reset',
          token: data.simulatedResetToken,
          message: 'Simulated password reset token generated:',
        });
        setForm((prev) => ({ ...prev, token: data.simulatedResetToken }));
        setMode('reset');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/reset-password', {
        token: form.token,
        newPassword: form.newPassword,
      });
      toast.success(data.message);
      setSimulatedInfo(null);
      setMode('login');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] lg:grid lg:grid-cols-12">
      {/* Left Brand Showcase */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy-950 p-12 text-white lg:col-span-6 lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-sky-400 text-xl font-extrabold shadow-glow">
            F
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight">Finova</div>
            <div className="text-xs font-medium text-sky-300">Smart Digital Banking & Finance</div>
          </div>
        </div>

        <div className="relative my-12 max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-sky-200 ring-1 ring-white/15">
            <FlaskConical className="h-3.5 w-3.5 text-amber-300" />
            Simulated Banking Environment • MongoDB Powered
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.15] tracking-tight">
            Modern banking built for <span className="text-sky-400">clarity, speed</span> & control.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            Transfer money atomically between registered accounts, pay bills, issue virtual debit
            cards, track budgets, and talk to an AI finance assistant powered by your live ledger.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4">
            {[
              { icon: ShieldCheck, title: 'ACID Safe Ledger', desc: 'Atomic balance updates & duplicate protection' },
              { icon: TrendingUp, title: 'Live Analytics', desc: 'Cash flow, balance history & category charts' },
              { icon: Sparkles, title: 'AI Finance Coach', desc: 'Spending audits & personalized saving plans' },
              { icon: CheckCircle2, title: 'Instant Receipts', desc: 'Unique transaction IDs & exportable ledger' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
                <Icon className="h-5 w-5 text-sky-400" />
                <div className="mt-2.5 text-sm font-semibold text-white">{title}</div>
                <div className="mt-0.5 text-xs text-slate-400">{desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-xs text-slate-400">
          © {new Date().getFullYear()} Finova Demo Platform. Fictional balances and virtual cards only.
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-6">
        <div className="w-full max-w-md">
          {/* Mobile brand header */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 font-extrabold text-white">
              F
            </div>
            <div>
              <div className="text-lg font-bold text-navy-900 leading-none">Finova</div>
              <div className="text-[11px] text-slate-500">Smart Digital Banking</div>
            </div>
          </div>

          <div className="card p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-navy-900">
                {mode === 'login' && 'Sign in to Finova'}
                {mode === 'register' && 'Create your account'}
                {mode === 'forgot' && 'Forgot password?'}
                {mode === 'reset' && 'Reset your password'}
                {mode === 'verify' && 'Verify your email'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === 'login' && 'Access your simulated accounts, cards, and live analytics.'}
                {mode === 'register' && 'Get started instantly with a $1,000 virtual starter balance.'}
                {mode === 'forgot' && 'Enter your registered email to generate a simulated reset token.'}
                {mode === 'reset' && 'Enter your reset token and choose a new secure password.'}
                {mode === 'verify' && 'Confirm your email using the simulated verification token below.'}
              </p>
            </div>

            {simulatedInfo && (
              <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <div className="font-semibold">{simulatedInfo.message}</div>
                <div className="mt-1.5 break-all rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-navy-900 ring-1 ring-amber-200">
                  {simulatedInfo.token}
                </div>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="label">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => update('email', e.target.value)}
                      placeholder="alex@finova.demo"
                      className="input pl-10"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="label mb-0">Password</label>
                    <button
                      type="button"
                      onClick={() => setMode('forgot')}
                      className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={form.password}
                      onChange={(e) => update('password', e.target.value)}
                      placeholder="Enter your password"
                      className="input pl-10 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-700"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                  {loading ? 'Signing in...' : 'Sign In'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="label">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      value={form.name}
                      onChange={(e) => update('name', e.target.value)}
                      placeholder="Jordan Taylor"
                      className="input pl-10"
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => update('email', e.target.value)}
                      placeholder="you@example.com"
                      className="input pl-10"
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Phone (Optional)</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      value={form.phone}
                      onChange={(e) => update('phone', e.target.value)}
                      placeholder="+1 (555) 000-0000"
                      className="input pl-10"
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => update('password', e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="input pl-10 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-700"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Any password with 6+ characters works. Starts with $1,000 simulated balance.
                  </p>
                </div>
                <button type="submit" disabled={loading} className="btn-brand w-full py-3">
                  {loading ? 'Creating account...' : 'Open Free Simulated Account'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgot} className="space-y-4">
                <div>
                  <label className="label">Registered Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => update('email', e.target.value)}
                    placeholder="alex@finova.demo"
                    className="input"
                  />
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                  {loading ? 'Generating token...' : 'Generate Reset Token'}
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="label">Reset Token</label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      value={form.token}
                      onChange={(e) => update('token', e.target.value)}
                      className="input pl-10 font-mono text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="label">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.newPassword}
                    onChange={(e) => update('newPassword', e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="input"
                  />
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                  {loading ? 'Resetting...' : 'Reset Password'}
                </button>
              </form>
            )}

            {mode === 'verify' && (
              <form onSubmit={handleVerifyEmail} className="space-y-4">
                <div>
                  <label className="label">Verification Token</label>
                  <input
                    required
                    value={form.token}
                    onChange={(e) => update('token', e.target.value)}
                    className="input font-mono text-xs"
                  />
                </div>
                <button type="submit" disabled={loading} className="btn-brand w-full py-3">
                  {loading ? 'Verifying...' : 'Verify Email & Continue'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="btn-secondary w-full"
                >
                  Skip for now
                </button>
              </form>
            )}

            {/* Mode Switch */}
            <div className="mt-6 text-center text-sm text-slate-500">
              {mode === 'login' ? (
                <>
                  New to Finova?{' '}
                  <button
                    onClick={() => {
                      setSimulatedInfo(null);
                      setMode('register');
                    }}
                    className="font-semibold text-brand-600 hover:text-brand-700"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setSimulatedInfo(null);
                    setMode('login');
                  }}
                  className="font-semibold text-brand-600 hover:text-brand-700"
                >
                  ← Back to Sign In
                </button>
              )}
            </div>
          </div>

          {/* One-Click Instant Demo Sign In Card */}
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <Zap className="h-3.5 w-3.5 text-brand-600" />
                One-Click Instant Sign In
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <Globe className="h-3 w-3" />
                {getApiMode() === 'backend' ? 'Live DB' : 'Always-On Demo'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => instantDemoLogin('alex@finova.demo', 'Demo@1234', 'Alex Morgan')}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs transition hover:border-brand-400 hover:bg-brand-50 disabled:opacity-50"
              >
                <div className="font-bold text-navy-900">Alex Morgan</div>
                <div className="text-[10px] text-slate-500">Sign in • $43k</div>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => instantDemoLogin('maya@finova.demo', 'Demo@1234', 'Maya Patel')}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs transition hover:border-brand-400 hover:bg-brand-50 disabled:opacity-50"
              >
                <div className="font-bold text-navy-900">Maya Patel</div>
                <div className="text-[10px] text-slate-500">Sign in • $9.6k</div>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => instantDemoLogin('admin@finova.demo', 'Admin@1234', 'Admin')}
                className="rounded-xl border border-navy-200 bg-navy-900 px-3 py-2.5 text-left text-xs text-white transition hover:bg-navy-800 disabled:opacity-50"
              >
                <div className="font-bold">Admin Console</div>
                <div className="text-[10px] text-sky-300">Instant access</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
