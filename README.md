# ZaJi · GitHub 开源项目收藏夹

一个轻量、极简的个人 GitHub 开源项目收集与分类网页，无需后端即可直接部署在 GitHub Pages 上使用。

## 功能特性

- **网页内直接管理**：支持添加、编辑、置顶、删除开源项目（删除后支持一键撤销）。
- **自动读取 GitHub 信息**：粘贴 `https://github.com/owner/repo` 或 `owner/repo`，一键拉取项目名称、语言、Star 数、官网与主题标签。
- **分类与高效检索**：支持自定义分类、标签筛选、实时全文搜索（快捷键 `/`）、多种排序方式以及卡片/列表视图切换。
- **亮暗色主题**：默认跟随系统，也可手动切换。
- **JSON 备份与多端同步**：网页内的改动会实时保存在浏览器 `localStorage`；点击右上角 **「备份」** 可下载或复制 `projects.json`，替换仓库中的 `data/projects.json` 并提交即可同步到所有设备。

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
