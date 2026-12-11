import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import api, {
  formatDate,
  getAuthHeaders,
  getErrorMessage,
} from "../../utils/api";
import InvoiceModal from "../common/InvoiceModal";

function BookingHistory() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [invoice, setInvoice] = useState(null);

  const fetchHistory = useCallback(async () => {
    const res = await api.get("/booking/mybookings", {
      headers: getAuthHeaders(),
    });
    return Array.isArray(res.data) ? res.data : [];
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const data = await fetchHistory();
      setBookings(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to load booking history"));
    } finally {
      setLoading(false);
    }
  }, [fetchHistory]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const data = await fetchHistory();
        if (active) {
          setBookings(data);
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
    init();
    return () => {
      active = false;
    };
  }, [fetchHistory]);

  const stats = useMemo(() => {
    const activeCount = bookings.filter((b) =>
      ["pending", "booked", "checked_in"].includes(b.status)
    ).length;
    const cancelledCount = bookings.filter(
      (b) => b.status === "cancelled"
    ).length;
    const activeSpend = bookings
      .filter((b) => b.status !== "cancelled")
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

  const handleViewInvoice = async (bookingId) => {
    try {
      const res = await api.get(`/payment/invoice/${bookingId}`, {
        headers: getAuthHeaders(),
      });
      setInvoice(res.data?.invoice || null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to load invoice"));
    }
  };

  const handleRefundRequest = async (bookingId) => {
    try {
      const res = await api.post(
        `/booking/${bookingId}/refund-request`,
        {},
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Refund requested");
      await loadHistory();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to request refund"));
    }
  };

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
          <div className="stat-label">Total Spend</div>
          <div className="stat-value">${stats.activeSpend}</div>
        </div>
      </div>

      <div className="tabs">
        {["all", "booked", "checked_in", "checked_out", "cancelled"].map((status) => (
          <button
            key={status}
            type="button"
            className={`tab-btn ${statusFilter === status ? "active" : ""}`}
            onClick={() => setStatusFilter(status)}
          >
            {status.replace("_", " ")}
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
                <th>Total</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBookings.map((booking) => (
                <tr key={booking._id}>
                  <td>Room {booking.roomId?.roomNumber || "N/A"}</td>
                  <td>{booking.roomId?.roomType || "—"}</td>
                  <td>{formatDate(booking.fromDate)}</td>
                  <td>{formatDate(booking.toDate)}</td>
                  <td>${booking.totalAmount}</td>
                  <td>
                    <span
                      className={`badge ${
                        booking.status === "cancelled"
                          ? "badge-danger"
                          : "badge-success"
                      }`}
                    >
                      {booking.status}
                    </span>
                  </td>
                  <td>
                    <span className="badge badge-info">
                      {booking.paymentStatus || "unpaid"}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleViewInvoice(booking._id)}
                      >
                        Invoice
                      </button>
                      {booking.status === "cancelled" &&
                        booking.paymentStatus === "paid" && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleRefundRequest(booking._id)}
                          >
                            Request Refund
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <InvoiceModal invoice={invoice} onClose={() => setInvoice(null)} />
    </div>
  );
}

export default BookingHistory;
