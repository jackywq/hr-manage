package com.example.demo;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

/** 演示账号服务：从 classpath 种子数据加载账号并校验密码 */
@Service
public class AccountService {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private final Map<String, Account> accounts = new LinkedHashMap<>();

    public AccountService() {
        load();
    }

    private void load() {
        try (InputStream is = new ClassPathResource("data/accounts.json").getInputStream()) {
            List<Account> seed = MAPPER.readValue(is, new TypeReference<List<Account>>() {});
            for (Account account : seed) {
                if (account.username() == null || account.username().isBlank()) continue;
                accounts.put(normalize(account.username()), account);
            }
        } catch (IOException e) {
            throw new RuntimeException("无法加载演示账号数据", e);
        }
    }

    public Optional<Account> find(String username) {
        if (username == null || username.isBlank()) return Optional.empty();
        return Optional.ofNullable(accounts.get(normalize(username)));
    }

    public boolean passwordMatches(Account account, String rawPassword) {
        if (account == null || account.passwordHash() == null || rawPassword == null) return false;
        byte[] actual = sha256Hex(rawPassword).getBytes(StandardCharsets.UTF_8);
        byte[] expected = account.passwordHash().getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(actual, expected);
    }

    private String normalize(String username) {
        return username.trim().toLowerCase(Locale.ROOT);
    }

    private String sha256Hex(String raw) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("当前运行环境缺少 SHA-256 算法", e);
        }
    }
}
