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

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        store.dispatch(
          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName,
            photoURL: firebaseUser.photoURL,
          }),
        )
        setInitialized(true)
      } else {
        store.dispatch(clearUser())
        store.dispatch(clearTasks())
        setInitialized(true)
      }
    })

    return () => unsubscribe()
  }, [initialized])

  return <>{children}</>
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <AuthObserver>{children}</AuthObserver>
    </Provider>
  )
}
