import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./authSlice";
import roomsReducer from "./roomsSlice";
import notificationsReducer from "./notificationsSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    rooms: roomsReducer,
    notifications: notificationsReducer,
  },
});

export default store;
