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
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.95 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="fixed bottom-24 left-4 right-4 md:left-auto md:right-8 md:w-96 z-50"
        role="alert"
        aria-labelledby="login-prompt-title"
      >
        <div className="bg-gradient-to-br from-card to-card/80 border-2 shadow-2xl rounded-2xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <button
            onClick={handleDismiss}
            className="absolute top-3 right-3 p-2 rounded-full hover:bg-accent transition-colors z-10"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
          
          <div className="space-y-5 relative z-10">
            <div className="flex items-center gap-4">
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
                className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center shadow-lg"
              >
                <Mail className="h-6 w-6 text-primary" />
              </motion.div>
              <div>
                <h3 id="login-prompt-title" className="font-bold text-lg text-foreground">Save your tasks</h3>
                <p className="text-sm text-muted-foreground font-medium">Sign in to sync across devices</p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed">
              Your tasks are currently saved locally. Sign in with Google to backup your data and access it from anywhere.
            </p>

            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1 font-medium"
                onClick={handleDismiss}
                disabled={isLoading}
              >
                Later
              </Button>
              <Button
                className="flex-1 font-medium shadow-md hover:shadow-lg transition-all"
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
