# Soybean-backend 工程结构分析（为“部门管理 > 技能画像”模块开发准备）

> 分析对象：`/Users/ken.lin/WorkSpace/Git/GitHub/DEVLHK/Soybean-backend`（分析时排除了 venv、temp、.git、.idea）
> 分析日期：2026-11-10
> 安全说明：`config/` 下的数据库配置、`app/service/auth/main.py` 里的令牌签名密钥等敏感值**没有**写进本文和提示词，只引用配置项名称。

---

## 1. 技术栈总览

| 项            | 结论                                                                                                                                                                                               | 依据                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 语言 / 运行时 | Python ≥ 3.9（开发基线 3.10）                                                                                                                                                                      | `DEPLOY.md` §2                                          |
| Web 框架      | **FastAPI 0.111.1** + Starlette 0.37.2 + uvicorn 0.30.3                                                                                                                                            | `requirements.txt`                                      |
| 数据校验      | **Pydantic 2.8.2**（`BaseModel` + `ConfigDict(title=...)` + `Field(title=...)`）                                                                                                                   | `app/api/model/**`                                      |
| 数据库        | **MySQL**（oms 业务库，dump 显示服务端 9.1.0；文档按 “MySQL 5.7” 兼容写法）+ 禅道 zentao 库（只读）                                                                                                | `asset/ddl/oms_schema.sql`、`config/database/*`         |
| DB 访问       | **原生 SQL + PyMySQL**，查询结果转成 **pandas DataFrame**；**没有 ORM**。SQLAlchemy 只用来建 engine（个别 upsert 用）                                                                              | `utils/mysql_util.py`、`utils/database_connect_util.py` |
| 连接池        | **没有**。每 new 一个 DAO 就 `pymysql.connect` 一个新连接（`connect_oms_db()`），不显式关闭                                                                                                        | `dao/*.py` 的 `__init__`                                |
| 迁移工具      | **没有**（无 Alembic）。DDL 用手写 SQL：`asset/ddl/oms_schema.sql`（mysqldump 全量）+ `asset/ai-docs/*.sql`（模块建表/种子），上线前手工执行，并登记在 `DEPLOY.md` §7                              | `DEPLOY.md` §3.3、§7                                    |
| 定时任务      | APScheduler `AsyncIOScheduler`，在 `lifespan` 中启动，`app/schedule/job_engine.register_all_jobs` 从 oms 库 `scheduler_job` 表加载，脚本以子进程运行（`app/schedule/scripts/`、`scripts_custom/`） | `app/run_oms_app.py`、`app/schedule/job_engine.py`      |
| 日志          | `utils/loging_util.py` 的 `logger`（`TimedRotatingFileHandler` → `temp/log/consoles.log`，按天切分保留 7 天，`LOG_LEVEL` 环境变量控制级别）                                                        | 同左                                                    |
| 测试          | **没有自动化测试**（无 tests 目录，requirements 里没有 pytest）。现有验证方式：Swagger `/docs` + 手工调用 + `curl`                                                                                 | 全仓搜索                                                |
| 部署          | 单进程 systemd（`python3 -m uvicorn run_oms_app:oms_app --port 8001`），**禁止多 worker / 多副本**（调度器、维度缓存都在进程内）                                                                   | `DEPLOY.md` §1、§3.4                                    |

---

## 2. 应用入口与路由注册（最关键的约定）

入口：`app/run_oms_app.py` → `oms_app = FastAPI(lifespan=lifespan)`。

**路由不靠装饰器手写，而是由配置驱动**：启动时读取 `config/router/router.yaml`，对每个 `service → target` 动态 `exec` 出一个 `async def` 包装函数并注册：

```yaml
projectManage: # service（一级，驼峰）
  failedBug/getBugCommentList: # target（可以带斜杠做二级分组）
    method: GET
    function: app.service.project_manage.bug_comment.get_bug_comment_list
    input-model: app.api.model.project_manage.get_bug_comment_list_model.Input
    output-model: app.api.model.project_manage.get_bug_comment_list_model.Output
    response-model: app.api.model.auth.api_response_model.ApiResponse
    operation-id: bugCommentList
    tags:
      - projectManage/BugComment
```

- 最终 URL = `/{service}/{target}`，例如 `/projectManage/failedBug/getBugCommentList`。**没有 `/api` 前缀**（前端在 `VITE_SERVICE_BASE_URL` 里处理）。
- **GET**：`input-model` 通过 `Depends()` 当作 **query 参数**；服务函数签名统一为 `fn(data, request)`，没有 input-model 时 `data=None`。
- **POST**：`input-model` 当作 JSON body。
- `upload: <字段名>` 可选：multipart 上传（参考 `scheduleManage/addScriptInfo`）。
- 包装函数会打印请求 URL、headers 和入参，然后调用服务函数；**服务函数抛出的异常会被包装函数吞掉并返回 None**，所以每个服务函数自己都要 `try/except` 返回 `_system_error()`。
- ⚠ 包装函数是用服务函数的**函数名**在 `run_oms_app` 模块的全局作用域中定义的（`async def {function.split('.')[-1]}`），所以**新服务函数不能和 `run_oms_app.py` 已有的全局名重名**，例如 `upload`、`download`、`upload_images`、`logger`、`Response`、`scheduler`、`lifespan`、`upload_file`、`download_file`。函数名最好带模块语义，比如 `get_skill_member_list`。`operation-id` 也必须全局唯一。
- ⚠ 包装函数是 `async def`，里面同步调用 PyMySQL，**慢查询会阻塞事件循环**，所以 SQL 要精简，维度数据要加缓存（参考 `task_monitor._cached`）。
- 写操作一律用 **POST**，项目中**不使用 PUT/DELETE，也不使用路径参数**（`/{id}`）；定位用 body/query 里的 `id`。
- 命名：target 用**动词前缀小驼峰**，例如 `getXxxList` / `getXxxDetail` / `getAllXxx`（不分页的下拉）/ `addXxx` / `updateXxx` / `deleteXxx` / `batchDeleteXxx` / `getFilterOptions`。

已有 service 分组：`auth`、`systemManage`、`scheduleManage`、`route`、`projectManage`、`login`（旧）、`upgrade`、`pms`、`common`、`deployment`（旧风格：短横线、全 POST、旧 Response 模型）。**新模块应按 `systemManage` / `projectManage` / `scheduleManage` 的新风格来写。**

---

## 3. 分层与目录约定

```
app/
  run_oms_app.py                       # 入口 + 动态路由
  api/model/<模块>/<接口>_model.py      # 每个接口一个文件：class Input / class Output（+ 记录子模型）
  service/<模块>/<子模块>.py            # 业务函数 fn(data, request) -> ApiResponse
  schedule/ job_engine.py + scripts/    # 定时任务
dao/<表名>_info.py                      # 每张表一个 DAO 类（XxxDao），持有 conn
dao/ext/zentao/*.py                     # 禅道库只读 DAO（ZtUser/ZtBug/ZtTask/ZtProject/ZtAction）
utils/                                  # mysql_util / database_connect_util / config_util / loging_util ...
config/router/router.yaml               # 路由注册
asset/ddl/oms_schema.sql                # 全库 DDL 快照
asset/ai-docs/                          # 接口规范(api-*-spec.md)、建表/种子 SQL（db-schema-*.sql/md、*-seed.sql）
docs/skill-profile/                     # （目前为空，用户为本模块准备的目录）
```

- **model 层**：`app/api/model/<模块>/...`。模型 docstring 和 `Field(title=...)` 都写中文；`model_config = ConfigDict(title="XxxQuery/XxxInput/XxxRecord/XxxPageOutput")`。分页输出继承 `app/api/model/system_manage/page_model.PageRecord`。
- **service 层**：模块级 docstring 写明 “接口分组 + 数据源表”；每个公开函数的 docstring 首行是 `@url:<service>/<target>（说明）`；私有辅助函数以 `_` 开头；`_xxx_view(row)` 负责把 DB 行（snake_case）转成 API 记录（camelCase）。
- **DAO 层**：类名 `XxxDao`，`__init__` 里用实例属性登记表名与列名（`self.table = "..."`、`self.col = "col"`），并执行 `[self.conn, self.engine] = database_connect_util.connect_oms_db()`；方法统一返回 `{"code": 0|-1, "data": ...}`；常见方法有 `query(fields, clauses)`、`count(fields)`、`insert(data)`、`bulk_insert(list)`、`update(update_fields, where_fields)`、`delete(where_fields)`、`delete_many(column, values)`，以及业务专用方法（如 `next_seq_no`、`replace_user_roles`）。
- 文件头注释模板（所有 .py 都有）：
  ```python
  #!/usr/bin/env python3
  # -*- coding: utf-8 -*-
  # @Time : 2026/11/10 10:00
  # @Author : Ken.Lin
  # @Email : kenlin@hisunglobal.com
  # @File : xxx.py
  # @Project : Soybean-backend
  ```
  文件末尾统一写 `if __name__ == '__main__':\n    exit(0)`。

---

## 4. 数据库访问细节与坑

`utils/mysql_util.MySQL`：

- `query(conn, sql, params)` → DataFrame，**空结果返回 None**（不是空 DataFrame）。⚠ **SQL 出错时会 `exit(-1)`**（抛出 `SystemExit`，`except Exception` 捕获不到），所以 SQL 必须写对，自定义查询要先在库里验证。
- `query_with_param(conn, table, fields, clauses)`：`select * from table where 1=1 and col op %s ...`；`fields = {列: (操作符, 值)}`，支持 `=`、`like`、`in`、`not in`、`>=` 等；`clauses` 拼在末尾（order by / limit）。
- `execute_dml(conn, sql, params)`：单条或 `executemany`，**每次调用都自动 commit**，返回 `(0, "")` 或错误元组。
- `_to_pandas` 先用 `numpy.array` 再转 DataFrame，所以**取值后要显式 `int()` / `float()` / `str()`**；`AVG()` 返回 `Decimal`，日期返回 `date/datetime`，NULL 可能变成 `None`/`NaT`（参考 `scheduler_job` 对 `"NaT"` 的判断）。
- DAO 的 `count(fields)` **不支持 `in`**（只拼 `op %s`）。
- 行转换：`app/service/system_manage/common.rows(df)` → `[dict]`（None 时返回 `[]`）。

**事务**：项目里**没有通用事务封装**。需要原子性的多语句操作，惯例是**在 DAO 里写专用方法**，在同一个 `self.conn` 上：`cursor = self.conn.cursor()` → 多条 `execute/executemany` → `self.conn.commit()`，`except` 里 `self.conn.rollback()`。参考 `dao/sys_user_role_info.SysUserRoleDao.replace_user_roles`、`sys_role_menu_info`、`sys_role_button_info`。跨 DAO 的操作（例如 `add_user` 先插用户再插关联）**不是原子的**。

**唯一性/主键冲突**：参考 `bug_comment.add_bug_comment`，判断 `"Duplicate" in str(insert_res["data"])`。

**自增 id 回查**：`add_user` 插入后再按唯一键回查 id（DAO 里没有返回 `lastrowid` 的方法）。

**禅道库**：`dao/ext/zentao/*` 通过 `connect_ext_db("zentao")`（配置项见 `config/database/ext_db_router.yaml` 的 `zentao.db_config`）连接，账号只读。和 oms **不在同一个库**，**无法 SQL JOIN**，只能在 Python 里合并（参考 `task_monitor._realname_map`）。

**排序规则（collation）**：较新的表（`sys_*`、`pms_failed_bug*`、`scheduler_job`、`task_monitor_daily_stat`）用 `utf8mb4_general_ci`；较老的 `pms_team_*`、`user_info` 用 `utf8mb4_0900_ai_ci`。**跨这两类表 JOIN 字符串列可能报 “Illegal mix of collations”**，新表建议统一用 `utf8mb4_general_ci`（MySQL 5.7 也支持），关联时在 Python 里合并，或显式 `COLLATE`。

**配置读取**：`config/database/oms_service.cnf`（`[database] db_config / db_type`）→ `config/database/mysql/<db_config>`（`[client] host/user/password/port`，`[mysql] database`），由 `utils/config_util.get_mysql_config` 读取。FastAPI 监听地址和端口在 `config/fastapi/config.yaml` 的 `fastapi-config.host/port`。⚠ 这些文件在 git 里，含有真实连接信息，**不要往提示词、日志、文档里复制任何值**。

---

## 5. 统一返回、错误码、分页、时间格式

**响应信封**：`app/api/model/auth/api_response_model.ApiResponse`

```json
{ "code": "0000", "msg": "", "data": ... }
```

- 构造函数：`app/service/system_manage/common.py`：`ok(data=None)` → `code="0000", msg=""`；`err(code, msg)` → `data=None`；`page(records, current, size, total)`；`fmt(value)`（转字符串，None 保持 None）；`parse_json`；`rows(df)`；常量 `SYSTEM_ERROR = "系统出错,请联系系统管理员！"`。
- 系统异常：每个 service 文件都有 `_system_error()`（逐行 `logger.error(traceback)`，返回 `err("-1", SYSTEM_ERROR)`）。
- 业务错误一律返回 **HTTP 200 + 非 0000 code**，前端 toast 显示 `msg`。
- 前端约定码（写在 `ApiResponse.code` 的 description 里）：`"8888"/"8889"` 静默登出；`"7777"/"7778"` 弹窗登出；`"9999"/"9998"/"3333"` token 过期（前端会自动刷新 token 并重放请求）。
- 已占用的业务码：`E0001`（通用/参数）、`E1001–E1015`（系统管理、调度）、`E2001–E2004`（项目管理/缺陷）。**新模块建议使用 `E3001` 起的号段。**
- ⚠ 项目**没有注册 `RequestValidationError` 处理器**：Pydantic 校验失败会返回 FastAPI 默认的 **HTTP 422**（不是信封格式，前端会提示失败但内容不友好）。所以现有代码的模型以“类型 + 少量 `Literal`/`pattern`”为主，**范围、长度、存在性等业务校验写在 service 里，返回 `err("E....", "中文提示")`**。

**分页**：

- 入参：`current` + **`pageSize`**（projectManage、scheduleManage 等较新模块都用 pageSize；systemManage 的 user/role 用 `size`）。新模块统一用 `current/pageSize`。
- 出参：`{ "records": [...], "current": 1, "size": 10, "total": 42 }`（`PageRecord`；注意出参是 `size`）。
- 实现：先 `dao.count(fields)`，再 `dao.query(fields, f"order by ... limit {offset},{pageSize}")`。

**字段与类型约定**：

- API 字段一律 **camelCase**，DB 列一律 **snake_case**。
- 自增 id 输出 `int`；状态类 TINYINT 输出**字符串**（`"1"`/`"2"`，1=启用、2=禁用）；布尔类（0/1）输出 `true/false`。
- 时间输出 `"YYYY-MM-DD HH:MM:SS"`，日期输出 `"YYYY-MM-DD"`（`fmt()`）。
- 日期**入参**用毫秒时间戳（日期控件产出，参考 `add_bug_comment_model.testFailureDate`）。
- GET 的多值参数用**逗号分隔字符串**（参考 `get_member_task_summary_model.projectIds/teams/members`）。
- 审计：`create_by/update_by` 取当前登录账号（token 里的 `userName`，参考 `scheduler_job._current_user`）。

---

## 6. 鉴权与权限

- `app/service/auth/main.py`：自研 **HMAC-SHA256 无状态 access token**（payload 含 `userId/userName/exp`，有效期 `ACCESS_TOKEN_TTL=3600`）+ 落库并可轮换的 refreshToken（`sys_refresh_token`）。⚠ 签名密钥 `TOKEN_SECRET` 目前硬编码在源码里（源码有 TODO 注释说上线前移到配置）。本文不复制它的值，建议单独处理。
- **没有全局鉴权中间件**。需要登录态的接口在 service 里自己解析：
  ```python
  authorization = request.headers.get("Authorization", "")
  token = authorization[7:] if authorization.startswith("Bearer ") else ""
  payload = _parse_access_token(token)          # from app.service.auth.main
  if payload is None: return err("9999", "token expired")
  ```
  `scheduler_job.py` / `script_manage.py` 封装成 `_current_user(request)`（返回 userName）；`route/main.py` 封装成 `_bearer_payload(request)`。
- **按钮权限**：
  - 定义在 `sys_menu.buttons`（JSON：`[{"code": "B_USER::BTN_ADD", "desc": "新增用户"}]`），码格式为 **`B_<模块>::BTN_<动作>`**（见 `asset/ai-docs/sys-menu-buttons.sql`）。
  - 下发：`auth/getUserInfo` 的 `buttons`（`_user_buttons(role_ids, role_codes)`）。`R_SUPER` 拥有全部按钮；角色在 `sys_role_button` 中**没有记录时，默认拥有该菜单的全部按钮**。
  - 前端用 `hasAuth('B_XXX::BTN_XXX')` 控制按钮显隐。**后端目前没有接口级的按钮权限校验**（只校验登录态）。
- 角色/用户：`sys_user`（登录账号 `user_name`）、`sys_role`（`role_code`，超管为 `R_SUPER`）、`sys_user_role`、`sys_role_menu`（菜单授权，**库中存了祖先链**）、`sys_role_button`。

---

## 7. 动态菜单（Soybean dynamic route）

- 菜单表 **`sys_menu`**（`asset/ddl/oms_schema.sql`）：
  `id`（BIGINT 自增）、`parent_id`（0=顶级）、`menu_type`（1=目录，2=菜单）、`menu_name`（中文，作为 `meta.title`）、`route_name`（**唯一键 `uk_route_name`**）、`route_path`、`component`、`icon`、`icon_type`（1=iconify，2=本地）、`route_props`（JSON：`i18nKey/order/keepAlive/hideInMenu/activeMenu/href/multiTab/fixedIndexInTab/query/props`）、`buttons`（JSON）、`status`（1/2）、审计字段。`AUTO_INCREMENT=86`（dump 时），**id 77–85 被已有菜单占用，但种子文件里没有这些行**（推测是项目管理、调度管理等菜单，通过菜单管理页面添加的），所以**新种子不能写死 id**。
- 组装：`app/service/route/main.py`：`_accessible_menus`（按角色授权的启用菜单并集；`R_SUPER` 取全部）→ `_build_route_tree`（按 `parent_id` 组树，按 `route_props.order` 排序，缺省用 id）→ `_menu_route_node`（行 → MenuRoute）。
- component 约定（来自 `asset/ai-docs/api-route-spec.md` 和 `menu-example-seed.sql`）：顶级目录用 `layout.base`；**中间层目录用 `NULL`**（如 `plugin_charts` id 35）；子页面用 `view.<route_name>`；顶级单页用 `layout.base$view.<name>`。
- 授权：种子里用 `INSERT IGNORE INTO sys_role_menu ... SELECT r.id, m.id FROM sys_role r JOIN sys_menu m ... WHERE r.role_code='R_SUPER'`。
- 种子风格：文件头注释写明前置条件、幂等说明、执行后验证 SQL；新增用 `INSERT IGNORE`（靠 `uk_route_name` 兜底），更新用 `UPDATE ... WHERE id=? AND route_name=?`。

---

## 8. 现有“团队 / 人员”数据，以及本模块的决定（v3）

仓库中已有的人员相关数据（**本模块不使用**，仅作记录）：

| 数据         | 位置                                                      | 说明                                  |
| ------------ | --------------------------------------------------------- | ------------------------------------- |
| 项目成员名单 | oms `pms_team_member(project_id, team_id, pms_user, ...)` | `pms_user` 是禅道账号，供任务监控使用 |
| 小组 / 大组  | oms `pms_team_list`、`pms_team_group_list`                | 任务监控中的“团队”指大组              |
| 姓名         | 禅道 `zt_user`（只读，跨库）                              |                                       |
| 登录用户     | oms `sys_user`                                            | 只用于审计字段（谁改的）              |

oms 库中**没有独立的部门表和员工表**。

**决定（Ken，2026-11-10）**：技能画像**新建自己的员工表和部门表**，**不用**禅道账号做员工标识，人员身份和部门也不依赖 `pms_team_member`、`zt_user` 或团队大组。具体如下：

- 新表统一使用前缀 `dept_skill_`：`dept_skill_department`（部门，`parent_id` 可组成树）、`dept_skill_employee`（员工，`emp_no` 唯一）、`dept_skill_category`、`dept_skill`、`dept_skill_employee_skill`（唯一键 `employee_id + skill_id`）、`dept_skill_setting`；
- 表结构沿用项目惯例：`utf8mb4_general_ci`、审计四字段（`create_by/create_time/update_by/update_time`）、**物理删除 + `status` 启停**。项目自有表（`sys_*`、`pms_failed_bug*`、`scheduler_job`）都没有逻辑删除字段，只有禅道镜像表带 `deleted`；
- 菜单：一级为“部门管理”（`dept`，`/dept`），二级为“技能画像”（`dept_skill`），下设 6 个页面 `dept_skill_*`；接口前缀为 `/deptManage/skill/`（router.yaml 中 service 为 `deptManage`，Python 包为 `dept_manage`）。

## 9. 可作为模板的参考模块

1. **`projectManage/failedBug` 点评（最完整的增删改查模板）**
   - service：`app/service/project_manage/bug_comment.py`（`get_bug_comment_list/detail`、`add/update/delete_bug_comment`；`_xxx_view`；token 取当前用户；Duplicate 重试）
   - model：`app/api/model/project_manage/{get_bug_comment_list,get_bug_comment_detail,add_bug_comment,update_bug_comment,delete_bug_comment}_model.py`
   - DAO：`dao/pms_failed_bug_comment_info.py`（`query/count/insert/update/delete/next_seq_no`）
   - 规范文档：`asset/ai-docs/api-failed-bug-comment-spec.md`（建表 + 枚举 + 错误码 + 每个接口的请求/响应示例）
2. **`projectManage/taskMonitor`（统计 / 看板 / 维度合并模板）**
   - `app/service/project_manage/task_monitor.py`：`_cached` TTL 缓存、`_realname_map`、`_team_group_maps`、`get_filter_options`（下拉分组 `{label, value}`）、Python 侧合并禅道与 oms 数据、排序白名单
   - （v3 只借鉴它的缓存和下拉结构写法；`dao/pms_team_info.py` 的团队链路不再复用）
3. 补充：树形结构与“删除前校验子节点”参考 `app/service/system_manage/menu.py` + `dao/sys_menu_info.py`（部门树用得上）；唯一性校验和插入后回查 id 参考 `system_manage/user.py`；事务写法参考 `dao/sys_user_role_info.replace_user_roles`；下载文件参考 `scheduler_job.download_scheduler_job_run_log`（GET 直接返回 `FileResponse`）；当前用户参考 `scheduler_job._current_user`。

---

## 10. 其他

- `docs/skill-profile/`：已存在，但是空目录（用于放 `api-contract.md` 和 `index.html`）。
- `DEPLOY.md`：单实例；DDL 变更需在发版前到生产库执行，并在 §7 “数据库变更”表格中登记；常见问题里提到“维度表缓存 TTL 300s”。
- `.gitignore`：忽略 `temp/*`（保留 `temp/log/.gitkeep`）、`app/schedule/scripts_custom/*`、`tempFile/`、`uploadFile/`、`job_logs/`。
- `requirements.txt` 已有 `requests`、`pandas`、`PyYAML`，冒烟脚本**不需要新增依赖**；单元测试可以用标准库 `unittest`。
- CORS：`run_oms_app.py` 中的 `allow_origins` 写死了一个前端地址（与本模块无关）。
- 旧代码中有拼写惯例 `loging_util`、`looger_exception`，新代码沿用现有导入名，不要“修正”。
