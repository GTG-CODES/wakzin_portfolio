import {getProjects} from '../lib/server';
export default async function sitemap(){const base='https://gani-wakzin-xr.effervescentapricot8.chatgpt.site';return [{url:base,lastModified:new Date()},...(await getProjects()).map(p=>({url:base+'/work/'+p.slug,lastModified:new Date(p.updatedAt)}))]}
