FROM eclipse-temurin:21-jdk-alpine

WORKDIR /app

# We use a wildcard to copy the jar file so we don't need to know the exact version number
COPY target/*.jar app.jar

EXPOSE 8081

# Command to run the application
ENTRYPOINT ["java", "-jar", "app.jar"]
