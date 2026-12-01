
import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { AuthGuard } from "@/components/AuthGuard";
import { FavoritesProvider } from "@/components/FavoritesProvider";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";

const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Nourish Loop | Eat Well, Live Well",
  description:
    "Discover recipes, organize meals and make everyday food choices easier with Nourish Loop.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Nourish Loop",
  },
  icons: {
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#194c3b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={geist.variable}>
      <ServiceWorkerRegistration />
      <AuthGuard>
        <FavoritesProvider>
          {children}
        </FavoritesProvider>
      </AuthGuard>
      </body>
    </html>
  );
}
