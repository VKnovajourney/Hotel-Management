import "./App.css";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Footer from "./components/common/Footer";
import Login from "./components/common/Login";
import SignUp from "./components/common/SignUp";
import Home from "./components/common/Home";
import AdminHome from "./components/admin/AdminHome";
import UserHome from "./components/user/UserHome";
import BookingStatus from "./components/user/BookingStatus";
import BookingHistory from "./components/user/BookingHistory";
import About from "./components/common/About";
import ProtectedRoute from "./components/common/ProtectedRoute";

function App() {
  const userLoggedIn = !!localStorage.getItem("user");

  return (
    <div className="App">
      <Router>
        <div className="content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/about" element={<About />} />

            <Route
              path="/user"
              element={
                <ProtectedRoute isAuthenticated={userLoggedIn}>
                  <UserHome />
                </ProtectedRoute>
              }
            />
            <Route
              path="/booking-status"
              element={
                <ProtectedRoute isAuthenticated={userLoggedIn}>
                  <BookingStatus />
                </ProtectedRoute>
              }
            />
            <Route
              path="/booking-history"
              element={
                <ProtectedRoute isAuthenticated={userLoggedIn}>
                  <BookingHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute isAuthenticated={userLoggedIn}>
                  <AdminHome />
                </ProtectedRoute>
              }
            />
          </Routes>
        </div>
        <Footer />
      </Router>
    </div>
  );
}

export default App;