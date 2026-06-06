FROM eclipse-temurin:21-jdk-alpine

# Install FFmpeg inside the Linux container
RUN apk update && \
    apk add --no-cache ffmpeg

WORKDIR /app

COPY target/*.jar app.jar

EXPOSE 8083

ENTRYPOINT ["java", "-jar", "app.jar"]
