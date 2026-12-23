package com.example.demo;

public record Employee(
        int id,
        String name,
        String department,
        String position,
        int age,
        String email,
        String hireDate,
        String phone,
        String status,
        String leaveDate) {

    public static final String STATUS_ACTIVE = "在职";
    public static final String STATUS_RESIGNED = "离职";

    public Employee {
        phone = phone == null ? "" : phone.trim();
        status = (status == null || status.isBlank()) ? STATUS_ACTIVE : status.trim();
        leaveDate = leaveDate == null ? "" : leaveDate.trim();
    }
}
