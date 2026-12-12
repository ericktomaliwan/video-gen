import { clsx } from "clsx";
import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({
  variable: "--font-inter",
  src: [
    { path: "./InterVariable.woff2", style: "normal" },
    { path: "./InterVariable-Italic.woff2", style: "italic" },
  ],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Reel Studio",
  description: "Generate vertical videos for TikTok with Atlas Cloud.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={clsx(
        inter.variable,
        geistMono.variable,
        "scroll-pt-16 bg-white font-sans antialiased dark:bg-gray-950",
      )}
    >
      <body>
        <div className="isolate">{children}</div>
      </body>
    </html>
  );
}
