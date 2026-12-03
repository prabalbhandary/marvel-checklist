import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Marvel Master List — Watch Tracker",
  description:
    "Track every Marvel film, series, special and one-shot in one place. Search the full list, mark titles as watched, and keep your progress saved locally.",
  applicationName: "Marvel Master List",
  keywords: [
    "Marvel",
    "MCU",
    "watch list",
    "watchlist",
    "tracker",
    "movies",
    "series",
    "Marvel movies",
  ],
};

export const viewport = {
  themeColor: "#07070b",
  colorScheme: "dark",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
