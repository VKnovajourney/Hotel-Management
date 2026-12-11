import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import api, {
  formatDate,
  getAuthHeaders,
  getErrorMessage,
  getTodayInputValue,
} from "../../utils/api";
import InvoiceModal from "../common/InvoiceModal";

function BookingStatus() {
  const today = getTodayInputValue();
  const [searchParams, setSearchParams] = useSearchParams();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  const [payingBooking, setPayingBooking] = useState(null);
  const [payProvider, setPayProvider] = useState("simulated");
  const [cardholder, setCardholder] = useState("");
  const [cardLast4, setCardLast4] = useState("4242");
  const [payingLoading, setPayingLoading] = useState(false);

  const [modifyingBooking, setModifyingBooking] = useState(null);
  const [modDates, setModDates] = useState({ fromDate: "", toDate: "" });
  const [modLoading, setModLoading] = useState(false);

  const [invoice, setInvoice] = useState(null);

  const fetchMyBookings = useCallback(async () => {
    const res = await api.get("/booking/mybookings", {
      headers: getAuthHeaders(),
    });
    return Array.isArray(res.data) ? res.data : [];
  }, []);

  const loadMyBookings = useCallback(async () => {
    try {
      const data = await fetchMyBookings();
      setBookings(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to load your bookings"));
    } finally {
      setLoading(false);
    }
  }, [fetchMyBookings]);

  useEffect(() => {
    let active = true;
    async function init() {
      const sessionId = searchParams.get("session_id");
      const paymentId = searchParams.get("payment_id");
      if (sessionId && paymentId) {
        try {
          await api.post(
            "/payment/verify",
            { paymentId, sessionId },
            { headers: getAuthHeaders() }
          );
          if (active) {
            toast.success("Stripe payment verified!");
            setSearchParams({}, { replace: true });
          }
        } catch (error) {
          if (active) {
            toast.error(getErrorMessage(error, "Stripe verification failed"));
          }
        }
      }

      try {
        const data = await fetchMyBookings();
        if (active) {
          setBookings(data);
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
    init();
    return () => {
      active = false;
    };
  }, [fetchMyBookings, searchParams, setSearchParams]);

  const activeBookings = useMemo(
    () =>
      bookings.filter((b) =>
        ["pending", "booked", "checked_in"].includes(b.status)
      ),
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
      toast.success(res.data?.msg || "Booking cancelled successfully");
      await loadMyBookings();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to cancel booking"));
    } finally {
      setCancellingId(null);
    }
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!payingBooking) return;
    setPayingLoading(true);
    try {
      const res = await api.post(
        "/payment/checkout",
        {
          bookingId: payingBooking._id,
          provider: payProvider,
          paymentMethodDetails: {
            cardholder: cardholder || "Guest",
            last4: cardLast4 || "4242",
          },
        },
        { headers: getAuthHeaders() }
      );
      if (res.data?.checkoutUrl) {
        window.location.assign(res.data.checkoutUrl);
        return;
      }
      toast.success(res.data?.msg || "Payment processed!");
      setPayingBooking(null);
      await loadMyBookings();
    } catch (error) {
      toast.error(getErrorMessage(error, "Payment failed"));
    } finally {
      setPayingLoading(false);
    }
  };

  const handleModifySubmit = async (e) => {
    e.preventDefault();
    if (!modifyingBooking) return;
    setModLoading(true);
    try {
      const res = await api.patch(
        `/booking/modify/${modifyingBooking._id}`,
        modDates,
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Reservation updated!");
      setModifyingBooking(null);
      await loadMyBookings();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to modify booking"));
    } finally {
      setModLoading(false);
    }
  };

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

  return (
    <div className="container">
      <div className="section-header">
        <div>
          <h1>Active Booking Status</h1>
          <p>Pay, modify dates, view invoices, or cancel active reservations.</p>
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
                <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem", alignItems: "flex-end" }}>
                  <span className="badge badge-success">{booking.status}</span>
                  <span
                    className={`badge ${
                      booking.paymentStatus === "paid" ? "badge-info" : "badge-warning"
                    }`}
                  >
                    {booking.paymentStatus || "unpaid"}
                  </span>
                </div>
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

              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {booking.paymentStatus !== "paid" && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setPayingBooking(booking)}
                  >
                    Pay Now
                  </button>
                )}

                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => handleViewInvoice(booking._id)}
                  >
                    Invoice
                  </button>
                  {["pending", "booked"].includes(booking.status) && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => {
                        setModifyingBooking(booking);
                        setModDates({
                          fromDate: new Date(booking.fromDate).toISOString().split("T")[0],
                          toDate: new Date(booking.toDate).toISOString().split("T")[0],
                        });
                      }}
                    >
                      Modify
                    </button>
                  )}
                </div>

                {booking.status !== "checked_in" && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={cancellingId === booking._id}
                    onClick={() => handleCancel(booking._id)}
                  >
                    {cancellingId === booking._id
                      ? "Cancelling..."
                      : "Cancel Booking"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {payingBooking && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>Payment Portal</h2>
            <p style={{ color: "var(--text-muted)", marginBottom: "1rem" }}>
              Room {payingBooking.roomId?.roomNumber} · Subtotal ${payingBooking.totalAmount} (+ taxes)
            </p>
            <form onSubmit={handlePaySubmit}>
              <div className="form-group">
                <label htmlFor="pay-provider">Payment Method</label>
                <select
                  id="pay-provider"
                  className="form-control"
                  value={payProvider}
                  onChange={(e) => setPayProvider(e.target.value)}
                >
                  <option value="simulated">Instant Demo Card (Sandbox)</option>
                  <option value="stripe">Stripe (requires STRIPE_SECRET_KEY)</option>
                  <option value="razorpay">Razorpay (requires RAZORPAY keys)</option>
                </select>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="pay-holder">Cardholder Name</label>
                  <input
                    id="pay-holder"
                    type="text"
                    className="form-control"
                    placeholder="Jane Doe"
                    value={cardholder}
                    onChange={(e) => setCardholder(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="pay-last4">Card Last 4 Digits</label>
                  <input
                    id="pay-last4"
                    type="text"
                    maxLength={4}
                    className="form-control"
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.65rem" }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setPayingBooking(null)}
                  disabled={payingLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={payingLoading}>
                  {payingLoading ? "Processing..." : "Complete Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modifyingBooking && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>Modify Reservation Dates</h2>
            <form onSubmit={handleModifySubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="mod-from">New Check-in</label>
                  <input
                    id="mod-from"
                    type="date"
                    min={today}
                    className="form-control"
                    value={modDates.fromDate}
                    onChange={(e) =>
                      setModDates((p) => ({ ...p, fromDate: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="mod-to">New Check-out</label>
                  <input
                    id="mod-to"
                    type="date"
                    min={modDates.fromDate || today}
                    className="form-control"
                    value={modDates.toDate}
                    onChange={(e) =>
                      setModDates((p) => ({ ...p, toDate: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.65rem" }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setModifyingBooking(null)}
                  disabled={modLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={modLoading}>
                  {modLoading ? "Saving..." : "Save New Dates"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InvoiceModal invoice={invoice} onClose={() => setInvoice(null)} />
    </div>
  );
}

export default BookingStatus;
