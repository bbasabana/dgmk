import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "DGMK · Direction de Gestion des Marchés de Kinshasa",
  applicationName: "DGMK",
  appleWebApp: { capable: true, title: "DGMK", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  description: "Application officielle de gestion et de numérisation des marchés de Kinshasa.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#010961",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  maximumScale: 1,
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
