"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createAccount, sendPasswordReset, signInWithGoogle, signInWithEmail } from "@/lib/firebase/authService"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppSelector } from "@/store/hooks"
import { scoreColour } from "@/lib/design"
import { isFirebaseConfigured, configurationError } from "@/lib/firebase/config"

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
    <main className="grid min-h-[100dvh] bg-background lg:grid-cols-2">
      <section className="hidden flex-col justify-between border-r border-border bg-card p-10 lg:flex">
        <div className="flex items-center gap-3">
          <img src="/tr4cka-logo.png" alt="" className="h-10 w-10 rounded-[10px]" />
          <span className="text-lg font-semibold">tr4cka</span>
        </div>
        <div>
          <p className="max-w-lg text-4xl font-semibold tracking-tight">See consistency become progress.</p>
          <div className="mt-8" aria-label="Example progress heat map">
            <div className="grid grid-cols-7 gap-2">
              {[20, 45, 70, 100, 55, 80, 30, 75, 90, 40, 65, 100, 85, 60].map((rate, index) => (
                <span key={index} className="aspect-square rounded-[8px]" style={{ backgroundColor: scoreColour(rate) }} />
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Example progress map</p>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-10">
        <Card className="w-full max-w-md border-border bg-card shadow-none">
          <CardHeader className="pb-2">
            <div className="mb-4 flex items-center gap-3 lg:hidden">
              <img src="/tr4cka-logo.png" alt="" className="h-10 w-10 rounded-[10px]" />
              <span className="text-lg font-semibold">tr4cka</span>
            </div>
            <CardTitle>Sign in</CardTitle>
            <p className="text-sm text-muted-foreground">Build a clearer picture of your daily progress.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {(!isFirebaseConfigured || error) && <div role="alert" className="rounded-[12px] border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{!isFirebaseConfigured ? configurationError : error}</div>}
            {success && <div role="status" className="rounded-[12px] border border-border bg-muted p-3 text-sm">{success}</div>}
            <Button className="w-full" onClick={handleGoogleSignIn} disabled={isSubmitting || isLoading}>Continue with Google</Button>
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
      </section>
    </main>
  )
}
