import {pages} from '../lib/original-site';
export default function sitemap(){const base=process.env.NEXT_PUBLIC_SITE_URL || 'https://imageonsd.com';return pages.filter(p=>!p.route.startsWith('/x/')&&p.route!=='/leads').map(p=>({url:base+p.route,changeFrequency:p.route==='/'?'weekly':'monthly',priority:p.route==='/'?1:.7}));}
