package com.netflix.authservice.model;

/**
 * User roles for authorization.
 *
 * USER  = Can browse movies and stream videos.
 * ADMIN = Can also add movies, upload videos, and manage content.
 *
 * These roles are embedded inside the JWT token, so the API Gateway
 * can check permissions without calling the auth-service again.
 */
public enum Role {
	USER,
	ADMIN
}
