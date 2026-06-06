package com.netflix.authservice.service;

import com.netflix.authservice.dto.AuthResponse;
import com.netflix.authservice.dto.LoginRequest;
import com.netflix.authservice.dto.RegisterRequest;
import com.netflix.authservice.model.AuthProvider;
import com.netflix.authservice.model.Role;
import com.netflix.authservice.model.User;
import com.netflix.authservice.repository.UserRepository;
import com.netflix.authservice.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * AuthService — Business logic for registration and login.
 *
 * REGISTRATION FLOW:
 * 1. Check if email already exists → throw error if yes.
 * 2. Hash the password with BCrypt (never store plain text!).
 * 3. Save the user to the database.
 * 4. Generate a JWT and return it.
 *
 * LOGIN FLOW:
 * 1. Find user by email → throw error if not found.
 * 2. Check if user signed up with Google → they can't use password login.
 * 3. Compare the provided password with the stored BCrypt hash.
 * 4. If match → generate JWT and return it.
 *
 * WHY WE HASH PASSWORDS:
 * If someone hacks your database, they see:
 *   "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZ..." instead of "password123"
 * BCrypt is a one-way function — you can't reverse it back to the original.
 * To verify a login, we hash the input and compare the hashes.
 */
@Service
@RequiredArgsConstructor
public class AuthService {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final JwtUtil jwtUtil;

	/**
	 * Register a new user with email and password.
	 */
	public AuthResponse register(RegisterRequest request) {
		// Check for duplicate email
		if (userRepository.existsByEmail(request.getEmail())) {
			throw new RuntimeException("Email already registered");
		}

		// Build the user entity
		User user = User.builder()
				.name(request.getName())
				.email(request.getEmail())
				.password(passwordEncoder.encode(request.getPassword())) // Hash!
				.role(Role.USER)             // New users are always USER
				.provider(AuthProvider.LOCAL) // They signed up with email
				.build();

		userRepository.save(user);

		// Generate JWT and return
		String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name(),user.getSubscriptionStatus().name());

		return AuthResponse.builder()
				.token(token)
				.name(user.getName())
				.email(user.getEmail())
				.role(user.getRole().name())
				.build();
	}

	/**
	 * Login an existing user with email and password.
	 */
	public AuthResponse login(LoginRequest request) {
		// Find user by email
		User user = userRepository.findByEmail(request.getEmail())
				.orElseThrow(() -> new RuntimeException("Invalid email or password"));

		// Block Google users from using password login
		if (user.getProvider() == AuthProvider.GOOGLE) {
			throw new RuntimeException("This account uses Google Sign-In. Please login with Google.");
		}

		// Verify password — compare input hash with stored hash
		if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
			throw new RuntimeException("Invalid email or password");
		}

		// Generate JWT and return
		String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name(),user.getSubscriptionStatus().name());

		return AuthResponse.builder()
				.token(token)
				.name(user.getName())
				.email(user.getEmail())
				.role(user.getRole().name())
				.build();
	}
}
