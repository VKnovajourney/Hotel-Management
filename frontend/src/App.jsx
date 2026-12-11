import "./App.css";
import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import Navbar from "./components/common/Navbar";
import Footer from "./components/common/Footer";
import ProtectedRoute from "./components/common/ProtectedRoute";

const Home = lazy(() => import("./components/common/Home"));
const Login = lazy(() => import("./components/common/Login"));
const SignUp = lazy(() => import("./components/common/SignUp"));
const ForgotPassword = lazy(() => import("./components/common/ForgotPassword"));
const ResetPassword = lazy(() => import("./components/common/ResetPassword"));
const VerifyEmail = lazy(() => import("./components/common/VerifyEmail"));
const About = lazy(() => import("./components/common/About"));
const RoomDetails = lazy(() => import("./components/common/RoomDetails"));
const UserHome = lazy(() => import("./components/user/UserHome"));
const BookingStatus = lazy(() => import("./components/user/BookingStatus"));
const BookingHistory = lazy(() => import("./components/user/BookingHistory"));
const GuestDashboard = lazy(() => import("./components/user/GuestDashboard"));
const StaffDashboard = lazy(() => import("./components/staff/StaffDashboard"));
const AdminHome = lazy(() => import("./components/admin/AdminHome"));

function App() {
  return (
    <div className="App">
      <Router>
        <Navbar />
        <div className="content">
          <Suspense
            fallback={
              <div className="container">
                <div className="empty-state">Loading page...</div>
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<SignUp />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password/:token" element={<ResetPassword />} />
              <Route path="/verify-email/:token" element={<VerifyEmail />} />
              <Route path="/about" element={<About />} />
              <Route path="/rooms/:id" element={<RoomDetails />} />

              <Route
                path="/user"
                element={
                  <ProtectedRoute allowedRoles={["user"]}>
                    <UserHome />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/booking-status"
                element={
                  <ProtectedRoute allowedRoles={["user"]}>
                    <BookingStatus />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/booking-history"
                element={
                  <ProtectedRoute allowedRoles={["user"]}>
                    <BookingHistory />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/guest-dashboard"
                element={
                  <ProtectedRoute allowedRoles={["user"]}>
                    <GuestDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff"
                element={
                  <ProtectedRoute allowedRoles={["staff", "admin"]}>
                    <StaffDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={["admin"]}>
                    <AdminHome />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Home />} />
            </Routes>
          </Suspense>
        </div>
        <Footer />
        <ToastContainer position="top-right" autoClose={3000} />
      </Router>
    </div>
  );
}

export default App;
