/*
  VIDEO PLAYER COMPONENT — HLS Streaming with hls.js

  This is where the magic happens! This component:
  1. Takes a movieId as a prop
  2. Calls GET /api/v1/stream/{movieId} to get streaming info
  3. Passes the master playlist URL to hls.js
  4. hls.js handles everything:
     - Downloads master.m3u8 (calls your backend proxy)
     - Reads quality levels (1080p, 720p, etc.)
     - Downloads quality playlist (calls your /playlist endpoint)
     - Fetches .ts segments using presigned S3 URLs
     - Adapts quality based on network speed (Adaptive Bitrate!)

  WHAT IS HLS?
  HTTP Live Streaming — a protocol by Apple. Video is split into small
  segments (.ts files, ~10 seconds each). A playlist file (.m3u8) lists
  all segments. The player downloads segments one-by-one, allowing:
    - Adaptive quality (switch 1080p → 720p if network is slow)
    - Fast start (don't wait for full video download)
    - Efficient seeking (jump to any point by downloading that segment)

  REACT CONCEPTS:
  - useRef: gives us a direct reference to a DOM element (the <video> tag)
    Similar to document.getElementById() but the React way.
  - useEffect with cleanup: when this component unmounts (user leaves the page),
    we destroy the hls instance to stop downloads and free memory.
*/

import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { getStreamingInfo, getMasterPlaylistUrl } from '../api';

function VideoPlayer({ movieId }) {
  // useRef gives us a reference to the <video> DOM element
  // We need this because hls.js attaches to a real video element
  const videoRef = useRef(null);
  const hlsRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [qualities, setQualities] = useState([]);
  const [currentQuality, setCurrentQuality] = useState(-1); // -1 = auto
  const [showQualityMenu, setShowQualityMenu] = useState(false);

  useEffect(() => {
    let destroyed = false; // flag to prevent state updates after unmount

    async function initPlayer() {
      try {
        // Step 1: Check if streaming is available for this movie
        const info = await getStreamingInfo(movieId);
        if (!info || destroyed) {
          if (!destroyed) setError('Streaming not available for this movie');
          setLoading(false);
          return;
        }

        // Step 2: Get the master playlist URL
        // This is: /api/v1/stream/{movieId}/master.m3u8
        const masterUrl = getMasterPlaylistUrl(movieId);

        // Step 3: Check if the browser supports HLS
        if (Hls.isSupported()) {
          // Most browsers (Chrome, Firefox, Edge) need hls.js
          const hls = new Hls({
            enableWorker: true,
            startLevel: -1,
            // Attach JWT token to hls.js XHR requests
            // hls.js makes its own HTTP requests for playlists and segments.
            // We need to add the Authorization header so the API Gateway lets them through.
            xhrSetup: function(xhr, url) {
              const token = localStorage.getItem('jwt_token');
              // ONLY add the Authorization header for our backend API endpoints.
              // DO NOT add it for S3 presigned URLs, because AWS S3 returns a 400 Bad Request
              // if it sees both a presigned query string and an Authorization header.
              if (token && url.includes('/api/v1/stream')) {
                xhr.setRequestHeader('Authorization', `Bearer ${token}`);
              }
            },
          });

          hlsRef.current = hls;

          // Attach hls.js to the <video> element
          hls.attachMedia(videoRef.current);

          // When hls.js is attached, load the master playlist
          hls.on(Hls.Events.MEDIA_ATTACHED, () => {
            hls.loadSource(masterUrl);
          });

          // When the master playlist is parsed, we know what quality levels exist
          hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
            if (destroyed) return;
            // data.levels contains all quality levels from master.m3u8
            const levels = data.levels.map((level, i) => ({
              index: i,
              height: level.height,
              bitrate: level.bitrate,
              label: `${level.height}p`,
            }));
            setQualities(levels);
            setLoading(false);
          });

          // Handle errors gracefully
          hls.on(Hls.Events.ERROR, (event, data) => {
            if (destroyed) return;
            if (data.fatal) {
              setError(`Playback error: ${data.type} - ${data.details}`);
              setLoading(false);
            }
          });

        } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
          // Safari has native HLS support — no hls.js needed
          videoRef.current.src = masterUrl;
          setLoading(false);
        } else {
          setError('Your browser does not support HLS video playback');
          setLoading(false);
        }

      } catch (err) {
        if (!destroyed) {
          setError(err.message);
          setLoading(false);
        }
      }
    }

    initPlayer();

    // CLEANUP: When this component unmounts, destroy the hls instance
    // This stops ongoing network requests and frees memory
    return () => {
      destroyed = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
    };
  }, [movieId]);

  // Handle quality selection change
  const handleQualityChange = (level) => {
    setCurrentQuality(level);
    if (hlsRef.current) {
      // -1 = auto (let hls.js decide based on bandwidth)
      // 0, 1, 2, 3 = force specific quality level
      hlsRef.current.currentLevel = level;
    }
    setShowQualityMenu(false);
  };

  if (error) {
    return (
      <div className="player-error">
        <p>⚠️ {error}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="video-player-container">
        {loading && (
          <div style={{ 
            position: 'absolute', inset: 0, display: 'flex', 
            alignItems: 'center', justifyContent: 'center',
            background: '#000', zIndex: 1 
          }}>
            <div className="loading-spinner" />
          </div>
        )}
        {/* The actual HTML5 video element — hls.js attaches to this */}
        <video
          ref={videoRef}
          controls
          playsInline
          style={{ width: '100%', aspectRatio: '16/9', background: '#000' }}
        />
      </div>

      {/* Quality selector — lets user manually pick resolution */}
      {qualities.length > 0 && (
        <div className="player-quality-selector custom-dropdown" 
             onMouseEnter={() => setShowQualityMenu(true)} 
             onMouseLeave={() => setShowQualityMenu(false)}>
          <button className="quality-btn">
            Quality: {currentQuality === -1 ? 'Auto' : qualities.find(q => q.index === currentQuality)?.label} <span style={{marginLeft: '5px'}}>⚙️</span>
          </button>
          
          {showQualityMenu && (
            <div className="quality-menu">
              <div 
                className={`quality-menu-item ${currentQuality === -1 ? 'active' : ''}`}
                onClick={() => handleQualityChange(-1)}
              >
                Auto (Adaptive)
              </div>
              {qualities.map((q) => (
                <div 
                  key={q.index}
                  className={`quality-menu-item ${currentQuality === q.index ? 'active' : ''}`}
                  onClick={() => handleQualityChange(q.index)}
                >
                  {q.label} <span className="quality-bitrate">({Math.round(q.bitrate / 1000)}k)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default VideoPlayer;
