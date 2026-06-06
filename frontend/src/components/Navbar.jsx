/*
  NAVBAR COMPONENT
  
  Fixed at the top of every page. Contains:
  - Brand logo (links to home)
  - Search bar (calls GET /api/v1/movies/search?title=...)
  - "Add Movie" button (opens the AddMovieModal)
  - User info + Logout button (Phase 3)
  
  REACT CONCEPTS USED:
  - useState: stores component-local data (scrolled state, modal open/close)
  - useEffect: runs code when the component mounts (like @PostConstruct in Spring)
  - useNavigate: programmatically change the URL (like a redirect)
  - useAuth: reads the global authentication state from AuthContext
*/

import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import AddMovieModal from './AddMovieModal';

function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserMenu, setShowUserMenu] = useState(false);

  const navigate = useNavigate();
  const { user, handleLogout } = useAuth();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSearch = (e) => {
    const value = e.target.value;
    setSearchQuery(value);
    navigate(`/?search=${encodeURIComponent(value)}`);
  };

  const onLogout = () => {
    handleLogout();
    navigate('/login');
  };

  return (
    <>
      <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
        
        {/* Brand */}
        <Link to="/" className="navbar-brand">
          <svg viewBox="0 0 32 32" fill="currentColor">
            <path d="M4 2h6l4 14L18 2h6v28h-6V14l-4 12h-2L8 14v16H4V2z" />
          </svg>
          StreamFlix
        </Link>

        {/* Search bar */}
        <div className="navbar-center">
          <div className="search-container">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              className="search-input"
              placeholder="Search movies by title..."
              value={searchQuery}
              onChange={handleSearch}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="navbar-actions">
          {user?.role === 'ADMIN' && (
            <button 
              className="btn btn-primary" 
              onClick={() => setShowModal(true)}
            >
              + Add Movie
            </button>
          )}

          {/* User info & Logout */}
          {user && (
            <div 
              className="navbar-user dropdown-container" 
              onClick={() => setShowUserMenu(!showUserMenu)}
              onMouseLeave={() => setShowUserMenu(false)}
            >
              <div className="user-avatar">{user.name.charAt(0).toUpperCase()}</div>
              <span className="navbar-user-name">{user.name} <span className="dropdown-arrow">▼</span></span>

              {showUserMenu && (
                <div className="user-dropdown-menu">
                  <div className="user-dropdown-header">
                    <strong>{user.name}</strong>
                    <span className="user-email">{user.email}</span>
                  </div>
                  <div className="user-dropdown-item">
                    Subscription: <span className={`status-badge status-${user.subscriptionStatus?.toLowerCase()}`}>{user.subscriptionStatus || 'INACTIVE'}</span>
                  </div>
                  <div className="user-dropdown-item">
                    Role: <span className="status-badge status-role">{user.role}</span>
                  </div>
                  <div className="user-dropdown-divider"></div>
                  <button className="btn btn-logout" onClick={onLogout}>
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      {showModal && (
        <AddMovieModal onClose={() => setShowModal(false)} />
      )}
    </>
  );
}

export default Navbar;
