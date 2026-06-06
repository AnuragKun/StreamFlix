import { useRef } from 'react';
import MovieCard from './MovieCard';

function MovieRow({ title, movies }) {
  const rowRef = useRef(null);

  // Scroll left/right buttons
  const scroll = (direction) => {
    if (rowRef.current) {
      const { scrollLeft, clientWidth } = rowRef.current;
      const scrollAmount = direction === 'left' ? -clientWidth : clientWidth;
      rowRef.current.scrollTo({
        left: scrollLeft + scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  if (!movies || movies.length === 0) {
    return null;
  }

  return (
    <div className="movie-row-container">
      <h2 className="row-title">{title}</h2>
      
      <div className="row-wrapper">
        {/* Left scroll button */}
        <button 
          className="slider-arrow left-arrow" 
          onClick={() => scroll('left')}
        >
          ‹
        </button>

        {/* Scrollable container */}
        <div className="row-posters" ref={rowRef}>
          {movies.map((movie, index) => (
            <MovieCard key={movie.id} movie={movie} index={index} />
          ))}
        </div>

        {/* Right scroll button */}
        <button 
          className="slider-arrow right-arrow" 
          onClick={() => scroll('right')}
        >
          ›
        </button>
      </div>
    </div>
  );
}

export default MovieRow;
