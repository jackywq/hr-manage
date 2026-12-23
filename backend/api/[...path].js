'use strict';

/**
 * Vercel 动态 API 路由：/api/*
 * 把请求交给 lib/hr-api.js 中的统一处理器（登录、员工、部门、统计等完整 HR 接口）。
 */
const { handleRequest } = require('../lib/hr-api');

module.exports = handleRequest;
