import type { Metadata } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://pumpme.tech"
  ),
  title: "pumpme.tech — Your reputation, on-chain",
  description:
    "AI-scored creator tokens with prediction markets. The first platform where the price means something.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
  openGraph: {
    title: "pumpme.tech",
    description:
      "AI-scored reputation tokens on Solana. Mint, trade, and bet on creators.",
    url: "https://pumpme.tech",
    siteName: "pumpme.tech",
    images: [{ url: "/logo-wordmark.svg", width: 320, height: 80 }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "pumpme.tech",
    description:
      "AI-scored reputation tokens on Solana. Mint, trade, and bet on creators.",
    images: ["/logo-wordmark.svg"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrains.variable}`}
    >
      <body className="bg-bg0 text-text1 min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
