package com.example.demo;

/** 系统角色：决定账号可执行的操作范围 */
public enum Role {

    HR_ADMIN("人事管理员", "People Ops", "员工档案、组织架构与数据导出全部权限"),
    DEPT_MANAGER("部门经理", "Dept Manager", "可查看全部数据，可编辑员工档案与办理离职/复职"),
    EMPLOYEE("普通员工", "Staff", "仅可查看工作台、员工、部门与数据洞察");

    private final String displayName;
    private final String englishName;
    private final String description;

    Role(String displayName, String englishName, String description) {
        this.displayName = displayName;
        this.englishName = englishName;
        this.description = description;
    }

    public String displayName() {
        return displayName;
    }

    public String englishName() {
        return englishName;
    }

    public String description() {
        return description;
    }
}
