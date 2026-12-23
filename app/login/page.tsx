"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createAccount, sendPasswordReset, signInWithGoogle, signInWithEmail } from "@/lib/firebase/authService"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppSelector } from "@/store/hooks"

export default function LoginPage() {
  const router = useRouter()
  const { isAuthenticated, isLoading } = useAppSelector((state) => state.auth)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (!isLoading && isAuthenticated) router.replace("/today")
  }, [isAuthenticated, isLoading, router])

  const handleGoogleSignIn = async () => {
    setError(null)
    setIsSubmitting(true)
    try {
      await signInWithGoogle()
      router.push("/today")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEmailSignIn = async () => {
    setError(null)
    setSuccess(null)
    setIsSubmitting(true)
    const result = await signInWithEmail(email, password)
    setIsSubmitting(false)
    if (result.error) {
      setError(result.error.message)
    } else {
      router.replace("/today")
    }
  }

  const handleCreateAccount = async () => {
    setError(null)
    setSuccess(null)
    setIsSubmitting(true)
    const result = await createAccount(email, password)
    setIsSubmitting(false)
    if (result.error) {
      setError(result.error.message)
    } else {
      router.replace("/today")
    }
  }

  const handleForgotPassword = async () => {
    setError(null)
    setSuccess(null)
    if (!email) {
      setError("Enter your email address first.")
      return
    }
    setIsSubmitting(true)
    const resetError = await sendPasswordReset(email)
    setIsSubmitting(false)
    if (resetError) {
      setError(resetError.message)
    } else {
      setSuccess("Password reset email sent.")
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
          {success && <div className="p-3 rounded border border-green-200 bg-green-50 text-green-700 text-sm">{success}</div>}
          <Button className="w-full" onClick={handleGoogleSignIn} disabled={isSubmitting || isLoading}>
            Continue with Google
          </Button>
          <div className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={handleEmailSignIn} disabled={isSubmitting || !email || !password}>Sign in</Button>
              <Button variant="outline" onClick={handleCreateAccount} disabled={isSubmitting || !email || !password}>Create account</Button>
            </div>
            <Button variant="link" className="w-full" onClick={handleForgotPassword} disabled={isSubmitting}>
              Forgot password
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
