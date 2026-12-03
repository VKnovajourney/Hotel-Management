import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import api, {
  formatDate,
  getAuthHeaders,
  getErrorMessage,
} from "../../utils/api";

const INITIAL_ROOM_FORM = {
  roomNumber: "",
  roomType: "Single",
  price: "",
  maxCount: "",
  description: "",
  imageUrls: "",
  isAvailable: true,
};

function AdminHome() {
  const [activeTab, setActiveTab] = useState("bookings");
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  const [roomForm, setRoomForm] = useState(INITIAL_ROOM_FORM);
  const [submittingRoom, setSubmittingRoom] = useState(false);

  const fetchAdminData = useCallback(async () => {
    const [roomsRes, bookingsRes] = await Promise.all([
      api.get("/room/getallrooms"),
      api.get("/booking/allbookings", { headers: getAuthHeaders() }),
    ]);
    return {
      rooms: Array.isArray(roomsRes.data) ? roomsRes.data : [],
      bookings: Array.isArray(bookingsRes.data) ? bookingsRes.data : [],
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const data = await fetchAdminData();
        if (active) {
          setRooms(data.rooms);
          setBookings(data.bookings);
        }
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, "Failed to load admin data"));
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
  }, [fetchAdminData]);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminData();
      setRooms(data.rooms);
      setBookings(data.bookings);
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to load admin data"));
    } finally {
      setLoading(false);
    }
  };

  const metrics = useMemo(() => {
    const availableRooms = rooms.filter((r) => r.isAvailable).length;
    const activeBookings = bookings.filter((b) => b.status === "booked");
    const cancelledCount = bookings.filter(
      (b) => b.status === "cancelled"
    ).length;
    const revenue = activeBookings.reduce(
      (sum, b) => sum + (Number(b.totalAmount) || 0),
      0
    );

    return {
      totalRooms: rooms.length,
      availableRooms,
      totalBookings: bookings.length,
      activeBookings: activeBookings.length,
      cancelledCount,
      revenue,
    };
  }, [rooms, bookings]);

  const handleRoomInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setRoomForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleAddRoom = async (e) => {
    e.preventDefault();
    const parsedPrice = Number(roomForm.price);
    const parsedMaxCount = Number(roomForm.maxCount);

    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      toast.error("Price must be greater than 0");
      return;
    }
    if (Number.isNaN(parsedMaxCount) || parsedMaxCount < 1) {
      toast.error("Max guests must be at least 1");
      return;
    }

    const imageUrls = roomForm.imageUrls
      .split(",")
      .map((url) => url.trim())
      .filter(Boolean);

    setSubmittingRoom(true);
    try {
      const res = await api.post(
        "/room/addroom",
        {
          roomNumber: roomForm.roomNumber.trim(),
          roomType: roomForm.roomType,
          price: parsedPrice,
          maxCount: parsedMaxCount,
          description: roomForm.description.trim(),
          imageUrls,
          isAvailable: roomForm.isAvailable,
        },
        { headers: getAuthHeaders() }
      );

      setRooms((prev) => [...prev, res.data]);
      setRoomForm(INITIAL_ROOM_FORM);
      toast.success(`Room ${res.data?.roomNumber || ""} added successfully`);
      setActiveTab("rooms");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to add room"));
    } finally {
      setSubmittingRoom(false);
    }
  };

  const handleAdminCancel = async (bookingId) => {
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
      toast.success(res.data?.msg || "Booking cancelled");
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
          <h1>Admin Dashboard</h1>
          <p>Manage hotel rooms, monitor reservations, and track revenue.</p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={handleRefresh}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Data"}
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Rooms</div>
          <div className="stat-value">{metrics.totalRooms}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Available Rooms</div>
          <div className="stat-value">{metrics.availableRooms}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Bookings</div>
          <div className="stat-value">{metrics.activeBookings}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Cancelled</div>
          <div className="stat-value">{metrics.cancelledCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Revenue</div>
          <div className="stat-value">${metrics.revenue}</div>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === "bookings" ? "active" : ""}`}
          onClick={() => setActiveTab("bookings")}
        >
          All Bookings ({bookings.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "rooms" ? "active" : ""}`}
          onClick={() => setActiveTab("rooms")}
        >
          All Rooms ({rooms.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "add-room" ? "active" : ""}`}
          onClick={() => setActiveTab("add-room")}
        >
          + Add Room
        </button>
      </div>

      {activeTab === "bookings" && (
        <>
          {loading ? (
            <div className="empty-state">Loading bookings...</div>
          ) : bookings.length === 0 ? (
            <div className="empty-state">No reservations recorded yet.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>Email</th>
                    <th>Room</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Days</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((booking) => (
                    <tr key={booking._id}>
                      <td>{booking.userId?.name || "Unknown"}</td>
                      <td>{booking.userId?.email || "—"}</td>
                      <td>
                        Room {booking.roomId?.roomNumber || "N/A"} (
                        {booking.roomId?.roomType || "—"})
                      </td>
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
                      <td>
                        {booking.status === "booked" ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={cancellingId === booking._id}
                            onClick={() => handleAdminCancel(booking._id)}
                          >
                            {cancellingId === booking._id
                              ? "Cancelling..."
                              : "Cancel"}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === "rooms" && (
        <>
          {loading ? (
            <div className="empty-state">Loading rooms...</div>
          ) : rooms.length === 0 ? (
            <div className="empty-state">
              No rooms created yet. Switch to &quot;+ Add Room&quot; to add one.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Room #</th>
                    <th>Type</th>
                    <th>Price / Night</th>
                    <th>Max Guests</th>
                    <th>Availability</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((room) => (
                    <tr key={room._id}>
                      <td>{room.roomNumber}</td>
                      <td>{room.roomType}</td>
                      <td>${room.price}</td>
                      <td>{room.maxCount}</td>
                      <td>
                        <span
                          className={`badge ${
                            room.isAvailable ? "badge-success" : "badge-danger"
                          }`}
                        >
                          {room.isAvailable ? "Available" : "Unavailable"}
                        </span>
                      </td>
                      <td style={{ whiteSpace: "normal", minWidth: "240px" }}>
                        {room.description}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === "add-room" && (
        <div className="card" style={{ maxWidth: "680px" }}>
          <h2>Add New Room</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem" }}>
            Create a room listing to make it available for guest reservations.
          </p>

          <form onSubmit={handleAddRoom}>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="admin-room-number">Room Number</label>
                <input
                  id="admin-room-number"
                  type="text"
                  name="roomNumber"
                  className="form-control"
                  placeholder="e.g. 101"
                  value={roomForm.roomNumber}
                  onChange={handleRoomInputChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="admin-room-type">Room Type</label>
                <select
                  id="admin-room-type"
                  name="roomType"
                  className="form-control"
                  value={roomForm.roomType}
                  onChange={handleRoomInputChange}
                  required
                >
                  <option value="Single">Single</option>
                  <option value="Double">Double</option>
                  <option value="Deluxe">Deluxe</option>
                  <option value="Suite">Suite</option>
                </select>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="admin-room-price">Price per Night ($)</label>
                <input
                  id="admin-room-price"
                  type="number"
                  name="price"
                  className="form-control"
                  min={1}
                  placeholder="150"
                  value={roomForm.price}
                  onChange={handleRoomInputChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="admin-room-max">Max Guests</label>
                <input
                  id="admin-room-max"
                  type="number"
                  name="maxCount"
                  className="form-control"
                  min={1}
                  placeholder="2"
                  value={roomForm.maxCount}
                  onChange={handleRoomInputChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="admin-room-images">
                Image URLs (comma-separated, optional)
              </label>
              <input
                id="admin-room-images"
                type="text"
                name="imageUrls"
                className="form-control"
                placeholder="https://example.com/room1.jpg, https://example.com/room2.jpg"
                value={roomForm.imageUrls}
                onChange={handleRoomInputChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="admin-room-desc">Description</label>
              <textarea
                id="admin-room-desc"
                name="description"
                className="form-control"
                rows={3}
                placeholder="Spacious room with ocean view, king bed, and complimentary Wi-Fi."
                value={roomForm.description}
                onChange={handleRoomInputChange}
                required
              />
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                name="isAvailable"
                checked={roomForm.isAvailable}
                onChange={handleRoomInputChange}
              />
              Room is immediately available for booking
            </label>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submittingRoom}
            >
              {submittingRoom ? "Adding Room..." : "Add Room"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default AdminHome;
