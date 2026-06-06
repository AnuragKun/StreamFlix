/*
  ============================================================
  API LAYER — Centralized Backend Communication
  ============================================================
  
  This file contains ALL the functions that call your backend APIs.
  Instead of scattering fetch() calls across components, we keep
  them here so they're easy to find and maintain.

  IMPORTANT CHANGE (Phase 3):
  All requests now go through the API Gateway (port 8080).
  The gateway validates the JWT token and routes to the correct service.
  We attach the JWT as a "Bearer" token in the Authorization header.

  YOUR BACKEND SERVICES (behind the gateway):
    auth-service     (port 8085) → Registration, Login, OAuth2
    content-service  (port 8081) → Movie catalog CRUD
    video-service    (port 8082) → Video file upload
    streaming-service (port 8084) → HLS streaming URLs
  ============================================================
*/


// ─────────────────────────────────────────────────────────────
// AUTH HELPER — Attach JWT to every request
// ─────────────────────────────────────────────────────────────

/**
 * Get the saved JWT token from localStorage.
 * Returns null if the user is not logged in.
 */
function getToken() {
  return localStorage.getItem('jwt_token');
}

/**
 * Build headers with JWT Authorization.
 * If the user is logged in, adds: "Authorization: Bearer eyJhb..."
 * If not logged in, returns empty headers.
 *
 * WHY "Bearer"?
 * This is the standard format defined by OAuth2 / RFC 6750.
 * "Bearer" means "whoever bears (carries) this token gets access."
 */
function authHeaders(extraHeaders = {}) {
  const headers = { ...extraHeaders };
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}


// ─────────────────────────────────────────────────────────────
// AUTH SERVICE — Registration & Login (port 8085)
// Maps to: AuthController.java
// ─────────────────────────────────────────────────────────────

/**
 * Register a new user.
 * API: POST /auth/register
 * Request body: { name, email, password }
 * Response: { token, name, email, role }
 */
export async function register(name, email, password) {
  const response = await fetch('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || 'Registration failed');
  }
  return response.json();
}

/**
 * Login with email and password.
 * API: POST /auth/login
 * Request body: { email, password }
 * Response: { token, name, email, role }
 */
export async function login(email, password) {
  const response = await fetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || 'Login failed');
  }
  return response.json();
}

/**
 * Get the Google OAuth2 login URL.
 * The frontend redirects the browser to this URL, which triggers
 * the Spring Security OAuth2 flow → Google login page.
 */
export function getGoogleLoginUrl() {
  return '/oauth2/authorization/google';
}


// ─────────────────────────────────────────────────────────────
// CONTENT SERVICE — Movie Catalog (port 8081)
// Maps to: ContentController.java
// ─────────────────────────────────────────────────────────────

/**
 * Get all movies in the catalog.
 * API: GET /api/v1/movies
 * Used by: HomePage (on initial load)
 */
export async function getAllMovies() {
  const response = await fetch('/api/v1/movies', {
    headers: authHeaders(),
  });
  if (!response.ok) throw new Error('Failed to fetch movies');
  return response.json();
}

/**
 * Get a single movie by its ID.
 * API: GET /api/v1/movies/{movieId}
 * Used by: MoviePage (to show movie details)
 */
export async function getMovieById(movieId) {
  const response = await fetch(`/api/v1/movies/${movieId}`, {
    headers: authHeaders(),
  });
  if (!response.ok) throw new Error('Movie not found');
  return response.json();
}

/**
 * Get movies filtered by genre.
 * API: GET /api/v1/movies/genre/{genre}
 * Used by: HomePage (when user clicks a genre chip)
 */
export async function getMoviesByGenre(genre) {
  const response = await fetch(`/api/v1/movies/genre/${genre}`, {
    headers: authHeaders(),
  });
  if (!response.ok) throw new Error('Failed to fetch movies by genre');
  return response.json();
}

/**
 * Search movies by title (case-insensitive partial match).
 * API: GET /api/v1/movies/search?title={query}
 * Used by: HomePage (when user types in search bar)
 */
export async function searchMovies(title) {
  const response = await fetch(`/api/v1/movies/search?title=${encodeURIComponent(title)}`, {
    headers: authHeaders(),
  });
  if (!response.ok) throw new Error('Search failed');
  return response.json();
}

/**
 * Add a new movie to the catalog.
 * API: POST /api/v1/movies
 * Used by: AddMovieModal (when user submits the form)
 */
export async function addMovie(movieData) {
  const response = await fetch('/api/v1/movies', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(movieData),
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || 'Failed to add movie');
  }
  return response.json();
}


// ─────────────────────────────────────────────────────────────
// VIDEO SERVICE — File Upload (port 8082)
// Maps to: VideoController.java
// ─────────────────────────────────────────────────────────────

/**
 * Upload a video file for a movie.
 * API: POST /api/v1/videos/upload/{movieId}
 * Used by: MoviePage (when user drops/selects a video file)
 */
export function uploadVideo(movieId, file, onProgress) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.responseText);
      } else {
        reject(new Error(xhr.responseText || 'Upload failed'));
      }
    });

    xhr.addEventListener('error', () => reject(new Error('Network error during upload')));

    xhr.open('POST', `/api/v1/videos/upload/${movieId}`);
    
    // Attach JWT to upload request too
    const token = getToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    
    xhr.send(formData);
  });
}


// ─────────────────────────────────────────────────────────────
// STREAMING SERVICE — HLS Streaming (port 8084)
// Maps to: StreamingController.java
// ─────────────────────────────────────────────────────────────

/**
 * Get streaming info for a movie.
 * API: GET /api/v1/stream/{movieId}
 */
export async function getStreamingInfo(movieId) {
  const response = await fetch(`/api/v1/stream/${movieId}`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    if (response.status === 404) return null;
    throw new Error('Failed to get streaming info');
  }
  return response.json();
}

/**
 * Build the master playlist URL for hls.js.
 * API: GET /api/v1/stream/{movieId}/master.m3u8
 * 
 * NOTE: hls.js calls this URL internally. We can't add headers
 * to hls.js requests easily, so the gateway allows streaming
 * paths without a token (or we can configure hls.js xhrSetup).
 */
export function getMasterPlaylistUrl(movieId) {
  return `/api/v1/stream/${movieId}/master.m3u8`;
}

// ─────────────────────────────────────────────────────────────
// PAYMENT API — Razorpay Monetization (via auth-service)
// ─────────────────────────────────────────────────────────────

export async function createOrder() {
  const response = await fetch(`/api/v1/payments/create-order`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error('Failed to create order');
  }
  return response.json();
}

export async function verifyPayment(paymentData) {
  const response = await fetch(`/api/v1/payments/verify`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(paymentData),
  });
  if (!response.ok) {
    throw new Error('Payment verification failed');
  }
  return response.json();
}
