package com.netflix.authservice.security;

import com.netflix.authservice.model.AuthProvider;
import com.netflix.authservice.model.Role;
import com.netflix.authservice.model.User;
import com.netflix.authservice.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * OAuth2 Login Success Handler.
 *
 * THIS IS THE BRIDGE between Google OAuth and our JWT system.
 *
 * FLOW:
 * 1. User clicks "Sign in with Google" on the frontend.
 * 2. Frontend redirects to: /oauth2/authorization/google
 * 3. Spring Security redirects user to Google's login page.
 * 4. User signs in with their Google account.
 * 5. Google redirects back to our server with an authorization code.
 * 6. Spring Security exchanges the code for user info (name, email).
 * 7. THIS HANDLER RUNS:
 *    a. Extract name and email from Google's response.
 *    b. Check if this email already exists in our database.
 *    c. If not, create a new User with provider=GOOGLE (no password!).
 *    d. Generate our own JWT for this user.
 *    e. Redirect back to the frontend with the JWT in the URL.
 *
 * After this, the frontend stores the JWT in localStorage and uses it
 * exactly the same as if the user had done a regular email/password login.
 */
@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

	private final UserRepository userRepository;
	private final JwtUtil jwtUtil;

	@Override
	public void onAuthenticationSuccess(
			HttpServletRequest request,
			HttpServletResponse response,
			Authentication authentication) throws IOException {

		// Extract user info from Google's OAuth2 response
		OAuth2User oAuth2User = (OAuth2User) authentication.getPrincipal();
		String email = oAuth2User.getAttribute("email");
		String name = oAuth2User.getAttribute("name");

		// Find or create the user in our database
		User user = userRepository.findByEmail(email)
				.orElseGet(() -> {
					// First time this Google user is logging in — create their account
					User newUser = User.builder()
							.email(email)
							.name(name)
							.password(null)          // Google users don't have a password
							.role(Role.USER)
							.provider(AuthProvider.GOOGLE)
							.build();
					return userRepository.save(newUser);
				});

		// Generate our JWT (same format as email/password login)
		String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name(),user.getSubscriptionStatus().name());

		// Redirect to the frontend with the token in the URL.
		// The frontend's LoginPage will extract this token and store it.
		String redirectUrl = "http://localhost:5173/oauth2/callback?token=" + token
				+ "&name=" + user.getName()
				+ "&email=" + user.getEmail()
				+ "&role=" + user.getRole().name();

		getRedirectStrategy().sendRedirect(request, response, redirectUrl);
	}
}
