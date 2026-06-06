# 🎬 StreamFlix: Cloud-Native Video Streaming Platform

![React](https://img.shields.io/badge/Frontend-React-blue?logo=react)
![Spring Boot](https://img.shields.io/badge/Backend-Spring_Boot-brightgreen?logo=spring)
![Kafka](https://img.shields.io/badge/Event_Bus-Kafka-black?logo=apachekafka)
![FFmpeg](https://img.shields.io/badge/Encoding-FFmpeg-blueviolet?logo=ffmpeg)
![Redis](https://img.shields.io/badge/Cache-Redis-red?logo=redis)
![MySQL](https://img.shields.io/badge/Database-MySQL-orange?logo=mysql)
![AWS S3](https://img.shields.io/badge/Storage-AWS_S3-yellow?logo=amazons3)
![Razorpay](https://img.shields.io/badge/Payments-Razorpay-blue?logo=razorpay)
![Docker](https://img.shields.io/badge/Deployment-Docker-blue?logo=docker)

StreamFlix is a scalable, Netflix-clone video streaming platform built with a **Distributed Microservices Architecture**. It features asynchronous event-driven video encoding, adaptive bitrate streaming (HLS), stateless JWT authentication, OAuth2 Google SSO, and a fully functional Razorpay subscription paywall.

---

## ✨ Key Features

*   **Adaptive Bitrate Streaming (HLS):** Videos are transcoded using FFmpeg into multiple resolutions (1080p, 720p, 480p, 360p) and streamed dynamically via `hls.js` based on the user's internet bandwidth.
*   **Event-Driven Video Processing:** Heavy video encoding is completely decoupled from the main APIs. Uploads trigger asynchronous Apache Kafka events that are consumed by dedicated encoding workers.
*   **Stateless Security & OAuth2:** Uses an API Gateway to enforce stateless JWT authentication. Supports standard Email/Password registration as well as Google Single Sign-On (OAuth2).
*   **Monetization & Paywalls:** Integrated with the Razorpay API to provide a seamless checkout experience. Videos are hidden behind a premium paywall until a cryptographic webhook validates the payment.
*   **Role-Based Access Control (RBAC):** Distinct `ADMIN` and `USER` roles enforce authorization at the API Gateway level to protect administrative routes (e.g., uploading new movies).
*   **Cloud Storage & Caching:** Raw and encoded `.ts` video chunks are stored securely in AWS S3 using pre-signed URLs. Redis is used to cache short-lived URLs to minimize latency and AWS API calls.
*   **Containerized Environment:** The entire distributed stack (5 Java Microservices, 1 API Gateway, React Frontend, MySQL, Redis, Kafka, Zookeeper) is fully dockerized and orchestrable via Docker Compose.

---

## 🏗️ High-Level Architecture

```mermaid
graph TD
    User([User / Web Browser]) -->|HTTPS| Frontend[Nginx / React SPA]
    Frontend -->|REST API Calls| Gateway[Spring Cloud API Gateway]
    
    %% API Gateway Routes
    Gateway -->|/auth/**| AuthService[Auth Service]
    Gateway -->|/api/v1/movies| ContentService[Content Service]
    Gateway -->|/api/v1/videos| VideoService[Video Service]
    Gateway -->|/api/v1/stream| StreamingService[Streaming Service]
    
    %% Core Services
    VideoService -->|Uploads Raw MP4| S3[(AWS S3)]
    VideoService -->|Publishes 'Uploaded' Event| Kafka((Apache Kafka))
    
    Kafka -->|Consumes Event| EncodingService[Encoding Service]
    EncodingService -->|Downloads Raw| S3
    EncodingService -->|FFmpeg HLS Transcoding| EncodingService
    EncodingService -->|Uploads .m3u8 & .ts| S3
    EncodingService -->|Publishes 'Ready' Event| Kafka
    
    Kafka -->|Updates Video Status| ContentService
    ContentService <--> MySQL[(MySQL Database)]
    
    %% Security & Streaming
    AuthService <--> MySQL
    AuthService <-->|OAuth2| Google[Google OAuth Provider]
    AuthService <-->|Webhooks & Orders| Razorpay[Razorpay API]
    
    StreamingService <--> Redis[(Redis Cache)]
    StreamingService -->|Fetches Presigned URLs| S3
```

---

## 🗄️ Microservices Breakdown

| Service | Port | Responsibility |
|---------|------|----------------|
| **API Gateway** | `8080` | The single entry point for all frontend traffic. Handles CORS, route forwarding, and globally intercepts requests to enforce stateless JWT validation. |
| **Auth Service** | `8085` | Handles user registration, Google OAuth2 SSO, JWT generation, and communicates with Razorpay to verify payment signatures and update subscriptions. |
| **Content Service** | `8081` | Manages the primary catalog database (MySQL), serving movie metadata, search functionality, and updating statuses via Kafka. |
| **Video Service** | `8082` | Secures direct-to-cloud AWS S3 uploads and acts as the Kafka producer for new encoding jobs. |
| **Encoding Service** | `8083` | A headless worker node that consumes Kafka events, spawns local FFmpeg processes to slice/transcode video, and syncs chunks back to S3. |
| **Streaming Service** | `8084` | A secure streaming proxy. Generates temporary AWS S3 presigned URLs for video segments and caches them in Redis for highly concurrent reads. |

---

## 🛠️ Tech Stack

### Frontend
*   **Framework:** React (Vite)
*   **Video Playback:** HTML5 Video + `hls.js`
*   **Styling:** Custom CSS (Modern Netflix-inspired UI)
*   **Routing:** React Router v6

### Backend
*   **Framework:** Java 21, Spring Boot 3.x
*   **Security:** Spring Security, OAuth2 Client, JWT (io.jsonwebtoken)
*   **Cloud SDK:** AWS Java SDK (S3)
*   **Payments:** Razorpay Java SDK

### Infrastructure & DevOps
*   **Message Broker:** Apache Kafka & Confluent Zookeeper
*   **Database:** MySQL 8.0
*   **Cache:** Redis
*   **Video Processing:** FFmpeg
*   **Deployment:** Docker, Docker Compose, Nginx

---

## 🚀 How to Run Locally

### Prerequisites
1.  **Docker Desktop** installed and running.
2.  An **AWS S3 Bucket** with a generated Access Key and Secret Key.
3.  A **Google Cloud Console** OAuth2 Client ID & Secret.
4.  A **Razorpay** Test Key ID & Secret.

### 1. Configure Environment Variables
Rename the `.env.example` file to `.env` (or create a new `.env` in the root directory) and fill in your keys:
```bash
# AWS
AWS_ACCESS_KEY=your_aws_key
AWS_SECRET_KEY=your_aws_secret
AWS_REGION=us-east-1
AWS_BUCKET_NAME=your_bucket_name

# Security
JWT_SECRET=a_very_long_secure_random_string_for_hs256

# Google OAuth2
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Razorpay
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

### 2. Build the Java Microservices
Compile all Spring Boot services into `.jar` files using Maven:
```bash
./mvnw -f ./api-gateway/pom.xml clean package -DskipTests
./mvnw -f ./auth-service/pom.xml clean package -DskipTests
./mvnw -f ./content-service/pom.xml clean package -DskipTests
./mvnw -f ./video-service/pom.xml clean package -DskipTests
./mvnw -f ./encoding-service/pom.xml clean package -DskipTests
./mvnw -f ./streaming-service/pom.xml clean package -DskipTests
```

### 3. Launch the Stack
Start the entire platform (Infrastructure + Services + Frontend) using Docker Compose:
```bash
docker-compose up --build -d
```

### 4. Open the App
Navigate to **http://localhost:5173** in your browser. 

*(Note: To test the Admin features like adding a movie, you can manually promote your newly registered user account to `ADMIN` by updating the `role` column in the `users` table of the `auth_db` MySQL database).*
