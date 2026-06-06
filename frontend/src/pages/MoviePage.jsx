/*
  MOVIE PAGE — Movie Details + Video Player + Video Upload

  This is the most feature-rich page. It uses 4 APIs:

  1. GET /api/v1/movies/{movieId}        → Fetch movie details
  2. GET /api/v1/stream/{movieId}        → Check if streaming is ready
  3. POST /api/v1/videos/upload/{movieId} → Upload a video file
  4. GET /api/v1/stream/{movieId}/master.m3u8 → Used by hls.js (via VideoPlayer)

  PAGE BEHAVIOR BASED ON VIDEO STATUS:
  ┌──────────┬─────────────────────────────────────────────────┐
  │ Status   │ What the page shows                             │
  ├──────────┼─────────────────────────────────────────────────┤
  │ PENDING  │ Upload dropzone (drag & drop or file picker)    │
  │ UPLOADED │ "Processing..." message + auto-refresh          │
  │ ENCODING │ Spinner + "Encoding..." message + auto-refresh  │
  │ READY    │ Video player with hls.js streaming              │
  │ FAILED   │ Error message + re-upload option                │
  └──────────┴─────────────────────────────────────────────────┘

  AUTO-REFRESH: When status is UPLOADED or ENCODING, we poll the API
  every 5 seconds to check if encoding has completed. Once it changes
  to READY, we show the video player automatically.

  REACT CONCEPTS:
  - useParams: reads URL parameters (the :id from /movie/:id route)
  - setInterval for polling: checks status periodically
  - Drag & Drop: HTML5 drag events (onDragOver, onDrop)
*/

import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getMovieById, uploadVideo } from '../api';
import VideoPlayer from '../components/VideoPlayer';
import SubscriptionModal from '../components/SubscriptionModal';
import { useAuth } from '../auth/AuthContext';

function MoviePage() {
  const { user } = useAuth();
  // useParams reads :id from the URL /movie/:id
  const { id: movieId } = useParams();

  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  // File input reference (to trigger file picker programmatically)
  const fileInputRef = useRef(null);

  // EFFECT: Fetch movie details on mount
  useEffect(() => {
    fetchMovie();
  }, [movieId]);

  // EFFECT: Auto-refresh when status is UPLOADED or ENCODING
  // Polls every 5 seconds to check if encoding completed
  useEffect(() => {
    if (!movie) return;

    const status = movie.videoStatus;
    if (status === 'UPLOADED' || status === 'ENCODING') {
      const interval = setInterval(async () => {
        try {
          const updated = await getMovieById(movieId);
          setMovie(updated);
          // Stop polling once status changes to READY or FAILED
          if (updated.videoStatus === 'READY' || updated.videoStatus === 'FAILED') {
            clearInterval(interval);
          }
        } catch (err) {
          // Silent fail on poll errors
        }
      }, 5000); // 5 seconds

      // Cleanup: stop polling when component unmounts
      return () => clearInterval(interval);
    }
  }, [movie?.videoStatus, movieId]);

  async function fetchMovie() {
    try {
      setLoading(true);
      const data = await getMovieById(movieId);
      setMovie(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // ──── VIDEO UPLOAD HANDLERS ────

  const handleFileSelect = (file) => {
    if (!file) return;

    // Validate it's a video file
    if (!file.type.startsWith('video/')) {
      alert('Please select a video file');
      return;
    }

    performUpload(file);
  };

  const performUpload = async (file) => {
    setUploading(true);
    setUploadProgress(0);
    setUploadSuccess(false);

    try {
      // Call POST /api/v1/videos/upload/{movieId}
      // The onProgress callback updates the progress bar
      await uploadVideo(movieId, file, (percent) => {
        setUploadProgress(percent);
      });

      setUploadSuccess(true);
      // Refresh movie data to get updated status
      await fetchMovie();
    } catch (err) {
      alert('Upload failed: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  // Drag & Drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();  // Required to allow drop
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    handleFileSelect(file);
  };

  // ──── HELPER FUNCTIONS ────

  const formatGenre = (genre) => genre ? genre.replace(/_/g, ' ') : '';
  const getStatusClass = (status) => status ? status.toLowerCase() : 'pending';

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });
  };

  // ──── RENDER ────

  if (loading) {
    return (
      <div className="main-content">
        <div className="loading-container" style={{ minHeight: '60vh' }}>
          <div className="loading-spinner" />
        </div>
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="main-content">
        <div className="movie-page-back">
          <Link to="/">← Back to Browse</Link>
        </div>
        <div style={{ textAlign: 'center', padding: '64px' }}>
          <h2>Movie not found</h2>
          <p style={{ color: 'var(--text-muted)' }}>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="movie-page">
      {/* Back button */}
      <Link to="/" className="movie-page-back">
        ← Back to Browse
      </Link>

      {/* ===== MOVIE DETAILS ===== */}
      <div className="movie-detail">
        {/* Poster / Thumbnail */}
        <div className="movie-detail-poster">
          {movie.thumbnail ? (
            <img src={movie.thumbnail} alt={movie.title} />
          ) : (
            <div className="movie-detail-poster-placeholder">
              {movie.title?.charAt(0)}
            </div>
          )}
        </div>

        {/* Movie Info */}
        <div className="movie-detail-info">
          <h1 className="movie-detail-title">{movie.title}</h1>

          <div className="movie-detail-meta">
            {movie.releaseYear > 0 && <span>{movie.releaseYear}</span>}
            {movie.releaseYear > 0 && movie.durationMinutes > 0 && <span className="divider" />}
            {movie.durationMinutes > 0 && <span>{movie.durationMinutes} min</span>}
            {(movie.releaseYear > 0 || movie.durationMinutes > 0) && movie.rating > 0 && <span className="divider" />}
            {movie.rating > 0 && <span style={{ color: 'var(--status-encoding)' }}>★ {movie.rating}</span>}
            <span className="genre-badge" style={{ fontSize: '0.75rem' }}>
              {formatGenre(movie.genre)}
            </span>
            <span className={`status-badge ${getStatusClass(movie.videoStatus)}`}>
              {movie.videoStatus || 'PENDING'}
            </span>
          </div>

          {movie.description && (
            <p className="movie-detail-description">{movie.description}</p>
          )}

          <dl className="movie-detail-credits">
            {movie.director && (
              <>
                <dt>Director</dt>
                <dd>{movie.director}</dd>
              </>
            )}
            {movie.cast && (
              <>
                <dt>Cast</dt>
                <dd>{movie.cast}</dd>
              </>
            )}
            {movie.createdAt && (
              <>
                <dt>Added</dt>
                <dd>{formatDate(movie.createdAt)}</dd>
              </>
            )}
            {movie.videoKey && (
              <>
                <dt>Video Key</dt>
                <dd style={{ fontSize: '0.7rem', wordBreak: 'break-all', color: 'var(--text-muted)' }}>
                  {movie.videoKey}
                </dd>
              </>
            )}
          </dl>
        </div>
      </div>

      {/* ===== VIDEO SECTION — Changes based on status ===== */}
      
      {/* STATUS: READY → Show video player */}
      {movie.videoStatus === 'READY' && (
        <div className="player-section">
          {user?.subscriptionStatus === 'ACTIVE' ? (
            <>
              <h2 className="player-section-title">▶ Watch Now</h2>
              <VideoPlayer movieId={movieId} />
            </>
          ) : (
            <SubscriptionModal />
          )}
        </div>
      )}

      {/* STATUS: UPLOADED or ENCODING → Show processing indicator */}
      {(movie.videoStatus === 'UPLOADED' || movie.videoStatus === 'ENCODING') && (
        <div className="upload-section">
          <div className="encoding-status">
            <div className="encoding-spinner" />
            <h3>
              {movie.videoStatus === 'UPLOADED' 
                ? '📤 Video Uploaded — Waiting for Encoding' 
                : '⚙️ Encoding in Progress...'}
            </h3>
            <p>
              {movie.videoStatus === 'UPLOADED'
                ? 'Your video has been uploaded to S3. The encoding service will pick it up via Kafka shortly.'
                : 'FFmpeg is converting your video to 1080p, 720p, 480p, and 360p HLS streams. This may take a few minutes.'}
            </p>
            <p style={{ marginTop: '8px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Auto-refreshing every 5 seconds...
            </p>
          </div>
        </div>
      )}

      {/* STATUS: PENDING or FAILED → Show upload dropzone */}
      {(movie.videoStatus === 'PENDING' || movie.videoStatus === 'FAILED' || !movie.videoStatus) && (
        <div className="upload-section">
          <h2 className="player-section-title">
            {movie.videoStatus === 'FAILED' ? '❌ Encoding Failed — Re-upload Video' : '📁 Upload Video'}
          </h2>

          {/* Hidden file input — triggered by clicking the dropzone */}
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            style={{ display: 'none' }}
            onChange={(e) => handleFileSelect(e.target.files[0])}
          />

          {uploading ? (
            // Show progress bar during upload
            <div className="upload-progress">
              <div className="upload-progress-bar-track">
                <div 
                  className="upload-progress-bar" 
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="upload-progress-text">
                Uploading... {uploadProgress}%
              </p>
            </div>
          ) : uploadSuccess ? (
            <div className="upload-success">
              ✅ Video uploaded successfully! Encoding will start automatically via Kafka.
            </div>
          ) : (
            // Drag & drop zone
            <div
              className={`upload-dropzone ${dragOver ? 'drag-over' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="upload-dropzone-icon">🎥</div>
              <h3>Drop your video file here</h3>
              <p>or click to browse • Supports MP4, MKV, AVI, MOV • Max 2GB</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default MoviePage;
