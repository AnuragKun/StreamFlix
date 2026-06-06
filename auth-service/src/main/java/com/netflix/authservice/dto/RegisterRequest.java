package com.netflix.authservice.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * DTO for user registration.
 *
 * Validation annotations ensure the frontend can't send garbage data:
 * - @NotBlank: field must not be null or empty string.
 * - @Email: must be a valid email format.
 * - @Size(min = 6): password must be at least 6 characters.
 *
 * These are checked automatically by Spring when you add @Valid
 * to the controller parameter.
 */
@Data
public class RegisterRequest {

	@NotBlank(message = "Name is required")
	private String name;

	@NotBlank(message = "Email is required")
	@Email(message = "Must be a valid email address")
	private String email;

	@NotBlank(message = "Password is required")
	@Size(min = 6, message = "Password must be at least 6 characters")
	private String password;
}
