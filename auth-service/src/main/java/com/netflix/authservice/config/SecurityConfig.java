package com.netflix.authservice.config;

import com.netflix.authservice.security.OAuth2SuccessHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Spring Security configuration for the Auth Service.
 *
 * KEY DECISIONS:
 *
 * 1. STATELESS SESSIONS: We disable sessions because we use JWT.
 *    The server doesn't remember who you are between requests.
 *    Each request must carry a valid JWT to prove identity.
 *
 * 2. CSRF DISABLED: CSRF protection is for session-based apps.
 *    Since we're stateless (JWT), CSRF is not needed.
 *
 * 3. PUBLIC ENDPOINTS: /auth/** (login, register) and /actuator/**
 *    are open to everyone — you can't require a token to log in!
 *
 * 4. OAUTH2 LOGIN: Configured with our custom success handler
 *    that converts Google's response into our JWT.
 *
 * 5. BCRYPT PASSWORD ENCODER: Industry standard for hashing passwords.
 *    It automatically adds a random "salt" to each password, so even
 *    two users with the same password get different hashes.
 */
@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

	private final OAuth2SuccessHandler oAuth2SuccessHandler;

	@Bean
	public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
		http
			// Disable CSRF (not needed for stateless JWT APIs)
			.csrf(csrf -> csrf.disable())

			// Enable CORS
			.cors(cors -> cors.configurationSource(corsConfigurationSource()))

			// Sessions: allow when needed (OAuth2 requires a temporary session
			// to store the authorization request during the Google redirect flow).
			// Regular API calls still use JWT — sessions are only created for OAuth2.
			.sessionManagement(session ->
				session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))

			// URL-based authorization rules
			.authorizeHttpRequests(auth -> auth
				.requestMatchers("/auth/**").permitAll()        // Login & register
				.requestMatchers("/actuator/**").permitAll()    // Health checks
				.requestMatchers("/oauth2/**").permitAll()      // OAuth2 flow
				.requestMatchers("/login/oauth2/**").permitAll() // OAuth2 callback
				.requestMatchers("/api/v1/payments/**").permitAll() // Payment Webhooks/Order
				.anyRequest().authenticated()
			)

			// Configure OAuth2 login (Google Sign-In)
			.oauth2Login(oauth2 -> oauth2
				.successHandler(oAuth2SuccessHandler)
			);

		return http.build();
	}

	/**
	 * BCrypt password encoder bean.
	 * Used by AuthService to hash passwords during registration
	 * and verify them during login.
	 */
	@Bean
	public PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}

	/**
	 * CORS configuration — allows the frontend to call auth endpoints.
	 */
	@Bean
	public CorsConfigurationSource corsConfigurationSource() {
		CorsConfiguration configuration = new CorsConfiguration();
		configuration.setAllowedOrigins(List.of(
				"http://localhost:5173",
				"http://localhost:3000"
		));
		configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
		configuration.setAllowedHeaders(List.of("*"));
		configuration.setAllowCredentials(true);

		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/**", configuration);
		return source;
	}
}
