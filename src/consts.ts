// 站点全局配置：改这一个文件就能换掉全站的身份信息
export const SITE = {
  /** 站点标题，显示在页头和浏览器标签上 */
  title: '舍予的技术笔记',
  /** 一句话副标题，显示在首页 */
  description: '嵌入式软件、电力电子与控制算法的实践记录',
  /** 作者名，显示在文章页与页脚 */
  author: '舍予',
  /** 语言标签，影响 RSS 与 <html lang> */
  lang: 'zh-CN',
  /** 页头导航 */
  nav: [
    { label: '文章', href: '/blog/' },
    { label: '计划', href: '/plan/' },
    { label: '工具', href: '/tools/' },
    { label: '标签', href: '/tags/' },
    { label: '关于', href: '/about/' },
  ],
  /** 社交链接，留空数组则不显示 */
  social: [{ label: 'GitHub', href: 'https://github.com/Sheyu2000' }],
} as const;
