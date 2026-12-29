import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {Miniflare} from 'miniflare';
const paths=(await readdir('dist/server',{recursive:true})).filter(p=>/\.m?js$/.test(p)&&p!=='index.js');
const modules=['index.js',...paths].map(p=>({type:'ESModule',path:resolve('dist/server',p)}));
const mf=new Miniflare({modules,modulesRoot:resolve('dist/server'),compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{ADMIN_EMAIL:'owner@local.test'}});
let checks=0;
const check=(value,expected,label)=>{assert.equal(value,expected,label);checks++;console.log('PASS '+label)};
const auth={'oai-authenticated-user-id':'qa-owner','oai-authenticated-user-email':'owner@local.test'};
async function call(path,options={}){return mf.dispatchFetch('https://portfolio.test'+path,options)}
async function mutation(path,data,method='POST',headers=auth){return call(path,{method,headers:{...headers,Origin:'https://portfolio.test','Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)})}
async function upload(form){const req=new Request('https://portfolio.test/api/upload',{method:'POST',headers:{...auth,Origin:'https://portfolio.test'},body:form});return call('/api/upload',{method:'POST',headers:Object.fromEntries(req.headers),body:await req.arrayBuffer()})}
try{
const db=await mf.getD1Database('DB');for(const migration of (await readdir('drizzle')).filter(p=>p.endsWith('.sql')).sort()){for(const s of (await readFile('drizzle/'+migration,'utf8')).split('--> statement-breakpoint'))if(s.trim())await db.prepare(s).run();}
let r=await call('/api/projects');check(r.status,200,'Portfolio data loads');let published=await r.json();check(published.projects.length,4,'Four real project records are seeded');
r=await call('/api/admin');check(r.status,401,'Anonymous admin access is denied');
r=await call('/api/admin',{headers:{...auth,'oai-authenticated-user-email':'someone-else@local.test'}});check(r.status,401,'Another signed-in user cannot access the dashboard');
r=await call('/api/admin',{headers:auth});check(r.status,200,'The owner can access the dashboard');
r=await mutation('/api/projects',{},'POST',{});check(r.status,401,'Anonymous writes are denied');
r=await call('/api/projects',{method:'POST',headers:{...auth,Origin:'https://other-site.test','Content-Type':'application/json'},body:'{}'});check(r.status,403,'Cross-origin writes are denied');
const {updatedAt,...sample}=published.projects[0];const project={...sample,id:'qa-draft',slug:'qa-draft',title:'QA test project',published:0};
r=await mutation('/api/projects',project);check(r.status,200,'An owner can save a draft');
r=await call('/api/projects');check((await r.json()).projects.some(p=>p.id===project.id),false,'Drafts are hidden from public project data');
r=await call('/work/qa-draft');check(r.status,404,'Draft case studies are not public');
r=await mutation('/api/projects',{...project,published:1});check(r.status,200,'An owner can publish a project');
r=await call('/api/projects');check((await r.json()).projects.some(p=>p.id===project.id),true,'Published projects appear in the portfolio');
r=await mutation('/api/projects',{...project,id:'qa-duplicate'});check(r.status,409,'Duplicate project URLs are rejected');
r=await mutation('/api/projects',{...project,cover:'javascript:alert(1)'});check(r.status,400,'Unsafe media URLs are rejected');
r=await mutation('/api/contact',{name:'QA visitor',email:'qa@example.test',message:'This is a local test enquiry to verify the portfolio contact workflow.'},'POST',{});check(r.status,201,'Contact enquiries are saved');
r=await call('/api/admin',{headers:auth});let admin=await r.json();check(admin.messages.length,1,'The enquiry appears in the owner inbox');
r=await mutation('/api/messages/'+admin.messages[0].id,undefined,'PATCH');check(r.status,200,'An enquiry can be marked as read');
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jzTYAAAAASUVORK5CYII=','base64'));
const form=new FormData();form.set('file',new File([png],'qa.png',{type:'image/png'}));r=await upload(form);check(r.status,201,'Images upload to durable object storage');const file=(await r.json()).file;
r=await call(file.url);check(r.status,200,'Uploaded images can be retrieved');check(r.headers.get('content-type'),'image/png','The correct media content type is served');
const invalid=new FormData();invalid.set('file',new File(['<script>alert(1)</script>'],'fake.png',{type:'image/png'}));r=await upload(invalid);check(r.status,400,'Disguised executable uploads are rejected');
r=await mutation('/api/projects',{...project,cover:file.url});check(r.status,200,'An uploaded image can be used as a cover');
r=await mutation('/api/media/'+file.id,undefined,'DELETE');check(r.status,409,'Media referenced by a project cannot be deleted');
r=await mutation('/api/profile',{...admin.profile,name:'QA owner'} ,'PUT');check(r.status,200,'Profile changes save');r=await call('/api/profile');check((await r.json()).profile.name,'QA owner','Profile changes persist');
r=await mutation('/api/projects/qa-draft',undefined,'DELETE');check(r.status,200,'An owner can remove a project');r=await mutation('/api/media/'+file.id,undefined,'DELETE');check(r.status,200,'Unused media can be removed');
r=await call('/api/projects');check((await r.json()).projects.length,4,'Removing a project does not re-seed it');

const videoForm=new FormData();videoForm.set('file',new File([new Uint8Array([0,0,0,20,102,116,121,112,105,115,111,109,0,0,0,0,105,115,111,109])],'qa.mp4',{type:'video/mp4'}));r=await upload(videoForm);check(r.status,201,'Project video files upload');const videoFile=(await r.json()).file;
r=await call(videoFile.url,{headers:{Range:'bytes=0-7'}});check(r.status,206,'Uploaded videos support seeking with byte ranges');check((await r.arrayBuffer()).byteLength,8,'Only the requested video bytes are returned');
r=await call(videoFile.url,{headers:{Range:'bytes=999-1000'}});check(r.status,416,'Invalid video seek ranges are rejected');
const clips=[{id:'clip-1',title:'Uploaded walkthrough',url:videoFile.url},{id:'clip-2',title:'YouTube walkthrough',url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ'}];
r=await mutation('/api/projects',{...project,video:'',videos:JSON.stringify(clips),published:1});check(r.status,200,'Multiple videos can be saved to a project');
r=await call('/api/projects');const withVideos=(await r.json()).projects.find(p=>p.id===project.id);check(JSON.parse(withVideos.videos).length,2,'Multiple project videos persist');
r=await call('/work/qa-draft');check((await r.text()).includes('Uploaded walkthrough'),true,'Project videos render on the case study');
r=await mutation('/api/media/'+videoFile.id,undefined,'DELETE');check(r.status,409,'Videos used in a project cannot be deleted');
r=await mutation('/api/projects',{...project,video:'',videos:JSON.stringify(Array.from({length:7},(_,i)=>({id:String(i),title:'Clip',url:'https://example.test/clip.mp4'})))});check(r.status,400,'The six-video project limit is enforced');
r=await mutation('/api/projects',{...project,videos:JSON.stringify([{id:'unsafe',title:'Unsafe clip',url:'javascript:alert(1)'}])});check(r.status,400,'Unsafe project video links are rejected');
const pdfForm=new FormData();pdfForm.set('file',new File(['%PDF-1.4\n%%EOF'],'qa-cv.pdf',{type:'application/pdf'}));r=await upload(pdfForm);check(r.status,201,'PDF CV files upload');const pdf=(await r.json()).file;
r=await mutation('/api/profile',{...admin.profile,resume:pdf.url},'PUT');check(r.status,200,'An uploaded PDF can be saved as the CV');
r=await call('/api/profile');check((await r.json()).profile.resume,pdf.url,'The CV link persists in the profile');
r=await call('/');check((await r.text()).includes('View CV'),true,'The public navigation includes the CV');
r=await mutation('/api/profile',{...admin.profile,resume:videoFile.url},'PUT');check(r.status,400,'A video file cannot be used as a PDF CV');
r=await mutation('/api/projects',{...project,videos:JSON.stringify([{id:'pdf',title:'Wrong type',url:pdf.url}])});check(r.status,400,'A PDF cannot be used as a project video');
console.log(`\n${checks} integration checks passed.`);
}finally{await mf.dispose()}
