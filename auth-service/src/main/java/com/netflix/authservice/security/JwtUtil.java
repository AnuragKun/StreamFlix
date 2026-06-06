package com.netflix.authservice.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

/**
 * JWT Utility — Generates and validates JSON Web Tokens.
 *
 * HOW JWT WORKS (simplified):
 *
 * 1. GENERATE: When a user logs in, we create a token containing their
 *    email and role. We "sign" it using a secret key (HMAC-SHA256).
 *    This signature ensures nobody can tamper with the token.
 *
 * 2. VALIDATE: When a request comes in with a token, we verify the
 *    signature using the same secret key. If someone modified the token,
 *    the signature won't match and we reject it.
 *
 * 3. EXTRACT: We can read the claims (email, role) from the token
 *    without hitting the database, making authentication stateless and fast.
 *
 * TOKEN STRUCTURE (3 parts separated by dots):
 *   header.payload.signature
 *
 *   Header:    {"alg": "HS256", "typ": "JWT"}
 *   Payload:   {"sub": "rana@email.com", "role": "ADMIN", "exp": 1717718400}
 *   Signature: HMACSHA256(header + "." + payload, secretKey)
 */
@Component
public class JwtUtil {

	private final SecretKey key;
	private final long expirationMs;

	/**
	 * Constructor — Spring injects values from application.yaml.
	 *
	 * @Value reads from:
	 *   jwt.secret: the secret key string
	 *   jwt.expiration-ms: how long the token is valid (24 hours)
	 */
	public JwtUtil(
			@Value("${jwt.secret}") String secret,
			@Value("${jwt.expiration-ms}") long expirationMs) {
		// Convert the string secret to a cryptographic key
		this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
		this.expirationMs = expirationMs;
	}

	/**
	 * Generate a JWT for a user after successful authentication.
	 *
	 * @param email The user's email (stored as the "subject" claim)
	 * @param role  The user's role (USER or ADMIN)
	 * @return A signed JWT string like "eyJhbGciOi..."
	 */
	public String generateToken(String email, String role, String subscriptionStatus) {
		Date now = new Date();
		Date expiry = new Date(now.getTime() + expirationMs);

		return Jwts.builder()
				.subject(email)                  // Who this token belongs to
				.claim("role", role)       // Custom claim: their role
				.claim("subscriptionStatus", subscriptionStatus)
				.issuedAt(now)                    // When the token was created
				.expiration(expiry)               // When it expires
				.signWith(key)                    // Sign with our secret key
				.compact();                       // Build the final string
	}

	/**
	 * Extract the email (subject) from a JWT.
	 * Used by the API Gateway to identify who is making the request.
	 */
	public String extractEmail(String token) {
		return extractAllClaims(token).getSubject();
	}

	/**
	 * Extract the role from a JWT.
	 */
	public String extractRole(String token) {
		return extractAllClaims(token).get("role", String.class);
	}

	/**
	 * Validate a JWT — checks signature and expiration.
	 *
	 * @return true if the token is valid and not expired.
	 */
	public boolean validateToken(String token) {
		try {
			extractAllClaims(token);
			return true;
		} catch (JwtException | IllegalArgumentException e) {
			// Token is invalid, tampered with, or expired
			return false;
		}
	}

	/**
	 * Parse and verify the token, returning all claims.
	 * Throws JwtException if the token is invalid.
	 */
	private Claims extractAllClaims(String token) {
		return Jwts.parser()
				.verifyWith(key)
				.build()
				.parseSignedClaims(token)
				.getPayload();
	}
}
