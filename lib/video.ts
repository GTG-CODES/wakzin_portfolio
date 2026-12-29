import type {Project,ProjectVideo} from './types';
export function projectVideos(project:Pick<Project,'video'|'videos'|'title'>):ProjectVideo[]{
 let videos:ProjectVideo[]=[];
 try{const parsed=JSON.parse(project.videos||'[]');if(Array.isArray(parsed))videos=parsed.filter(v=>v&&typeof v.url==='string'&&v.url&&typeof v.title==='string').map((v,i)=>({id:String(v.id||'video-'+i),title:v.title||'Project walkthrough',url:v.url}));}catch{}
 if(project.video&&!videos.some(v=>v.url===project.video))videos.unshift({id:'main-walkthrough',title:project.title+' walkthrough',url:project.video});
 return videos.slice(0,6);
}
export function videoEmbed(url:string):string|null{
 try{const u=new URL(url);if(!['https:','http:'].includes(u.protocol))return null;
 if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(u.hostname)){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop();return id&&/^[\w-]{11}$/.test(id)?'https://www.youtube-nocookie.com/embed/'+id:null;}
 if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(u.hostname)){const id=u.pathname.split('/').filter(Boolean).pop();return id&&/^\d+$/.test(id)?'https://player.vimeo.com/video/'+id:null;}
 }catch{}return null;
}
export function directVideo(url:string){try{const path=new URL(url,'https://portfolio.local').pathname;return /^\/api\/media\/[\w-]+$/.test(path)||/\.(mp4|webm)$/i.test(path);}catch{return false;}}
