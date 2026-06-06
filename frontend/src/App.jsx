/*
  APP.JSX — Root Component with Authentication Routing

  CHANGES FROM PHASE 2:
  - Wrapped everything in AuthProvider (global auth state).
  - Added /login and /oauth2/callback routes.
  - Protected routes: if not logged in, redirect to /login.
  - ProtectedRoute component checks isAuthenticated.
*/

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import MoviePage from './pages/MoviePage';
import LoginPage from './pages/LoginPage';

/**
 * ProtectedRoute — a wrapper that redirects to /login
 * if the user is not authenticated.
 *
 * Usage: <Route element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
 *
 * HOW IT WORKS:
 * React Router renders the "element" prop for each route.
 * If the user has a valid JWT, we render the children (the actual page).
 * If not, we render <Navigate to="/login" /> which redirects the browser.
 */
function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
}

/**
 * AppContent — contains the routes.
 * Must be INSIDE AuthProvider to use the useAuth() hook.
 */
function AppContent() {
  const { isAuthenticated } = useAuth();

  return (
    <>
      {/* Only show Navbar when logged in */}
      {isAuthenticated && <Navbar />}

      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/oauth2/callback" element={<LoginPage />} />

        {/* Protected routes — require authentication */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <HomePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/movie/:id"
          element={
            <ProtectedRoute>
              <MoviePage />
            </ProtectedRoute>
          }
        />

        {/* Catch-all: redirect unknown routes to home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
