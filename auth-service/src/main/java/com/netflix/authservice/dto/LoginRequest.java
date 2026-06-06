package com.netflix.authservice.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * DTO for user login.
 * The user sends their email + password, and we return a JWT.
 */
@Data
public class LoginRequest {

	@NotBlank(message = "Email is required")
	@Email(message = "Must be a valid email address")
	private String email;

	@NotBlank(message = "Password is required")
	private String password;
}
