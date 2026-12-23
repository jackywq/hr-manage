package com.example.demo;

/** 员工在职状态变更请求体 */
public record StatusChangeRequest(String status, String leaveDate) {
}
