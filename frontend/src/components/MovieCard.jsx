/*
  MOVIE CARD COMPONENT

  Displays a single movie as a card in the grid.
  Clicking it navigates to the movie detail page.

  PROPS (data passed from parent):
  - movie: the movie object from the API (matches MovieResponse.java)
  - index: position in the grid (used for staggered animation delay)

  REACT CONCEPT — Conditional Rendering:
  In JSX, you can use {condition && <Element>} or {condition ? <A> : <B>}
  to show/hide elements based on data. Similar to Thymeleaf's th:if.
*/

import { useNavigate } from 'react-router-dom';

function MovieCard({ movie, index }) {
  const navigate = useNavigate();

  // Format genre from "SCI_FI" to "Sci Fi"
  const formatGenre = (genre) => {
    if (!genre) return '';
    return genre.replace(/_/g, ' ');
  };

  // Get status class for the CSS badge color
  const getStatusClass = (status) => {
    if (!status) return 'pending';
    return status.toLowerCase();
  };

  return (
    <div
      className="movie-card"
      onClick={() => navigate(`/movie/${movie.id}`)}
      // Stagger animation: each card appears slightly after the previous one
      style={{ animationDelay: `${index * 0.05}s` }}
    >
      {/* Thumbnail / Poster */}
      <div className="movie-card-thumbnail">
        {movie.thumbnail ? (
          <img src={movie.thumbnail} alt={movie.title} />
        ) : (
          // If no thumbnail URL, show a gradient placeholder with first letter
          <div className="movie-card-placeholder">
            {movie.title?.charAt(0)}
          </div>
        )}

        {/* Hover overlay — shows description */}
        <div className="movie-card-overlay">
          <p>{movie.description || 'No description available'}</p>
        </div>
      </div>

      {/* Card info below thumbnail */}
      <div className="movie-card-info">
        <div className="movie-card-title">{movie.title}</div>
        <div className="movie-card-meta">
          {movie.releaseYear > 0 && (
            <span className="movie-card-year">{movie.releaseYear}</span>
          )}
          {movie.rating > 0 && (
            <span className="movie-card-rating">★ {movie.rating}</span>
          )}
          <span className="genre-badge">{formatGenre(movie.genre)}</span>
        </div>
        <div style={{ marginTop: '8px' }}>
          <span className={`status-badge ${getStatusClass(movie.videoStatus)}`}>
            {movie.videoStatus || 'PENDING'}
          </span>
        </div>
      </div>
    </div>
  );
}

export default MovieCard;
