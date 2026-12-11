import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api, { getErrorMessage } from "../utils/api";

export const fetchRooms = createAsyncThunk(
  "rooms/fetchAll",
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get("/room/getallrooms");
      return Array.isArray(res.data) ? res.data : [];
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to load rooms"));
    }
  }
);

const roomsSlice = createSlice({
  name: "rooms",
  initialState: {
    items: [],
    loading: false,
    error: null,
  },
  reducers: {
    setRooms(state, action) {
      state.items = Array.isArray(action.payload) ? action.payload : [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchRooms.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchRooms.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchRooms.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to load rooms";
      });
  },
});

export const { setRooms } = roomsSlice.actions;
export default roomsSlice.reducer;
