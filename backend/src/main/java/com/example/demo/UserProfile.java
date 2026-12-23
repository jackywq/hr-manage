package com.example.demo;

/** 登录用户信息（对外返回，不包含密码摘要） */
public record UserProfile(
        String username,
        String name,
        String role,
        String roleName,
        String roleEn,
        String roleDesc,
        String avatar,
        String email,
        String department,
        String position) {

    public static UserProfile from(Account account) {
        return new UserProfile(
                account.username(),
                account.name(),
                account.role().name(),
                account.role().displayName(),
                account.role().englishName(),
                account.role().description(),
                account.avatar(),
                account.email(),
                account.department(),
                account.position());
    }
}
