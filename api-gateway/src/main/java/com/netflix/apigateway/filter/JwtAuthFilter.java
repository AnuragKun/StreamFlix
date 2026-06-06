package com.netflix.apigateway.filter;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * JWT Authentication Filter — The "Bouncer" of the API Gateway.
 *
 * This filter runs on EVERY request that passes through the gateway.
 *
 * FLOW:
 * 1. Check if the request path is "open" (login, register, health check).
 *    If yes → let it through without checking for a token.
 *
 * 2. For all other paths, look for the Authorization header:
 *    "Authorization: Bearer eyJhbGciOiJIUz..."
 *
 * 3. Extract the token and verify it:
 *    - Is the signature valid? (was it signed by our secret key?)
 *    - Is it expired?
 *
 * 4. If valid → forward the request to the backend microservice,
 *    adding the user's email and role as headers so the backend
 *    knows WHO is making the request.
 *
 * 5. If invalid → return 401 Unauthorized immediately.
 *    The request never reaches any backend service.
 *
 * WHY GlobalFilter?
 * Spring Cloud Gateway is reactive (uses WebFlux, not traditional Servlet).
 * GlobalFilter is the reactive equivalent of a servlet filter.
 * It intercepts every request before routing.
 */
@Component
public class JwtAuthFilter implements GlobalFilter, Ordered {

	private final SecretKey key;

	/**
	 * Paths that do NOT require authentication.
	 * Users must be able to register and login without a token!
	 */
	private final List<String> openPaths = List.of(
			"/auth/",
			"/oauth2/",
			"/login/oauth2/",
			"/actuator/"
	);

	public JwtAuthFilter(@Value("${jwt.secret}") String secret) {
		this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
	}

	@Override
	public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
		ServerHttpRequest request = exchange.getRequest();
		String path = request.getURI().getPath();

		// Step 1: Skip authentication for open paths
		if (isOpenPath(path)) {
			return chain.filter(exchange);
		}

		// Step 2: Check for Authorization header
		String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);

		if (authHeader == null || !authHeader.startsWith("Bearer ")) {
			// No token provided → 401 Unauthorized
			exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
			return exchange.getResponse().setComplete();
		}

		// Step 3: Extract and validate the token
		String token = authHeader.substring(7); // Remove "Bearer " prefix

		try {
			Claims claims = Jwts.parser()
					.verifyWith(key)
					.build()
					.parseSignedClaims(token)
					.getPayload();

			String role = claims.get("role", String.class);
			String subscriptionStatus = claims.get("subscriptionStatus", String.class);

			//If the user is trying to upload a movie, verify that they are an admin
			if(path.startsWith("/api/v1/movies") && request.getMethod().matches("POST")){
				if(!"ADMIN".equals(role)) {
					exchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
					return exchange.getResponse().setComplete();
				}
			}

			//Paywall Logic
			//If they are trying to stream a video, they must have subscriptionStatus as ACTIVE
			if (path.startsWith("/api/v1/stream")) {
				if (!"ACTIVE".equals(subscriptionStatus)) {
					exchange.getResponse().setStatusCode(HttpStatus.PAYMENT_REQUIRED);
					return exchange.getResponse().setComplete();
				}
			}

			// Step 4: Token is valid! Forward user info to backend services.
			// Backend services can read these headers to know who the user is
			// without needing to validate the JWT themselves.
			ServerHttpRequest modifiedRequest = request.mutate()
					.header("X-User-Email", claims.getSubject())
					.header("X-User-Role", role)
					.build();

			return chain.filter(exchange.mutate().request(modifiedRequest).build());

		} catch (JwtException | IllegalArgumentException e) {
			// Step 5: Token is invalid, expired, or tampered with
			exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
			return exchange.getResponse().setComplete();
		}
	}

	/**
	 * Check if the request path is public (doesn't need a token).
	 */
	private boolean isOpenPath(String path) {
		return openPaths.stream().anyMatch(path::startsWith);
	}

	/**
	 * Ordered.HIGHEST_PRECEDENCE + 1 means this filter runs very early,
	 * before other gateway filters. We want authentication to be the
	 * first thing that happens.
	 */
	@Override
	public int getOrder() {
		return Ordered.HIGHEST_PRECEDENCE + 1;
	}
}
