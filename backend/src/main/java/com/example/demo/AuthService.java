package com.example.demo;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** 登录认证服务：签发 / 校验 / 注销访问令牌（内存会话，重启后端后需重新登录） */
@Service
public class AuthService {

    private record Session(String username, Instant expiresAt) {}

    private final AccountService accountService;
    private final Duration tokenTtl;
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Session> sessions = new ConcurrentHashMap<>();

    public AuthService(
            AccountService accountService,
            @Value("${app.auth.token-ttl-minutes:720}") long tokenTtlMinutes) {
        this.accountService = accountService;
        this.tokenTtl = Duration.ofMinutes(tokenTtlMinutes);
    }

    /** 校验账号密码并签发令牌 */
    public Map<String, Object> login(String username, String password) {
        String key = username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
        if (key.isEmpty() || password == null || password.isEmpty()) {
            throw ApiException.badRequest("请输入用户名和密码");
        }

        Account account = accountService.find(key).orElse(null);
        if (account == null || !accountService.passwordMatches(account, password)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "用户名或密码错误");
        }

        purgeExpired();
        String token = newToken();
        sessions.put(token, new Session(account.username(), Instant.now().plus(tokenTtl)));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("token", token);
        data.put("user", UserProfile.from(account));
        return data;
    }

    /** 根据令牌解析当前登录用户；令牌不存在或已过期返回空 */
    public Optional<UserProfile> authenticate(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        Session session = sessions.get(token);
        if (session == null) return Optional.empty();
        if (session.expiresAt().isBefore(Instant.now())) {
            sessions.remove(token);
            return Optional.empty();
        }
        return accountService.find(session.username()).map(UserProfile::from);
    }

    public void logout(String token) {
        if (token != null) {
            sessions.remove(token);
        }
    }

    private void purgeExpired() {
        Instant now = Instant.now();
        sessions.entrySet().removeIf(entry -> entry.getValue().expiresAt().isBefore(now));
    }

    private String newToken() {
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }
}
