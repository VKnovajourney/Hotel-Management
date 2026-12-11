import { createSlice } from "@reduxjs/toolkit";
import { clearAuthStorage, getStoredUser } from "../utils/api";

const initialState = {
  token: localStorage.getItem("token") || null,
  user: localStorage.getItem("token") ? getStoredUser() : null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials(state, action) {
      const { token, user } = action.payload;
      state.token = token;
      state.user = user;
      if (token) localStorage.setItem("token", token);
      if (user) localStorage.setItem("user", JSON.stringify(user));
    },
    updateStoredUser(state, action) {
      state.user = action.payload;
      if (action.payload) {
        localStorage.setItem("user", JSON.stringify(action.payload));
      }
    },
    logout(state) {
      state.token = null;
      state.user = null;
      clearAuthStorage();
    },
  },
});

export const { setCredentials, updateStoredUser, logout } = authSlice.actions;
export default authSlice.reducer;
