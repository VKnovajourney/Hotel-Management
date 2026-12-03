import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import api, {
  formatDate,
  getAuthHeaders,
  getErrorMessage,
} from "../../utils/api";

function BookingHistory() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      try {
        const res = await api.get("/booking/mybookings", {
          headers: getAuthHeaders(),
        });
        if (active) {
          setBookings(Array.isArray(res.data) ? res.data : []);
        }
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, "Failed to load booking history"));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadHistory();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const activeCount = bookings.filter((b) => b.status === "booked").length;
    const cancelledCount = bookings.filter(
      (b) => b.status === "cancelled"
    ).length;
    const activeSpend = bookings
      .filter((b) => b.status === "booked")
      .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
    return {
      total: bookings.length,
      activeCount,
      cancelledCount,
      activeSpend,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === "all") return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  return (
    <div className="container">
      <div className="section-header">
        <div>
          <h1>Booking History</h1>
          <p>Complete log of your past, active, and cancelled reservations.</p>
        </div>
        <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
          <Link to="/user" className="btn btn-primary">
            Explore Rooms
          </Link>
          <Link to="/booking-status" className="btn btn-outline">
            Active Bookings
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Bookings</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active</div>
          <div className="stat-value">{stats.activeCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Cancelled</div>
          <div className="stat-value">{stats.cancelledCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Total</div>
          <div className="stat-value">${stats.activeSpend}</div>
        </div>
      </div>

      <div className="tabs">
        {["all", "booked", "cancelled"].map((status) => (
          <button
            key={status}
            type="button"
            className={`tab-btn ${statusFilter === status ? "active" : ""}`}
            onClick={() => setStatusFilter(status)}
          >
            {status === "all"
              ? "All"
              : status.charAt(0).toUpperCase() + status.slice(1)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="empty-state">Loading booking history...</div>
      ) : filteredBookings.length === 0 ? (
        <div className="empty-state">No bookings found for this filter.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Room</th>
                <th>Type</th>
                <th>Check-in</th>
                <th>Check-out</th>
                <th>Days</th>
                <th>Total</th>
                <th>Status</th>
                <th>Booked On</th>
              </tr>
            </thead>
            <tbody>
              {filteredBookings.map((booking) => (
                <tr key={booking._id}>
                  <td>Room {booking.roomId?.roomNumber || "N/A"}</td>
                  <td>{booking.roomId?.roomType || "—"}</td>
                  <td>{formatDate(booking.fromDate)}</td>
                  <td>{formatDate(booking.toDate)}</td>
                  <td>{booking.totalDays}</td>
                  <td>${booking.totalAmount}</td>
                  <td>
                    <span
                      className={`badge ${
                        booking.status === "booked"
                          ? "badge-success"
                          : "badge-danger"
                      }`}
                    >
                      {booking.status}
                    </span>
                  </td>
                  <td>{formatDate(booking.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default BookingHistory;
