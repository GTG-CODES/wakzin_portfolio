import {adminUser} from '../../lib/server';
import {getChatGPTUser,chatGPTSignInPath,chatGPTSignOutPath} from '../chatgpt-auth';
import {Logo} from '../components/Chrome';
import {ShieldCheck} from 'lucide-react';
import AdminDashboard from './workspace';
export const dynamic='force-dynamic';
export const metadata={title:'Portfolio dashboard',robots:{index:false,follow:false}};
export default async function Admin(){const user=await adminUser();if(user)return <AdminDashboard/>;const signedIn=await getChatGPTUser();return <div className="admin-signin"><Logo/><div className="signin-card"><ShieldCheck size={38} strokeWidth={1.3}/><h1>Your creative workspace.</h1><p>{signedIn?'This dashboard belongs to the portfolio owner. Sign in with the owner’s ChatGPT account to continue.':'Manage your projects, upload your latest work, and keep your portfolio moving forward.'}</p><a className="btn btn-primary" target="_top" href={signedIn?chatGPTSignOutPath('/admin'):chatGPTSignInPath('/admin')}>{signedIn?'Switch account':'Continue with ChatGPT'}</a><small>Secure access for the portfolio owner only.</small></div><a className="text-link" href="/">Back to the portfolio</a></div>}
