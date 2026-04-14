import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from "firebase/auth"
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

export const signInWithEmail = async (email: string, password: string): Promise<{ user: User | null; error: Error | null }> => {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password)
    return { user: result.user, error: null }
  } catch (error: any) {
    try {
      if (error?.code === "auth/invalid-credential" || error?.code === "auth/user-not-found") {
        const result = await createUserWithEmailAndPassword(auth, email, password)
        return { user: result.user, error: null }
      }
    } catch (createError) {
      return { user: null, error: createError as Error }
    }
    return { user: null, error: error as Error }
  }
}
