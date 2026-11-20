# 给 Claude Code 的后端开发提示词（Soybean-backend · 部门管理 > 技能画像 · v3）

> **使用方式**
>
> 1. 把本压缩包中的 `api-contract.md`（v3）、`index.html`、`backend-analysis.md` 复制到 `Soybean-backend/docs/skill-profile/`（该目录已存在）。
> 2. 在 `/Users/ken.lin/WorkSpace/Git/GitHub/DEVLHK/Soybean-backend` 目录启动 Claude Code，把下方“---”之后的全部内容发给它。
> 3. 它会先输出“现状核对 + 开发计划”，**你确认之后**才会写代码；之后每个阶段结束都会停下来，等你验证。

---

你在 `Soybean-backend` 仓库中工作。它是 Soybean Admin（Vue3）前端的后端，技术栈为 **FastAPI 0.111 + Pydantic 2 + PyMySQL 原生 SQL（查询结果转成 pandas DataFrame）+ MySQL（oms 业务库）+ APScheduler**，路由由 `config/router/router.yaml` 驱动动态注册。

任务：开发 **“部门管理 > 技能画像”** 模块的数据库和接口。员工、部门、技能、员工技能、参数**全部使用本模块新建的表**（前缀 `dept_skill_`），**不使用**禅道账号、`zt_user`、`pms_team_member`/`pms_team_list`/`pms_team_group_list` 作为人员或部门来源。需求和接口以 `docs/skill-profile/api-contract.md`（v3）为准；交互可参考 `docs/skill-profile/index.html`（原型，数据保存在 localStorage）；工程现状见 `docs/skill-profile/backend-analysis.md`。

## 0. 铁律

1. **先读后写**：完成第 1 节的阅读核对后，先输出“现状核对 + 开发计划”，**等我回复“确认”**再写任何代码或 SQL；每个阶段结束都停下汇报。
2. **完全沿用现有风格**，不引入新框架或新依赖（不使用 ORM、Alembic、全局中间件），不修改 `requirements.txt`。
3. **不改公共代码**：`app/run_oms_app.py`、`utils/*`、`app/service/system_manage/common.py`、`app/service/auth/main.py` 一律不动；确实需要改时，先说明原因并征得同意。
4. **敏感信息**：`config/database/**/*.cnf`、`config/fastapi/config.yaml`、`app/service/auth/main.py` 中的口令、密钥、主机等**不得打印、复制，也不得写进文档或提交信息**。冒烟脚本的账号密码一律从环境变量读取。
5. **不要直接连库执行 DDL/DML**：SQL 写成文件交给我执行；需要核对数据时，只给出只读 SELECT 语句让我去跑。
6. 新建的 `.py` 文件使用项目统一文件头（`#!/usr/bin/env python3`、`# -*- coding: utf-8 -*-`、`@Time/@Author : Ken.Lin/@Email : kenlin@hisunglobal.com/@File/@Project : Soybean-backend`），文件末尾写 `if __name__ == '__main__':\n    exit(0)`；注释和 docstring 用中文。

## 1. 第一步：阅读并核对（只读）

| 文件                                                                                                                                       | 要确认的点                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/run_oms_app.py`                                                                                                                       | router.yaml 的动态注册：GET 用 `Depends()` 把 input-model 当作 query，POST 用 body；服务函数签名为 `fn(data, request)`；包装函数以**服务函数名**定义在本模块全局作用域，所以新函数名不能和 `upload`、`download`、`upload_images`、`upload_file`、`download_file`、`logger`、`Response`、`scheduler`、`lifespan` 等已有全局名冲突；服务函数抛出的异常会被吞掉并返回 None |
| `config/router/router.yaml`                                                                                                                | `projectManage`、`scheduleManage` 段的写法                                                                                                                                                                                                                                                                                                                              |
| `app/api/model/auth/api_response_model.py`、`app/api/model/system_manage/page_model.py`                                                    | `ApiResponse{code,msg,data}`、`PageRecord{records,current,size,total}`                                                                                                                                                                                                                                                                                                  |
| `app/service/system_manage/common.py`                                                                                                      | `ok/err/page/fmt/rows/parse_json/SYSTEM_ERROR`                                                                                                                                                                                                                                                                                                                          |
| `app/service/project_manage/bug_comment.py` + `app/api/model/project_manage/*bug_comment*_model.py` + `dao/pms_failed_bug_comment_info.py` | **增删改查主模板**（`_system_error`、`_xxx_view`、count + limit 分页、从 token 取当前用户、Duplicate 判断）                                                                                                                                                                                                                                                             |
| `app/service/system_manage/menu.py` + `dao/sys_menu_info.py`                                                                               | **树形结构 + 删除前校验子节点的模板**（部门树参考它）                                                                                                                                                                                                                                                                                                                   |
| `app/service/system_manage/user.py`                                                                                                        | 唯一性校验（`_phone_email_duplicated`）、插入后按唯一键回查 id、批量删除时逐个校验存在性                                                                                                                                                                                                                                                                                |
| `app/service/project_manage/task_monitor.py`                                                                                               | `_cached` TTL 缓存、`get_filter_options` 的 `{label,value}` 结构                                                                                                                                                                                                                                                                                                        |
| `dao/sys_user_role_info.py`（`replace_user_roles`）                                                                                        | **事务写法**：在同一个 `self.conn` 上用 cursor 执行多条语句后 `commit`，出错时 `rollback`                                                                                                                                                                                                                                                                               |
| `app/service/schedule_manage/scheduler_job.py`                                                                                             | `_current_user(request)`；`download_scheduler_job_run_log` 在 GET 中直接返回文件                                                                                                                                                                                                                                                                                        |
| `utils/mysql_util.py`、`utils/database_connect_util.py`                                                                                    | `query()` 结果为空时返回 **None**；**SQL 出错时会 `exit(-1)`**（抛出 SystemExit，`except Exception` 捕获不到，所以 SQL 必须先在库里验证正确）；`execute_dml` 每次调用都自动 commit；没有连接池，每个 DAO 实例单独持有一个连接                                                                                                                                           |
| `app/service/route/main.py`、`app/service/auth/main.py`                                                                                    | 菜单树组装（`route_props.order`）；按钮下发（`_user_buttons`）；`_parse_access_token`、`_user_role_ids_and_codes`、`SUPER_ROLE_CODE`                                                                                                                                                                                                                                    |
| `asset/ddl/oms_schema.sql`                                                                                                                 | `sys_menu`、`sys_user`、`sys_role_menu` 的 DDL 风格（反引号、COMMENT、`utf8mb4_general_ci`、审计字段、**物理删除 + status 启停，没有逻辑删除字段**）                                                                                                                                                                                                                    |
| `asset/ai-docs/menu-example-seed.sql`、`sys-menu-buttons.sql`、`api-failed-bug-comment-spec.md`、`api-route-spec.md`                       | 种子 SQL 和规范文档的风格；component 约定：顶级目录用 `layout.base`，中间目录用 `NULL`，页面用 `view.<route_name>`                                                                                                                                                                                                                                                      |
| `DEPLOY.md`                                                                                                                                | 单实例约束；DDL 变更须登记到 §7                                                                                                                                                                                                                                                                                                                                         |

然后给我一组**只读 SQL**，在 oms 库执行：

```sql
SELECT id, parent_id, menu_type, menu_name, route_name, route_path, component, icon, route_props, buttons, status
  FROM sys_menu WHERE id > 76 OR route_name LIKE 'dept%' OR menu_name LIKE '%部门%' ORDER BY id;
SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE 'dept_skill%';
SELECT VERSION();
```

用途：确认 `route_name='dept'`（或 `dept_*`）是否已被占用（**如果已存在，必须先停下来问我**，不得覆盖、改名或往里挂菜单）；查看现有菜单的 icon/order 写法；确认 MySQL 版本（默认按 5.7 兼容写法）。

## 2. 关键设计决策

1. **全部自建表**，前缀 `dept_skill_`：部门 `dept_skill_department`（支持 parent_id 树）、员工 `dept_skill_employee`、技能类别 `dept_skill_category`、技能 `dept_skill`、员工技能 `dept_skill_employee_skill`、参数 `dept_skill_setting`。字符集为 `utf8mb4_general_ci`（与 `sys_*` 一致）。
2. **删除方式**：沿用项目惯例，**物理删除 + `status` 启停**（`sys_user`、`sys_menu` 都没有逻辑删除字段）。停用的员工不参与统计；停用的部门不出现在下拉中。
3. **部门删除拦截**：部门下有员工（不论状态）或有子部门时返回 E3005；修改上级部门时禁止形成环（E3006，参考 `menu.py` 的父子校验思路）。
4. **部门筛选包含下级部门**：`deptIds` / `deptId` 在 Python 中展开为“所选部门 + 全部后代”（部门数量少，整表读取后缓存 60 秒；部门增删改后清除缓存）。
5. **路由**：在 `router.yaml` 中新增顶级 service `deptManage`，target 为 `skill/<接口名>`，即 URL `/deptManage/skill/<接口名>`；查询用 GET，写操作用 POST。Python 包按项目惯例使用 snake_case：`app/service/dept_manage/`、`app/api/model/dept_manage/skill/`（对照 `projectManage` → `project_manage`）。
6. **鉴权**：所有接口都校验 Bearer token（失败返回 `err("9999", "token expired")`）；`create_by` / `update_by` 取 token 中的 `userName`。
7. **按钮级接口鉴权（需要我决定，默认开启）**：写接口额外校验当前用户是否有对应按钮码，没有则返回 `err("E3008", "无操作权限")`；R_SUPER 直接放行。如果我选择不开启，就只校验登录态。
8. **错误码 E3001–E3008**（见契约 §0）；系统异常仍返回 `err("-1", SYSTEM_ERROR)`。
9. **参数校验放在 service 层**（项目没有注册 `RequestValidationError` 处理器，Pydantic 校验失败会直接返回 422）。模型只声明类型、默认值和 `Optional`，状态字段用 `Literal["1","2"]`；范围、长度、存在性和重复性都在 service 中校验。
10. **事务**：删除员工、批量删除员工、删除技能、保存员工技能，都在 **DAO 专用方法**中使用同一连接手工 `commit/rollback`，写法与 `SysUserRoleDao.replace_user_roles` 保持一致。
11. **统计**：每个看板接口最多执行 1–2 条聚合 SQL（`employee_id IN (...)` 用占位符）；派生指标用 `skill_stats.py` 中的**纯函数**计算，便于单元测试。

## 3. 文件清单

**新建**

```
asset/ai-docs/db-schema-dept-skill.sql            # 建表（§4）
asset/ai-docs/dept-skill-menu-seed.sql            # 菜单 + 按钮 + R_SUPER 授权（§5）
asset/ai-docs/dept-skill-mock-seed.sql            # 示例数据（§12，非生产）
asset/ai-docs/api-dept-skill-spec.md              # 接口规范（风格同 api-failed-bug-comment-spec.md）

dao/dept_skill_department_info.py                 # DeptSkillDepartmentDao
dao/dept_skill_employee_info.py                   # DeptSkillEmployeeDao（含事务删除）
dao/dept_skill_category_info.py                   # DeptSkillCategoryDao
dao/dept_skill_info.py                            # DeptSkillDao（含事务删除）
dao/dept_skill_employee_skill_info.py             # DeptSkillEmployeeSkillDao（差异保存事务、聚合查询）
dao/dept_skill_setting_info.py                    # DeptSkillSettingDao

app/api/model/dept_manage/skill/
  get_skill_filter_options_model.py  get_all_skills_model.py
  get_department_tree_model.py  add_department_model.py  update_department_model.py  delete_department_model.py
  get_employee_list_model.py  get_employee_detail_model.py  add_employee_model.py  update_employee_model.py
  delete_employee_model.py  batch_delete_employee_model.py  save_employee_skills_model.py
  get_skill_category_list_model.py  add_skill_category_model.py  update_skill_category_model.py  delete_skill_category_model.py
  get_skill_list_model.py  add_skill_model.py  update_skill_model.py  delete_skill_model.py
  skill_dashboard_query_model.py     # 看板共用 Input（deptIds/positions）+ 各接口 Output
  get_skill_radar_model.py  get_top_skills_model.py   # 继承共用 Input
  skill_setting_model.py             # Output + UpdateInput

app/service/dept_manage/skill_common.py       # 鉴权、当前用户、错误码常量、缓存、部门树工具、员工集合、参数读取
app/service/dept_manage/skill_stats.py        # 纯函数统计
app/service/dept_manage/skill_department.py   # 部门
app/service/dept_manage/skill_employee.py     # 员工 + 员工技能 + 下拉
app/service/dept_manage/skill_library.py      # 类别 + 技能
app/service/dept_manage/skill_dashboard.py    # 看板 + 部门对比 + 导出
app/service/dept_manage/skill_setting.py      # 参数

tests/dept_skill/test_skill_stats.py          # unittest（不连库）
tests/dept_skill/smoke_dept_skill.py          # 冒烟脚本（requests）
```

（现有包目录都没有 `__init__.py`，依赖命名空间包导入，新目录保持一致；如果导入失败再补上，并说明原因。）

**修改**：`config/router/router.yaml`（末尾新增 `deptManage:` 段）；`DEPLOY.md` §7 增加一行。**不改** `asset/ddl/oms_schema.sql`（它是 dump 快照）。

## 4. 建表 DDL（`asset/ai-docs/db-schema-dept-skill.sql`，MySQL 5.7+，可重复执行）

```sql
-- 技能画像（部门管理 > 技能画像）建表脚本 · oms 库 · MySQL 5.7+
-- 全部为本模块自建表；物理删除 + status 启停（与 sys_* 一致）

CREATE TABLE IF NOT EXISTS `dept_skill_department` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '部门ID',
  `parent_id`   BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '上级部门ID，0=顶级',
  `dept_name`   VARCHAR(50)   NOT NULL COMMENT '部门名称（同一上级下唯一）',
  `sort`        INT           NOT NULL DEFAULT 0 COMMENT '排序（同级升序）',
  `status`      TINYINT       NOT NULL DEFAULT 1 COMMENT '状态 1:启用 2:停用',
  `remark`      VARCHAR(500)  NOT NULL DEFAULT '' COMMENT '备注',
  `create_by`   VARCHAR(30)   NOT NULL DEFAULT '' COMMENT '创建人（登录账号）',
  `create_time` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_by`   VARCHAR(30)   NOT NULL DEFAULT '' COMMENT '更新人（登录账号）',
  `update_time` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_parent_dept_name` (`parent_id`, `dept_name`),
  KEY `idx_parent_id` (`parent_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='技能画像-部门';

CREATE TABLE IF NOT EXISTS `dept_skill_employee` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '员工ID',
  `emp_no`      VARCHAR(30)   NOT NULL COMMENT '工号（唯一）',
  `emp_name`    VARCHAR(50)   NOT NULL COMMENT '姓名',
  `dept_id`     BIGINT UNSIGNED NOT NULL COMMENT '所属部门ID（dept_skill_department.id）',
  `position`    VARCHAR(50)   NOT NULL DEFAULT '' COMMENT '岗位',
  `hire_date`   DATE          NULL DEFAULT NULL COMMENT '入职日期',
  `email`       VARCHAR(100)  NOT NULL DEFAULT '' COMMENT '邮箱（可空）',
  `phone`       VARCHAR(20)   NOT NULL DEFAULT '' COMMENT '电话（可空）',
  `status`      TINYINT       NOT NULL DEFAULT 1 COMMENT '状态 1:在职 2:停用（停用不参与统计）',
  `remark`      VARCHAR(500)  NOT NULL DEFAULT '' COMMENT '备注',
  `create_by`   VARCHAR(30)   NOT NULL DEFAULT '',
  `create_time` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_by`   VARCHAR(30)   NOT NULL DEFAULT '',
  `update_time` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_emp_no` (`emp_no`),
  KEY `idx_dept_id` (`dept_id`),
  KEY `idx_position` (`position`),
  KEY `idx_status` (`status`),
  CONSTRAINT `fk_dept_skill_employee_dept` FOREIGN KEY (`dept_id`) REFERENCES `dept_skill_department` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='技能画像-员工';

CREATE TABLE IF NOT EXISTS `dept_skill_category` (
  `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '类别ID',
  `category_name` VARCHAR(50)   NOT NULL COMMENT '类别名称（唯一）',
  `sort`          INT           NOT NULL DEFAULT 0 COMMENT '排序（升序）',
  `status`        TINYINT       NOT NULL DEFAULT 1 COMMENT '状态 1:启用 2:停用',
  `create_by`     VARCHAR(30)   NOT NULL DEFAULT '',
  `create_time`   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_by`     VARCHAR(30)   NOT NULL DEFAULT '',
  `update_time`   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_category_name` (`category_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='技能画像-技能类别';

CREATE TABLE IF NOT EXISTS `dept_skill` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '技能ID',
  `category_id` BIGINT UNSIGNED NOT NULL COMMENT '类别ID',
  `skill_name`  VARCHAR(50)   NOT NULL COMMENT '技能名称（全局唯一）',
  `description` VARCHAR(500)  NOT NULL DEFAULT '' COMMENT '技能说明',
  `sort`        INT           NOT NULL DEFAULT 0 COMMENT '排序（类别内升序）',
  `status`      TINYINT       NOT NULL DEFAULT 1 COMMENT '状态 1:启用 2:停用',
  `create_by`   VARCHAR(30)   NOT NULL DEFAULT '',
  `create_time` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_by`   VARCHAR(30)   NOT NULL DEFAULT '',
  `update_time` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_skill_name` (`skill_name`),
  KEY `idx_category_id` (`category_id`),
  CONSTRAINT `fk_dept_skill_category` FOREIGN KEY (`category_id`) REFERENCES `dept_skill_category` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='技能画像-技能库';

CREATE TABLE IF NOT EXISTS `dept_skill_employee_skill` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录ID',
  `employee_id` BIGINT UNSIGNED NOT NULL COMMENT '员工ID',
  `skill_id`    BIGINT UNSIGNED NOT NULL COMMENT '技能ID',
  `level`       TINYINT       NOT NULL COMMENT '熟练度 1-5（应用层校验）',
  `certified`   TINYINT       NOT NULL DEFAULT 0 COMMENT '是否认证 1:是 0:否',
  `cert_name`   VARCHAR(100)  NOT NULL DEFAULT '' COMMENT '认证名称',
  `remark`      VARCHAR(500)  NOT NULL DEFAULT '' COMMENT '备注',
  `create_by`   VARCHAR(30)   NOT NULL DEFAULT '',
  `create_time` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_by`   VARCHAR(30)   NOT NULL DEFAULT '',
  `update_time` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_employee_skill` (`employee_id`, `skill_id`),
  KEY `idx_skill_id` (`skill_id`),
  CONSTRAINT `fk_emp_skill_employee` FOREIGN KEY (`employee_id`) REFERENCES `dept_skill_employee` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_emp_skill_skill`    FOREIGN KEY (`skill_id`)    REFERENCES `dept_skill` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='技能画像-员工技能评估';

CREATE TABLE IF NOT EXISTS `dept_skill_setting` (
  `id`                    TINYINT UNSIGNED NOT NULL COMMENT '固定为 1（单行配置）',
  `target_level`          DECIMAL(2,1) NOT NULL DEFAULT 4.0 COMMENT '目标等级',
  `expert_level`          TINYINT      NOT NULL DEFAULT 4 COMMENT '专家等级',
  `gap_alert_min_experts` INT          NOT NULL DEFAULT 3 COMMENT '专家人数少于此值时预警',
  `mastered_level`        TINYINT      NOT NULL DEFAULT 3 COMMENT '掌握等级',
  `update_by`             VARCHAR(30)  NOT NULL DEFAULT '',
  `update_time`           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='技能画像-参数配置';

INSERT IGNORE INTO `dept_skill_setting` (`id`) VALUES (1);
```

说明：外键的 CASCADE 只作兜底，业务删除仍在 DAO 事务中**显式删除子表**。部门的 `parent_id` 不建外键（0 表示顶级），层级合法性在应用层校验。`level` 的取值范围在应用层校验（MySQL 5.7 会忽略 CHECK 约束）。

## 5. 菜单种子（`asset/ai-docs/dept-skill-menu-seed.sql`）

**不要写死 id**（`sys_menu` 中 id 77–85 已被种子文件之外的菜单占用）。用 `route_name` 查父级，依靠 `uk_route_name` 实现 `INSERT IGNORE` 幂等。前提：第 1 步已确认 `dept` 未被占用；如果已被占用，先停下问我。

```sql
-- 部门管理 > 技能画像 菜单种子（可重复执行）
-- 前置：已执行 db-schema-dept-skill.sql；已确认 route_name 'dept' 未被其他菜单占用
-- 1) 一级目录：部门管理
INSERT IGNORE INTO `sys_menu` (`parent_id`,`menu_type`,`menu_name`,`route_name`,`route_path`,`component`,`icon`,`icon_type`,`route_props`,`buttons`,`status`,`create_by`)
VALUES (0,1,'部门管理','dept','/dept','layout.base','mdi:office-building-outline',1,'{"i18nKey":"route.dept","order":5}',NULL,1,'seed');
SET @dept_menu_id := (SELECT `id` FROM `sys_menu` WHERE `route_name`='dept');

-- 2) 二级目录：技能画像（中间目录 component=NULL）
INSERT IGNORE INTO `sys_menu` (`parent_id`,`menu_type`,`menu_name`,`route_name`,`route_path`,`component`,`icon`,`icon_type`,`route_props`,`buttons`,`status`,`create_by`)
VALUES (@dept_menu_id,1,'技能画像','dept_skill','/dept/skill',NULL,'mdi:account-star-outline',1,'{"i18nKey":"route.dept_skill","order":1}',NULL,1,'seed');
SET @skill_menu_id := (SELECT `id` FROM `sys_menu` WHERE `route_name`='dept_skill');

-- 3) 6 个页面（order=1 的看板作为默认子页）
INSERT IGNORE INTO `sys_menu` (`parent_id`,`menu_type`,`menu_name`,`route_name`,`route_path`,`component`,`icon`,`icon_type`,`route_props`,`buttons`,`status`,`create_by`) VALUES
(@skill_menu_id,2,'技能看板','dept_skill_dashboard','/dept/skill/dashboard','view.dept_skill_dashboard','mdi:view-dashboard-outline',1,'{"i18nKey":"route.dept_skill_dashboard","order":1,"keepAlive":true}',
 '[{"code":"B_SKILL_DASHBOARD::BTN_EXPORT","desc":"导出技能矩阵"}]',1,'seed'),
(@skill_menu_id,2,'人员技能维护','dept_skill_maintain','/dept/skill/maintain','view.dept_skill_maintain','mdi:account-edit-outline',1,'{"i18nKey":"route.dept_skill_maintain","order":2}',
 '[{"code":"B_SKILL_EMP::BTN_ADD","desc":"新增员工"},{"code":"B_SKILL_EMP::BTN_EDIT","desc":"编辑员工"},{"code":"B_SKILL_EMP::BTN_DELETE","desc":"删除员工"},{"code":"B_SKILL_EMP::BTN_SAVE_SKILL","desc":"保存技能"}]',1,'seed'),
(@skill_menu_id,2,'技能库管理','dept_skill_library','/dept/skill/library','view.dept_skill_library','mdi:book-open-variant',1,'{"i18nKey":"route.dept_skill_library","order":3}',
 '[{"code":"B_SKILL_LIB::BTN_CATEGORY_ADD","desc":"新增类别"},{"code":"B_SKILL_LIB::BTN_CATEGORY_EDIT","desc":"编辑类别"},{"code":"B_SKILL_LIB::BTN_CATEGORY_DELETE","desc":"删除类别"},{"code":"B_SKILL_LIB::BTN_SKILL_ADD","desc":"新增技能"},{"code":"B_SKILL_LIB::BTN_SKILL_EDIT","desc":"编辑技能"},{"code":"B_SKILL_LIB::BTN_SKILL_DELETE","desc":"删除技能"}]',1,'seed'),
(@skill_menu_id,2,'团队对比','dept_skill_compare','/dept/skill/compare','view.dept_skill_compare','mdi:chart-bar',1,'{"i18nKey":"route.dept_skill_compare","order":4}',NULL,1,'seed'),
(@skill_menu_id,2,'部门维护','dept_skill_department','/dept/skill/department','view.dept_skill_department','mdi:file-tree-outline',1,'{"i18nKey":"route.dept_skill_department","order":5}',
 '[{"code":"B_SKILL_DEPT::BTN_ADD","desc":"新增部门"},{"code":"B_SKILL_DEPT::BTN_EDIT","desc":"编辑部门"},{"code":"B_SKILL_DEPT::BTN_DELETE","desc":"删除部门"}]',1,'seed'),
(@skill_menu_id,2,'技能设置','dept_skill_setting','/dept/skill/setting','view.dept_skill_setting','mdi:tune-variant',1,'{"i18nKey":"route.dept_skill_setting","order":6}',
 '[{"code":"B_SKILL_SETTING::BTN_SAVE","desc":"保存参数"}]',1,'seed');

-- 4) R_SUPER 授权（含祖先链，幂等）
INSERT IGNORE INTO `sys_role_menu` (`role_id`,`menu_id`)
SELECT r.`id`, m.`id` FROM `sys_role` r
JOIN `sys_menu` m ON m.`route_name` IN ('dept','dept_skill','dept_skill_dashboard','dept_skill_maintain','dept_skill_library','dept_skill_compare','dept_skill_department','dept_skill_setting')
WHERE r.`role_code` = 'R_SUPER';

-- 执行后验证：
-- SELECT id,parent_id,menu_name,route_name,component FROM sys_menu WHERE route_name LIKE 'dept%' ORDER BY parent_id,id;  -- 应为 8 行
-- 用 R_SUPER 账号重新登录：侧边栏出现“部门管理 > 技能画像 > 6 个页面”；getUserInfo.buttons 中包含 B_SKILL_* 码
```

注意：“团队对比”页面标题保持不变，内容按部门对比；“部门维护”与一级菜单“部门管理”刻意使用不同名称。

## 6. 公共层 `app/service/dept_manage/skill_common.py`

常量：`E3001` 参数校验、`E3002` 不存在、`E3003` 重复、`E3004` 类别使用中、`E3005` 部门下有员工或子部门、`E3006` 部门层级非法、`E3007` 技能无效、`E3008` 无权限；`DEFAULT_SETTING = {"targetLevel": 4.0, "expertLevel": 4, "gapAlertMinExperts": 3, "masteredLevel": 3}`；`CACHE_TTL = 60`。

函数：

1. `_system_error()`：与 `bug_comment._system_error` 相同。
2. `skill_require_login(request)` → `(payload, None)` 或 `(None, err("9999", "token expired"))`。每个公开接口的第一行都要调用（参考 `route/main._bearer_payload`）。
3. `skill_require_button(payload, code)`（§2 第 7 条确认开启时使用）：调用 `app.service.auth.main` 中的 `_user_role_ids_and_codes` + `_user_buttons`（只导入，不修改原文件）；R_SUPER 直接放行；每个 userId 缓存 60 秒；无权限时返回 `err("E3008", "无操作权限")`。
4. `_cached(key, loader)` / `skill_cache_clear(*keys)`：照抄 `task_monitor._cached`，不要从 task_monitor 导入私有函数。
5. 部门树工具（基于缓存的全部部门行）：`skill_dept_rows()`、`skill_dept_descendants(dept_id) -> set[int]`（包含自身）、`skill_expand_dept_ids(dept_ids) -> set[int]|None`、`skill_dept_path(dept_id) -> "研发部/后端组"`、`skill_build_dept_tree(rows, keep_ids=None)`（按 sort、id 排序；传入 keep_ids 时保留命中节点及其祖先）、`skill_is_descendant(candidate_parent, dept_id)`（防止成环）。
6. `skill_load_employees(dept_ids=None, positions=None, status="1", keyword=None)`：通过 SQL 过滤（dept_id IN 展开后的集合、position IN、status、keyword 用 `like` 匹配 emp_name/emp_no/position，使用占位符），并补充 `deptName/deptPath`。
7. `skill_load_setting()`：读取 id=1 的行，没有则返回默认值；`Decimal` 转换为 `float`。
8. `skill_split_csv(value)`：把逗号分隔的字符串拆成去空格、去重的列表；`skill_split_ids(value)`：拆成 int 列表，非数字时返回 E3001。
9. `skill_ms_to_date(ms)`：毫秒时间戳转为 `"YYYY-MM-DD"`。

## 7. `config/router/router.yaml` 新增 `deptManage` 段

写法与 `projectManage` 段完全一致，示例：

```yaml
deptManage:
  skill/getEmployeeList:
    method: GET
    function: app.service.dept_manage.skill_employee.get_skill_employee_list
    input-model: app.api.model.dept_manage.skill.get_employee_list_model.Input
    output-model: app.api.model.dept_manage.skill.get_employee_list_model.Output
    response-model: app.api.model.auth.api_response_model.ApiResponse
    operation-id: skillEmployeeList
    tags:
      - deptManage/SkillEmployee
```

共 31 个接口（function 的前缀为 `app.service.dept_manage.`，model 的前缀为 `app.api.model.dept_manage.skill.`）：

| target                        | method | function                                        | operation-id              | tag                        |
| ----------------------------- | ------ | ----------------------------------------------- | ------------------------- | -------------------------- |
| skill/getFilterOptions        | GET    | skill_employee.get_skill_filter_options         | skillFilterOptions        | deptManage/Skill           |
| skill/getAllSkills            | GET    | skill_library.get_all_skills                    | skillAll                  | deptManage/SkillLibrary    |
| skill/getDepartmentTree       | GET    | skill_department.get_skill_department_tree      | skillDepartmentTree       | deptManage/SkillDepartment |
| skill/addDepartment           | POST   | skill_department.add_skill_department           | skillDepartmentAdd        | deptManage/SkillDepartment |
| skill/updateDepartment        | POST   | skill_department.update_skill_department        | skillDepartmentUpdate     | deptManage/SkillDepartment |
| skill/deleteDepartment        | POST   | skill_department.delete_skill_department        | skillDepartmentDelete     | deptManage/SkillDepartment |
| skill/getEmployeeList         | GET    | skill_employee.get_skill_employee_list          | skillEmployeeList         | deptManage/SkillEmployee   |
| skill/getEmployeeDetail       | GET    | skill_employee.get_skill_employee_detail        | skillEmployeeDetail       | deptManage/SkillEmployee   |
| skill/addEmployee             | POST   | skill_employee.add_skill_employee               | skillEmployeeAdd          | deptManage/SkillEmployee   |
| skill/updateEmployee          | POST   | skill_employee.update_skill_employee            | skillEmployeeUpdate       | deptManage/SkillEmployee   |
| skill/deleteEmployee          | POST   | skill_employee.delete_skill_employee            | skillEmployeeDelete       | deptManage/SkillEmployee   |
| skill/batchDeleteEmployee     | POST   | skill_employee.batch_delete_skill_employee      | skillEmployeeBatchDelete  | deptManage/SkillEmployee   |
| skill/saveEmployeeSkills      | POST   | skill_employee.save_employee_skills             | skillEmployeeSkillSave    | deptManage/SkillEmployee   |
| skill/getCategoryList         | GET    | skill_library.get_skill_category_list           | skillCategoryList         | deptManage/SkillLibrary    |
| skill/addCategory             | POST   | skill_library.add_skill_category                | skillCategoryAdd          | deptManage/SkillLibrary    |
| skill/updateCategory          | POST   | skill_library.update_skill_category             | skillCategoryUpdate       | deptManage/SkillLibrary    |
| skill/deleteCategory          | POST   | skill_library.delete_skill_category             | skillCategoryDelete       | deptManage/SkillLibrary    |
| skill/getSkillList            | GET    | skill_library.get_skill_list                    | skillList                 | deptManage/SkillLibrary    |
| skill/addSkill                | POST   | skill_library.add_skill                         | skillAdd                  | deptManage/SkillLibrary    |
| skill/updateSkill             | POST   | skill_library.update_skill                      | skillUpdate               | deptManage/SkillLibrary    |
| skill/deleteSkill             | POST   | skill_library.delete_skill                      | skillDelete               | deptManage/SkillLibrary    |
| skill/getDashboardKpi         | GET    | skill_dashboard.get_skill_dashboard_kpi         | skillDashboardKpi         | deptManage/SkillDashboard  |
| skill/getSkillHeatmap         | GET    | skill_dashboard.get_skill_heatmap               | skillHeatmap              | deptManage/SkillDashboard  |
| skill/getSkillRadar           | GET    | skill_dashboard.get_skill_radar                 | skillRadar                | deptManage/SkillDashboard  |
| skill/getTopSkills            | GET    | skill_dashboard.get_top_skills                  | skillTopSkills            | deptManage/SkillDashboard  |
| skill/getCategoryDistribution | GET    | skill_dashboard.get_skill_category_distribution | skillCategoryDistribution | deptManage/SkillDashboard  |
| skill/getSkillGaps            | GET    | skill_dashboard.get_skill_gaps                  | skillGaps                 | deptManage/SkillDashboard  |
| skill/getDeptCompare          | GET    | skill_dashboard.get_skill_dept_compare          | skillDeptCompare          | deptManage/SkillDashboard  |
| skill/exportSkillMatrix       | GET    | skill_dashboard.export_skill_matrix             | skillMatrixExport         | deptManage/SkillDashboard  |
| skill/getSkillSetting         | GET    | skill_setting.get_skill_setting                 | skillSettingGet           | deptManage/SkillSetting    |
| skill/updateSkillSetting      | POST   | skill_setting.update_skill_setting              | skillSettingUpdate        | deptManage/SkillSetting    |

看板类接口的 input-model 统一用 `skill_dashboard_query_model.Input`（getSkillRadar 和 getTopSkills 使用各自继承后的 Input）；参数设置使用 `skill_setting_model.Output` 和 `skill_setting_model.UpdateInput`。写完后检查：函数名与 `run_oms_app.py` 的全局名不冲突，`operation-id` 在全仓库唯一。如果本表与契约不一致，以契约为准，并在汇报中说明。

## 8. DAO 层（结构照抄 `dao/pms_failed_bug_comment_info.py`）

每个 DAO 在 `__init__` 中登记 `self.table` 和全部列名属性，并执行 `[self.conn, self.engine] = database_connect_util.connect_oms_db()`；提供 `_dml/query/count/insert/update/delete`（`count` 如需支持 `in`，在本 DAO 内自行实现，不改 `mysql_util`）。专用方法：

- **DeptSkillDepartmentDao**：`all_rows()`（按 sort、id 排序）、`name_exists(parent_id, name, exclude_id=None)`、`child_count(id)`、`employee_count_map()`（`select dept_id, count(*) from dept_skill_employee group by dept_id`）、`insert_return_id(data)`（插入后在同一连接上 `select last_insert_id()`；也可以沿用 `add_user` 的按唯一键回查方式）。
- **DeptSkillEmployeeDao**：`query_page(where_sql, params, offset, size)` / `count_where(...)`（左连接部门取部门名）、`emp_no_exists(emp_no, exclude_id=None)`、`distinct_positions()`、`skill_stats(employee_ids)`（`count(*)`、`avg(level)`，按 employee_id 分组），以及两个事务方法：
  ```python
  def delete_with_skills(self, employee_ids):
      """事务：先删 dept_skill_employee_skill，再删 dept_skill_employee；返回删除的技能记录数"""
      try:
          cursor = self.conn.cursor()
          ph = ",".join(["%s"] * len(employee_ids))
          deleted = cursor.execute(f"delete from dept_skill_employee_skill where employee_id in ({ph})", tuple(employee_ids))
          cursor.execute(f"delete from {self.table} where id in ({ph})", tuple(employee_ids))
          self.conn.commit(); cursor.close()
          return {"code": 0, "data": deleted}
      except Exception as e:
          self.conn.rollback(); logger.error(e)
          return {"code": -1, "data": str(e)}
  ```
- **DeptSkillCategoryDao**：`name_exists`、`skill_count_map()`。
- **DeptSkillDao**：`query_with_category` / `count_with_category`（与类别表 join，二者 collation 相同）、`name_exists`、`enabled_ids(ids)`（技能和所属类别都为启用）、`employee_count_map()`，以及事务方法 `delete_with_employee_skills(skill_id)`。
- **DeptSkillEmployeeSkillDao**：
  - `query_by_employee(employee_id)`：join 技能和类别，按 `c.sort, c.id, s.sort, s.id` 排序。
  - `save_employee_skills(employee_id, to_insert, to_update, to_delete_skill_ids, user_name)`：**单事务**完成 delete（`employee_id=%s and skill_id in (...)`）、executemany insert，以及只针对有变化的行逐条 update；返回 `{"inserted", "updated", "deleted"}`。
  - `aggregate_by_skill(employee_ids, expert_level, mastered_level)`（employee_ids 为空时直接返回 []，**不要拼出 `in ()`**）：
    ```sql
    select es.skill_id, count(*) as assessed, sum(es.level) as level_sum,
           sum(case when es.level >= %s then 1 else 0 end) as expert_cnt,
           sum(case when es.level >= %s then 1 else 0 end) as mastered_cnt
      from dept_skill_employee_skill es
      join dept_skill s           on s.id = es.skill_id and s.status = 1
      join dept_skill_category c  on c.id = s.category_id and c.status = 1
     where es.employee_id in (%s, ...)
     group by es.skill_id
    ```
  - `levels_by_employees(employee_ids)`：返回 `(employee_id, skill_id, level)`，同样只取启用技能。用于热力图、导出、部门对比和个人雷达图。
- **DeptSkillSettingDao**：`get()`；`upsert(values, user_name)`（`insert ... values (1, ...) on duplicate key update ...`）。

所有 SQL 一律使用 `%s` 占位符；只有经过白名单校验的列名或排序字段才允许拼接。返回的数值要显式转换为 `int` / `float`，`Decimal` 转 `float` 后再 round。

## 9. Model 层（每个接口一个文件，写法照抄 `get_bug_comment_list_model.py`）

- GET 的 Input 字段都给默认值，多选参数用 `Optional[str]`（逗号分隔）。POST 的 Input 必填字段用 `Field(...)`，状态字段用 `Literal["1","2"]`。分页 Output 继承 `PageRecord`。`ConfigDict(title=...)` 必须唯一（例如 `SkillEmployeeListQuery`、`SkillEmployeeRecord`、`SkillEmployeePageOutput`）。
- 示例：

```python
class Input(BaseModel):
    """GET 查询参数（均可空）"""
    model_config = ConfigDict(title="SkillEmployeeListQuery")
    current: int = Field(1, title="页码")
    pageSize: int = Field(10, title="每页条数")
    keyword: Optional[str] = Field(None, title="关键字（姓名/工号/岗位，模糊）")
    deptId: Optional[int] = Field(None, title="部门ID（含下级部门）")
    position: Optional[str] = Field(None, title="岗位（精确）")
    status: Optional[str] = Field(None, title="状态 1:在职 2:停用（空=全部）")

class EmployeeSkillItem(BaseModel):
    model_config = ConfigDict(title="EmployeeSkillItem")
    skillId: int = Field(..., title="技能ID")
    level: int = Field(..., title="熟练度 1-5")
    certified: bool = Field(False, title="是否认证")
    certName: str = Field("", title="认证名称")
    remark: str = Field("", title="备注")
```

## 10. 接口实现要点（请求和响应示例见契约）

所有公开函数统一采用如下结构：

```python
def get_skill_employee_list(data: get_employee_list_model.Input, request: Request):
    """
    @url:deptManage/skill/getEmployeeList（deptId 含下级部门；SQL 分页）
    """
    try:
        payload, denied = skill_require_login(request)
        if denied:
            return denied
        ...
        return ok(page(records, data.current, data.pageSize, total))
    except Exception:
        return _system_error()
```

**部门（`skill_department.py`）**

- `getDepartmentTree`：用 `all_rows` 构建树，`deptName` 模糊匹配时保留祖先节点；`status` 过滤；`employeeCount` 只统计直属员工。
- `add` / `update`：名称去除首尾空格后长度为 1–50，同一上级下唯一（E3003）；`parentId` 必须为 0 或已存在（E3006）；update 时 `parentId` 不能是自身或后代（E3006）；`remark` 不超过 500 字。保存后清除部门缓存。
- `delete`：不存在返回 E3002；有子部门或有员工（不论状态）时返回 E3005，`msg` 中写明数量。

**员工 + 员工技能（`skill_employee.py`）**

- `getFilterOptions`：`departments` 为启用部门组成的树（`{label, value, children}`）；`positions` 为在职员工的岗位去重；`categories` 为启用类别。结果缓存 60 秒，员工、部门、类别变更后清除缓存。
- `getEmployeeList`：SQL 分页，排序为部门 sort、`emp_no`；当前页的员工 id 一次性查询 `skill_stats` 得到 `skillCount`/`avgLevel`（保留 2 位小数，没有记录为 null）。
- `getEmployeeDetail`：不存在返回 E3002；`skills` 取自 `query_by_employee`；`categoryRadar` 中 `employeeAvg` 为本人按类别的平均分，`deptAvg` 为本部门（含下级部门）在职员工的平均分，`targetLevel` 取自参数设置。
- `addEmployee`：`empNo` 长度 1–30，并且唯一（E3003）；`empName` 长度 1–50；`deptId` 必须存在（E3002；停用部门也可以选，但在汇报中说明）；`position` 不超过 50 字；`email` 不超过 100 字且需符合简单格式；`phone` 不超过 20 字；`remark` 不超过 500 字；`hireDate` 毫秒时间戳转为 DATE。返回 `{"id": 新id}`。
- `updateEmployee`：只更新非 None 的字段（参考 `update_bug_comment`）；修改工号时重新校验唯一性。
- `deleteEmployee` / `batchDeleteEmployee`：先逐个校验 id 存在，任一不存在则整体返回 E3002；然后调用 `delete_with_skills`（单事务），返回 `{"deletedEmployeeSkills": n}`。
- `saveEmployeeSkills`：员工必须存在（E3002）；最多 200 条；skillId 不能重复；level 必须是 1–5 的整数（E3001）；`certName` 不超过 100 字、`remark` 不超过 500 字，`certified=false` 时清空 certName。新增的 skillId 必须启用（E3007，并列出无效 id）；已有记录对应的技能即使被停用，也允许原样保留。然后计算差异，调用 `save_employee_skills` 在单个事务中完成。

**技能库（`skill_library.py`）**：类别名称 1–50 字且唯一；删除前检查 `skill_count_map`，大于 0 时返回 E3004。技能名称 1–50 字且全局唯一；`categoryId` 必须存在；`getSkillList` 使用 SQL 分页，排序为 `c.sort, c.id, s.sort, s.id`，返回 `employeeCount`。`deleteSkill` 调用 `delete_with_employee_skills`，返回 `{"deletedEmployeeSkills": n}`。`getAllSkills` 只返回启用的技能（且所属类别也启用）。

**看板（`skill_dashboard.py`）**，统一流程：

```
employees = skill_load_employees(deptIds 展开含下级, positions, status="1")   # M
skills    = 启用技能（类别也启用）                                            # S
setting   = skill_load_setting()
agg       = DeptSkillEmployeeSkillDao().aggregate_by_skill(ids, expertLevel, masteredLevel)
→ 交给 skill_stats 中的纯函数计算
```

- `getSkillRadar`：`dimension` 只能是 `category` 或 `skill`，否则返回 E3001。`getTopSkills`：`limit` 限定在 1–50。
- `getDeptCompare`：未传 `deptIds` 时对比所有启用的**顶级部门**，传入时对比所选部门；每个部门都汇总其下级部门的员工；只按 `positions` 过滤员工；只调用一次 `levels_by_employees`，然后在 Python 中分组。
- `exportSkillMatrix`：
  ```python
  from fastapi.responses import Response
  from urllib.parse import quote
  # csv.writer -> io.StringIO；表头：工号,姓名,部门,岗位,<技能名…>
  body = ("\ufeff" + buf.getvalue()).encode("utf-8")
  filename = f"skill-matrix-{datetime.now():%Y%m%d}.csv"
  return Response(content=body, media_type="text/csv; charset=utf-8",
                  headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}"})
  ```
  鉴权失败或出错时仍然返回 `ApiResponse` 信封（参考 `download_scheduler_job_run_log`）。

**`skill_stats.py`（纯函数，不导入任何 DAO）**：`coverage_rate`、`avg_level`、`skill_avg_map`（没有记录按 0 计）、`kpi`、`top_skills`（按 mastered_cnt 降序、skillId 升序，过滤掉 0）、`skill_gaps`（expert_cnt < minExperts，按 expert_cnt 升序、id 升序）、`category_avg`、`category_distribution`、`group_avg_by_dept`。

**参数（`skill_setting.py`）**：`get` 在没有记录时返回默认值；`update` 校验 `targetLevel` 在 1.0–5.0 且最多 1 位小数，`expertLevel`、`masteredLevel` 为 1–5 的整数，`gapAlertMinExperts` 为 0–999 的整数；然后调用 `upsert`。

## 11. 测试与验证（项目原本没有自动化测试，补充以下最小测试）

1. `tests/dept_skill/test_skill_stats.py`：使用标准库 `unittest`，覆盖 `skill_stats` 的全部函数，以及部门树工具（展开下级部门、防环判断、路径）——可以把树工具写成接收 rows 参数的纯函数，便于测试。边界情况：0 名员工、0 项技能、全部未评估、排名并列。运行命令：`python3 -m unittest discover -s tests/dept_skill -p "test_*.py"`。
2. `tests/dept_skill/smoke_dept_skill.py`：使用 `requests`，从环境变量读取 `SKILL_SMOKE_BASE_URL`（默认 `http://127.0.0.1:8002`，只写默认值，不读取配置文件）、`SKILL_SMOKE_USER`、`SKILL_SMOKE_PASSWORD`；必须传入 `--yes` 才执行，开始前先打印目标地址。流程：登录 → 新建 `SMOKE_` 前缀的部门（父部门和子部门）→ 删除父部门应返回 E3005 → 新建类别和技能 → 新建员工（工号 `SMOKE` + 时间戳）→ 重复工号应返回 E3003 → `saveEmployeeSkills` 插入 → 再次保存（修改 1 条、删除 1 条），核对计数 → 调用全部看板接口，检查 code 为 `0000` 且关键字段存在 → 导出文件，检查 BOM 和表头 → **清理**（员工、技能、类别、子部门、父部门）。最后输出 PASS/FAIL；任一步失败时以非 0 退出。
3. 启动服务：`cd app && python3 run_oms_app.py`，打开 `/docs` 确认 `deptManage/*` 下有 31 个接口；对所有新文件执行 `python3 -m py_compile`。

## 12. 文档与示例数据

- `asset/ai-docs/api-dept-skill-spec.md`：按 `api-failed-bug-comment-spec.md` 的结构编写（通用约定 → 建表 → 枚举和错误码 → 每个接口的参数表、响应示例和统计口径），内容以最终实现为准。
- `DEPLOY.md` §7 增加一行，记录新增 6 张 `dept_skill_*` 表（`db-schema-dept-skill.sql`）和菜单种子 `dept-skill-menu-seed.sql`。
- `asset/ai-docs/dept-skill-mock-seed.sql`（可选，**仅用于开发或演示库，生产环境不要执行**）：3 个部门（研发部、测试部、产品部，可以在研发部下加一个子部门以演示树结构）；约 15 名员工，工号从 `DEMO1001` 起，姓名用张三、李四、王五……，邮箱 `xxx@example.com`；4 个类别（技术、管理、业务、软技能）；约 12 项技能；技能等级使用**固定数值**（不要随机生成，方便核对看板）。文件头写明用途，并附上清理 SQL（`where emp_no like 'DEMO%'`，以及按名称删除示例部门、类别和技能）。用变量查回自增 id，不要写死 id。

## 13. 开发顺序与检查点（每个 ★ 都要停下来等我确认）

1. ★ **核对与计划**：给出第 1 节的核对结论（引用真实文件和函数名）、只读 SQL、需要我决定的事项——**(a) 是否开启按钮级接口鉴权；(b) 如果 `route_name='dept'` 或 `dept_*` 已存在，如何处理**——以及文件清单，并把接口清单与契约逐条对照。**这一步不写代码。**
2. ★ **SQL**：完成建表、菜单种子、示例数据三个 SQL 文件，我执行后告诉你结果。
3. **DAO + skill_common + skill_stats + 单元测试**，运行 unittest 并贴出结果。
4. **部门 + 技能库 + 参数接口**，启动服务自测 → ★ 汇报。
5. **员工 + 员工技能接口**，自测（重点：saveEmployeeSkills 的差异保存；用非法 skillId 验证整体不落库；删除员工时技能记录同时删除）→ ★ 汇报。
6. **看板、团队对比、导出**：用示例数据手工核算 1–2 个指标并与接口结果比对 → ★ 汇报。
7. **冒烟脚本 + 规范文档 + DEPLOY.md**，运行冒烟脚本 → ★ 最终交付。

**后续阶段（本期不做）**：员工 Excel/CSV 批量导入（`importEmployees`，使用 router.yaml 的 `upload:` 配置，参考 `scheduleManage/addScriptInfo`；提供模板下载和逐行错误报告）。

## 14. 最终交付

- 新增和修改的文件清单（按层分组），以及 `git diff --stat`。
- 需要我手工执行的 SQL 及执行顺序，以及验证用的 SQL。
- 接口清单（URL、方法、operation-id），以及与契约的差异（如有）。
- 单元测试和冒烟脚本的运行结果。
- 已知限制（例如 `TOKEN_SECRET` 硬编码、`mysql_util.query` 出错时会 `exit(-1)`、没有连接池、只能单实例部署）。**只描述，不在本次修改。**
