# 缺陷批量指派 数据库与接口设计（v2 · 异步指派，已确认）

> 需求来源：Ken 2026-11-22 口述需求（项目管理 > 缺陷管理 > 缺陷批量指派）。
> v2 变更（Ken 2026-11-22 确认）：批量指派改为**异步**——提交即返回流水号（状态"进行中"），后台异步执行；日志状态新增"进行中"；前端提交后自动打开指派日志并预填流水号。
> 同日追加调整（Ken 2026-11-22）：remark 随指派写入禅道 comment；写路径改为 `bug_assign.py` 自包含实现（不引用 scripts/，见 §3）；getBugList 固定排除已关闭缺陷（见 §4.2/§8-4）。
> 本文档供后端编码；前端页面按 §7 的契约对接（已按 v2 实现）。
> 依据：`docs/skill-profile/dept_manage/backend-analysis.md` 的工程惯例 + 现有代码核实（zt_bug/pms_team_member/zt_user/task_monitor 成员下拉/failed_bug 服务）。

---

## 0. 全局约定（沿用工程既有惯例）

| 项              | 约定                                                                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 接口前缀        | **`/projectManage/bugAssign/`**（router.yaml：service=`projectManage`，target=`bugAssign/<动词驼峰>`，无 `/api` 前缀）                        |
| 方法            | 查询 GET（query），写操作 POST（JSON body）；不用 PUT/DELETE/路径参数                                                                         |
| 信封            | `{"code":"0000","msg":"","data":...}`；业务错误 HTTP 200 + 非 0000；token 失效 `9999`                                                         |
| 分页            | 入参 `current`+`pageSize`；出参 `{records,current,size,total}`                                                                                |
| 多值参数        | 逗号分隔字符串（`projectIds=1948,1982`）                                                                                                      |
| 日期            | 出参 `"YYYY-MM-DD HH:mm:ss"` / `"YYYY-MM-DD"`；**入参毫秒时间戳**（时间区域控件值）                                                           |
| 状态            | TINYINT 输出字符串 `"0"/"1"/"2"/"3"`                                                                                                          |
| Python 代码位置 | `app/service/project_manage/bug_manage/`（按需求指定），model 放 `app/api/model/project_manage/bug_manage/`，DAO 放 `dao/pms_bug_assign_*.py` |
| 路由注册注意    | service 函数名全局唯一（动态 exec），`operation-id` 全局唯一（建议 `bugAssignXxx`）                                                           |

---

## 1. 数据来源（只读，不新建）

| 数据         | 来源                                                              | 说明                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 缺陷列表     | 禅道库 `zt_bug`（只读 DAO `dao/ext/zentao/zt_bug_info.py`）       | 用到列：`id, project, title, status, assignedTo, assignedDate, openedDate, deleted`；查询一律带 `deleted='0'`                                                                                                                                                                                                                                                                                                |
| 成员名单     | oms `pms_team_member`（去重 `pms_user`）+ 禅道 `zt_user.realname` | 与成员任务监控完全同源：value=禅道账号，label=realname（缺失回退 account），过滤 `CBL_` 等机器人账号（沿用 task_monitor 的 `_member_accounts` 做法）                                                                                                                                                                                                                                                         |
| 项目名单     | 禅道库 `zt_project`（id、name）                                   | 白名单见 §4.1；名称格式 `1982-CBL UAT` / `1948-CBL SIT`                                                                                                                                                                                                                                                                                                                                                      |
| 缺陷状态清单 | 禅道库 `zt_bug.status` 动态去重                                   | **2026-11-22 修正（Ken）**：本环境 zt_bug 存在扩展状态（如 `inprogress` 进行中、`pendingfortest` 待测试），并非只有标准三态。statuses 改为**动态获取**：`SELECT DISTINCT status FROM zt_bug WHERE project IN (1948,1982) AND deleted='0' AND status <> 'closed'`（closed 固定排除）；label 按已知映射翻译——`active` 激活 / `resolved` 已解决 / `inprogress` 进行中 / `pendingfortest` 待测试——未知值原样下发 |

---

## 2. 数据库设计（oms 库，2 张新表）

惯例：`utf8mb4_general_ci`、审计四字段、无逻辑删除字段；DDL 存 `asset/ai-docs/bug-assign-schema.sql`，上线前手工执行并在 `DEPLOY.md` §7 登记。

### 2.1 指派日志表 `pms_bug_assign_log`

```sql
CREATE TABLE `pms_bug_assign_log` (
  `id`            BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
  `serial_no`     VARCHAR(40)  NOT NULL COMMENT '日志流水号，BA+yyyyMMddHHmmss+4位随机，唯一',
  `bug_ids`       TEXT         NOT NULL COMMENT '本次提交的全部缺陷号，逗号分隔（快照）',
  `assignee`      CHAR(120)    NOT NULL COMMENT '指派给（禅道账号）',
  `assignee_name` VARCHAR(120) NOT NULL DEFAULT '' COMMENT '指派给（姓名快照，来自 zt_user.realname）',
  `remark`        VARCHAR(500) NOT NULL DEFAULT '' COMMENT '备注（同时随指派写入禅道评论 comment）',
  `total_count`   INT          NOT NULL DEFAULT 0 COMMENT '提交缺陷数',
  `success_count` INT          NOT NULL DEFAULT 0 COMMENT '成功数',
  `fail_count`    INT          NOT NULL DEFAULT 0 COMMENT '失败数',
  `status`        TINYINT      NOT NULL COMMENT '0 进行中（初始） / 1 全部成功 / 2 部分成功 / 3 全部失败',
  `create_by`     VARCHAR(60)  NOT NULL DEFAULT '' COMMENT '操作人（登录账号）',
  `create_time`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
  `update_by`     VARCHAR(60)  NOT NULL DEFAULT '',
  `update_time`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_serial_no` (`serial_no`),
  KEY `idx_create_time` (`create_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='缺陷批量指派日志';
```

- 日志**只插入，不更新 status 之外的字段**（指派不可撤销、失败明细重指派生成新日志）；**status 先落 `0` 进行中**，异步指派完成后更新为 1/2/3 并回填 `success_count/fail_count`；
- `create_time` 即前端"提交时间"列。

### 2.2 指派明细表 `pms_bug_assign_log_detail`

```sql
CREATE TABLE `pms_bug_assign_log_detail` (
  `id`               BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
  `log_id`           BIGINT       NOT NULL COMMENT 'pms_bug_assign_log.id',
  `serial_no`        VARCHAR(40)  NOT NULL COMMENT '冗余流水号，便于直查',
  `bug_id`           BIGINT       NOT NULL COMMENT '禅道缺陷号 zt_bug.id',
  `bug_title`        VARCHAR(500) NOT NULL DEFAULT '' COMMENT '缺陷标题快照',
  `project_id`       VARCHAR(10)  NOT NULL DEFAULT '' COMMENT '禅道项目 id 快照',
  `current_assignee` CHAR(120)    NOT NULL DEFAULT '' COMMENT '提交时禅道里的当前指派人（快照，空=未指派）',
  `planned_assignee` CHAR(120)    NOT NULL COMMENT '计划指派人（禅道账号）',
  `success`          TINYINT      NOT NULL COMMENT '1 成功 2 失败（异步指派完成后写入；成功行也写入，用于记录 current_assignee 快照）',
  `fail_reason`      VARCHAR(500) NOT NULL DEFAULT '' COMMENT '失败原因（成功行为空）',
  `create_by`        VARCHAR(60)  NOT NULL DEFAULT '',
  `create_time`      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_by`        VARCHAR(60)  NOT NULL DEFAULT '',
  `update_time`      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_log_id` (`log_id`),
  KEY `idx_serial_no` (`serial_no`),
  KEY `idx_bug_id` (`bug_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='缺陷批量指派明细';
```

---

## 3. 禅道指派的写路径（方案 B · 自包含实现）

结论（Ken，2026-11-22）：**不走直连写库，沿用"模拟前端登录调用禅道 API"的机制进行指派**；
实现于 2026-11-22 由"复用 scripts/pms_deploy_robot.py"调整为 **`bug_assign.py` 内自包含实现**
（方法与凭据复制自该脚本的 Zentao 类，Ken 要求不引用 scripts/ 内容，防止脚本随时变更影响本模块）。

- 客户端 `ZenTaoClient`（`app/service/project_manage/bug_manage/bug_assign.py`）：`login()` 走
  `api.php?m=user&f=apilogin`（DeployRobot + md5 签名）换取 `zentaosid_impl` 会话；
  `assign_bug()` 模拟前端 POST `bug-assignTo-{id}.html`；指派前做运行时状态复查（已关闭则拒绝）；
- 备注随指派写入禅道：作为指派表单的 `comment` 字段提交（等同页面指派时填写的评论框），同时记录日志 `remark` 字段；
- **单条失败不中断其余**，逐条写明细，`fail_reason` 取 API 返回的错误信息；
- ⚠ 凭据与 `pms_deploy_robot.py` 为两份独立副本，修改其中一份需同步另一份（TODO：后续移到配置）；
- 已否决方案 A（直连 `UPDATE zt_bug`）：禅道库账号只读，且绕过禅道应用层逻辑。

---

## 4. 接口设计

### 4.1 GET `/projectManage/bugAssign/getFilterOptions` — 搜索区下拉选项

无入参。`data`：

```json
{
  "members": [{ "label": "张三", "value": "zhangsan" }],
  "statuses": [
    { "label": "激活", "value": "active" },
    { "label": "已解决", "value": "resolved" },
    { "label": "进行中", "value": "inprogress" },
    { "label": "待测试", "value": "pendingfortest" }
  ],
  "bugUrlTemplate": "http://zentao.xxx.com/bug-view-{id}.html"
}
```

- **statuses 动态获取（2026-11-22 修正）**：按项目从 zt_bug `DISTINCT status`、排除 `closed` 后下发（含 inprogress/pendingfortest 等扩展状态）；label 按已知映射翻译、未知值原样下发；getBugList 仍固定排除 closed（§4.2）；
- **项目选项不在本接口**：已确认由前端常量维护（`1982-CBL UAT` / `1948-CBL SIT`，默认选中 `1982`），查询时前端把选中的项目 id 上送 `projectIds`；
- `bugUrlTemplate`：禅道访问地址模板，前端拼缺陷 ID 超链接（`{id}` 占位），地址来源后端配置，避免前端写死环境地址。

### 4.2 GET `/projectManage/bugAssign/getBugList` — 缺陷列表（分页）

| 参数                   | 必填 | 说明                                                                                             |
| ---------------------- | ---- | ------------------------------------------------------------------------------------------------ |
| `current` / `pageSize` | ✅   | 分页                                                                                             |
| `projectIds`           | ✅   | 逗号分隔禅道项目 id，`zt_bug.project IN (...)`；取值来自前端常量选项（1982/1948）                |
| `members`              | –    | 逗号分隔禅道账号，`zt_bug.assignedTo IN (...)`                                                   |
| `statuses`             | –    | 逗号分隔状态，`zt_bug.status IN (...)`                                                           |
| `bugIds`               | –    | 逗号分隔缺陷号（前端把"缺陷清单"多行文本按换行/逗号/空格拆分、去重、仅留数字后拼串）；`IN (...)` |

互斥规则（前端保证：缺陷清单与 成员/状态 二选一）：**后端防呆——`bugIds` 非空时忽略 `members`、`statuses`**。
**固定排除已关闭缺陷**（SQL 恒带 `status <> 'closed'`；2026-11-22 Ken 要求，`statuses` 再传 closed 也查不到，
`bugIds` 指向已关闭缺陷时同样不返回）。
排序固定：`order by openedDate asc, id asc`（最先创建在前）。
出参 `records[]`：

```json
{
  "bugId": 30521,
  "projectId": "1982",
  "bugTitle": "UAT-xxx页面报错",
  "openedDate": "2026-11-01",
  "currentAssignee": "zhangsan",
  "currentAssigneeName": "张三",
  "assignedDate": "2026-11-18 14:32:10",
  "status": "active"
}
```

- `openedDate` 输出 `"YYYY-MM-DD"`（需求"缺陷创建日期"）；`assignedDate` 输出 `"YYYY-MM-DD HH:mm:ss"`，可为 `null`（从未指派）；
- `currentAssigneeName`：`zt_user.realname` 映射，缺失回退账号；`status` 原样输出字符串（前端用下拉清单翻译为中文标签）。

### 4.3 POST `/projectManage/bugAssign/assignBugs` — 批量指派（**异步**）

```json
{ "bugIds": [30521, 30522], "assignee": "lisi", "remark": "11月下旬集中清理" }
```

| 校验（同步，拒绝时不落日志）           | 失败返回 |
| -------------------------------------- | -------- |
| `bugIds` 非空、去重后 ≤ **100** 条     | `E4001`  |
| `assignee` 在 `pms_team_member` 名单内 | `E4003`  |
| 全部缺陷都不存在/已删除                | `E4004`  |
| 全部缺陷都是已关闭（`closed`）         | `E4007`  |

**异步流程（v2）**：

1. 同步校验通过后：生成流水号，落 `pms_bug_assign_log`（`status=0` 进行中），**立即返回** `{serialNo, status:"0", totalCount}`；
2. 后台任务逐条调禅道 API 指派（§3 自包含 `ZenTaoClient`），**备注 remark 作为 comment 随指派写入禅道**；**单条失败不中断**；逐条写明细（成功行也写，记录 `current_assignee` 快照；失败写 `fail_reason`）；
3. 全部处理完后更新日志 `status`（1/2/3）与 `success_count/fail_count`；
4. 前端拿流水号即可查指派日志看到"进行中"，刷新查看最终结果；明细仅在完成后可查（进行中时失败明细列表为空）。

返回 `data`：

```json
{ "serialNo": "BA20261122103015A1B2", "status": "0", "totalCount": 10 }
```

### 4.4 GET `/projectManage/bugAssign/getAssignLogList` — 指派日志（分页）

| 参数                    | 必填 | 说明                                                                                                                        |
| ----------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------- |
| `current` / `pageSize`  | ✅   | 分页                                                                                                                        |
| `startTime` / `endTime` | –    | **毫秒时间戳**（时间区域控件）；后端将 startTime 取当日 00:00:00、endTime 取当日 23:59:59 后按 `create_time` 过滤（含当天） |
| `serialNo`              | –    | 流水号精确匹配                                                                                                              |

排序：`create_time desc, id desc`（新的在前）。
状态枚举：`0` 进行中（蓝色）/ `1` 全部成功（绿）/ `2` 部分成功（橙）/ `3` 全部失败（红）；操作列"失败明细"按钮**仅 status=2/3 可点**（进行中明细尚未生成）。
出参 `records[]`：

```json
{
  "id": 1,
  "serialNo": "BA20261122103015A1B2",
  "submitTime": "2026-11-22 10:30:15",
  "status": "2",
  "totalCount": 10,
  "successCount": 8,
  "failCount": 2,
  "assignee": "lisi",
  "assigneeName": "李四",
  "remark": "11月下旬集中清理",
  "createBy": "KenLin"
}
```

### 4.5 GET `/projectManage/bugAssign/getAssignLogFailList` — 失败明细（分页）

| 参数                   | 必填 | 说明                             |
| ---------------------- | ---- | -------------------------------- |
| `current` / `pageSize` | ✅   | 分页                             |
| `serialNo`             | ✅   | 只返回 `success=2`（失败）的明细 |

出参 `records[]`：

```json
{
  "id": 12,
  "serialNo": "BA20261122103015A1B2",
  "bugId": 30522,
  "bugTitle": "UAT-xxx页面报错",
  "currentAssignee": "zhangsan",
  "plannedAssignee": "lisi",
  "failReason": "禅道写库失败"
}
```

失败明细页的"批量指派"= 前端把这些 `bugId` 再次调 §4.3（**生成新流水号、写新日志**， planned_assignee 取本行 `plannedAssignee`）。

---

## 5. 错误码（E3xxx 已被技能画像占用，本模块用 E4xxx）

| code  | 场景                                                     | msg 示例                               |
| ----- | -------------------------------------------------------- | -------------------------------------- |
| E4001 | 参数校验不通过                                           | 缺陷清单不能为空 / 单次最多指派 100 条 |
| E4002 | 缺陷不存在或已删除（批量中部分失败时记明细，不整体报错） | 缺陷不存在或已删除: 30521              |
| E4003 | 指派人不在成员名单                                       | 指派人不在成员名单: lisi               |
| E4004 | 提交的缺陷全部无效                                       | 提交的缺陷全部无效，未生成指派日志     |
| E4005 | 禅道 API 调用失败（整体性失败，如登录失败）              | 禅道 API 调用失败，请联系管理员        |
| E4006 | 流水号不存在                                             | 指派日志不存在: BAxxx                  |
| E4007 | 提交的缺陷全部为已关闭                                   | 已关闭缺陷不允许指派，未生成指派日志   |

---

## 6. 菜单与按钮权限（已落地）

- **种子文件已落在后端工程：`asset/ai-docs/bug-assign-menu-seed.sql`**（幂等可重复执行，含父菜单核对、R_SUPER 含祖先链授权、执行后验证 SQL）；
- 菜单挂载：父菜单按 `route_name='project-manage_bug-manage'`（缺陷管理）定位，**不写死 id**；
- 菜单项：`route_name='project-manage_bug-manage_bug-assign'`，`route_path='/project-manage/bug-manage/bug-assign'`，`component='view.project-manage_bug-manage_bug-assign'`，`route_props`: `{ "i18nKey": "route.project-manage_bug-manage_bug-assign", "order": 3 }`；
- `buttons` JSON：`B_BUG_ASSIGN::BTN_BATCH_ASSIGN`（批量指派）/ `B_BUG_ASSIGN::BTN_LOG`（指派日志）/ `B_BUG_ASSIGN::BTN_REASSIGN`（失败明细重新指派）；
- 幂等：`INSERT IGNORE`（靠 `uk_route_name`），并按既有惯例补 `sys_role_menu` 的 R_SUPER 授权 SELECT。
- i18n：zh-cn `缺陷批量指派` / en-us `Bug Batch Assignment`（key `route.project-manage_bug-manage_bug-assign`）。

---

## 7. 前端对接要点（契约摘要，供下阶段开发）

| 项       | 约定                                                                                                                                                                                                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 页面     | `src/views/project-manage/bug-manage/bug-assign/index.vue`，route key `project-manage_bug-manage_bug-assign`                                                                                                                                                                                                                                                                               |
| 搜索框   | 默认展开；项目多选必填，**选项为前端常量**（`1982-CBL UAT` / `1948-CBL SIT`，默认 `1982`）；成员/状态多选选填（接口下发）；缺陷清单 textarea 选填；**与成员/状态互斥**（输入缺陷清单清空另两者，反之亦然）；重置=恢复默认（项目回到 `1982`，其余清空）                                                                                                                                     |
| 列表     | 多选；列：缺陷ID（`bugUrlTemplate` 超链接，新窗口）、缺陷标题（列宽约为原设计 60%，超长省略号 + 悬浮显示全量）、缺陷创建日期、当前指派人、最后指派时间、缺陷状态（按 statuses 清单翻译）；默认排序=创建日期升序（后端固定）；**列表卡片固定占满剩余高度、不随数据量变化——分页选大页数时表体在列表内滚动，分页器固定在表格底部**（移动端随页面自然滚动）；每页条数选项 **10/20/50/100/200** |
| 批量指派 | 选中记录才可点；弹窗（备注 textarea 选填 + 指派给单选必填）；提交调 `assignBugs`（异步，返回即 toast"已提交后台指派（流水号 xxx）"），**自动打开指派日志弹窗并预填该流水号**，状态列先显示"进行中"，刷新查询可见最终结果；列表固定不展示已关闭缺陷，指派接口仍保留逐条拒绝 closed 的兜底（防查询与提交之间状态变化）                                                                       |
| 指派日志 | 弹窗查询页：查询区"时间区域 / 流水号"标签与控件**成组同行显示**（窄屏时整组换行，不会标签与输入框分离）；时间区域 NDatePicker `daterange`（毫秒时间戳）、流水号文本；状态列：0 进行中 / 1 全部成功 / 2 部分成功 / 3 全部失败；操作列"失败明细"仅 status=2/3 可点；每页条数选项 **10/20/50/100/200**                                                                                        |
| 失败明细 | 弹窗表格：多选 + 批量指派按钮（复用指派弹窗，`plannedAssignee` 可改）；每页条数选项 **10/20/50/100/200**                                                                                                                                                                                                                                                                                   |
| 弹窗控制 | 三个弹窗全部 `:mask-closable="false"` `:close-on-esc="false"`（点击窗口外不关闭，仅取消/关闭按钮可关）                                                                                                                                                                                                                                                                                     |

---

## 8. 已确认决策（Ken，2026-11-22，v1 定稿）

| #   | 事项                                | 结论                                                                                                                                                                                                                            |
| --- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 禅道写路径                          | **方案 B**：~~复用后端已有的禅道 API 脚本~~（**2026-11-22 调整：改为 `bug_assign.py` 自包含实现，不引用 scripts/ 内容**，机制不变，见 §3）                                                                                      |
| 2   | 项目选项来源                        | **前端常量**（1982-CBL UAT / 1948-CBL SIT，默认 1982），不做后端白名单；查询时前端上送 `projectIds`                                                                                                                             |
| 3   | 缺陷状态取值                        | 仅禅道标准三态 `active/resolved/closed`，无自定义值                                                                                                                                                                             |
| 4   | 指派范围                            | **不含已关闭**：~~closed 缺陷可查询~~（**2026-11-22 调整：getBugList 固定排除 closed**）；指派时逐条拒绝保留（明细失败原因"已关闭缺陷不允许指派"；全部为 closed 时整体拒绝 `E4007` 不落日志），作为查询与提交之间状态变化的兜底 |
| 5   | 单次上限                            | **100 条**（E4001）                                                                                                                                                                                                             |
| 6   | 失败明细重指派                      | 生成新流水号、写新日志，符合预期                                                                                                                                                                                                |
| 7   | **指派执行模式（v2）**              | **异步**：`assignBugs` 同步校验后落"进行中"日志并立即返回流水号，后台逐条调禅道 API；日志状态枚举扩为 `0 进行中 / 1 全部成功 / 2 部分成功 / 3 全部失败`；前端提交后自动打开指派日志并预填流水号                                 |
| 8   | **缺陷状态清单（2026-11-22 修正）** | 本环境 zt_bug 有扩展状态（`inprogress`/`pendingfortest` 等），statuses 改为按项目 `DISTINCT status` **动态获取**（固定排除 closed），后端不再写死常量；label 已知映射翻译、未知值回退原样下发                                   |

后端编码注意事项沿用 `docs/skill-profile/dept_manage/backend-analysis.md`（信封/分页/命名/动态路由注册/422 规避/审计字段），本模块 Python 目录为 `app/service/project_manage/bug_manage/`。
