package com.netflix.authservice.service;

import com.netflix.authservice.model.SubscriptionStatus;
import com.netflix.authservice.model.User;
import com.netflix.authservice.repository.UserRepository;
import com.netflix.authservice.security.JwtUtil;
import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import lombok.RequiredArgsConstructor;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Map;

import static com.razorpay.Utils.verifyPaymentSignature;

@Service
@RequiredArgsConstructor
public class PaymentService {

    @Value("${razorpay.key-id}")
    private String razorpayKeyId;

    @Value("${razorpay.key-secret}")
    private String razorpayKeySecret;

    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;


    public Map<String, Object> createOrder(User user) throws Exception {
        //Intialize the RazorPayClient
        RazorpayClient razorpayClient = new RazorpayClient(razorpayKeyId, razorpayKeySecret);

        //Create the order request for Rupees 9
        JSONObject orderRequest = new JSONObject();
        orderRequest.put("amount",900);
        orderRequest.put("currency","INR");
        orderRequest.put("receipt", "txn_" + System.currentTimeMillis());

        Order order = razorpayClient.orders.create(orderRequest);

        //Return the data needed by the frontend
        return Map.of(
                "orderId", order.get("id"),
                "keyId", razorpayKeyId,
                "amount", 99900,
                "currency", "INR",
                "userEmail", user.getEmail(),
                "userName", user.getName()
        );



    }

    public String verifyPaymentAndUpdateUser(Map<String, Object> payload, User user) throws Exception {

        String orderId = payload.get("razorpay_order_id").toString();
        String paymentId = payload.get("razorpay_payment_id").toString();
        String signature = payload.get("razorpay_signature").toString();

        JSONObject options = new JSONObject();
        options.put("razorpay_order_id", orderId);
        options.put("razorpay_payment_id", paymentId);
        options.put("razorpay_signature", signature);

        // Verify the cryptographic signature using Razorpay's utility
        boolean isValid = verifyPaymentSignature(options, razorpayKeySecret);

        if (!isValid) {
            throw new RuntimeException("Payment verification failed! Invalid signature.");
        }

        // Update the user's status to ACTIVE for 30 days
        user.setSubscriptionStatus(SubscriptionStatus.ACTIVE);
        user.setSubscriptionEndDate(LocalDateTime.now().plusDays(30));
        userRepository.save(user);

        // Generate a new JWT token so the frontend knows they are now ACTIVE
        return jwtUtil.generateToken(user.getEmail(), user.getRole().name(), user.getSubscriptionStatus().name());
    }
}
