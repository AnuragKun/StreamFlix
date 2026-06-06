package com.netflix.authservice.repository;

import com.netflix.authservice.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/**
 * Spring Data JPA repository for User entities.
 *
 * Spring automatically generates the SQL queries from the method names.
 * For example, findByEmail(String email) becomes:
 *   SELECT * FROM users WHERE email = ?
 *
 * Optional<User> means the result might be empty (user not found),
 * which prevents NullPointerException.
 */
public interface UserRepository extends JpaRepository<User, Long> {

	Optional<User> findByEmail(String email);

	boolean existsByEmail(String email);
}
