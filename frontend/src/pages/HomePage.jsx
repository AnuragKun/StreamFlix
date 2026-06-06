import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import MovieCard from '../components/MovieCard';
import HeroBanner from '../components/HeroBanner';
import MovieRow from '../components/MovieRow';
import { getAllMovies, searchMovies } from '../api';

const GENRES = [
  'ACTION', 'COMEDY', 'FANTASY', 'DRAMA', 'HORROR',
  'THRILLER', 'ANIMATION', 'DOCUMENTARY', 'SCI_FI', 'ROMANCE'
];

function HomePage() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Featured movie for the Hero Banner
  const [featuredMovie, setFeaturedMovie] = useState(null);

  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get('search') || '';

  useEffect(() => {
    let cancelled = false;

    async function fetchMovies() {
      setLoading(true);
      setError(null);

      try {
        let result;
        if (searchQuery.trim()) {
          result = await searchMovies(searchQuery);
        } else {
          result = await getAllMovies();
        }

        if (!cancelled) {
          setMovies(result);
          // Pick a random streamable movie for the hero banner if not searching
          if (!searchQuery.trim() && result.length > 0) {
            const streamable = result.filter(m => m.videoStatus === 'READY');
            if (streamable.length > 0) {
              const random = streamable[Math.floor(Math.random() * streamable.length)];
              setFeaturedMovie(random);
            }
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchMovies();
    return () => { cancelled = true; };
  }, [searchQuery]);

  const formatGenre = (genre) => genre.replace(/_/g, ' ');

  // Group movies by genre
  const moviesByGenre = GENRES.map(genre => ({
    genre,
    movies: movies.filter(m => m.genre === genre)
  })).filter(g => g.movies.length > 0);

  // Top recent movies row (regardless of genre)
  const recentMovies = [...movies].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 10);

  if (loading) {
    return (
      <div className="main-content">
        <div className="loading-container">
          <div className="loading-spinner" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="main-content">
        <div className="empty-state">
          <div className="empty-state-icon">⚠️</div>
          <h3>Something went wrong</h3>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  // SEARCH RESULTS VIEW
  if (searchQuery) {
    return (
      <div className="main-content search-results-page">
        <div className="section-header">
          <h2 className="section-title">Search Results for "{searchQuery}"</h2>
        </div>
        {movies.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🎬</div>
            <h3>No movies found</h3>
            <p>Try a different search term</p>
          </div>
        ) : (
          <div className="movie-grid">
            {movies.map((movie, index) => (
              <MovieCard key={movie.id} movie={movie} index={index} />
            ))}
          </div>
        )}
      </div>
    );
  }

  // STANDARD HOME PAGE VIEW (Hero + Carousels)
  return (
    <div className="main-content home-page-carousels">
      {/* Hero Banner with Auto-playing background */}
      {featuredMovie && <HeroBanner movie={featuredMovie} />}

      <div className="carousels-container">
        {/* Recently Added Carousel */}
        {recentMovies.length > 0 && (
          <MovieRow title="Recently Added" movies={recentMovies} />
        )}

        {/* Genre Carousels */}
        {moviesByGenre.map(group => (
          <MovieRow key={group.genre} title={formatGenre(group.genre)} movies={group.movies} />
        ))}

        {movies.length === 0 && (
          <div className="empty-state" style={{ marginTop: '50px' }}>
            <div className="empty-state-icon">🎬</div>
            <h3>No movies found</h3>
            <p>Click "Add Movie" in the navbar to add your first movie!</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default HomePage;
