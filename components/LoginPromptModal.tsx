"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, Mail, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { signInWithGoogle } from "@/lib/firebase/authService"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { setShowLoginPrompt } from "@/store/slices/authSlice"
import { mergeGuestTasksToUser } from "@/lib/services/mergeService"

export function LoginPromptModal() {
  const dispatch = useAppDispatch()
  const { showLoginPrompt, user } = useAppSelector((state) => state.auth)
  const [isLoading, setIsLoading] = useState(false)

  if (user || !showLoginPrompt) return null

  const handleDismiss = () => {
    dispatch(setShowLoginPrompt(false))
  }

  const handleLogin = async () => {
    setIsLoading(true)
    try {
      const result = await signInWithGoogle()
      if (result?.user) {
        await mergeGuestTasksToUser(result.user.uid)
      }
    } catch (error) {
      console.error("Login failed:", error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        className="fixed bottom-24 left-4 right-4 md:left-auto md:right-8 md:w-96 z-50"
      >
        <div className="bg-card border rounded-xl shadow-2xl p-5 relative overflow-hidden">
          <button
            onClick={handleDismiss}
            className="absolute top-3 right-3 p-1 rounded-full hover:bg-accent transition-colors"
          >
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
          
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Mail className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Save your tasks</h3>
                <p className="text-sm text-muted-foreground">Sign in to sync across devices</p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground">
              Your tasks are currently saved locally. Sign in with Google to backup your data and access it from anywhere.
            </p>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleDismiss}
                disabled={isLoading}
              >
                Later
              </Button>
              <Button
                className="flex-1"
                onClick={handleLogin}
                disabled={isLoading}
              >
                {isLoading ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
