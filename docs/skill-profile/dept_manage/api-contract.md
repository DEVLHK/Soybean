# 技能画像 接口契约（前后端共用 · v3）

> v3：员工与部门改为**本模块自建**（`dept_skill_employee` / `dept_skill_department`），不再使用禅道账号、`pms_team_*` 团队链路或 `zt_user`。其余约定已对齐 `Soybean-backend` 现有工程。版本差异见文末 §10。

## 0. 通用约定

| 项          | 约定                                                                                                                                                                                                                                                                                                                                                                               |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 菜单        | **部门管理** `dept`（`/dept`，i18n：zh-cn“部门管理” / en-us“Department Management”）> 技能画像 `dept_skill`（`/dept/skill`）> `dept_skill_dashboard` 技能看板 / `dept_skill_maintain` 人员技能维护 / `dept_skill_library` 技能库管理 / `dept_skill_compare` 团队对比（内容按部门对比）/ `dept_skill_department` 部门维护 / `dept_skill_setting` 技能设置（`/dept/skill/<page>`）。 |
| 接口前缀    | **`/deptManage/skill/`**（后端 `config/router/router.yaml` 中 service 为 `deptManage`，target 为 `skill/<接口名>`）。**没有 `/api` 前缀**                                                                                                                                                                                                                                          |
| 方法        | 查询用 **GET**（query 参数），写操作一律用 **POST**（JSON body）。**不使用 PUT/DELETE，也不使用路径参数**                                                                                                                                                                                                                                                                          |
| 鉴权        | Header `Authorization: Bearer <token>`；本模块所有接口都校验，失效时返回 `code="9999"`（前端会自动刷新 token）                                                                                                                                                                                                                                                                     |
| 响应信封    | `{"code": "0000", "msg": "", "data": ...}`；业务错误为 HTTP 200 + 非 0000 code（前端 toast `msg`）；系统错误 `code="-1"`、`msg="系统出错,请联系系统管理员！"`                                                                                                                                                                                                                      |
| 分页入参    | `current`（默认 1）、**`pageSize`**（默认 10）                                                                                                                                                                                                                                                                                                                                     |
| 分页出参    | `{"records": [], "current": 1, "size": 10, "total": 0}`                                                                                                                                                                                                                                                                                                                            |
| 命名 / 类型 | 字段用 camelCase；id 为 number；`status` 为字符串 `"1"` 启用 / `"2"` 停用；布尔用 true/false；`level` 取 1–5                                                                                                                                                                                                                                                                       |
| 时间        | 输出格式 `"YYYY-MM-DD HH:mm:ss"`，日期输出 `"YYYY-MM-DD"`；**日期入参为毫秒时间戳**                                                                                                                                                                                                                                                                                                |
| 多值 query  | 逗号分隔字符串，例如 `deptIds=1,3`                                                                                                                                                                                                                                                                                                                                                 |
| 删除        | **物理删除 + status 启停**（与 `sys_*` 等自有表一致，项目没有逻辑删除字段）                                                                                                                                                                                                                                                                                                        |

**业务错误码（E3xxx）**

| code  | 场景                                                         | msg 示例                        |
| ----- | ------------------------------------------------------------ | ------------------------------- |
| E3001 | 参数校验不通过                                               | 熟练度必须为 1–5 的整数         |
| E3002 | 记录不存在                                                   | 员工不存在: 12                  |
| E3003 | 名称或工号重复                                               | 工号已存在: DEMO1001            |
| E3004 | 类别下仍有技能，不能删除                                     | 该类别下还有 3 项技能，不能删除 |
| E3005 | 部门下仍有员工或子部门，不能删除                             | 该部门下还有 5 名员工，不能删除 |
| E3006 | 部门层级非法（上级部门是自己或自己的下级，或上级部门不存在） | 上级部门不能是本部门或其下级    |
| E3007 | 技能不存在或已停用                                           | 技能不存在或已停用: 12          |
| E3008 | 无按钮权限（后端开启按钮校验时）                             | 无操作权限                      |

**按钮权限码**（写入 `sys_menu.buttons`，前端通过 `hasAuth()` 控制）

| 页面                  | code                                                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| dept_skill_dashboard  | `B_SKILL_DASHBOARD::BTN_EXPORT`                                                                                                         |
| dept_skill_maintain   | `B_SKILL_EMP::BTN_ADD` / `BTN_EDIT` / `BTN_DELETE` / `BTN_SAVE_SKILL`                                                                   |
| dept_skill_library    | `B_SKILL_LIB::BTN_CATEGORY_ADD` / `BTN_CATEGORY_EDIT` / `BTN_CATEGORY_DELETE` / `BTN_SKILL_ADD` / `BTN_SKILL_EDIT` / `BTN_SKILL_DELETE` |
| dept_skill_department | `B_SKILL_DEPT::BTN_ADD` / `BTN_EDIT` / `BTN_DELETE`                                                                                     |
| dept_skill_setting    | `B_SKILL_SETTING::BTN_SAVE`                                                                                                             |

---

## 1. 数据模型（oms 库，表前缀统一为 `dept_skill_`）

| 实体     | 表                          | 关键字段                                                                                                  |
| -------- | --------------------------- | --------------------------------------------------------------------------------------------------------- |
| 部门     | `dept_skill_department`     | `id` `dept_name`（同级唯一）`parent_id`（0=顶级，可选树）`sort` `status` `remark` + 审计                  |
| 员工     | `dept_skill_employee`       | `id` `emp_no`（唯一）`emp_name` `dept_id` `position` `hire_date` `email` `phone` `status` `remark` + 审计 |
| 技能类别 | `dept_skill_category`       | `id` `category_name`（唯一）`sort` `status` + 审计                                                        |
| 技能     | `dept_skill`                | `id` `category_id` `skill_name`（唯一）`description` `sort` `status` + 审计                               |
| 员工技能 | `dept_skill_employee_skill` | `id`，唯一键 (`employee_id`,`skill_id`)，`level`（1–5）`certified` `cert_name` `remark` + 审计            |
| 参数     | `dept_skill_setting`        | 单行，`id=1`：`target_level`(4.0) `expert_level`(4) `gap_alert_min_experts`(3) `mastered_level`(3)        |

**统计口径**（所有看板接口共用，都受 `deptIds`、`positions` 筛选）

- 员工集合 M：`dept_skill_employee.status=1`，并按 `dept_id ∈ deptIds` 筛选（**包含所选部门的全部下级部门**）、按 `position ∈ positions` 筛选；
- 技能集合 S：`dept_skill.status=1`，且所属类别 `status=1`；
- 评估记录 R：`employee_id∈M` 且 `skill_id∈S` 的员工技能记录；
- `headcount=|M|`，`skillCount=|S|`；`coverageRate = |R|/(|M|×|S|)`（取值 0–1，保留 4 位小数，分母为 0 时取 0）；`avgLevel` = R 的 level 平均值（保留 2 位小数，R 为空时为 null）；
- 单项技能平均分 `skillAvg(s)`：该技能在 R 中的 level 平均值，**没有评估记录时按 0 计**；`toImproveCount` = S 中 `skillAvg < masteredLevel` 的技能数；
- 掌握人数：level ≥ `masteredLevel`；专家人数：level ≥ `expertLevel`。

---

## 2. 下拉选项

### GET /deptManage/skill/getFilterOptions

无参数。返回的 `data`：

```json
{
  "departments": [{ "label": "研发部", "value": 1, "children": [{ "label": "后端组", "value": 4 }] }],
  "positions": [{ "label": "后端工程师", "value": "后端工程师" }],
  "categories": [{ "label": "技术", "value": 1 }]
}
```

`departments` 只包含启用的部门，组织成树（NTreeSelect / NCascader 可以直接使用）；`positions` 为在职员工的岗位去重结果。

### GET /deptManage/skill/getAllSkills

query：`status`（默认 `"1"`）。`data` 示例：`[{"id": 1, "skillName": "Python", "categoryId": 1, "categoryName": "技术", "sort": 1}]`

---

## 3. 部门

### GET /deptManage/skill/getDepartmentTree（不分页）

query：`deptName`（模糊）、`status`。`data` 示例：

```json
[
  {
    "id": 1,
    "deptName": "研发部",
    "parentId": 0,
    "sort": 1,
    "status": "1",
    "remark": "",
    "employeeCount": 6,
    "createBy": "KenLin",
    "createTime": "...",
    "updateBy": "KenLin",
    "updateTime": "...",
    "children": [{ "id": 4, "deptName": "后端组", "parentId": 1, "...": "...", "children": [] }]
  }
]
```

`employeeCount` 只统计直属员工。按名称筛选时，命中节点的祖先节点也会一起返回，保证树结构完整。

### POST /deptManage/skill/addDepartment

`{"deptName": "研发部", "parentId": 0, "sort": 1, "status": "1", "remark": ""}`
同一上级部门下名称不能重复（重复返回 E3003）；`parentId` 必须为 0 或已存在的部门（否则返回 E3006）。

### POST /deptManage/skill/updateDepartment

`{"id": 1, "deptName": "研发部", "parentId": 0, "sort": 1, "status": "1", "remark": ""}`
`parentId` 不能是部门自身或其下级（否则返回 E3006）。

### POST /deptManage/skill/deleteDepartment

`{"id": 1}`：部门下有员工（不论状态）或有子部门时返回 E3005。

---

## 4. 员工

### GET /deptManage/skill/getEmployeeList（分页）

query：`current` `pageSize` `keyword`（模糊匹配姓名、工号、岗位）`deptId`（包含下级部门）`position` `status`。
`records[]` 示例：

```json
{
  "id": 12,
  "empNo": "DEMO1001",
  "empName": "张三",
  "deptId": 4,
  "deptName": "后端组",
  "deptPath": "研发部/后端组",
  "position": "后端工程师",
  "hireDate": "2023-03-01",
  "email": "zhangsan@example.com",
  "phone": "",
  "status": "1",
  "remark": "",
  "skillCount": 8,
  "avgLevel": 3.25,
  "createBy": "KenLin",
  "createTime": "...",
  "updateBy": "KenLin",
  "updateTime": "..."
}
```

排序：部门 sort、工号升序。

### GET /deptManage/skill/getEmployeeDetail

query：`id`（必填）。`data` 示例：

```json
{
  "id": 12,
  "empNo": "DEMO1001",
  "empName": "张三",
  "deptId": 4,
  "deptName": "后端组",
  "deptPath": "研发部/后端组",
  "position": "后端工程师",
  "hireDate": "2023-03-01",
  "email": "",
  "phone": "",
  "status": "1",
  "remark": "",
  "skills": [
    {
      "skillId": 1,
      "skillName": "Python",
      "categoryId": 1,
      "categoryName": "技术",
      "level": 4,
      "certified": true,
      "certName": "PCAP",
      "remark": "",
      "updateBy": "KenLin",
      "updateTime": "2026-11-10 10:00:00"
    }
  ],
  "categoryRadar": [{ "categoryId": 1, "categoryName": "技术", "employeeAvg": 3.5, "deptAvg": 3.1, "targetLevel": 4.0 }]
}
```

`deptAvg` 为同一部门（含下级部门）在职员工在该类别上的平均分。

### POST /deptManage/skill/addEmployee

`{"empNo": "DEMO1001", "empName": "张三", "deptId": 4, "position": "后端工程师", "hireDate": 1677628800000, "email": "", "phone": "", "status": "1", "remark": ""}`
`empNo` 与 `empName` 必填；工号唯一（重复返回 E3003）；`deptId` 必须是已存在的部门（否则返回 E3002）。返回 `data`：`{"id": 12}`。

### POST /deptManage/skill/updateEmployee

请求体与 addEmployee 相同，另加 `id`；只更新传入的非 null 字段；修改工号时同样校验唯一性。

### POST /deptManage/skill/deleteEmployee

`{"id": 12}`：在**同一事务**中删除该员工的全部技能记录和员工本身。返回 `data`：`{"deletedEmployeeSkills": 8}`。

### POST /deptManage/skill/batchDeleteEmployee

`{"ids": [12, 13]}`：任意一个 id 不存在时整体不删除（返回 E3002）；在同一事务中执行。

---

## 5. 员工技能

### POST /deptManage/skill/saveEmployeeSkills（维护页“保存”）

```json
{
  "employeeId": 12,
  "skills": [
    { "skillId": 1, "level": 4, "certified": true, "certName": "PCAP", "remark": "" },
    { "skillId": 5, "level": 2, "certified": false, "certName": "", "remark": "需要培养" }
  ]
}
```

提交的列表即为该员工技能的**最终全集**。后端在同一事务中做差异处理：多出的记录删除、新增的记录插入、**只有内容变化的记录才更新**。返回 `data`：`{"inserted": 1, "updated": 1, "deleted": 0}`。

---

## 6. 技能库

- `GET getCategoryList`（不分页，query：`status`）→ `[{"id", "categoryName", "sort", "status", "skillCount", "updateTime"}]`
- `POST addCategory` `{"categoryName", "sort", "status"}` / `POST updateCategory` `{"id", ...}` / `POST deleteCategory` `{"id"}`（类别下仍有技能时返回 E3004）
- `GET getSkillList`（分页，query：`current`、`pageSize`、`categoryId`、`keyword`、`status`）→ records `{"id", "skillName", "categoryId", "categoryName", "description", "sort", "status", "employeeCount", "updateBy", "updateTime"}`
- `POST addSkill` `{"categoryId", "skillName", "description", "sort", "status"}` / `POST updateSkill` `{"id", ...}`
- `POST deleteSkill` `{"id"}`：在同一事务中先删除相关员工技能记录，再删除技能。返回 `{"deletedEmployeeSkills": 12}`

---

## 7. 看板（GET，共用 query 参数 `deptIds`、`positions`，均可为空）

| 接口                                                                 | data                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getDashboardKpi`                                                    | `{"headcount": 15, "skillCount": 12, "coverageRate": 0.6833, "avgLevel": 3.12, "toImproveCount": 4}`                                                                                                                                             |
| `getSkillHeatmap`                                                    | `{"skills": [{"id": 1, "skillName": "Python", "categoryName": "技术"}], "rows": [{"employeeId": 12, "empName": "张三", "empNo": "DEMO1001", "deptName": "后端组", "levels": {"1": 4}}]}`（`levels` 的 key 为技能 id 字符串，未评估的技能不出现） |
| `getSkillRadar`（另有参数 `dimension`=`category`（默认）或 `skill`） | `[{"id": 1, "name": "技术", "avgLevel": 3.1, "targetLevel": 4.0}]`                                                                                                                                                                               |
| `getTopSkills`（另有参数 `limit`，默认 10，最大 50）                 | `[{"skillId": 1, "skillName": "Python", "masteredCount": 9}]`，按掌握人数降序，人数相同按 skillId 升序                                                                                                                                           |
| `getCategoryDistribution`                                            | `[{"categoryId": 1, "categoryName": "技术", "count": 58}]`（count 为评估记录数）                                                                                                                                                                 |
| `getSkillGaps`                                                       | `[{"skillId": 7, "skillName": "K8s", "categoryName": "技术", "expertCount": 1, "minExperts": 3}]`                                                                                                                                                |
| `getDeptCompare`                                                     | `{"targetLevel": 4.0, "categories": [{"id": 1, "name": "技术"}], "departments": [{"deptId": 1, "deptName": "研发部", "headcount": 6, "values": {"1": 3.4}}]}`                                                                                    |
| `exportSkillMatrix`                                                  | 文件（见下文）                                                                                                                                                                                                                                   |

- `getDeptCompare`：默认对比**顶级部门**（每个部门的数据包含其下级部门）；传入 `deptIds` 时只对比所选部门（同样包含下级）。只有 `positions` 参与员工筛选；`values` 中没有评估的类别值为 null。
- `exportSkillMatrix`：返回 `text/csv; charset=utf-8`，带 UTF-8 BOM，文件名格式 `skill-matrix-YYYYMMDD.csv`（通过 `Content-Disposition: filename*=UTF-8''...` 给出）。表头为 `工号,姓名,部门,岗位,<各技能名…>`，未评估的单元格留空。出错时仍返回 JSON 信封。

---

## 8. 参数设置

- `GET getSkillSetting` → `{"targetLevel": 4.0, "expertLevel": 4, "gapAlertMinExperts": 3, "masteredLevel": 3, "updateBy": "", "updateTime": null}`（库中没有记录时返回默认值）
- `POST updateSkillSetting` → 取值范围：`targetLevel` 1.0–5.0（最多 1 位小数）；`expertLevel`、`masteredLevel` 为 1–5 的整数；`gapAlertMinExperts` 为 0–999 的整数

## 9. 种子与后续

- 菜单种子：`asset/ai-docs/dept-skill-menu-seed.sql`（6 个页面）。示例数据：`asset/ai-docs/dept-skill-mock-seed.sql`（3 个部门：研发部、测试部、产品部；约 15 名员工，工号从 DEMO1001 起，姓名为张三、李四……，**明显是假数据，不要在生产环境执行**）。
- **后续阶段（本期不做）**：员工 Excel/CSV 批量导入（`importEmployees`，带模板下载和逐行错误报告）。

## 10. 版本变更

### v1 → v2

1. 接口前缀从 `/api/team/skill` 改为 `/teamManage/skill/<动词驼峰>`（v3 又改为 `/deptManage/skill/`）；查询用 GET，写操作用 POST。
2. 成功时 `msg` 为 `""`；新增 E3xxx 错误码；`9999` 表示 token 过期。
3. 分页参数 `size` 改为 `pageSize`。
4. 权限码改为 `B_<模块>::BTN_<动作>`。
5. 导出改为 GET 接口直接返回文件。
6. 员工技能改为整组差异保存；技能列表改为分页，并新增 `getAllSkills`。

### v2 → v3（本次）

1. **员工和部门改为自建表** `dept_skill_employee` / `dept_skill_department`（部门支持 parent_id 树）。删除 v2 的 `team_skill_member` 表，不再依赖禅道账号、`zt_user` 和 `pms_team_*`。
2. 员工主键由 `account` 改为自增 `id`；新增 `empNo`（唯一）、`empName`、`deptId`、`email`、`phone`；去掉 `teamName/teamSource/teamGroupName/memberName`。
3. 员工技能表改为 `dept_skill_employee_skill`，唯一键为 (`employee_id`,`skill_id`)；接口 `saveMemberSkills` 更名为 `saveEmployeeSkills`，参数 `account` 改为 `employeeId`。
4. 新增部门接口：`getDepartmentTree`、`addDepartment`、`updateDepartment`、`deleteDepartment`（删除拦截使用 E3005，层级非法使用 E3006）。
5. 成员接口更名为员工接口：`getEmployeeList`、`getEmployeeDetail`、`addEmployee`、`updateEmployee`、`deleteEmployee`，并新增 `batchDeleteEmployee`；**删除 `syncMembers`**；`getFilterOptions` 去掉 `teams/candidateMembers`，新增 `departments`（树）。
6. 看板筛选 `teamNames` 改为 `deptIds`（包含下级部门），去掉 `__NONE__`；`getTeamCompare` 改为 `getDeptCompare`；个人雷达图字段 `teamAvg` 改为 `deptAvg`。
7. 错误码调整：E3005 改为“部门下有员工或子部门”，E3006 改为“部门层级非法”（原 E3005“成员已存在”、E3006“禅道账号不存在”废弃）。
8. 按钮码：`B_SKILL_MEMBER::*` 改为 `B_SKILL_EMP::*`（去掉 BTN_SYNC）；新增 `B_SKILL_DEPT::*`。
9. 菜单新增第 6 个页面 `dept_skill_department`，标题为“部门维护”（因为一级菜单已叫“部门管理”，避免重名）；`dept_skill_compare` **页面标题仍为“团队对比”**，内容改为按部门对比（接口为 `getDeptCompare`）。
10. `employeeCount` 字段替代 `memberCount`；技能和员工删除时的返回字段改为 `deletedEmployeeSkills`。
11. **一级菜单显示名由“团队管理”改为“部门管理”**（i18n `route.dept`：zh-cn 为“部门管理”，en-us 为“Department Management”）。
12. **全部标识由 team 改为 dept**：路由名 `team` 改为 `dept`（路径 `/dept`），`team_skill*` 改为 `dept_skill*`（路径 `/dept/skill/<page>`，组件 `view.dept_skill_*`，前端目录 `src/views/dept/skill/`，i18n key `route.dept`、`route.dept_skill_*`）；接口前缀 `/teamManage/skill/` 改为 **`/deptManage/skill/`**（router.yaml 的 service 为 `deptManage`；Python 包按项目 snake_case 惯例命名为 `app/service/dept_manage/`、`app/api/model/dept_manage/skill/`）；数据表前缀 `team_skill_` 改为 **`dept_skill_`**。
13. 菜单种子按 route_name `dept` 幂等地查找或插入。开发前须先检查库中是否已存在 `route_name='dept'`（或 `dept%`）的菜单；如果已存在，先询问 Ken 再继续，不得擅自覆盖或改名。
