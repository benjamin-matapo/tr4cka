"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { Provider } from "react-redux"
import { store } from "@/store"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "@/lib/firebase/config"
import { setUser, clearUser, enableGuestMode } from "@/store/slices/authSlice"
import { getGuestId, getTasksCreatedCount } from "@/lib/services/guestService"

function AuthObserver({ children }: { children: React.ReactNode }) {
  const [initialized, setInitialized] = useState(false)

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
        setInitialized(true)
      } else if (!initialized) {
        const guestId = getGuestId()
        const tasksCreated = getTasksCreatedCount()
        
        if (tasksCreated > 0) {
          store.dispatch(enableGuestMode({
            guestId,
            createdAt: Date.now(),
            tasksCreated,
          }))
        } else {
          store.dispatch(clearUser())
        }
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
