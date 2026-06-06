package com.netflix.authservice.controller;

import com.netflix.authservice.dto.AuthResponse;
import com.netflix.authservice.dto.LoginRequest;
import com.netflix.authservice.dto.RegisterRequest;
import com.netflix.authservice.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * AuthController — REST endpoints for authentication.
 *
 * ENDPOINTS:
 *   POST /auth/register  → Create a new account with email/password.
 *   POST /auth/login     → Login and receive a JWT.
 *
 * The @Valid annotation on the request body triggers the validation
 * annotations we defined in RegisterRequest and LoginRequest
 * (like @NotBlank, @Email, @Size).
 *
 * If validation fails, Spring automatically returns a 400 Bad Request
 * with details about which field failed.
 */
@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

	private final AuthService authService;

	@PostMapping("/register")
	public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
		return ResponseEntity.ok(authService.register(request));
	}

	@PostMapping("/login")
	public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
		return ResponseEntity.ok(authService.login(request));
	}
}
