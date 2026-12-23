package com.example.demo;

import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public record LoginRequest(String username, String password) {}

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    /** POST /api/auth/login — 账号密码登录，返回访问令牌与用户信息 */
    @PostMapping("/login")
    public ApiResponse<Map<String, Object>> login(@RequestBody(required = false) LoginRequest request) {
        if (request == null) {
            throw ApiException.badRequest("请求体不能为空");
        }
        return ApiResponse.ok(authService.login(request.username(), request.password()));
    }

    /** POST /api/auth/logout — 退出登录，注销当前令牌 */
    @PostMapping("/logout")
    public ApiResponse<Map<String, Object>> logout(HttpServletRequest request) {
        Object token = request.getAttribute(AuthInterceptor.TOKEN_ATTRIBUTE);
        authService.logout(token == null ? null : token.toString());
        return ApiResponse.ok(Map.of("loggedOut", true));
    }

    /** GET /api/auth/me — 获取当前登录用户 */
    @GetMapping("/me")
    public ApiResponse<UserProfile> me(HttpServletRequest request) {
        UserProfile user = (UserProfile) request.getAttribute(AuthInterceptor.USER_ATTRIBUTE);
        return ApiResponse.ok(user);
    }
}
