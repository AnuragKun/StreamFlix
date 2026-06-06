import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/*
  VITE PROXY CONFIGURATION — Phase 3 Update

  BEFORE (Phase 2): Frontend talked directly to each microservice.
    /api/v1/movies  → localhost:8081 (content-service)
    /api/v1/videos  → localhost:8082 (video-service)
    /api/v1/stream  → localhost:8084 (streaming-service)

  AFTER (Phase 3): Everything goes through the API Gateway.
    /api/**   → localhost:8080 (api-gateway)
    /auth/**  → localhost:8080 (api-gateway)
    /oauth2/**→ localhost:8080 (api-gateway)

  The gateway validates the JWT and routes to the correct service.
*/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // All API calls go through the gateway
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      // Auth endpoints
      '/auth': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      // OAuth2 flow (Google Sign-In)
      '/oauth2': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/login/oauth2': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
});
