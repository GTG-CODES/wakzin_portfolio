import {adminUser} from '../../lib/server';
import {getPlatformUser,passwordSignInEnabled,chatGPTSignInPath,chatGPTSignOutPath} from '../chatgpt-auth';
import {Logo} from '../components/Chrome';
import {ShieldCheck} from 'lucide-react';
import AdminDashboard from './workspace';
export const dynamic='force-dynamic';
export const metadata={title:'Portfolio dashboard',robots:{index:false,follow:false}};
export default async function Admin(){
  const user=await adminUser();if(user)return <AdminDashboard/>;
  const platformUser=await getPlatformUser();
  const passwordMode=!platformUser&&passwordSignInEnabled();
  return <div className="admin-signin"><Logo/><div className="signin-card"><ShieldCheck size={38} strokeWidth={1.3}/><h1>Your creative workspace.</h1><p>{passwordMode?'Sign in with the owner password to manage your projects, uploads and enquiries.':platformUser?'This dashboard belongs to the portfolio owner. Sign in with the owner’s ChatGPT account to continue.':'Manage your projects, upload your latest work, and keep your portfolio moving forward.'}</p><a className="btn btn-primary" target="_top" href={passwordMode?chatGPTSignInPath('/admin'):platformUser?chatGPTSignOutPath('/admin'):chatGPTSignInPath('/admin')}>{passwordMode?'Sign in as owner':platformUser?'Switch account':'Continue with ChatGPT'}</a><small>Secure access for the portfolio owner only.</small></div><a className="text-link" href="/">Back to the portfolio</a></div>;
}
