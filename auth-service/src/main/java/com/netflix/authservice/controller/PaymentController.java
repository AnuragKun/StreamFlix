package com.netflix.authservice.controller;

import com.netflix.authservice.model.User;
import com.netflix.authservice.repository.UserRepository;
import com.netflix.authservice.security.JwtUtil;
import com.netflix.authservice.service.PaymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/payments")
@RequiredArgsConstructor
public class PaymentController {
    private final JwtUtil jwtUtil;
    private final PaymentService paymentService;
    private final UserRepository userRepository;

    @PostMapping("/create-order")
    public ResponseEntity<?> createOrder(@RequestHeader("Authorization") String authHeader) {
        try {
            // Identify the user
            String token = authHeader.substring(7);
            String email = jwtUtil.extractEmail(token);
            User user = userRepository.findByEmail(email)
                    .orElseThrow(() -> new RuntimeException("User not found"));

            //Call the service layer to do the heavy lifting
            Map<String,Object> orderDetails = paymentService.createOrder(user);

            //Return the response
            return ResponseEntity.ok(orderDetails);

        } catch (Exception e) {
            return  ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }


    @PostMapping("/verify")
    public ResponseEntity<?> verifyPayment(
            @RequestHeader("Authorization") String authHeader,
            @RequestBody Map<String,Object> payload) {
        try {
            String token = authHeader.substring(7);
            String email = jwtUtil.extractEmail(token);
            User user = userRepository.findByEmail(email)
                    .orElseThrow(() -> new RuntimeException("User not found"));

            String newToken = paymentService.verifyPaymentAndUpdateUser(payload, user);
            return ResponseEntity.ok(Map.of(
                    "status","success",
                    "token", newToken));

        } catch (Exception e) {
            return ResponseEntity.status(400).body(Map.of("error", e.getMessage()));
        }
    }
}
