/*
  AUTH CONTEXT — Global Authentication State

  REACT CONTEXT EXPLAINED:
  Normally, if a child component needs data from a parent, you pass it
  as "props". But what if MANY components need the same data (like
  "is the user logged in?")? Passing it through every component is tedious.

  Context solves this. It creates a "global variable" that any component
  in the tree can read without props drilling.

  HOW WE USE IT:
  1. AuthProvider wraps the entire app (in App.jsx).
  2. Any component can call useAuth() to get:
     - user: { name, email, role } or null
     - isAuthenticated: true/false
     - handleLogin(): store token + user info
     - handleLogout(): clear everything
*/

import { createContext, useContext, useState, useEffect, useCallback } from 'react';

// Create the context (like declaring a global bucket)
const AuthContext = createContext(null);

/**
 * AuthProvider — wraps the app and provides auth state to all children.
 */
export function AuthProvider({ children }) {
  // Initialize user from localStorage SYNCHRONOUSLY so isAuthenticated
  // is correct on the very first render. Without this, the first render
  // sees user=null, ProtectedRoute redirects to /login, and then the
  // useEffect sets the user, causing a redirect loop.
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('jwt_token');
    const savedUser = localStorage.getItem('user_info');
    if (token && savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch {
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('user_info');
        return null;
      }
    }
    return null;
  });

  /**
   * Called after successful login (email/password OR Google OAuth).
   * Saves the JWT to localStorage and sets the user state.
   */
  const handleLogin = useCallback((token, name, email, role) => {
    localStorage.setItem('jwt_token', token);
    
    // Parse JWT to extract subscriptionStatus
    let subscriptionStatus = 'INACTIVE';
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      subscriptionStatus = payload.subscriptionStatus || 'INACTIVE';
    } catch (e) {
      console.error('Failed to parse JWT', e);
    }

    const userInfo = { name, email, role, subscriptionStatus };
    localStorage.setItem('user_info', JSON.stringify(userInfo));
    setUser(userInfo);
  }, []);

  /**
   * Refreshes the token and updates the user state (e.g. after payment).
   */
  const refreshToken = useCallback((token) => {
    localStorage.setItem('jwt_token', token);
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const subscriptionStatus = payload.subscriptionStatus || 'INACTIVE';
      setUser(prev => {
        const newUser = { ...prev, subscriptionStatus };
        localStorage.setItem('user_info', JSON.stringify(newUser));
        return newUser;
      });
    } catch (e) {
      console.error('Failed to parse updated JWT', e);
    }
  }, []);

  /**
   * Clear everything and send user back to login page.
   */
  const handleLogout = () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_info');
    setUser(null);
  };

  // The "value" is what any component gets when it calls useAuth()
  const value = {
    user,
    isAuthenticated: !!user,
    handleLogin,
    refreshToken,
    handleLogout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Custom hook — components call this to access auth state.
 * Usage: const { user, isAuthenticated, handleLogin, handleLogout } = useAuth();
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
