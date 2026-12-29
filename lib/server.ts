import { env } from 'cloudflare:workers';
import { eq, asc, and } from 'drizzle-orm';
import {getDb} from '../db';
import {projects,siteSettings} from '../db/schema';
import {defaultProfile,seedProjects} from './seed';
import type {Profile,Project} from './types';
import {getChatGPTUser} from '../app/chatgpt-auth';
export async function ensureContent(){
 const db=getDb();
 const init=await db.select().from(siteSettings).where(eq(siteSettings.id,'initialized')).get();
 if(init) return;
 await db.batch([
 db.insert(siteSettings).values({id:'profile',value:JSON.stringify(defaultProfile)}).onConflictDoNothing(),
 ...seedProjects.map(p=>db.insert(projects).values(p).onConflictDoNothing()),
 db.insert(siteSettings).values({id:'initialized',value:'1'}).onConflictDoNothing()
 ]);
}
export async function getProfile():Promise<Profile>{await ensureContent();const row=await getDb().select().from(siteSettings).where(eq(siteSettings.id,'profile')).get();return row?{...defaultProfile,...JSON.parse(row.value)}:defaultProfile;}
export async function getProjects(all=false):Promise<Project[]>{await ensureContent();return getDb().select().from(projects).where(all?undefined:eq(projects.published,1)).orderBy(asc(projects.position),asc(projects.title)).all();}
export async function getProject(slug:string,all=false){await ensureContent();return getDb().select().from(projects).where(all?eq(projects.slug,slug):and(eq(projects.slug,slug),eq(projects.published,1))).get();}
export async function adminUser(){const user=await getChatGPTUser();if(!user||!env.ADMIN_EMAIL||user.email.toLowerCase()!==env.ADMIN_EMAIL.toLowerCase())return null;return user;}
export function sameOrigin(request:Request){const origin=request.headers.get('origin');if(!origin)return false;try{return new URL(origin).host===new URL(request.url).host;}catch{return false;}}
