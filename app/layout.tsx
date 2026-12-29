import type {Metadata} from 'next';
import './globals.css';
import './portfolio.css';
export const metadata:Metadata={metadataBase:new URL('https://gani-wakzin-xr.effervescentapricot8.chatgpt.site'),title:{default:'Gani Wakzin — XR Developer & 3D Artist',template:'%s | Gani Wakzin'},description:'Explore the work of Gani Wakzin, an XR developer and 3D artist building immersive VR experiences, training simulations, and interactive worlds with Unity.',icons:{icon:'/favicon.svg'},openGraph:{title:'Gani Wakzin — Worlds you can step into.',description:'XR development, immersive storytelling, and 3D worlds. Explore the projects and start a conversation.',type:'website'},twitter:{card:'summary_large_image'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><a className="skip-link" href="#main-content">Skip to content</a><div id="main-content">{children}</div></body></html>}
