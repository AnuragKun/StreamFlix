package com.netflix.authservice.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * User entity — stored in the auth_db database.
 *
 * FIELDS:
 * - email:    Used as the username for login. Must be unique.
 * - password: BCrypt-hashed password. NULL for Google OAuth users.
 * - name:     Display name (e.g., "Rana").
 * - role:     USER or ADMIN. Controls what the user can do.
 * - provider: LOCAL or GOOGLE. Tracks how they signed up.
 *
 * JPA ANNOTATIONS:
 * - @Entity tells Spring this class maps to a database table.
 * - @Table(name = "users") sets the table name explicitly.
 * - @Id + @GeneratedValue makes the id auto-increment.
 * - @Column(unique = true) prevents duplicate emails.
 * - @Enumerated(EnumType.STRING) stores enums as readable strings
 *   ("USER", "ADMIN") instead of numbers (0, 1) in the database.
 */
@Entity
@Table(name = "users")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, unique = true)
	private String email;

	// Nullable because Google OAuth users don't have a password
	private String password;

	@Column(nullable = false)
	private String name;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private Role role;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private AuthProvider provider;

	private String stripeCustomerId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	@Builder.Default
	private SubscriptionStatus subscriptionStatus = SubscriptionStatus.INACTIVE;

	private LocalDateTime subscriptionEndDate;
}
