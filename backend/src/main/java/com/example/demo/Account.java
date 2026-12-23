package com.example.demo;

/** 演示账号：密码仅保存 SHA-256 摘要，明文见 README 与登录页演示账号提示 */
public record Account(
        String username,
        String passwordHash,
        String name,
        Role role,
        String avatar,
        String email,
        String department,
        String position) {
}
