package com.netflix.streamingservice.config;


import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * CORS (Cross-Origin Resource Sharing) Configuration
 *
 * WHY THIS IS NEEDED:
 * Browsers enforce "Same-Origin Policy" — a page on localhost:5173 (React frontend)
 * CANNOT make HTTP requests to localhost:8084 (this service) by default.
 * The browser will block the request with:
 *   "Access to fetch at 'http://localhost:8084/...' has been blocked by CORS policy"
 *
 * This configuration tells the browser:
 *   "Trust requests from localhost:5173 and localhost:3000"
 *
 * HOW IT WORKS:
 * 1. Browser sends a "preflight" OPTIONS request to check if the server allows the origin
 * 2. Server responds with CORS headers (Access-Control-Allow-Origin, etc.)
 * 3. Browser sees the headers match → allows the actual request
 * 4. If headers don't match → browser blocks the request (never reaches your code)
 *
 * NOTE: In production, you'd restrict allowedOrigins to your actual domain.
 * The wildcard origins here are for local development only.
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")                          // Apply to all API endpoints
                .allowedOrigins(
                        "http://localhost:5173",                 // Vite default dev server
                        "http://localhost:3000"                  // Fallback for CRA or Next.js
                )
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")  // HTTP methods allowed
                .allowedHeaders("*")                            // Allow any request headers
                .maxAge(3600);                                  // Cache preflight response for 1 hour
    }
}
