import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { FaHotel, FaSignOutAlt } from "react-icons/fa";
import { toast } from "react-toastify";
import { clearAuthStorage, getStoredUser } from "../../utils/api";

function Navbar() {
  const navigate = useNavigate();
  useLocation(); // Ensure navbar re-renders on route transitions

  const token = localStorage.getItem("token");
  const user = token ? getStoredUser() : null;

  const handleLogout = () => {
    clearAuthStorage();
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
                Booking History
              </NavLink>
            </>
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
