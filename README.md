# ZaJi · GitHub 开源项目收藏夹

一个轻量、极简的个人 GitHub 开源项目收集与分类网页，无需后端即可直接部署在 GitHub Pages 上使用。

## 功能特性

- **个人账户独立收藏**：首次打开会引导绑定自己的 GitHub 用户名（也可跳过先看示例列表）。每个账号拥有独立的数据空间，只显示该账号自己的收藏。
- **Star 自动收藏**：绑定账号后，每次打开网页或切回标签页时自动检测你新点的 GitHub Star 并加入收藏（手动删除过的仓库会被记录在忽略列表中，不会重复加回）。
- **私有 Gist 跨设备同步（可选）**：填写勾选 `gist` 权限的 GitHub Token（仅保存在当前浏览器）后，收藏改动会自动同步到你自己的私有 Gist，实现手机与电脑互通，并提升 API 限额。
- **网页内直接管理**：支持添加、编辑、置顶、删除开源项目（删除后支持一键撤销）、状态标记（在用/待试/备用/弃用）与仓库健康度展示（协议、最近更新、归档警示）。
- **自动读取 GitHub 信息**：粘贴 `https://github.com/owner/repo` 或 `owner/repo`，一键拉取项目名称、语言、Star 数、协议、最近更新、官网与标签，支持重复检测。
- **分类与高效检索**：支持自定义分类（新增/重命名/删除）、状态/语言/标签多维筛选、实时全文搜索（快捷键 `/`）、多种排序方式以及网格/列表视图切换。
- **亮暗色液态玻璃主题与 JSON 备份**：基于 Hallmark **Refract** 主题的液态玻璃风格（半透明磨砂折射、镜面内高光边、水光焦散背景，支持亮/暗色切换），随时可导出或导入 JSON 备份。

## 开启 GitHub Pages 在线访问

1. 打开仓库页面：`https://github.com/00700-x/ZaJi/settings/pages`
2. 在 **Build and deployment → Source** 中选择 **GitHub Actions**。
3. 之后每次推送到 `main` 分支，仓库会自动部署到：
   `https://00700-x.github.io/ZaJi/`

## 目录结构

```text
.
├── index.html                   # 页面主入口
├── styles/index.css             # 极简科技风样式（支持亮/暗色主题）
├── scripts/app.js               # 核心逻辑（检索、增删改、GitHub API、导入导出）
├── data/projects.json           # 仓库默认项目数据（导出后可覆盖此文件同步）
└── .github/workflows/pages.yml  # GitHub Pages 自动部署工作流
```
