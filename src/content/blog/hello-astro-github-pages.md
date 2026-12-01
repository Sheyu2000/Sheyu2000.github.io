---
title: '用 Astro + GitHub Pages 搭一个极简技术博客'
description: '为什么选 Astro、目录结构长什么样、怎么加一篇文章、以及部署到 GitHub Pages 时 base 路径那个必踩的坑。'
pubDate: 2026-11-28
tags: ['Astro', 'GitHub Pages', '工具链']
---

我想要的博客只有三个要求：写文章用 Markdown、打开快、不用管服务器。试过几个方案后落在 Astro + GitHub Pages 上，这套组合的维护成本基本为零。

## 为什么是 Astro

主流选择大概这几类：

| 方案 | 写文章 | 首次打开 | 维护成本 |
| --- | --- | --- | --- |
| WordPress | 后台写 | 慢，要数据库 | 高，要升级要备份 |
| Hexo / Hugo | Markdown | 快 | 中，主题改起来费劲 |
| Astro | Markdown / MDX | 快 | 低，组件就是 HTML |
| 纯手写 HTML | HTML | 最快 | 每篇文章都要复制模板 |

Astro 的默认行为是**零 JavaScript 输出**——页面构建完就是纯 HTML + CSS，只有在显式写了 `<script>` 的地方才会有 JS。对一个内容站来说这是最合适的默认值。

同时它又允许你在 Markdown 里直接嵌组件，需要图表或者交互的时候不用换工具链。

## 目录结构

```
blog/
├── astro.config.mjs        ← 站点地址、base 路径在这里改
├── src/
│   ├── consts.ts           ← 站点标题、作者、导航
│   ├── content/blog/       ← 文章都放这里，一个 .md 一个文件
│   ├── layouts/            ← 页面骨架
│   ├── components/         ← 页头、页脚、文章列表
│   ├── pages/              ← 路由，文件名就是 URL
│   ├── lib/url.ts          ← 路径拼装、阅读时长
│   └── styles/global.css   ← 全部样式，一个文件
├── public/                 ← 静态资源，原样复制到输出根目录
└── .github/workflows/      ← 自动部署配置
```

只有两个文件是日常会动的：`src/content/blog/` 下加 md，和 `src/consts.ts` 改站点信息。

## 加一篇文章

在 `src/content/blog/` 新建 `my-post.md`，开头写 frontmatter：

```yaml
---
title: '文章标题'
description: '一句话摘要，会显示在列表页和搜索引擎结果里'
pubDate: 2026-12-01
tags: ['C2000', '控制算法']
draft: false
---
```

正文就是普通 Markdown。文件名会成为 URL：`my-post.md` → `/blog/my-post/`。

想写草稿就设 `draft: true`，本地 `npm run dev` 能看到，正式构建时会被过滤掉，不会发布出去。

## 本地预览

```bash
npm install      # 第一次
npm run dev      # 开发服务器，改文件自动刷新
npm run build    # 构建到 dist/
npm run preview  # 预览构建结果
```

## 部署到 GitHub Pages

### 第一步：确认站点地址

这一步错了后面全是 404。GitHub Pages 有两种地址形式：

- 仓库名是 `<用户名>.github.io` → 地址是 `https://<用户名>.github.io/`，根路径
- 仓库名是别的（比如 `blog`）→ 地址是 `https://<用户名>.github.io/blog/`，**子路径**

对应改 `astro.config.mjs`：

```js
// 情况 A：根路径
const SITE = 'https://yourname.github.io';
const BASE = '/';

// 情况 B：子路径
const SITE = 'https://yourname.github.io';
const BASE = '/blog';
```

`BASE` 决定了所有站内链接的前缀。这个项目的所有内部链接都走了 `src/lib/url.ts` 里的 `url()` 函数，会自动带上 base，所以只要改这一处就行。

### 第二步：建仓库并推送

```bash
git init
git add .
git commit -m "初始化博客"
git branch -M main
git remote add origin https://github.com/<用户名>/<仓库名>.git
git push -u origin main
```

### 第三步：开启 Pages

到仓库的 **Settings → Pages**，把 **Source** 改成 **GitHub Actions**。不要选 "Deploy from a branch"，因为我们用的是 Actions 构建，选错分支会直接失败。

### 第四步：等第一次构建

推上去之后到 **Actions** 标签看 `Deploy to GitHub Pages` 这个 workflow。构建大概 30 秒到 1 分钟，成功后地址就能访问了。

之后每次 `git push` 都会自动重新构建发布，不需要手动做任何事。

## 几个容易踩的地方

**CNAME 会被覆盖。** 如果绑定了自定义域名，不要在 `public/` 里放 CNAME 文件然后指望它一直有效——用 Actions 部署时，域名配置存在仓库设置里，每次部署都会覆盖掉文件方式的配置。要在 **Settings → Pages → Custom domain** 里填。

**404 页面需要手动放。** GitHub Pages 支持自定义 404，Astro 会在 `dist/404.html` 生成，只要 `404.astro` 存在就没问题。子路径部署时 404 页里的链接同样要走 `url()`。

**构建失败先看 Node 版本。** workflow 里指定了 Node 22，本地版本差太多可能出现构建结果不一致。本地能过、线上报错的话，第一件事是对版本。

**.nojekyll 不是必须的但建议有。** Actions 部署不走 Jekyll，理论上不需要。但如果哪天改成从分支部署，`_astro/` 这种下划线开头的目录会被 Jekyll 忽略掉，整个站的 CSS 就没了。放一个空文件在 `public/.nojekyll` 里，成本为零。

## 这个站不算什么

没有评论系统——想讨论直接开 issue。没有访问统计——不需要知道谁来了。没有暗色切换的记忆成本——它记在 localStorage 里，跟随系统默认。

工具应该安静，注意力留给内容。
