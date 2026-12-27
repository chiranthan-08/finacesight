import { useState, useEffect } from 'react';
import { CheckCircle2, MailWarning, ShieldCheck, Lock, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../lib/format';

export default function ProfilePage() {
  const { user, setUser, primaryAccount, refreshMe } = useAuth();
  const [profile, setProfile] = useState({
    name: '',
    phone: '',
    address: '',
    city: '',
    country: '',
    bio: '',
    lowBalanceThreshold: 500,
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [verifyToken, setVerifyToken] = useState('');
  const [generatedToken, setGeneratedToken] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || '',
        phone: user.phone || '',
        address: user.address || '',
        city: user.city || '',
        country: user.country || '',
        bio: user.bio || '',
        lowBalanceThreshold: user.lowBalanceThreshold ?? 500,
      });
    }
  }, [user]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/auth/profile', {
        ...profile,
        lowBalanceThreshold: Number(profile.lowBalanceThreshold),
      });
      setUser(data.user);
      toast.success(data.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/auth/change-password', pw);
      toast.success(data.message);
      setPw({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const requestVerification = async () => {
    try {
      const { data } = await api.post('/auth/resend-verification');
      if (data.simulatedVerificationToken) {
        setGeneratedToken(data.simulatedVerificationToken);
        setVerifyToken(data.simulatedVerificationToken);
      }
      toast.success(data.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const verifyEmail = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/verify-email', { token: verifyToken });
      await refreshMe();
      setGeneratedToken('');
      toast.success('Email verified successfully!');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fadeIn">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
          Account & Security
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">
          Profile & Settings
        </h1>
      </div>

      {/* Header Card */}
      <div className="card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-extrabold text-white shadow-sm"
            style={{ backgroundColor: user?.avatarColor || '#2563EB' }}
          >
            {getInitials(user?.name)}
          </div>
          <div>
            <h2 className="text-lg font-bold text-navy-900">{user?.name}</h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <span className="badge bg-navy-100 text-navy-800 capitalize">{user?.role}</span>
              {primaryAccount && (
                <span className="badge bg-brand-50 font-mono text-brand-700">
                  {primaryAccount.accountId}
                </span>
              )}
              {user?.isEmailVerified ? (
                <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3 w-3" /> Email Verified
                </span>
              ) : (
                <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                  <MailWarning className="h-3 w-3" /> Unverified Email
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Email Verification Card if unverified */}
      {!user?.isEmailVerified && (
        <div className="card border-amber-200 bg-amber-50/50 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-amber-900">Verify Your Email Address</h3>
              <p className="text-xs text-amber-800">
                Generate a simulated verification token to complete email verification.
              </p>
            </div>
            <button onClick={requestVerification} className="btn-primary py-2 text-xs">
              Generate Token
            </button>
          </div>
          {generatedToken && (
            <div className="rounded-xl bg-white p-2.5 font-mono text-xs text-navy-900 ring-1 ring-amber-200 break-all">
              Simulated Token: {generatedToken}
            </div>
          )}
          <form onSubmit={verifyEmail} className="flex gap-2">
            <input
              required
              value={verifyToken}
              onChange={(e) => setVerifyToken(e.target.value)}
              placeholder="Paste verification token..."
              className="input flex-1 font-mono text-xs"
            />
            <button type="submit" className="btn-brand text-xs">
              Verify Now
            </button>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <form onSubmit={saveProfile} className="card p-6 lg:col-span-7 space-y-4">
          <h3 className="text-base font-bold text-navy-900">Personal Details</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Full Name</label>
              <input
                required
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Phone Number</label>
              <input
                value={profile.phone}
                onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                className="input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Street Address</label>
              <input
                value={profile.address}
                onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">City</label>
              <input
                value={profile.city}
                onChange={(e) => setProfile((p) => ({ ...p, city: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Country</label>
              <input
                value={profile.country}
                onChange={(e) => setProfile((p) => ({ ...p, country: e.target.value }))}
                className="input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Low Balance Alert Threshold (USD)</label>
              <input
                type="number"
                min={0}
                value={profile.lowBalanceThreshold}
                onChange={(e) => setProfile((p) => ({ ...p, lowBalanceThreshold: e.target.value }))}
                className="input money-num"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Bio</label>
              <textarea
                rows={2}
                value={profile.bio}
                onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
                className="input"
              />
            </div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        {/* Security Form */}
        <form onSubmit={changePassword} className="card h-fit p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-brand-600" />
            <h3 className="text-base font-bold text-navy-900">Change Password</h3>
          </div>
          <div>
            <label className="label">Current Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                value={pw.currentPassword}
                onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))}
                className="input pl-10"
              />
            </div>
          </div>
          <div>
            <label className="label">New Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={pw.newPassword}
              onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))}
              placeholder="Min 8 chars, 1 uppercase, 1 number"
              className="input"
            />
          </div>
          <button type="submit" className="btn-brand w-full">
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
