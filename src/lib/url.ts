/**
 * 生成站内绝对路径，自动兼容 GitHub Pages 的子路径部署。
 * 例：base = '/blog' 时 url('/blog/') → '/blog/blog/'
 *     base = '/'     时 url('/blog/') → '/blog/'
 */
const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');

export function url(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${BASE}${p}` || '/';
}

/** 拼出绝对地址（用于 RSS、canonical、og:url） */
export function absoluteUrl(path: string, site: URL | string): string {
  const origin = typeof site === 'string' ? site.replace(/\/+$/, '') : site.origin;
  return `${origin}${url(path)}`;
}

/** 粗略估算中文/英文混排的阅读时长（分钟） */
export function readingTime(body: string): number {
  const text = body.replace(/```[\s\S]*?```/g, ' ');
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) ?? []).length;
  const words = text
    .replace(/[\u4e00-\u9fa5]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  // 中文 400 字/分钟，英文 220 词/分钟
  return Math.max(1, Math.round(cjk / 400 + words / 220));
}

/** 把 Date 格式化成 2026-12-01 */
export function fmtDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** 把 Date 格式化成 2026 年 12 月 1 日 */
export function fmtDateCN(d: Date): string {
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}
