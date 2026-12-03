import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import api, {
  formatDate,
  getAuthHeaders,
  getErrorMessage,
} from "../../utils/api";

function BookingStatus() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadMyBookings() {
      try {
        const res = await api.get("/booking/mybookings", {
          headers: getAuthHeaders(),
        });
        if (active) {
          setBookings(Array.isArray(res.data) ? res.data : []);
        }
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, "Failed to load your bookings"));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadMyBookings();
    return () => {
      active = false;
    };
  }, []);

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status === "booked"),
    [bookings]
  );

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    try {
      const res = await api.patch(
        `/booking/cancel/${bookingId}`,
        {},
        { headers: getAuthHeaders() }
      );
      setBookings((prev) =>
        prev.map((item) =>
          item._id === bookingId ? { ...item, status: "cancelled" } : item
        )
      );
      toast.success(res.data?.msg || "Booking cancelled successfully");
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to cancel booking"));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="container">
      <div className="section-header">
        <div>
          <h1>Active Booking Status</h1>
          <p>View and manage your current confirmed reservations.</p>
        </div>
        <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
          <Link to="/user" className="btn btn-primary">
            Book Another Room
          </Link>
          <Link to="/booking-history" className="btn btn-outline">
            Full History
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">Loading active bookings...</div>
      ) : activeBookings.length === 0 ? (
        <div className="empty-state">
          <p style={{ marginBottom: "1rem" }}>
            You have no active bookings right now.
          </p>
          <Link to="/user" className="btn btn-primary">
            Browse Rooms
          </Link>
        </div>
      ) : (
        <div className="grid-3">
          {activeBookings.map((booking) => (
            <div key={booking._id} className="card">
              <div className="room-top" style={{ marginBottom: "0.75rem" }}>
                <div>
                  <h3 style={{ marginBottom: "0.2rem" }}>
                    Room {booking.roomId?.roomNumber || "N/A"}
                  </h3>
                  <span className="badge badge-neutral">
                    {booking.roomId?.roomType || "Room"}
                  </span>
                </div>
                <span className="badge badge-success">{booking.status}</span>
              </div>

              <div className="booking-summary">
                <div className="booking-summary-row">
                  <span>Check-in</span>
                  <span>{formatDate(booking.fromDate)}</span>
                </div>
                <div className="booking-summary-row">
                  <span>Check-out</span>
                  <span>{formatDate(booking.toDate)}</span>
                </div>
                <div className="booking-summary-row">
                  <span>Duration</span>
                  <span>{booking.totalDays} night(s)</span>
                </div>
                <div className="booking-summary-row">
                  <span>Total Amount</span>
                  <span>${booking.totalAmount}</span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-danger"
                style={{ width: "100%" }}
                disabled={cancellingId === booking._id}
                onClick={() => handleCancel(booking._id)}
              >
                {cancellingId === booking._id
                  ? "Cancelling..."
                  : "Cancel Booking"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default BookingStatus;
