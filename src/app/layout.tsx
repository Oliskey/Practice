import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Oliskey Canva Academy", description: "Learn graphic design step by step with Canva." };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
