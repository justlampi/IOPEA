import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"Commonplace — Your thoughts, together",description:"Your private home for notes, plans, books, and music.",icons:{icon:"/favicon.svg",shortcut:"/favicon.svg",apple:"/apple-touch-icon.png"},appleWebApp:{capable:true,title:"Commonplace",statusBarStyle:"default"},manifest:"/manifest.webmanifest"};
export const viewport: Viewport = {width:"device-width",initialScale:1,viewportFit:"cover",themeColor:"#f3f5f4"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
