import React, { useState, useEffect } from 'react';
import { UserProfile } from '@/types';

interface LoginPageProps {
  onLogin: (profile: UserProfile) => void;
  onGuest: () => void;
  onSwitchToRegister: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, onGuest, onSwitchToRegister }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const rawClientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || '';
  const hasValidGoogleClientId =
    typeof rawClientId === 'string' &&
    rawClientId.trim().length > 10 &&
    rawClientId.includes('.apps.googleusercontent.com') &&
    rawClientId !== 'YOUR_GOOGLE_CLIENT_ID_HERE';

  useEffect(() => {
    if (!hasValidGoogleClientId) return;

    let scriptElement: HTMLScriptElement | null = null;
    try {
      scriptElement = document.createElement('script');
      scriptElement.src = 'https://accounts.google.com/gsi/client';
      scriptElement.async = true;
      scriptElement.defer = true;
      scriptElement.onerror = (e) => {
        console.warn('[Nexus Auth] Google GSI script load error caught gracefully:', e);
      };
      scriptElement.onload = () => {
        try {
          if ((window as any).google?.accounts?.id) {
            (window as any).google.accounts.id.initialize({
              client_id: rawClientId,
              callback: handleGoogleCredentialResponse,
              auto_select: false,
            });
            const targetDiv = document.getElementById('googleSignInDiv');
            if (targetDiv) {
              (window as any).google.accounts.id.renderButton(targetDiv, {
                theme: 'filled_black',
                size: 'large',
                width: '100%',
                text: 'continue_with',
              });
            }
          }
        } catch (err) {
          console.warn('[Nexus Auth] Google GSI initialization bypassed safely:', err);
        }
      };
      document.body.appendChild(scriptElement);
    } catch (e) {
      console.warn('[Nexus Auth] Script attachment skipped:', e);
    }

    return () => {
      if (scriptElement && document.body.contains(scriptElement)) {
        try {
          document.body.removeChild(scriptElement);
        } catch {
          // Ignore unmount cleanup race
        }
      }
    };
  }, [hasValidGoogleClientId, rawClientId]);

  const handleGoogleCredentialResponse = (response: any) => {
    try {
      if (!response?.credential) return;
      const base64Url = response.credential.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const payload = JSON.parse(jsonPayload);
      onLogin({
        name: payload.name || 'Verified Trader',
        email: payload.email || 'trader@nexus.internal',
        picture: payload.picture,
      });
    } catch (error) {
      console.warn('[Nexus Auth] Google token decode handled:', error);
      onLogin({
        name: 'Nexus Trader',
        email: 'trader@nexus.internal',
      });
    }
  };

  const handleQuickDemoLogin = () => {
    onLogin({
      name: 'Alpha Trader',
      email: 'alpha.desk@nexus.terminal',
    });
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      const nameFromEmail = email.split('@')[0];
      const formattedName = nameFromEmail.charAt(0).toUpperCase() + nameFromEmail.slice(1);
      onLogin({
        name: formattedName,
        email: email,
        picture: undefined,
      });
    }, 500);
  };

  return (
    <div className="min-h-screen bg-surface-primary text-ink-primary font-sans grid grid-cols-1 lg:grid-cols-12">
      {/* Left 60% Architectural Overview Canvas */}
      <section className="hidden lg:flex lg:col-span-7 flex-col justify-between p-12 xl:p-16 border-r border-line-subtle relative overflow-hidden">
        {/* Top Wordmark */}
        <div className="flex items-center justify-between">
          <span className="font-display text-xl font-bold tracking-tight text-ink-primary">
            Nexus
          </span>
          <span className="text-xs font-mono text-ink-muted">
            Spot · Derivatives · Institutional Clearing
          </span>
        </div>

        {/* Center Editorial Headline & Geometric Depth Schematic */}
        <div className="my-auto py-10 max-w-2xl space-y-8">
          <div className="space-y-4">
            <h1 className="font-display text-4xl xl:text-5xl font-bold tracking-tight text-ink-primary leading-[1.12]">
              Precision execution across spot, derivatives, and institutional clearing.
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed max-w-xl">
              Unified order flow microstructure, multi-dealer RFQ routing, and real-time portfolio risk in a calm, keyboard-first workstation.
            </p>
          </div>

          {/* Minimal Architectural Order-Book & Liquidity Schematic */}
          <div className="border-y border-line-subtle py-6">
            <svg
              viewBox="0 0 640 132"
              className="w-full h-32 text-ink-muted"
              fill="none"
              role="img"
              aria-label="Order book depth and execution trajectory diagram"
            >
              {/* Subtle reference grid */}
              <line x1="0" y1="33" x2="640" y2="33" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />
              <line x1="0" y1="66" x2="640" y2="66" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />
              <line x1="0" y1="99" x2="640" y2="99" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />
              <line x1="320" y1="0" x2="320" y2="132" stroke="currentColor" strokeOpacity="0.22" strokeDasharray="3 3" strokeWidth="1" />

              {/* Bid cumulative depth step (left) */}
              <path
                d="M 12 118 L 70 112 L 70 96 L 135 96 L 135 76 L 205 76 L 205 56 L 260 56 L 260 36 L 308 36 L 308 118 Z"
                fill="#16a34a"
                fillOpacity="0.10"
              />
              <path
                d="M 12 118 L 70 112 L 70 96 L 135 96 L 135 76 L 205 76 L 205 56 L 260 56 L 260 36 L 308 36"
                stroke="#16a34a"
                strokeWidth="1.75"
              />

              {/* Ask cumulative depth step (right) */}
              <path
                d="M 332 42 L 385 42 L 385 60 L 445 60 L 445 80 L 515 80 L 515 100 L 580 100 L 580 114 L 628 118 L 628 118 L 332 118 Z"
                fill="#dc2626"
                fillOpacity="0.10"
              />
              <path
                d="M 332 42 L 385 42 L 385 60 L 445 60 L 445 80 L 515 80 L 515 100 L 580 100 L 580 114 L 628 118"
                stroke="#dc2626"
                strokeWidth="1.75"
              />

              {/* Midpoint trajectory accent */}
              <circle cx="320" cy="39" r="3.5" fill="var(--accent-color, #fcd535)" />
            </svg>
          </div>

          {/* 3-Column Unboxed Domain Overview */}
          <div className="grid grid-cols-3 gap-6 pt-1">
            <div>
              <div className="text-xs font-mono text-ink-muted mb-1">01. Microstructure</div>
              <div className="text-sm font-semibold text-ink-primary">DOM Ladder &amp; Footprint</div>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Volume profile overlays, imbalance tracking, and bracket risk tools.
              </p>
            </div>
            <div>
              <div className="text-xs font-mono text-ink-muted mb-1">02. Derivatives</div>
              <div className="text-sm font-semibold text-ink-primary">Futures &amp; Vol Surface</div>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Cross-margin perpetuals, options chains, and multi-leg strategy payoffs.
              </p>
            </div>
            <div>
              <div className="text-xs font-mono text-ink-muted mb-1">03. Institutional</div>
              <div className="text-sm font-semibold text-ink-primary">EMSX, PORT &amp; Quant</div>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Multi-dealer RFQ, algorithmic slicing, and clearing compression desks.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>Keyboard navigation enabled · Press ? inside terminal for shortcuts</span>
        </div>
      </section>

      {/* Right 40% Auth Surface */}
      <main className="lg:col-span-5 bg-surface-elevated flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-sm space-y-6">
          {/* Mobile Brand Header */}
          <div className="lg:hidden space-y-1">
            <span className="font-display text-xl font-bold tracking-tight text-ink-primary">Nexus</span>
            <p className="text-xs text-ink-muted">Spot · Derivatives · Institutional Clearing</p>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink-primary">
              Sign in to Terminal
            </h2>
            <p className="text-sm text-ink-muted">
              Launch an instant demo session or sign in with your desk credentials.
            </p>
          </div>

          {/* Primary Instant Access CTA */}
          <button
            type="button"
            onClick={handleQuickDemoLogin}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-accent hover:brightness-105 text-black font-semibold text-sm transition-all flex items-center justify-center gap-2"
          >
            <span>Launch Instant Demo Workspace</span>
            <i className="fa-solid fa-arrow-right text-xs" aria-hidden="true"></i>
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="h-px bg-line-subtle flex-1"></div>
            <span className="text-xs text-ink-muted">or sign in with email</span>
            <div className="h-px bg-line-subtle flex-1"></div>
          </div>

          {/* Credentials Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-xs font-medium text-ink-secondary">
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] bg-surface-primary border border-line rounded-lg px-3.5 text-sm text-ink-primary placeholder-ink-muted/60 focus:border-accent focus:outline-none transition-colors"
                placeholder="trader@nexus.terminal"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-xs font-medium text-ink-secondary">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] bg-surface-primary border border-line rounded-lg px-3.5 text-sm text-ink-primary placeholder-ink-muted/60 focus:border-accent focus:outline-none transition-colors"
                placeholder="Enter your password"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-ink-primary font-semibold text-sm transition-colors flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin text-accent text-xs" aria-hidden="true"></i>
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>

          {/* OAuth & Guest */}
          <div className="space-y-2.5 pt-1">
            {hasValidGoogleClientId ? (
              <div id="googleSignInDiv" className="w-full flex justify-center min-h-[44px]"></div>
            ) : (
              <button
                type="button"
                onClick={handleQuickDemoLogin}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-surface-primary hover:bg-surface-card border border-line text-ink-secondary hover:text-ink-primary text-xs font-medium transition-colors flex items-center justify-center gap-2.5"
              >
                <i className="fa-brands fa-google text-sm" aria-hidden="true"></i>
                <span>Continue with Google</span>
              </button>
            )}

            <button
              type="button"
              onClick={onGuest}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-transparent hover:bg-surface-card border border-line-subtle hover:border-line text-ink-muted hover:text-ink-primary text-xs font-medium transition-colors"
            >
              Continue as Guest
            </button>
          </div>

          {/* Footer Switch */}
          <p className="text-center text-xs text-ink-muted pt-2">
            Need a desk account?{' '}
            <button
              type="button"
              onClick={onSwitchToRegister}
              className="text-accent hover:underline font-medium ml-1"
            >
              Create Account
            </button>
          </p>
        </div>
      </main>
    </div>
  );
};
