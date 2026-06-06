/*
  LOGIN PAGE — Email/Password Login + Google Sign-In

  This page handles BOTH authentication methods:
  
  1. EMAIL/PASSWORD:
     User fills in the form → we call POST /auth/login →
     server returns a JWT → we store it and redirect to home.

  2. GOOGLE OAUTH:
     User clicks "Sign in with Google" → browser redirects to
     /oauth2/authorization/google → Google login page →
     Google redirects back to our server → server generates JWT →
     server redirects to /oauth2/callback?token=...&name=...
     → this page extracts the token from the URL and stores it.

  3. REGISTRATION:
     A toggle switches between login and registration mode.
     Registration calls POST /auth/register instead.
*/

import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { login as apiLogin, register as apiRegister, getGoogleLoginUrl } from '../api';

function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { handleLogin, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // If already logged in, redirect to home
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Handle OAuth2 callback — extract token from URL
  // This runs when Google redirects back to /oauth2/callback?token=...
  const [searchParams] = useSearchParams();
  useEffect(() => {
    const token = searchParams.get('token');
    const oauthName = searchParams.get('name');
    const oauthEmail = searchParams.get('email');
    const oauthRole = searchParams.get('role');

    if (token) {
      handleLogin(token, oauthName, oauthEmail, oauthRole);
    }
  }, [searchParams, handleLogin]);

  // Handle email/password form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let response;
      if (isRegister) {
        response = await apiRegister(name, email, password);
      } else {
        response = await apiLogin(email, password);
      }
      
      // Store the JWT and user info — the useEffect watching
      // isAuthenticated will handle the redirect via window.location.href
      handleLogin(response.token, response.name, response.email, response.role);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  // Handle Google Sign-In — redirect to OAuth2 flow
  const handleGoogleLogin = () => {
    // This redirects the browser to /oauth2/authorization/google
    // which Spring Security intercepts and redirects to Google
    window.location.href = getGoogleLoginUrl();
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <h1 className="login-logo">M</h1>
          <h2 className="login-title">
            {isRegister ? 'Create Account' : 'Sign In'}
          </h2>
          <p className="login-subtitle">
            {isRegister
              ? 'Join StreamFlix and start streaming'
              : 'Welcome back to StreamFlix'}
          </p>
        </div>

        {error && (
          <div className="login-error">
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          {isRegister && (
            <div className="login-field">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
              />
            </div>
          )}

          <div className="login-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="login-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={6}
            />
          </div>

          <button
            type="submit"
            className="login-submit"
            disabled={loading}
          >
            {loading
              ? 'Please wait...'
              : isRegister
                ? 'Create Account'
                : 'Sign In'}
          </button>
        </form>

        <div className="login-divider">
          <span>or</span>
        </div>

        <button
          className="login-google"
          onClick={handleGoogleLogin}
          type="button"
        >
          <svg viewBox="0 0 24 24" width="20" height="20">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Sign in with Google
        </button>

        <p className="login-toggle">
          {isRegister ? 'Already have an account?' : "Don't have an account?"}
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
          >
            {isRegister ? 'Sign In' : 'Create Account'}
          </button>
        </p>
      </div>
    </div>
  );
}

export default LoginPage;
