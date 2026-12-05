FROM maven:3-eclipse-temurin-25 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B package -DskipTests

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app
RUN addgroup -S sms && adduser -S sms -G sms
USER sms
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080 8081
ENTRYPOINT ["java", "-XX:+UseZGC", "-jar", "app.jar"]
