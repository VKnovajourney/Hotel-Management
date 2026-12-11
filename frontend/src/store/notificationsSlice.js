import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api, { getAuthHeaders, getErrorMessage } from "../utils/api";

export const fetchNotifications = createAsyncThunk(
  "notifications/fetchMy",
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get("/notification/my", { headers: getAuthHeaders() });
      return {
        notifications: Array.isArray(res.data?.notifications)
          ? res.data.notifications
          : [],
        unreadCount: res.data?.unreadCount || 0,
      };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to load notifications"));
    }
  }
);

const notificationsSlice = createSlice({
  name: "notifications",
  initialState: {
    items: [],
    unreadCount: 0,
  },
  reducers: {
    clearNotifications(state) {
      state.items = [];
      state.unreadCount = 0;
    },
    decrementUnread(state) {
      state.unreadCount = Math.max(0, state.unreadCount - 1);
    },
    resetUnread(state) {
      state.unreadCount = 0;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchNotifications.fulfilled, (state, action) => {
      state.items = action.payload.notifications;
      state.unreadCount = action.payload.unreadCount;
    });
  },
});

export const { clearNotifications, decrementUnread, resetUnread } =
  notificationsSlice.actions;
export default notificationsSlice.reducer;
