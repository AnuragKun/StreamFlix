package com.netflix.authservice.model;

/**
 * Enum to track HOW the user signed up.
 *
 * LOCAL  = They typed an email and password on our registration form.
 * GOOGLE = They clicked "Sign in with Google" and were authenticated by Google.
 *
 * This matters because:
 * - LOCAL users have a password stored in our database (hashed with BCrypt).
 * - GOOGLE users do NOT have a password; Google handles their authentication.
 *   If a Google user tries to use the /auth/login endpoint, we reject it.
 */
public enum AuthProvider {
	LOCAL,
	GOOGLE
}
