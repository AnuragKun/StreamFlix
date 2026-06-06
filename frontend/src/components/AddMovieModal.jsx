/*
  ADD MOVIE MODAL — Form to add a new movie to the catalog

  API: POST /api/v1/movies
  Maps to: ContentController.addMovie() → ContentService.addMovie()
  
  The form fields match MovieRequest.java:
    - title (required)
    - description
    - genre (required, enum)
    - director
    - cast
    - releaseYear
    - rating
    - thumbnail (URL string)
    - durationMinutes

  REACT CONCEPTS:
  - Controlled inputs: input values are stored in React state.
    When the user types, we update state, which re-renders the input.
    This gives us full control over the form data.
  - Event handling: onSubmit, onChange handlers respond to user actions.
  - Portals could be used for modals, but simple conditional rendering works too.
*/

import { useState } from 'react';
import { addMovie } from '../api';

// These must match the Genre enum in your Java backend
const GENRES = [
  'ACTION', 'COMEDY', 'FANTASY', 'DRAMA', 'HORROR',
  'THRILLER', 'ANIMATION', 'DOCUMENTARY', 'SCI_FI', 'ROMANCE'
];

function AddMovieModal({ onClose }) {
  // Form state — each field is a separate piece of state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    genre: '',
    director: '',
    cast: '',
    releaseYear: new Date().getFullYear(),
    rating: 0,
    thumbnail: '',
    durationMinutes: 0,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Update a single field in the form state
  // This function is reused by every input via the "name" attribute
  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,  // keep all existing fields
      // For number inputs, convert string to number
      [name]: type === 'number' ? Number(value) : value,
    }));
  };

  // Submit the form
  const handleSubmit = async (e) => {
    e.preventDefault(); // Prevent page reload (default form behavior)

    // Basic validation
    if (!formData.title.trim()) {
      setError('Title is required');
      return;
    }
    if (!formData.genre) {
      setError('Genre is required');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Call POST /api/v1/movies with form data
      await addMovie(formData);
      onClose(); // Close modal on success
      // Reload the page to show the new movie in the grid
      window.location.reload();
    } catch (err) {
      setError(err.message || 'Failed to add movie');
    } finally {
      setLoading(false);
    }
  };

  // Format genre for display: "SCI_FI" → "Sci Fi"
  const formatGenre = (genre) => genre.replace(/_/g, ' ');

  return (
    // Modal backdrop — clicking it closes the modal
    <div className="modal-backdrop" onClick={onClose}>
      {/* Stop click propagation so clicking inside the modal doesn't close it */}
      <div className="modal" onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div className="modal-header">
          <h2>Add New Movie</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div style={{ 
                padding: '10px 14px', marginBottom: '16px', borderRadius: '8px',
                background: 'rgba(229,9,20,0.1)', color: '#e50914', fontSize: '0.875rem' 
              }}>
                {error}
              </div>
            )}

            {/* Title */}
            <div className="form-group">
              <label className="form-label">Title *</label>
              <input
                type="text"
                name="title"
                className="form-input"
                placeholder="Enter movie title"
                value={formData.title}
                onChange={handleChange}
                required
              />
            </div>

            {/* Description */}
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                name="description"
                className="form-textarea"
                placeholder="Enter movie description"
                value={formData.description}
                onChange={handleChange}
              />
            </div>

            {/* Genre + Release Year (side by side) */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Genre *</label>
                <select
                  name="genre"
                  className="form-select"
                  value={formData.genre}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select genre</option>
                  {GENRES.map(g => (
                    <option key={g} value={g}>{formatGenre(g)}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Release Year</label>
                <input
                  type="number"
                  name="releaseYear"
                  className="form-input"
                  value={formData.releaseYear}
                  onChange={handleChange}
                  min={1900}
                  max={2030}
                />
              </div>
            </div>

            {/* Director + Cast */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Director</label>
                <input
                  type="text"
                  name="director"
                  className="form-input"
                  placeholder="Director name"
                  value={formData.director}
                  onChange={handleChange}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Cast</label>
                <input
                  type="text"
                  name="cast"
                  className="form-input"
                  placeholder="Main actors"
                  value={formData.cast}
                  onChange={handleChange}
                />
              </div>
            </div>

            {/* Rating + Duration */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Rating (0-10)</label>
                <input
                  type="number"
                  name="rating"
                  className="form-input"
                  value={formData.rating}
                  onChange={handleChange}
                  min={0}
                  max={10}
                  step={0.1}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Duration (minutes)</label>
                <input
                  type="number"
                  name="durationMinutes"
                  className="form-input"
                  value={formData.durationMinutes}
                  onChange={handleChange}
                  min={0}
                />
              </div>
            </div>

            {/* Thumbnail URL */}
            <div className="form-group">
              <label className="form-label">Thumbnail URL</label>
              <input
                type="url"
                name="thumbnail"
                className="form-input"
                placeholder="https://example.com/poster.jpg"
                value={formData.thumbnail}
                onChange={handleChange}
              />
            </div>
          </div>

          {/* Footer with action buttons */}
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Adding...' : 'Add Movie'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddMovieModal;
