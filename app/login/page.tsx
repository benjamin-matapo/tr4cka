"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { signInWithGoogle } from "@/lib/firebase/authService"
import { useAppSelector } from "@/store/hooks"

export default function LoginPage() {
  const router = useRouter()
  const { isAuthenticated, isLoading } = useAppSelector((state) => state.auth)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isLoading && isAuthenticated) {
    router.push("/")
  }

  const handleGoogleSignIn = async () => {
    setError(null)
    setIsSubmitting(true)
    try {
      await signInWithGoogle()
      router.push("/")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center">Sign in to tr4cka</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <div className="p-3 rounded border border-red-200 bg-red-50 text-red-700 text-sm">{error}</div>}
          <Button className="w-full" onClick={handleGoogleSignIn} disabled={isSubmitting || isLoading}>
            Continue with Google
          </Button>
          <div className="text-xs text-muted-foreground text-center">
            You’ll be redirected back after authentication.
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
