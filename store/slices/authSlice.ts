import { createSlice, PayloadAction } from "@reduxjs/toolkit"
import type { Task, User, GuestSession } from "@/types"

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  isGuest: boolean
  guestSession: GuestSession | null
  showLoginPrompt: boolean
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: true,
  isGuest: false,
  guestSession: null,
  showLoginPrompt: false,
}

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<User | null>) {
      if (action.payload) {
        state.user = action.payload
        state.isAuthenticated = true
        state.isGuest = false
      } else {
        state.user = null
        state.isAuthenticated = false
      }
      state.isLoading = false
    },
    setGuestSession(state, action: PayloadAction<GuestSession>) {
      state.guestSession = action.payload
      state.isGuest = true
      state.isLoading = false
    },
    clearUser(state) {
      state.user = null
      state.isAuthenticated = false
      state.isGuest = false
      state.guestSession = null
      state.showLoginPrompt = false
    },
    setAuthLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload
    },
    setShowLoginPrompt(state, action: PayloadAction<boolean>) {
      state.showLoginPrompt = action.payload
    },
    enableGuestMode(state, action: PayloadAction<GuestSession>) {
      state.guestSession = action.payload
      state.isGuest = true
      state.isLoading = false
      state.isAuthenticated = false
      state.showLoginPrompt = action.payload.tasksCreated >= 3
    },
  },
})

export const {
  setUser,
  setGuestSession,
  clearUser,
  setAuthLoading,
  setShowLoginPrompt,
  enableGuestMode,
} = authSlice.actions

export default authSlice.reducer
