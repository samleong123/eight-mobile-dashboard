import type { Metadata, Viewport } from "next";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Account Dashboard",
  description: "Eight Mobile Account Dashboard",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/eightLogo.png",
    shortcut: "/eightLogo.png",
    apple: "/eightLogo.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f9fa" },
    { media: "(prefers-color-scheme: dark)", color: "#202124" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full suppressHydrationWarning">
      <body className="h-full font-sans antialiased transition-colors duration-150 bg-google-gray-bg text-slate-800 dark:bg-google-dark-bg dark:text-slate-200 flex flex-col justify-between">
        {children}
      </body>
    </html>
  );
}
