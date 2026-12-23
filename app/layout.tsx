import type React from "react"
import type { Metadata } from "next"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import "./globals.css"
import { AppProviders } from "@/components/providers/AppProviders"

export const metadata: Metadata = {
  title: "tr4cka - To-Do & Habit Tracker",
  description: "A modern, motivating productivity app for tracking tasks and building habits with tr4cka",
  keywords: ["productivity", "todo", "habits", "tracker", "goals", "tr4cka"],
  authors: [{ name: "tr4cka" }],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/tr4cka-icon-192.png",
    apple: "/tr4cka-icon-192.png",
  },
}

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F7F6F2",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${GeistSans.variable} ${GeistMono.variable}`}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
