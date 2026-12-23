# syntax=docker/dockerfile:1

# ── 构建阶段：使用 Gradle Wrapper 打出可执行 JAR ──────────────────
FROM eclipse-temurin:17-jdk AS build
WORKDIR /app

COPY gradlew settings.gradle build.gradle ./
COPY gradle ./gradle
RUN chmod +x gradlew

COPY src ./src
RUN ./gradlew bootJar --no-daemon

# ── 运行阶段 ─────────────────────────────────────────────────────
FROM eclipse-temurin:17-jre
WORKDIR /app

# 可执行 JAR（内含种子数据与演示账号）
COPY --from=build /app/build/libs/demo-0.0.1-SNAPSHOT.jar app.jar
# 早期静态演示页（application.properties 中 static-locations 指向 ./public/）
COPY public ./public

# 云平台会注入 PORT 环境变量，application.properties 中以 ${PORT:8099} 读取
EXPOSE 8099

ENV JAVA_OPTS="-Xms128m -Xmx384m"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
