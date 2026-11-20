# 给 Claude Code 的前端开发提示词（Soybean Admin · 部门管理 > 技能画像 · v3）

> 使用方式：在 `/Users/ken.lin/WorkSpace/Git/GitHub/DEVLHK/Soybean` 目录启动 Claude Code，把下面整段发给它，同时把 `index.html`（原型）和 `api-contract.md`（**v3**）放到项目中（例如 `docs/skill-profile/`）。
> v3 说明：员工和部门由本模块自建，不再使用禅道账号；菜单、路由和接口统一使用 `dept` 前缀。一切以 v3 契约为准。

---

你在一个基于 **Soybean Admin**（Vue3 + Vite + TypeScript + NaiveUI + UnoCSS + Pinia + elegant-router，pnpm monorepo）的项目中工作。请开发“**部门管理 > 技能画像**”模块。后端是 `Soybean-backend`（FastAPI），菜单由后端 `sys_menu` 动态下发。

## 第一步：先熟悉项目，不要急着写代码

1. 阅读：`package.json`；`.env*`（`VITE_AUTH_ROUTE_MODE`、`VITE_SERVICE_BASE_URL`、`VITE_SERVICE_SUCCESS_CODE`、登出码和过期码）；`src/router`、`build/plugins/router.ts`；`src/service/request`、`src/service/api`、`src/typings/api`、`src/locales`；`src/hooks/common/table.ts`、`src/hooks/business/auth.ts`（`hasAuth`）；**已对接这个后端的页面**（“项目管理”下的失败缺陷点评、成员任务监控，`manage/user`、`manage/menu`，其中菜单管理页可作为树形表格的参考）。
2. 总结项目约定：动态路由中 `view.xxx` 的映射方式、请求封装、表格 hooks 的分页参数名、国际化、图标写法、eslint 规则。
3. 确认后端约定（契约 §0）：
   - 接口前缀为 `/deptManage/skill/`，**没有 `/api`**。查询用 GET（参数放 query），写操作一律用 POST（JSON body），**不使用 PUT/DELETE/路径参数**。
   - 响应格式 `{code, msg, data}`：成功码为 `"0000"`，`msg` 为 `""`；业务错误为 HTTP 200 + `E3xxx`，直接 toast `msg`；`9999` 表示 token 过期，由现有封装自动刷新。
   - 分页入参 **`current` + `pageSize`**，出参 `{records, current, size, total}`。如果 `useTable` 默认使用 `size`，参照“项目管理”页面的写法做适配。
   - `status` 为字符串 `"1"`/`"2"`；日期**入参**为毫秒时间戳（NDatePicker 的值），出参为 `"YYYY-MM-DD"`；多选参数用逗号拼接。
4. 先把总结和开发计划交给我确认，再开始写代码。

## 需求来源

- 交互原型：`docs/skill-profile/index.html`。UI 以 Soybean 现有主题为准，不要照搬原型的 CSS。
- 接口契约：`docs/skill-profile/api-contract.md`（v3）。

## 菜单结构（后端种子已包含；前端页面文件和路由名必须一致）

- 一级菜单“**部门管理**”：`dept`，路径 `/dept`，i18nKey `route.dept`（zh-cn 为“部门管理”，en-us 为“Department Management”）。
- 二级菜单“技能画像”：`dept_skill`，路径 `/dept/skill`，i18nKey `route.dept_skill`。
- 6 个页面，文件为 `src/views/dept/skill/<page>/index.vue`，组件为 `view.dept_skill_<page>`：
  - `dept_skill_dashboard` 技能看板（order 1，默认子页）
  - `dept_skill_maintain` 人员技能维护
  - `dept_skill_library` 技能库管理
  - `dept_skill_compare` **团队对比**（页面标题保持“团队对比”，内容按部门对比）
  - `dept_skill_department` **部门维护**（独立的第 6 个页面；为避免和一级菜单“部门管理”重名，标题使用“部门维护”）
  - `dept_skill_setting` 技能设置
- 在 `src/locales/langs/zh-cn.ts` 和 `en-us.ts` 的 `route` 中补齐以上 8 个 key（en-us 建议：Department Management / Skill Profile / Skill Dashboard / Employee Skills / Skill Library / Team Comparison / Departments / Skill Settings）。

## 按钮权限（用 `hasAuth()` 控制显示）

| 页面         | code                                                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| 看板         | `B_SKILL_DASHBOARD::BTN_EXPORT`                                                                                                         |
| 人员技能维护 | `B_SKILL_EMP::BTN_ADD` / `BTN_EDIT` / `BTN_DELETE` / `BTN_SAVE_SKILL`                                                                   |
| 技能库       | `B_SKILL_LIB::BTN_CATEGORY_ADD` / `BTN_CATEGORY_EDIT` / `BTN_CATEGORY_DELETE` / `BTN_SKILL_ADD` / `BTN_SKILL_EDIT` / `BTN_SKILL_DELETE` |
| 部门维护     | `B_SKILL_DEPT::BTN_ADD` / `BTN_EDIT` / `BTN_DELETE`                                                                                     |
| 设置         | `B_SKILL_SETTING::BTN_SAVE`                                                                                                             |

后端可能返回 `E3008 无操作权限`，按普通业务错误 toast 即可。

## 要开发的页面

1. **技能看板** `dept_skill_dashboard`
   - 筛选：部门（NTreeSelect 多选，数据来自 `getFilterOptions.departments`；选中的部门包含其下级部门）和岗位（多选），对应参数 `deptIds`、`positions`。筛选变化后并行刷新全部看板接口。
   - KPI 卡片（`getDashboardKpi`）：人数、技能覆盖率（`coverageRate` 取值 0–1，显示为百分比）、平均熟练度（为 null 时显示“-”）、待提升技能数。
   - 员工×技能热力图（`getSkillHeatmap`，按 1–5 级色阶显示，`levels` 的 key 为技能 id 字符串）；点击某行跳转到 `dept_skill_maintain?employeeId=<id>`。
   - 部门平均与目标的雷达图（`getSkillRadar`）、Top10 技能（`getTopSkills`）、技能类别环形图（`getCategoryDistribution`）、技能缺口预警（`getSkillGaps`）。
   - 导出（`GET exportSkillMatrix`，参数与当前筛选一致）：通过项目请求封装以 `responseType: 'blob'` 获取并携带 token。如果返回 blob 的类型是 `application/json`，按错误信封解析并 toast；否则按 `Content-Disposition` 中的文件名下载。
   - 图表使用项目已集成的 ECharts（`src/hooks/common/echarts.ts`）。
2. **人员技能维护** `dept_skill_maintain`
   - 左侧：部门树（`getFilterOptions.departments`，点击节点按“该部门及其下级部门”过滤）+ 员工列表（`getEmployeeList`：关键字匹配姓名、工号、岗位，另有岗位、状态筛选，分页）；“新增员工”按钮。
   - 员工新增/编辑表单（抽屉或弹窗）：工号（必填、唯一）、姓名（必填）、部门（NTreeSelect 必选）、岗位、入职日期（NDatePicker，提交毫秒时间戳）、邮箱、电话、状态（在职/停用）、备注。删除员工前需要二次确认，并提示会同时删除其全部技能评估。列表支持勾选后批量删除（`batchDeleteEmployee`）。
   - 右侧（`getEmployeeDetail`）：员工信息卡（显示 `deptPath`）；技能表格（NDataTable 列：类别、技能、熟练度用 NRate 1–5 直接点选、认证开关及认证名称、备注、最近更新人/时间、移除）。
   - “添加技能”弹窗：数据来自 `getAllSkills`，按类别分组，排除员工已有的技能。
   - 草稿模式：有改动时显示“未保存”标记；点击“保存”调用 `saveEmployeeSkills`，提交**完整列表**，成功后 toast“新增 x / 修改 y / 删除 z”并重新加载；“取消”撤销改动；有未保存改动时，切换员工或离开页面需要确认。
   - 个人雷达图：`categoryRadar` 中的 `employeeAvg`、`deptAvg`、`targetLevel` 三者对比。
   - 支持路由 query `?employeeId=` 直接定位到员工。
3. **技能库管理** `dept_skill_library`：左侧为类别列表（`getCategoryList`），右侧为技能分页表（`getSkillList`，显示 `employeeCount`）。新增和编辑都用抽屉表单。删除技能前提示“将同时删除 N 条员工评估”；删除仍有技能的类别时，展示后端返回的 E3004 错误信息。
4. **团队对比** `dept_skill_compare`（标题保持“团队对比”）：调用 `getDeptCompare`，支持岗位筛选和部门多选（不选时对比所有顶级部门）。展示分组柱状图（x 轴为技能类别，系列为部门，带 `targetLevel` 目标线）和汇总表（部门、人数、各类别均值，null 显示“-”）。
5. **部门维护** `dept_skill_department`：用树形表格展示 `getDepartmentTree`（支持按名称搜索和按状态筛选），显示直属员工数。支持新增顶级部门、新增子部门、编辑（上级部门用 NTreeSelect，需禁用自身及其下级节点）、删除（二次确认；如果下面还有员工或子部门，展示后端返回的 E3005 信息）。
6. **技能设置** `dept_skill_setting`：调用 `getSkillSetting` / `updateSkillSetting`。表单项：目标等级（1.0–5.0，步长 0.1）、专家等级（1–5）、缺口预警人数（0–999）、掌握等级（1–5）；在表单下方显示最近修改人和修改时间。原型中的“重置本地数据”功能删除。

## 技术要求

- API 写在 `src/service/api/dept-skill.ts`（函数命名示例：`fetchSkillEmployeeList`、`fetchSaveEmployeeSkills`、`fetchSkillDepartmentTree`），类型写在 `src/typings/api/dept-skill.d.ts`（命名空间 `Api.DeptSkill`），URL 与契约完全一致。
- 列表页使用 `useTable`、`useTableOperate` 等 hooks；所有文案都要国际化（zh-cn 和 en-us 都要补）；图标使用 iconify。
- 组件拆分到 `src/views/dept/skill/<page>/modules/`；图表和部门选择器封装成可复用组件。
- 后端未就绪时，可以用 `src/service/api/dept-skill.mock.ts` 提供与 v3 契约一致的示例数据：部门为研发部、测试部、产品部，员工为张三、李四……，工号从 DEMO1001 起。数据必须一眼能看出是假数据，并通过开关切换。
- 保持 TypeScript 严格类型，不使用 `any`；`pnpm lint` 和 `pnpm typecheck` 都不能有报错。
- **后续阶段（本期不做）**：员工 Excel/CSV 导入。

## 交付与验收

- 每完成一个页面就自测，并简要说明改动的文件。全部完成后给出：新增/修改文件清单、本地运行方法、待后端联调的点、与契约不一致的地方。
- 验收标准：
  - R_SUPER 账号登录后，侧边栏出现“部门管理 > 技能画像”及其下 6 个页面，面包屑正确。
  - 依次新建部门、新建员工、给员工打分并保存后，看板的 KPI 和热力图随之更新。
  - 选择上级部门后，其下级部门的员工也被统计。
  - 删除有员工的部门时被拦截并提示。
  - 导出的 CSV 用 Excel 打开中文不乱码。
  - 没有对应权限的角色看不到相应按钮。
  - 中英文切换、暗色主题显示正常。
