"use client"

import { useState, useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import {
  CheckCircle2,
  Calendar,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Loader2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { signOutUser } from "@/lib/firebase/authService"
import { useAppSelector, useAppDispatch } from "@/store/hooks"
import { clearUser } from "@/store/slices/authSlice"
import { cn } from "@/lib/utils"

interface NavItem {
  id: string
  label: string
  icon: React.ElementType
}

const navItems: NavItem[] = [
  { id: "today", label: "Today", icon: CheckCircle2 },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "groups", label: "Groups", icon: Users },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
]

interface AppShellProps {
  children: React.ReactNode
  darkMode: boolean
  setDarkMode: (value: boolean) => void
  onSignOut?: () => void
}

export function AppShell({ children, darkMode, setDarkMode, onSignOut }: AppShellProps) {
  const [activeTab, setActiveTab] = useState("today")
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const router = useRouter()
  const pathname = usePathname()
  const dispatch = useAppDispatch()
  const { user, isAuthenticated, isGuest } = useAppSelector((state) => state.auth)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedDarkMode = localStorage.getItem("darkMode")
      if (savedDarkMode) {
        setDarkMode(JSON.parse(savedDarkMode))
      }
    }
  }, [])

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("darkMode", JSON.stringify(darkMode))
      if (darkMode) {
        document.documentElement.classList.add("dark")
      } else {
        document.documentElement.classList.remove("dark")
      }
    }
  }, [darkMode])

  const handleSignOut = async () => {
    setIsSigningOut(true)
    try {
      if (isAuthenticated) {
        await signOutUser()
      }
      dispatch(clearUser())
      onSignOut?.()
      router.push("/login")
    } catch (error) {
      console.error("Sign out failed:", error)
    } finally {
      setIsSigningOut(false)
    }
  }

  const NavContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b">
        <div className="flex items-center gap-3">
          <img src="/tr4cka-logo.png" alt="tr4cka" className="w-8 h-8 rounded-lg" />
          <div>
            <h1 className="text-lg font-bold">tr4cka</h1>
            {isGuest && (
              <span className="text-xs text-muted-foreground">Guest Mode</span>
            )}
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <Button
            key={item.id}
            variant={activeTab === item.id ? "default" : "ghost"}
            className={cn(
              "w-full justify-start gap-3",
              activeTab === item.id ? "" : "hover:bg-muted"
            )}
            onClick={() => {
              setActiveTab(item.id)
              setIsSidebarOpen(false)
            }}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Button>
        ))}
      </nav>

      <div className="p-4 border-t space-y-4">
        <div className="flex items-center justify-between px-2">
          <Sun className="h-4 w-4 text-amber-500" />
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="relative w-12 h-6 bg-muted rounded-full transition-colors"
          >
            <div
              className={cn(
                "absolute top-1 w-4 h-4 bg-primary rounded-full transition-transform",
                darkMode ? "translate-x-7" : "translate-x-1"
              )}
            />
          </button>
          <Moon className="h-4 w-4 text-blue-500" />
        </div>

        {isAuthenticated && (
          <div className="flex items-center gap-3 px-2">
            {user?.photoURL && (
              <img
                src={user.photoURL}
                alt={user.displayName || "User"}
                className="w-8 h-8 rounded-full"
              />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.displayName}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              disabled={isSigningOut}
            >
              {isSigningOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background">
      <div className="hidden lg:flex">
        <aside className="w-64 bg-card border-r min-h-screen fixed left-0 top-0">
          <NavContent />
        </aside>
        <main className="lg:ml-64 flex-1 p-6">
          {children}
        </main>
      </div>

      <div className="lg:hidden">
        <header className="sticky top-0 z-40 bg-background border-b px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src="/tr4cka-logo.png" alt="tr4cka" className="w-8 h-8 rounded-lg" />
              <h1 className="text-lg font-bold">tr4cka</h1>
            </div>
            <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <NavContent />
              </SheetContent>
            </Sheet>
          </div>
        </header>
        <main className="p-4 pb-20">
          {children}
        </main>

        <nav className="fixed bottom-0 left-0 right-0 bg-card border-t z-40">
          <div className="flex items-center justify-around py-2">
            {navItems.slice(0, 4).map((item) => (
              <Button
                key={item.id}
                variant="ghost"
                size="sm"
                className={cn(
                  "flex flex-col items-center gap-1 h-auto py-2",
                  activeTab === item.id ? "text-primary" : "text-muted-foreground"
                )}
                onClick={() => setActiveTab(item.id)}
              >
                <item.icon className="h-5 w-5" />
                <span className="text-xs">{item.label}</span>
              </Button>
            ))}
          </div>
        </nav>
      </div>

      <input type="hidden" id="activeTab" value={activeTab} onChange={(e) => setActiveTab(e.target.value)} />
    </div>
  )
}

export function useActiveTab() {
  const [activeTab, setActiveTab] = useState("today")
  return { activeTab, setActiveTab }
}
