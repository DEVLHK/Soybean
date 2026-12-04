# CLAUDE.md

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
