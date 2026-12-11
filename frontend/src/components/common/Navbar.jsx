import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { FaBell, FaHotel, FaMoon, FaSignOutAlt, FaSun } from "react-icons/fa";
import { toast } from "react-toastify";
import api, { clearAuthStorage, getAuthHeaders, getStoredUser } from "../../utils/api";

function Navbar() {
  const navigate = useNavigate();
  useLocation(); // Ensure navbar re-renders on route transitions

  const token = localStorage.getItem("token");
  const user = token ? getStoredUser() : null;
  const [unreadCount, setUnreadCount] = useState(0);
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "light");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    if (!token || !user) {
      setUnreadCount(0);
      return undefined;
    }
    api
      .get("/notification/my", { headers: getAuthHeaders() })
      .then((res) => {
        if (active) {
          setUnreadCount(res.data?.unreadCount || 0);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token, user?.id]);

  const handleLogout = () => {
    clearAuthStorage();
    setUnreadCount(0);
    toast.info("Logged out successfully");
    navigate("/login");
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <FaHotel className="brand-accent" />
          <span>HotelPro</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `nav-link ${isActive ? "active" : ""}`
            }
          >
            Home
          </NavLink>
          <NavLink
            to="/about"
            className={({ isActive }) =>
              `nav-link ${isActive ? "active" : ""}`
            }
          >
            About
          </NavLink>

          {!user && (
            <>
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                Login
              </NavLink>
              <Link to="/signup" className="btn btn-primary btn-sm">
                Sign Up
              </Link>
            </>
          )}

          {user?.role === "user" && (
            <>
              <NavLink
                to="/user"
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                Rooms
              </NavLink>
              <NavLink
                to="/booking-status"
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                Booking Status
              </NavLink>
              <NavLink
                to="/booking-history"
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                History
              </NavLink>
              <NavLink
                to="/guest-dashboard"
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                <FaBell style={{ marginRight: "0.3rem" }} />
                Portal {unreadCount > 0 ? `(${unreadCount})` : ""}
              </NavLink>
            </>
          )}

          {(user?.role === "staff" || user?.role === "admin") && (
            <NavLink
              to="/staff"
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              Staff Desk
            </NavLink>
          )}

          {user?.role === "admin" && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              Admin Dashboard
            </NavLink>
          )}

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
            title="Toggle theme"
            aria-label="Toggle dark or light theme"
          >
            {theme === "dark" ? <FaSun /> : <FaMoon />}
          </button>

          {user && (
            <>
              <span className="nav-user-badge">
                {user.name} ({user.role})
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-outline btn-sm"
              >
                <FaSignOutAlt />
                Logout
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
