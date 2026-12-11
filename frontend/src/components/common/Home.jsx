import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaBed, FaCalendarCheck, FaShieldAlt, FaUsers } from "react-icons/fa";
import { toast } from "react-toastify";
import api, { getErrorMessage, getStoredUser } from "../../utils/api";
import RoomImage from "./RoomImage";

function Home() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const user = localStorage.getItem("token") ? getStoredUser() : null;

  useEffect(() => {
    let active = true;
    async function loadRooms() {
      try {
        const res = await api.get("/room/getallrooms");
        if (active) {
          setRooms(Array.isArray(res.data) ? res.data : []);
        }
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, "Unable to load rooms"));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadRooms();
    return () => {
      active = false;
    };
  }, []);

  const primaryCtaPath = user
    ? user.role === "admin"
      ? "/admin"
      : "/user"
    : "/signup";

  return (
    <div>
      <section className="hero-section">
        <div className="hero-inner">
          <div>
            <h1>Seamless Hospitality, Effortless Bookings</h1>
            <p className="hero-subtitle">
              Discover curated rooms, real-time availability, and instant
              reservation management with HotelPro.
            </p>
            <div className="hero-actions">
              <Link to={primaryCtaPath} className="btn btn-primary">
                {user ? "Go to Dashboard" : "Get Started"}
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="btn btn-outline"
                  style={{ color: "#ffffff", borderColor: "rgba(255,255,255,0.35)", background: "transparent" }}
                >
                  Sign In
                </Link>
              )}
              <Link
                to="/about"
                className="btn btn-outline"
                style={{ color: "#ffffff", borderColor: "rgba(255,255,255,0.35)", background: "transparent" }}
              >
                Learn More
              </Link>
            </div>
          </div>

          <div className="hero-highlights">
            <div className="hero-highlight-card">
              <h3>
                <FaCalendarCheck /> Real-Time Availability
              </h3>
              <p>
                Date-conflict protection prevents double bookings across all
                room types.
              </p>
            </div>
            <div className="hero-highlight-card">
              <h3>
                <FaShieldAlt /> Role-Based Security
              </h3>
              <p>
                Protected guest portals and administrative inventory controls.
              </p>
            </div>
            <div className="hero-highlight-card">
              <h3>
                <FaBed /> Transparent Pricing
              </h3>
              <p>
                Automatic per-night total calculation with instant booking
                confirmation.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container">
        <div className="section-header">
          <div>
            <h2>Featured Rooms</h2>
            <p>Browse our available accommodations and book in seconds.</p>
          </div>
          <Link
            to={user?.role === "user" ? "/user" : "/login"}
            className="btn btn-outline"
          >
            {user?.role === "user" ? "Book a Room" : "Sign In to Book"}
          </Link>
        </div>

        {loading ? (
          <div className="empty-state">Loading rooms...</div>
        ) : rooms.length === 0 ? (
          <div className="empty-state">
            No rooms are listed yet. Check back soon or sign in as an admin to
            add rooms.
          </div>
        ) : (
          <div className="grid-3">
            {rooms.slice(0, 6).map((room) => (
              <article key={room._id} className="card room-card">
                <RoomImage
                  key={room.imageUrls?.[0] || room._id}
                  src={room.imageUrls?.[0]}
                  alt={`Room ${room.roomNumber}`}
                  roomType={room.roomType}
                />
                <div className="room-body">
                  <div className="room-top">
                    <div>
                      <h3 style={{ marginBottom: "0.2rem" }}>
                        Room {room.roomNumber}
                      </h3>
                      <span className="badge badge-neutral">
                        {room.roomType}
                      </span>
                    </div>
                    <span
                      className={`badge ${
                        room.isAvailable ? "badge-success" : "badge-danger"
                      }`}
                    >
                      {room.isAvailable ? "Available" : "Unavailable"}
                    </span>
                  </div>

                  <div className="room-meta">
                    <span className="room-price">${room.price} / night</span>
                    <span>
                      <FaUsers /> Max {room.maxCount}
                    </span>
                  </div>

                  <p className="room-desc">{room.description}</p>

                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Link
                      to={`/rooms/${room._id}`}
                      className="btn btn-outline btn-sm"
                    >
                      Details
                    </Link>
                    <Link
                      to={user?.role === "user" ? "/user" : "/login"}
                      className="btn btn-primary btn-sm"
                    >
                      {user?.role === "user" ? "Reserve Now" : "Login to Reserve"}
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default Home;
