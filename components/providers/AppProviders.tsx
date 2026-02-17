"use client"

import type React from "react"

import { useEffect } from "react"
import { Provider } from "react-redux"
import { store } from "@/store"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "@/lib/firebase/config"
import { setUser, clearUser } from "@/store/slices/authSlice"

function AuthObserver({ children }: { children: React.ReactNode }) {
  useEffect(() => {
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
      } else {
        store.dispatch(clearUser())
      }
    })
    return () => unsubscribe()
  }, [])

  return <>{children}</>
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <AuthObserver>{children}</AuthObserver>
    </Provider>
  )
}
