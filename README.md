# 技术博客

用 [Astro](https://astro.build) 构建的极简技术博客，输出纯静态站点，托管在 GitHub Pages。

- 写文章只要一个 Markdown 文件
- 构建产物零 JavaScript（除了主题切换那一小段内联脚本）
- 自带文章列表、标签页、RSS、Sitemap、站内目录、明暗主题
- 推送即发布，不需要服务器

---

## 一、本地跑起来

```bash
npm install       # 第一次需要
npm run dev       # 开发模式，改文件自动刷新 → http://localhost:4321
npm run build     # 构建到 dist/
npm run preview   # 预览构建结果
```

## 二、改掉站点身份

打开 `src/consts.ts`，改这几处：

```ts
export const SITE = {
  title: '舍予的技术笔记',       // 站点名，显示在页头和标签页
  description: '嵌入式软件、...', // 首页副标题
  author: '舍予',               // 作者名
  lang: 'zh-CN',
  nav: [...],                   // 页头导航
  social: [{ label: 'GitHub', href: 'https://github.com/你的用户名' }],
};
```

顺手把 `src/pages/about.astro` 里的自我介绍换成你自己的。

## 三、写文章

在 `src/content/blog/` 下新建 `任意文件名.md`，文件名会成为 URL：

```
src/content/blog/pid-tuning.md  →  /blog/pid-tuning/
```

文件头必须有这段 frontmatter：

```yaml
---
title: '文章标题'
description: '一句话摘要，列表页和搜索结果都会用'
pubDate: 2026-12-01
tags: ['C2000', '控制算法']
draft: false          # true 时只在本地可见，不会被发布
---
```

正文照常写 Markdown：标题、列表、表格、代码块（带语法高亮）、引用块都支持。
二级和三级标题会自动生成右侧目录。

## 四、部署到 GitHub Pages

### 1. 决定仓库名和站点地址

这决定了 `astro.config.mjs` 里的 `base`，**这一步错了整站会 404**。

| 仓库名 | 访问地址 | 配置 |
| --- | --- | --- |
| `<用户名>.github.io` | `https://<用户名>.github.io/` | `SITE='https://<用户名>.github.io'`、`BASE='/'` |
| 其他任意名字，如 `blog` | `https://<用户名>.github.io/blog/` | `SITE='https://<用户名>.github.io'`、`BASE='/blog'` |

> **建议直接用 `<用户名>.github.io` 当仓库名。** 这是 GitHub 唯一会给你根路径的仓库名，
> 文章地址会是干净的 `https://<用户名>.github.io/blog/文章名/`。
>
> 如果仓库叫 `blog`，同样的文章会变成 `https://<用户名>.github.io/blog/blog/文章名/`
> ——因为仓库名（base）和站内的 `/blog/` 路由撞在一起了。功能正常，只是地址难看。

打开 `astro.config.mjs` 改这两行：

```js
const SITE = 'https://你的用户名.github.io';
const BASE = '/';        // 子路径部署改成 '/仓库名'
```

> 站内所有链接都经过 `src/lib/url.ts` 的 `url()` 自动加前缀，所以只改这一处就够。
> 但**文章正文里手写的绝对路径链接**（比如 `[点这里](/about/)`）不会被处理，需要写成
> `[...](`${import.meta.env.BASE_URL}about/)` 或者干脆用相对路径。

### 2. 建仓库并推送

在 GitHub 上新建一个仓库（**不要**勾选自动生成 README），然后在本地：

```bash
# 本机第一次用 Git 才需要这两行，换成你自己的信息
git config --global user.name "你的名字"
git config --global user.email "你的邮箱"

git init
git add .
git commit -m "初始化博客"
git branch -M main
git remote add origin https://github.com/你的用户名/仓库名.git
git push -u origin main
```

> 备注：这个目录我已经执行过 `git init` 并把文件全部暂存好了。
> 所以你只需要配置上面的身份信息，然后从 `git commit` 开始执行。

### 3. 开启 Pages（关键）

进入仓库 **Settings → Pages**：

- **Source** 选择 **GitHub Actions**
- 不要选 "Deploy from a branch"（本项目用 Actions 构建，选分支会失败）

### 4. 等第一次构建

打开仓库的 **Actions** 标签，找到 `Deploy to GitHub Pages`，等它变绿（约 30 秒到 1 分钟）。
之后访问你的地址就能看到站点了。

以后每次 `git push` 到 `main` 都会自动重新构建发布，不需要任何手动操作。

## 五、常用定制

**改颜色和字号** — 全站样式都在 `src/styles/global.css` 顶部的设计令牌里：

```css
:root {
  --bg: #ffffff;      /* 背景 */
  --fg: #17181a;      /* 正文 */
  --accent: #1450d8;  /* 强调色：链接、悬停 */
  --w-prose: 44rem;   /* 正文最大宽度 */
}
```

改完这一处，亮色和暗色模式都跟着变（暗色令牌在下面几行）。

**绑定自定义域名** — 在 **Settings → Pages → Custom domain** 里填。
不要靠往 `public/` 放 CNAME 文件，Actions 部署每次都会覆盖。
配好后记得把 `astro.config.mjs` 的 `SITE` 改成你的域名。

**加评论系统** — 推荐 [giscus](https://giscus.app)，基于 GitHub Discussions，无后端。
在 `src/pages/blog/[...slug].astro` 的 `post-footer` 里加一段 script 即可。

## 六、目录结构

```
├── astro.config.mjs          站点地址、base、集成配置
├── .github/workflows/deploy.yml   GitHub Actions 自动部署
├── src/
│   ├── consts.ts             站点信息（标题/作者/导航）
│   ├── content.config.ts     文章 frontmatter 的校验规则
│   ├── content/blog/         所有文章（.md）
│   ├── layouts/BaseLayout    页面骨架、SEO 元信息、主题脚本
│   ├── components/           页头、页脚、文章列表
│   ├── pages/
│   │   ├── index.astro       首页（置顶文章 + 列表 + 专题入口）
│   │   ├── blog/index.astro  文章归档（按年份分组）
│   │   ├── blog/[...slug]    文章详情（阅读进度条 + 侧边目录）
│   │   ├── plan.astro        学习计划（勾选进度存 localStorage）
│   │   ├── tools.astro       小工具（倒计时 / ePWM 计算 / ADC 换算）
│   │   ├── tags/             标签云 + 标签页
│   │   ├── about.astro       关于页
│   │   ├── 404.astro         404
│   │   └── rss.xml.js        RSS 输出
│   ├── lib/url.ts            路径拼接、阅读时长、日期格式化
│   └── styles/global.css     全部样式
└── public/                   静态资源（favicon 等），原样复制到根目录
```

## 七、排错

| 现象 | 原因 |
| --- | --- |
| 页面 404，但 Actions 是绿的 | `base` 配错了，见第四节第 1 步 |
| CSS 完全没加载 | 同上，`base` 错了导致资源路径不对 |
| Actions 报 Node 版本相关错误 | workflow 里锁的是 Node 22，本地也建议用 22 |
| 推送后 Actions 没触发 | 检查是否推到了 `main` 分支，见 `.github/workflows/deploy.yml` 的 `on.push.branches` |
| 死链、Canonical 不对 | 检查 `astro.config.mjs` 的 `SITE` 是否写了真实域名 |
