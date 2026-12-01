import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// ─────────────────────────────────────────────────────────────
//  Sheyu2000 的站点配置
//
//  仓库名：Sheyu2000.github.io
//  → 站点地址是 https://sheyu2000.github.io/   （Pages 域名统一小写）
//  → site 填 https://sheyu2000.github.io，base 保持 '/'
//
//  如果以后换成别的仓库名（例如 blog），把 base 改成 '/blog'
// ─────────────────────────────────────────────────────────────
const SITE = 'https://sheyu2000.github.io';
const BASE = '/';

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  markdown: {
    shikiConfig: {
      // 双主题：令牌颜色写进 CSS 变量，由 global.css 按当前主题切换
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      // 关掉内联的 color / background-color，交给 CSS 控制
      defaultColor: false,
      // 代码不折行，超长横向滚动，保住缩进
      wrap: false,
    },
  },
});
