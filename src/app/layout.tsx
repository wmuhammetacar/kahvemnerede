import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./coffee-reference.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "LUUQ Service Ritual",
    template: "%s | LUUQ Service Ritual",
  },
  description: "Kahve siparişlerinizi takip edin",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "LUUQ Service Ritual",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2c1e17",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" className={inter.variable}>
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
