import React, { useState } from 'react';
import { UserProfile } from '@/types';

interface RegisterPageProps {
  onRegister: (profile: UserProfile) => void;
  onGuest: () => void;
  onSwitchToLogin: () => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ onRegister, onGuest, onSwitchToLogin }) => {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.password || !formData.fullName) return;
    if (formData.confirmPassword && formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      onRegister({
        name: formData.fullName,
        email: formData.email,
        picture: undefined,
      });
    }, 600);
  };

  return (
    <div className="min-h-screen bg-surface-primary text-ink-primary font-sans grid grid-cols-1 lg:grid-cols-12">
      {/* Left 60% Architectural Overview Canvas */}
      <section className="hidden lg:flex lg:col-span-7 flex-col justify-between p-12 xl:p-16 border-r border-line-subtle">
        <div className="flex items-center justify-between">
          <span className="font-display text-xl font-bold tracking-tight text-ink-primary">
            Nexus
          </span>
          <span className="text-xs font-mono text-ink-muted">
            Spot · Derivatives · Institutional Clearing
          </span>
        </div>

        <div className="my-auto py-10 max-w-xl space-y-6">
          <h1 className="font-display text-4xl xl:text-5xl font-bold tracking-tight text-ink-primary leading-[1.12]">
            Configure your multi-asset execution workspace.
          </h1>
          <p className="text-base text-ink-secondary leading-relaxed">
            Set up an isolated desk profile with saved workspace layouts, pre-trade risk bands, and synchronized market watchlists across all instruments.
          </p>

          <div className="border-t border-line-subtle pt-6 space-y-4 text-sm">
            <div className="flex items-baseline justify-between py-2 border-b border-line-subtle">
              <span className="text-ink-secondary font-medium">Real-Time Market Feeds</span>
              <span className="text-xs font-mono text-ink-muted">Spot &amp; Perpetual Futures</span>
            </div>
            <div className="flex items-baseline justify-between py-2 border-b border-line-subtle">
              <span className="text-ink-secondary font-medium">Pre-Trade Risk Controls</span>
              <span className="text-xs font-mono text-ink-muted">Price Collars &amp; Notional Limits</span>
            </div>
            <div className="flex items-baseline justify-between py-2 border-b border-line-subtle">
              <span className="text-ink-secondary font-medium">Workspace Presets</span>
              <span className="text-xs font-mono text-ink-muted">Scalper, Order Flow &amp; Analyst</span>
            </div>
          </div>
        </div>

        <div className="text-xs text-ink-muted">
          Instant demo access available on sign-in without registration.
        </div>
      </section>

      {/* Right 40% Registration Form Surface */}
      <main className="lg:col-span-5 bg-surface-elevated flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="lg:hidden space-y-1">
            <span className="font-display text-xl font-bold tracking-tight text-ink-primary">Nexus</span>
            <p className="text-xs text-ink-muted">Create Desk Account</p>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink-primary">
              Create Account
            </h2>
            <p className="text-sm text-ink-muted">
              Register a trader profile to persist settings and risk preferences.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="block text-xs font-medium text-ink-secondary">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                className="w-full min-h-[44px] bg-surface-primary border border-line rounded-lg px-3.5 text-sm text-ink-primary placeholder-ink-muted/60 focus:border-accent focus:outline-none transition-colors"
                placeholder="Alex Morgan"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="block text-xs font-medium text-ink-secondary">
                Work Email
              </label>
              <input
                id="reg-email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="w-full min-h-[44px] bg-surface-primary border border-line rounded-lg px-3.5 text-sm text-ink-primary placeholder-ink-muted/60 focus:border-accent focus:outline-none transition-colors"
                placeholder="name@firm.com"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="block text-xs font-medium text-ink-secondary">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                className="w-full min-h-[44px] bg-surface-primary border border-line rounded-lg px-3.5 text-sm text-ink-primary placeholder-ink-muted/60 focus:border-accent focus:outline-none transition-colors"
                placeholder="Create a password"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-confirm" className="block text-xs font-medium text-ink-secondary">
                Confirm Password
              </label>
              <input
                id="reg-confirm"
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                className="w-full min-h-[44px] bg-surface-primary border border-line rounded-lg px-3.5 text-sm text-ink-primary placeholder-ink-muted/60 focus:border-accent focus:outline-none transition-colors"
                placeholder="Confirm password"
                required
              />
            </div>

            {error && (
              <p className="text-xs text-rose-400" role="alert">
                {error}
              </p>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <input
                type="checkbox"
                className="accent-accent w-4 h-4 rounded"
                id="terms"
                required
              />
              <label htmlFor="terms" className="text-xs text-ink-muted">
                I agree to the platform terms of service
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-accent hover:brightness-105 text-black font-semibold text-sm transition-all flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin text-xs" aria-hidden="true"></i>
                  <span>Creating Account...</span>
                </>
              ) : (
                <span>Create Account</span>
              )}
            </button>
          </form>

          <button
            type="button"
            onClick={onGuest}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-transparent hover:bg-surface-card border border-line-subtle hover:border-line text-ink-muted hover:text-ink-primary text-xs font-medium transition-colors"
          >
            Continue as Guest
          </button>

          <p className="text-center text-xs text-ink-muted pt-1">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="text-accent hover:underline font-medium ml-1"
            >
              Sign In
            </button>
          </p>
        </div>
      </main>
    </div>
  );
};
