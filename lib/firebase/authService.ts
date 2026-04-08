import { GoogleAuthProvider, signInWithPopup, signOut, User } from "firebase/auth"
import { auth } from "./config"

const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: "select_account" })

export const signInWithGoogle = async (): Promise<{ user: User | null; error: Error | null }> => {
  try {
    const result = await signInWithPopup(auth, googleProvider)
    return { user: result.user, error: null }
  } catch (error) {
    console.error("Google sign-in error:", error)
    return { user: null, error: error as Error }
  }
}

export const signOutUser = async (): Promise<void> => {
  try {
    await signOut(auth)
  } catch (error) {
    console.error("Sign-out error:", error)
    throw error
  }
}
