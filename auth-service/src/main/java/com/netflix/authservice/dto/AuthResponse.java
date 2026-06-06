package com.netflix.authservice.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;

/**
 * DTO for authentication responses.
 *
 * After successful login (either email/password or Google),
 * we return this object containing:
 * - token: The JWT string the frontend will store and send with every request.
 * - name:  The user's display name (for the UI to say "Welcome, Rana!").
 * - email: The user's email.
 * - role:  USER or ADMIN.
 */
@Data
@Builder
@AllArgsConstructor
public class AuthResponse {
	private String token;
	private String name;
	private String email;
	private String role;
}
