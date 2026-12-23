package com.example.demo;

/** 新增 / 编辑员工的请求体 */
public record EmployeeRequest(
        String name,
        String department,
        String position,
        Integer age,
        String email,
        String hireDate,
        String phone,
        String status,
        String leaveDate) {
}
