# CLAUDE.md

## 后端仓库只读（Soybean-backend）

后端仓库路径：`/Users/ken.lin/WorkSpace/Git/GitHub/DEVLHK/Soybean-backend`

- **默认只读**：除非 Ken 在会话中明确要求修改后端代码，否则不得改动后端的任何文件（model / service / DAO / router.yaml / 种子 SQL / 配置均不可写）。
- 允许的操作（只读）：读取与检索代码、执行只读验证（离线调用 service 函数、查询数据库、`py_compile` 语法检查等）。
- 需要后端变更时：在 Vault（`Docs/` 或 `Wiki/`）更新对应设计与契约说明，并产出**后端变更提示词**（目标文件、改动点、接口契约、验证方式，模板见 Vault `Templates/后端变更提示词.md`）交给 Ken 转给后端执行。
- Ken 明确说"修改后端 / 改后端代码"时才解除只读，且仅限当次明确授权的范围。

## 手机通知（Bark）

- **触发时机**：一项任务完成后；或需要 Ken 授权 / 确认 / 决策时（AskUserQuestion 之前同时发一条）。
- **全局 hooks 已配置**（~/.claude/settings.json：Stop / Notification → `~/.claude/bark-notify.sh`，
  group=ClaudeCode，key 从环境变量 BARK_KEY 读取）：回合结束与等待确认的提醒由 hook 自动发送，
  无需手动触发，本项目不要重复配置。
- **手动 curl 用于任务过程中的主动同步**（group=soybean-front；title/body 用
  `urllib.parse.quote(text, safe="")` 全编码——**body 里的 `/` 不编码会被当成路径分段导致 404**）：
  `curl -X GET 'https://api.day.app/8VJUTFRtj4ZepdmQuyK82E/<title>/<body>?group=soybean-front&ttl=600&level=timeSensitive&sound=minuet'`
- 关键参数：`level=timeSensitive`（**必须驼峰**，`time-sensitive` 会被 Bark 当默认 active、
  被专注模式静音——历史有记录但不弹横幅）；`sound=minuet` 提示音；ttl 600。
  手动通知的 group 用 `soybean-front`（与后端工程 soybean 区分）。通知内容一句话即可，
  不写密码/令牌/连接串。

## Obsidian 知识库同步（每次代码变更后必须执行）

知识库（Obsidian Vault）路径：

```
/Users/ken.lin/WorkSpace/Git/GitHub/DEVLHK/Obsidian/HSG Project Management System/Soybean/
```

结构：`Wiki/`（核心笔记：Architecture / Modules / Entities / ADR / Operations / Open-Questions.md）、`Docs/`（设计文档正式库）、`Requirements/`（Ken 提供的功能修改需求）、`Sources/`（仓库关键文件副本）、`Templates/`（模块页/实体页/ADR页模板）、`index.md`（入口）。

### 规则

1. **设计文档一律写在 Vault 的 `Docs/`**——不要在本工程内新建/恢复 docs 目录或 *.md 设计文档（工程内 docs 已迁移删除）。
   1.5 **功能修改需求在 Vault 的 `Requirements/` 目录**——Ken 把需求文件放在这里；处理需求时先读取指定文件再动手，完成后更新 Wiki 对应模块页。
2. **代码变更完成后，检查并更新 Wiki 对应页面**：
   - 接口 / 类型变更 → `Wiki/Entities/域模型-*.md`、`Wiki/Entities/API-信封与分页.md`
   - 新增页面或业务功能变化 → `Wiki/Modules/业务-*.md` 对应页
   - 请求 / 路由 / 构建 / 布局 / hooks 等基础设施变化 → 对应 `Wiki/Modules/src-*.md` 或 `Wiki/Modules/packages-*.md`
   - 环境变量增删 → `Wiki/Entities/环境变量清单.md`
   - 架构图 / 流程图受影响 → `Wiki/Architecture/*.md`
3. 每个被更新的页面：frontmatter `updated` 改为当天日期。
4. 新建 Wiki 页面：使用 `Templates/` 中的对应模板，并保证至少 2 个 `[[双链]]`（禁止孤岛笔记）。
5. 做出"为什么选 A 不选 B"的技术决策时：新建 `Wiki/ADR/ADR-0XX-标题.md`（编号顺延，用 ADR 页模板）。
6. 无法确认的信息不要编造，记入 `Wiki/Open-Questions.md`（含涉及文件与影响）。
7. Wiki 内引用源码一律写相对仓库根的路径（如 `src/service/api/project-manage.ts`）；引用设计文档用 Vault 内 `Docs/` 相对路径。
8. 删除或迁移文件时（如文档、种子 SQL）：先确认 Vault 内有对应内容或已注明"git 历史可恢复"，再执行删除，并更新 `Wiki/Open-Questions.md`。

## 公共代码与枚举规范（`common_code`）

- 后续所有需要枚举值 / 下拉字典的功能，**必须**调用 `fetchGetCommonCodeOptions(type, projectId?)`（`src/service/api/common-code.ts`，对应后端 `GET /commonCode/getOptions`）从 `oms.common_code` 动态获取，禁止在页面或组件中新增硬编码静态枚举（仅允许保留最小兜底数组防止接口返回空）。
- 全局共享枚举使用 `project_id = '*'`，项目级覆写可传入当前项目编号；后端会自动过滤 `status = 1` 并按 `sort ASC, code ASC` 排序。
