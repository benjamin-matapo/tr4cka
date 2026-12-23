"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { Provider } from "react-redux"
import { store } from "@/store"
import { onAuthStateChanged } from "firebase/auth"
import { auth, isFirebaseConfigured } from "@/lib/firebase/config"
import { setUser, clearUser } from "@/store/slices/authSlice"
import { clearTasks } from "@/store/slices/taskSlice"

function AuthObserver({ children }: { children: React.ReactNode }) {
  const [initialized, setInitialized] = useState(false)

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      store.dispatch(clearUser())
      store.dispatch(clearTasks())
      setInitialized(true)
      return
    }

    let unsubscribe: (() => void) | undefined
    const fallbackTimer = window.setTimeout(() => {
      store.dispatch(clearUser())
      store.dispatch(clearTasks())
      setInitialized(true)
    }, 8000)

    try {
      unsubscribe = onAuthStateChanged(
        auth,
        (firebaseUser) => {
          window.clearTimeout(fallbackTimer)
          if (firebaseUser) {
            store.dispatch(
              setUser({
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                displayName: firebaseUser.displayName,
                photoURL: firebaseUser.photoURL,
              }),
            )
          } else {
            store.dispatch(clearUser())
            store.dispatch(clearTasks())
          }
          setInitialized(true)
        },
        () => {
          window.clearTimeout(fallbackTimer)
          store.dispatch(clearUser())
          store.dispatch(clearTasks())
          setInitialized(true)
        },
      )
    } catch {
      window.clearTimeout(fallbackTimer)
      store.dispatch(clearUser())
      store.dispatch(clearTasks())
      setInitialized(true)
    }

    return () => {
      window.clearTimeout(fallbackTimer)
      unsubscribe?.()
    }
  }, [])

  return <>{children}</>
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.error("Could not register the tr4cka service worker:", error)
      })
    }
  }, [])

  return (
    <Provider store={store}>
      <AuthObserver>{children}</AuthObserver>
    </Provider>
  )
}
