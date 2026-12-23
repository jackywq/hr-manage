package com.example.demo;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/** 接口鉴权拦截器：校验访问令牌，并按角色限制写操作 */
@Component
public class AuthInterceptor implements HandlerInterceptor {

    public static final String USER_ATTRIBUTE = "currentUser";
    public static final String TOKEN_ATTRIBUTE = "currentToken";

    private static final String BEARER_PREFIX = "Bearer ";

    private final AuthService authService;

    public AuthInterceptor(AuthService authService) {
        this.authService = authService;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (HttpMethod.OPTIONS.matches(request.getMethod())) {
            return true;
        }

        String token = resolveToken(request);
        UserProfile user = authService.authenticate(token)
                .orElseThrow(() -> ApiException.unauthorized("未登录或登录已过期，请重新登录"));

        if (!isAllowed(Role.valueOf(user.role()), request.getMethod(), request.getRequestURI())) {
            throw ApiException.forbidden("当前角色（" + user.roleName() + "）无权执行此操作");
        }

        request.setAttribute(USER_ATTRIBUTE, user);
        request.setAttribute(TOKEN_ATTRIBUTE, token);
        return true;
    }

    private String resolveToken(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            return null;
        }
        return header.substring(BEARER_PREFIX.length()).trim();
    }

    /**
     * 权限矩阵：
     * - 所有角色：查询类请求（GET / HEAD / OPTIONS）与退出登录
     * - HR_ADMIN：全部操作
     * - DEPT_MANAGER：仅可编辑员工档案（PUT）与办理离职/复职（PATCH）
     * - EMPLOYEE：只读
     */
    private boolean isAllowed(Role role, String method, String uri) {
        if (HttpMethod.GET.matches(method) || HttpMethod.HEAD.matches(method) || HttpMethod.OPTIONS.matches(method)) {
            return true;
        }
        if (uri.startsWith("/api/auth/")) {
            return true;
        }
        if (role == Role.HR_ADMIN) {
            return true;
        }
        if (role == Role.DEPT_MANAGER) {
            return uri.startsWith("/api/employees/")
                    && (HttpMethod.PUT.matches(method) || HttpMethod.PATCH.matches(method));
        }
        return false;
    }
}
