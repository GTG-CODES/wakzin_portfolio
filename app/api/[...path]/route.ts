import { env } from 'cloudflare:workers';
import {eq,desc,gt,and} from 'drizzle-orm';
import {z} from 'zod';
import {getDb} from '../../../db';
import {projects,siteSettings,messages,media} from '../../../db/schema';
import {adminUser,sameOrigin,getProjects,getProfile,ensureContent} from '../../../lib/server';
import {ownerSessionCookie,isSecureRequest,createOwnerSession} from '../../chatgpt-auth';
import {createOtp,verifyOtp,discardOtp,updateOwnerPassword,maskEmail,OtpError} from '../../../lib/owner-auth';
import {sendOtpEmail,otpEmailConfigured,EMAIL_NOT_CONFIGURED} from '../../../lib/email';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200,headers:Record<string,string>={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const url=z.string().max(2000).refine(v=>!v||/^https?:\/\//i.test(v)||/^\/(images|api\/media)\/[a-zA-Z0-9._/-]+$/.test(v),'Use an https URL or uploaded file');
const projectSchema=z.object({id:z.string().max(100).optional(),slug:z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),title:z.string().min(2).max(120),category:z.enum(['VR experiences','Simulations','3D & environments']),summary:z.string().min(5).max(240),description:z.string().max(12000),challenge:z.string().max(12000),solution:z.string().max(12000),outcome:z.string().max(12000),role:z.string().max(240),stack:z.string().max(500),cover:url,gallery:z.string().max(12000).refine(v=>{try{const a=JSON.parse(v);return Array.isArray(a)&&a.length<=20&&a.every(x=>url.safeParse(x).success);}catch{return false;}}),video:url,videos:z.string().max(18000).default('[]').refine(v=>{try{const a=JSON.parse(v);return Array.isArray(a)&&a.length<=6&&a.every(x=>typeof x.id==='string'&&x.id.length<=100&&typeof x.title==='string'&&x.title.length<=120&&url.safeParse(x.url).success&&x.url.length>0);}catch{return false;}},'Add up to six videos with valid titles and URLs'),link:url,status:z.enum(['In development','Delivered','Completed','Concept']),year:z.string().regex(/^20\d{2}$/),featured:z.number().int().min(0).max(1),position:z.number().int().min(0).max(999),published:z.number().int().min(0).max(1),concept:z.number().int().min(0).max(1)});
const profileSchema=z.object({name:z.string().min(2).max(80),headline:z.string().min(2).max(120),intro:z.string().min(10).max(1000),about:z.string().min(10).max(6000),email:z.string().email(),linkedin:url,github:url,resume:url,portrait:url,location:z.string().min(2).max(100),availability:z.boolean()});
function apiPath(request:Request){return new URL(request.url).pathname.replace(/^\/api\/?/,'').split('/').filter(Boolean);}
async function body(request:Request){if(Number(request.headers.get('content-length')||0)>60000)throw Error('Request too large');return request.json();}
export async function GET(request:Request){try{
 const path=apiPath(request);
 if(path[0]==='media'&&path[1]){const item=await getDb().select().from(media).where(eq(media.id,path[1])).get();if(!item||!env.BUCKET)return json({error:'File not found'},404);let range:{offset:number;length:number}|undefined;const requested=request.headers.get('range');if(requested){const match=requested.match(/^bytes=(\d*)-(\d*)$/);if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':`bytes */${item.size}`}});let start=match[1]?Number(match[1]):Math.max(0,item.size-Number(match[2]));let end=match[1]?(match[2]?Math.min(item.size-1,Number(match[2])):item.size-1):item.size-1;if(start>=item.size||end<start||!Number.isSafeInteger(start)||!Number.isSafeInteger(end))return new Response(null,{status:416,headers:{'Content-Range':`bytes */${item.size}`}});range={offset:start,length:end-start+1};}const file=await env.BUCKET.get(item.id,range?{range}:undefined);if(!file)return json({error:'File not found'},404);return new Response(file.body,{status:range?206:200,headers:{'Content-Type':item.type,'Content-Length':String(range?.length||item.size),'Accept-Ranges':'bytes',...(range?{'Content-Range':`bytes ${range.offset}-${range.offset+range.length-1}/${item.size}`} :{}),'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff',...(item.type==='application/pdf'?{'Content-Disposition':'inline; filename="portfolio-resume.pdf"'}:{})}});}
 if(path[0]==='projects')return json({projects:await getProjects()});
 if(path[0]==='profile')return json({profile:await getProfile()});
 const user=await adminUser();if(!user)return json({error:'Owner sign-in required'},401);
 if(path[0]==='admin'){await ensureContent();const db=getDb();return json({user:{name:user.displayName},projects:await getProjects(true),profile:await getProfile(),messages:await db.select().from(messages).orderBy(desc(messages.createdAt)).limit(300).all(),media:await db.select().from(media).orderBy(desc(media.createdAt)).limit(300).all()});}
 return json({error:'Not found'},404);
 }catch(error){console.error('GET API',error);return json({error:'Unable to load data. Please try again.'},500);}}
export async function POST(request:Request){return mutate(request);}
export async function PUT(request:Request){return mutate(request);}
export async function PATCH(request:Request){return mutate(request);}
export async function DELETE(request:Request){return mutate(request);}
async function mutate(request:Request){try{
 if(!sameOrigin(request))return json({error:'Invalid request origin'},403);
 const path=apiPath(request),db=getDb();
 if(path[0]==='contact'&&request.method==='POST'){
  const schema=z.object({name:z.string().trim().min(2).max(100),email:z.string().trim().email().max(250),service:z.string().max(100).default(''),budget:z.string().max(100).default(''),message:z.string().trim().min(20).max(6000),website:z.string().optional()});
  const parsed=schema.safeParse(await body(request));if(!parsed.success)return json({error:'Please add your name, a valid email, and a message of at least 20 characters.'},400);if(parsed.data.website)return json({success:true});
  const raw=request.headers.get('cf-connecting-ip')||request.headers.get('x-real-ip')||parsed.data.email.toLowerCase();const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));const fingerprint=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('');
  const recent=await db.select({id:messages.id}).from(messages).where(and(eq(messages.fingerprint,fingerprint),gt(messages.createdAt,new Date(Date.now()-60*60*1000).toISOString()))).all();if(recent.length>=5)return json({error:'Please wait before sending another enquiry, or email me directly.'},429);
  await db.insert(messages).values({id:crypto.randomUUID(),name:parsed.data.name,email:parsed.data.email,service:parsed.data.service,budget:parsed.data.budget,message:parsed.data.message,isRead:0,createdAt:new Date().toISOString(),fingerprint});return json({success:true},201);
 }
 const user=await adminUser();if(!user)return json({error:'Owner sign-in required'},401);
 await ensureContent();
 if(path[0]==='auth'&&path[1]==='password'){
  if(request.method!=='POST')return json({error:'Not found'},404);
  if(path[2]==='send'){
   if(!otpEmailConfigured())return json({error:EMAIL_NOT_CONFIGURED},503);
   try{
    const otp=await createOtp('password_change');
    const delivery=await sendOtpEmail({to:otp.email,code:otp.code,purpose:'password_change'});
    if(!delivery.ok){await discardOtp(otp.id).catch(()=>undefined);return json({error:delivery.error},503);}
    return json({success:true,requestId:otp.id,email:maskEmail(otp.email),expiresInMinutes:otp.expiresInMinutes});
   }catch(error){
    if(error instanceof OtpError)return json({error:error.message},error.status);
    console.error('Password change send',error);
    return json({error:'Unable to send a verification code right now.'},500);
   }
  }
  if(path[2]==='verify'){
   const schema=z.object({requestId:z.string().min(8).max(100),code:z.string().regex(/^\d{6}$/),password:z.string().min(8).max(200)});
   const parsed=schema.safeParse(await body(request).catch(()=>null));
   if(!parsed.success)return json({error:'Enter the 6-digit code and a new password of at least 8 characters.'},400);
   const valid=await verifyOtp(parsed.data.requestId,parsed.data.code,'password_change');
   if(!valid)return json({error:'That code is incorrect or has expired. Request a new code and try again.'},400);
   await updateOwnerPassword(parsed.data.password);
   const token=await createOwnerSession(user.displayName||'Gani Wakzin');
   return json({success:true},200,{'Set-Cookie':ownerSessionCookie(token,isSecureRequest(request))});
  }
  return json({error:'Not found'},404);
 }
 if(path[0]==='projects'){
  if(request.method==='DELETE'){if(!path[1])return json({error:'Project ID required'},400);await db.delete(projects).where(eq(projects.id,path[1]));return json({success:true});}
  const parsed=projectSchema.safeParse(await body(request));if(!parsed.success)return json({error:parsed.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; ')},400);
  const id=parsed.data.id||crypto.randomUUID();const existing=await db.select({id:projects.id}).from(projects).where(eq(projects.slug,parsed.data.slug)).get();if(existing&&existing.id!==id)return json({error:'That project URL is already used. Choose a different slug.'},409);
  for(const video of JSON.parse(parsed.data.videos) as {url:string}[]){const match=video.url.match(/^\/api\/media\/([\w-]+)$/);if(match){const file=await db.select().from(media).where(eq(media.id,match[1])).get();if(!file||!file.type.startsWith('video/'))return json({error:'Project videos must use a video file or a supported video link.'},400);}}
  const value={...parsed.data,id,updatedAt:new Date().toISOString()};await db.insert(projects).values(value).onConflictDoUpdate({target:projects.id,set:value});return json({project:value});
 }
 if(path[0]==='profile'){const parsed=profileSchema.safeParse(await body(request));if(!parsed.success)return json({error:parsed.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; ')},400);const cvMatch=parsed.data.resume.match(/^\/api\/media\/([\w-]+)$/);if(cvMatch){const file=await db.select().from(media).where(eq(media.id,cvMatch[1])).get();if(!file||file.type!=='application/pdf')return json({error:'Your uploaded CV must be a PDF file.'},400);}await db.insert(siteSettings).values({id:'profile',value:JSON.stringify(parsed.data)}).onConflictDoUpdate({target:siteSettings.id,set:{value:JSON.stringify(parsed.data)}});return json({success:true});}
 if(path[0]==='messages'&&path[1]){if(request.method==='DELETE')await db.delete(messages).where(eq(messages.id,path[1]));else await db.update(messages).set({isRead:1}).where(eq(messages.id,path[1]));return json({success:true});}
 if(path[0]==='upload'&&request.method==='POST'){
  if(!env.BUCKET)return json({error:'Media storage is not configured'},503);
  if(Number(request.headers.get('content-length')||0)>53*1024*1024)return json({error:'File must be smaller than 50 MB'},413);
  const form=await request.formData(),file=form.get('file');if(!file||typeof file==='string')return json({error:'Choose a file to upload'},400);
  const allowed=['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','application/pdf'];if(!allowed.includes(file.type))return json({error:'Use a JPG, PNG, WebP, GIF, MP4, WebM, or PDF file.'},400);if(file.size>50*1024*1024||file.size===0)return json({error:'File must be between 1 byte and 50 MB'},400);
  const buf=await file.arrayBuffer(),b=new Uint8Array(buf),sig=String.fromCharCode(...b.slice(0,12));
  const valid=file.type==='image/jpeg'?b[0]===255&&b[1]===216:file.type==='image/png'?b[0]===137&&sig.slice(1,4)==='PNG':file.type==='image/webp'?sig.startsWith('RIFF')&&sig.slice(8,12)==='WEBP':file.type==='image/gif'?sig.startsWith('GIF8'):file.type==='application/pdf'?sig.startsWith('%PDF-'):file.type==='video/mp4'?sig.slice(4,8)==='ftyp':b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3;
  if(!valid)return json({error:'The file contents do not match its type.'},400);
  const id=crypto.randomUUID(),item={id,name:file.name.slice(0,200),type:file.type,size:file.size,url:`/api/media/${id}`,createdAt:new Date().toISOString()};await env.BUCKET.put(id,buf,{httpMetadata:{contentType:file.type}});await db.insert(media).values(item);return json({file:item},201);
 }
 if(path[0]==='media'&&path[1]&&request.method==='DELETE'){
  const used=await db.select().from(projects).all();const profile=await getProfile();if(used.some(p=>p.cover===`/api/media/${path[1]}`||p.video===`/api/media/${path[1]}`||p.gallery.includes(path[1])||p.videos.includes(path[1]))||[profile.resume,profile.portrait].includes(`/api/media/${path[1]}`))return json({error:'This file is in use. Remove it from the project or profile first.'},409);
  await env.BUCKET?.delete(path[1]);await db.delete(media).where(eq(media.id,path[1]));return json({success:true});
 }
 return json({error:'Not found'},404);
 }catch(error){console.error('Mutation API',error);return json({error:'Unable to save your changes. Please try again.'},500);}}
