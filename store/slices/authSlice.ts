import { createSlice, PayloadAction } from "@reduxjs/toolkit"

interface UserState {
  uid: string | null
  email: string | null
  displayName: string | null
  photoURL: string | null
  isAuthenticated: boolean
  isLoading: boolean
}

const initialState: UserState = {
  uid: null,
  email: null,
  displayName: null,
  photoURL: null,
  isAuthenticated: false,
  isLoading: true,
}

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<Omit<UserState, "isAuthenticated" | "isLoading">>) {
      state.uid = action.payload.uid
      state.email = action.payload.email
      state.displayName = action.payload.displayName
      state.photoURL = action.payload.photoURL
      state.isAuthenticated = !!action.payload.uid
      state.isLoading = false
    },
    clearUser(state) {
      state.uid = null
      state.email = null
      state.displayName = null
      state.photoURL = null
      state.isAuthenticated = false
      state.isLoading = false
    },
    setAuthLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload
    },
  },
})

export const { setUser, clearUser, setAuthLoading } = authSlice.actions
export default authSlice.reducer
