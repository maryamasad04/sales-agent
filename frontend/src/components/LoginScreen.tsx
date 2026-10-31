import React from 'react';

interface HealthResponse {
  status: string;
  app: string;
  version: string;
  timestamp?: string;
  uptime?: number;
}

interface LoginScreenProps {
  loginEmail: string;
  setLoginEmail: (email: string) => void;
  loginPassword: string;
  setLoginPassword: (password: string) => void;
  loginLoading: boolean;
  loginError: string | null;
  handleLogin: (e: React.FormEvent) => void;
  health: HealthResponse | null;
  authAlert: { type: 'warning' | 'error' | 'info'; message: string } | null;
  setAuthAlert: (alert: { type: 'warning' | 'error' | 'info'; message: string } | null) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
  loginLoading,
  loginError,
  handleLogin,
  health: _health,
  authAlert,
  setAuthAlert,
}) => {
  // Guard against duplicate submissions (e.g. repeated Enter presses) while a request is in flight.
  const onSubmit = (e: React.FormEvent) => {
    if (loginLoading) {
      e.preventDefault();
      return;
    }
    handleLogin(e);
  };

  return (
    <main className="login-portal-wrapper" data-testid="login-portal">
      <section className="login-card" aria-labelledby="login-heading">
        {/* Brand Header */}
        <header className="login-brand-header">
          <div className="login-brand-mark" aria-hidden="true">SA</div>
          <div className="login-brand-text">
            <h1 className="visually-hidden">SALES AGENT</h1>
            <span className="brand-title login-brand-title">SALES AGENT</span>
            <p className="login-tagline">Sales &amp; Commission Management Platform</p>
          </div>
        </header>

        {authAlert && (
          <div
            className={`login-alert login-alert-${authAlert.type}`}
            data-testid="auth-alert-banner"
            role="status"
          >
            <span className="login-alert-message">{authAlert.message}</span>
            <button
              type="button"
              className="login-alert-dismiss"
              onClick={() => setAuthAlert(null)}
              aria-label="Dismiss alert"
            >
              ✕
            </button>
          </div>
        )}

        <div className="login-heading-section">
          <h2 id="login-heading">Sign In to Portal</h2>
          <p className="login-subtitle">
            Enter your authorized administrative credentials to access sales performance, commission tracking, and financial ledgers.
          </p>
        </div>

        {/* Authentication Form — fields are stacked vertically */}
        <form
          className="login-form"
          data-testid="auth-login-form"
          onSubmit={onSubmit}
          aria-busy={loginLoading}
        >
          <div className="login-field">
            <label htmlFor="login-email" className="login-label">Administrator Email</label>
            <input
              id="login-email"
              name="email"
              type="email"
              className="login-input"
              placeholder="admin@salesagent.com"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              required
              disabled={loginLoading}
              data-testid="login-email-input"
              autoComplete="username"
              aria-invalid={loginError ? true : undefined}
              aria-describedby={loginError ? 'login-error' : undefined}
            />
          </div>

          <div className="login-field">
            <label htmlFor="login-password" className="login-label">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              className="login-input"
              placeholder="Enter your password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              required
              disabled={loginLoading}
              data-testid="login-password-input"
              autoComplete="current-password"
              aria-invalid={loginError ? true : undefined}
              aria-describedby={loginError ? 'login-error' : undefined}
            />
          </div>

          {loginError && (
            <div id="login-error" className="login-error" data-testid="login-error-text" role="alert">
              <span className="login-error-icon" aria-hidden="true">!</span>
              <span className="login-error-message">{loginError}</span>
            </div>
          )}

          <button
            type="submit"
            className="login-submit-btn"
            disabled={loginLoading}
            aria-disabled={loginLoading}
            data-testid="login-submit-btn"
          >
            {loginLoading ? (
              <span className="login-btn-loading">
                <span className="login-spinner" aria-hidden="true"></span>
                <span>Signing In...</span>
              </span>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        {/* Security Notice */}
        <footer className="login-footer-info">
          <p className="security-notice" data-testid="login-security-notice">
            <svg
              className="lock-icon"
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <span>Protected by database-backed role authorization &amp; session isolation.</span>
          </p>
        </footer>
      </section>
    </main>
  );
};

export default LoginScreen;
