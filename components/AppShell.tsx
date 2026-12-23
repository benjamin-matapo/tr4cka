"use client"

import type React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { BarChart3, CalendarDays, CheckCircle2, Plus, Settings, Moon, Sun, LogOut } from "lucide-react"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { subscribeToUserDataAction } from "@/store/slices/taskActions"
import { signOutUser } from "@/lib/firebase/authService"
import { clearUser } from "@/store/slices/authSlice"
import { clearTasks } from "@/store/slices/taskSlice"

const items = [
  { href: "/today", label: "Today", icon: CheckCircle2 },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/insights", label: "Insights", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { user, isAuthenticated, isLoading } = useAppSelector((state) => state.auth)
  const { error } = useAppSelector((state) => state.tasks)
  const [dark, setDark] = useState(false)

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace("/login")
  }, [isLoading, isAuthenticated, router])

  useEffect(() => {
    if (isAuthenticated && user?.uid) return dispatch(subscribeToUserDataAction(user.uid))
  }, [isAuthenticated, user?.uid, dispatch])

  useEffect(() => {
    const saved = localStorage.getItem("tr4cka-theme") === "dark"
    setDark(saved)
    document.documentElement.classList.toggle("dark", saved)
  }, [])

  const toggleTheme = () => {
    setDark((current) => {
      const next = !current
      localStorage.setItem("tr4cka-theme", next ? "dark" : "light")
      document.documentElement.classList.toggle("dark", next)
      return next
    })
  }

  const signOut = async () => {
    try {
      await signOutUser()
      dispatch(clearUser())
      dispatch(clearTasks())
      router.replace("/login")
    } catch (signOutError) {
      console.error(signOutError)
    }
  }

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-foreground" aria-label="Loading" />
      </div>
    )
  }

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      {error && (
        <div role="alert" className="fixed left-3 right-3 top-[calc(12px+env(safe-area-inset-top))] z-[100] flex items-center justify-between gap-3 rounded-[16px] border border-destructive/30 bg-card px-4 py-3 text-sm shadow-sm sm:left-1/2 sm:right-auto sm:max-w-md sm:-translate-x-1/2">
          <span>{error}</span>
          <button type="button" onClick={() => window.location.reload()} className="font-semibold underline underline-offset-4">Retry</button>
        </div>
      )}

      <aside className="fixed inset-y-0 left-0 hidden w-[228px] border-r border-border bg-card px-3 py-5 lg:flex lg:flex-col">
        <Link href="/today" className="mb-8 flex items-center gap-3 px-3" aria-label="tr4cka today">
          <img src="/tr4cka-logo.png" alt="" className="h-9 w-9 rounded-[10px]" />
          <span className="text-lg font-semibold">tr4cka</span>
        </Link>
        <nav className="space-y-1" aria-label="Main navigation">
          {items.map((item) => {
            const active = pathname === item.href
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-11 items-center gap-3 rounded-[12px] px-3 text-sm font-medium ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto flex items-center gap-2 border-t border-border px-1 pt-4">
          <button type="button" onClick={toggleTheme} className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-border" aria-label={dark ? "Use light theme" : "Use dark theme"}>
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button type="button" onClick={signOut} className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-border" aria-label="Sign out">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      <main className="pb-[calc(92px+env(safe-area-inset-bottom))] lg:ml-[228px] lg:pb-0">
        <div className="mx-auto w-full max-w-[1040px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main navigation">
        <div className="grid h-[68px] grid-cols-4 items-end pb-2">
          {items.map((item) => {
            const active = pathname === item.href
            const Icon = item.icon
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`flex h-[52px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${active ? "text-foreground" : "text-muted-foreground"}`}>
                <span className={`flex h-7 w-10 items-center justify-center rounded-full ${active ? "bg-primary text-primary-foreground" : ""}`}>
                  <Icon className="h-4 w-4" />
                </span>
                {item.label}
              </Link>
            )
          })}
        </div>
      </nav>

      {pathname === "/today" && (
        <Link href="/today?add=1" aria-label="Add task" className="fixed bottom-[calc(82px+env(safe-area-inset-bottom))] right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm lg:bottom-8 lg:right-8">
          <Plus className="h-6 w-6" />
        </Link>
      )}
    </div>
  )
}
