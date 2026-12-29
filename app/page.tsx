import Portfolio from './components/PortfolioExperience';
import {getProjects,getProfile} from '../lib/server';
export const dynamic='force-dynamic';
export default async function Home(){const [projects,profile]=await Promise.all([getProjects(),getProfile()]);return <Portfolio projects={projects} profile={profile}/>;}
