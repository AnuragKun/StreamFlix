import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Hls from 'hls.js';

function HeroBanner({ movie }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!movie || !movie.hlsUrl || movie.videoStatus !== 'READY') return;

    let destroyed = false;
    const masterUrl = movie.hlsUrl;

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        startLevel: -1,
        // Match the Auth setup from VideoPlayer so the backend proxy allows it
        xhrSetup: function(xhr, url) {
          const token = localStorage.getItem('jwt_token');
          if (token && url.includes('/api/v1/stream')) {
            xhr.setRequestHeader('Authorization', `Bearer ${token}`);
          }
        },
      });

      hlsRef.current = hls;
      hls.attachMedia(videoRef.current);

      hls.on(Hls.Events.MEDIA_ATTACHED, () => {
        if (!destroyed) hls.loadSource(masterUrl);
      });

      // Play as soon as enough data is loaded
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!destroyed && videoRef.current) {
          videoRef.current.play().catch(e => console.log('Autoplay prevented:', e));
          setIsPlaying(true);
        }
      });

    } else if (videoRef.current && videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari fallback
      videoRef.current.src = masterUrl;
      videoRef.current.addEventListener('loadedmetadata', () => {
        if (!destroyed) {
          videoRef.current.play().catch(e => console.log('Autoplay prevented:', e));
          setIsPlaying(true);
        }
      });
    }

    return () => {
      destroyed = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
    };
  }, [movie]);

  if (!movie) return null;

  return (
    <div className="hero-banner">
      {/* Background Video */}
      {movie.videoStatus === 'READY' ? (
        <video
          ref={videoRef}
          className="hero-video"
          autoPlay
          muted
          loop
          playsInline
        />
      ) : (
        <div className="hero-fallback-bg"></div>
      )}

      {/* Overlay gradient to make text readable */}
      <div className="hero-vignette"></div>

      <div className="hero-content-overlay">
        <h1 className="hero-title">{movie.title}</h1>
        
        <div className="hero-metadata">
          <span className="hero-year">{movie.releaseYear}</span>
          <span className="hero-rating">{movie.rating} ⭐</span>
          <span className="hero-genre">{movie.genre?.replace(/_/g, ' ')}</span>
        </div>

        <p className="hero-description">
          {movie.description?.length > 150 
            ? movie.description.substring(0, 150) + '...' 
            : movie.description}
        </p>

        <div className="hero-buttons">
          <Link to={`/movie/${movie.id}`} className="hero-button play-button">
            ▶ Play
          </Link>
          <button className="hero-button more-info-button">
            ⓘ More Info
          </button>
        </div>
      </div>
    </div>
  );
}

export default HeroBanner;
