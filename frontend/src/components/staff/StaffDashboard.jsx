import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import api, {
  formatDate,
  getAuthHeaders,
  getErrorMessage,
} from "../../utils/api";
import RoomManager from "../common/RoomManager";
import {
  AdminAnalyticsTab,
  AdminCategoriesTab,
} from "../admin/AdminOperationsTabs";

function StaffDashboard() {
  const [activeTab, setActiveTab] = useState("operations");
  const [bookings, setBookings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [staffNotesMap, setStaffNotesMap] = useState({});

  const fetchStaffData = useCallback(async () => {
    const headers = getAuthHeaders();
    const [bookingsRes, roomsRes, servicesRes, categoriesRes, analyticsRes] =
      await Promise.all([
        api.get("/booking/allbookings", { headers }),
        api.get("/room/getallrooms"),
        api.get("/service/all", { headers }),
        api.get("/hotel/categories"),
        api.get("/admin/analytics", { headers }),
      ]);
    return {
      bookings: Array.isArray(bookingsRes.data) ? bookingsRes.data : [],
      rooms: Array.isArray(roomsRes.data) ? roomsRes.data : [],
      services: Array.isArray(servicesRes.data) ? servicesRes.data : [],
      categories: Array.isArray(categoriesRes.data) ? categoriesRes.data : [],
      analytics: analyticsRes.data || null,
    };
  }, []);

  const loadStaffData = useCallback(async () => {
    try {
      const data = await fetchStaffData();
      setBookings(data.bookings);
      setRooms(data.rooms);
      setServices(data.services);
      setCategories(data.categories);
      setAnalytics(data.analytics);
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to load staff operations"));
    } finally {
      setLoading(false);
    }
  }, [fetchStaffData]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const data = await fetchStaffData();
        if (active) {
          setBookings(data.bookings);
          setRooms(data.rooms);
          setServices(data.services);
          setCategories(data.categories);
          setAnalytics(data.analytics);
        }
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, "Failed to load staff operations"));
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
  }, [fetchStaffData]);

  const handleBookingAction = async (bookingId, action) => {
    try {
      const res = await api.patch(
        `/booking/${action}/${bookingId}`,
        {},
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Reservation updated");
      await loadStaffData();
    } catch (error) {
      toast.error(getErrorMessage(error, `Failed to ${action} reservation`));
    }
  };

  const handleHousekeepingUpdate = async (roomId, housekeepingStatus, isAvailable) => {
    try {
      const res = await api.patch(
        `/room/${roomId}/housekeeping`,
        { housekeepingStatus, isAvailable },
        { headers: getAuthHeaders() }
      );
      setRooms((prev) =>
        prev.map((r) => (r._id === roomId ? res.data.room : r))
      );
      toast.success("Room housekeeping status updated");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update room status"));
    }
  };

  const handleServiceUpdate = async (id, status) => {
    try {
      const res = await api.patch(
        `/service/${id}`,
        { status, staffNotes: staffNotesMap[id] },
        { headers: getAuthHeaders() }
      );
      setServices((prev) =>
        prev.map((s) => (s._id === id ? res.data.request : s))
      );
      toast.success("Service request updated");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update request"));
    }
  };

  return (
    <div className="container">
      <div className="section-header">
        <div>
          <h1>Hotel Staff Operations Desk</h1>
          <p>Manage rooms, guest check-ins/outs, housekeeping, and support requests.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={loadStaffData}>
          Refresh
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Pending Approval</div>
          <div className="stat-value">
            {bookings.filter((b) => b.status === "pending").length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Ready for Check-In</div>
          <div className="stat-value">
            {bookings.filter((b) => b.status === "booked").length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Currently Checked In</div>
          <div className="stat-value">
            {bookings.filter((b) => b.status === "checked_in").length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Rooms Needing Cleaning</div>
          <div className="stat-value">
            {rooms.filter((r) => r.housekeepingStatus !== "clean").length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Open Service Requests</div>
          <div className="stat-value">
            {services.filter((s) => ["open", "in_progress"].includes(s.status)).length}
          </div>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === "operations" ? "active" : ""}`}
          onClick={() => setActiveTab("operations")}
        >
          Check-In / Check-Out ({bookings.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "housekeeping" ? "active" : ""}`}
          onClick={() => setActiveTab("housekeeping")}
        >
          Housekeeping ({rooms.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "rooms" ? "active" : ""}`}
          onClick={() => setActiveTab("rooms")}
        >
          Manage Rooms ({rooms.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "add-room" ? "active" : ""}`}
          onClick={() => setActiveTab("add-room")}
        >
          + Add Room
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "categories" ? "active" : ""}`}
          onClick={() => setActiveTab("categories")}
        >
          Categories ({categories.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "services" ? "active" : ""}`}
          onClick={() => setActiveTab("services")}
        >
          Service & Support ({services.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "analytics" ? "active" : ""}`}
          onClick={() => setActiveTab("analytics")}
        >
          Occupancy & Reports
        </button>
      </div>

      {loading ? (
        <div className="empty-state">Loading staff workspace...</div>
      ) : (
        <>
          {activeTab === "operations" && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>Room</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b._id}>
                      <td>
                        <div>{b.userId?.name || "Unknown"}</div>
                        <small style={{ color: "var(--text-muted)" }}>
                          {b.userId?.number || b.userId?.email}
                        </small>
                      </td>
                      <td>
                        Room {b.roomId?.roomNumber || "N/A"} ({b.roomId?.roomType})
                      </td>
                      <td>{formatDate(b.fromDate)}</td>
                      <td>{formatDate(b.toDate)}</td>
                      <td>
                        <span className="badge badge-info">{b.status}</span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            b.paymentStatus === "paid" ? "badge-success" : "badge-warning"
                          }`}
                        >
                          {b.paymentStatus || "unpaid"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                          {b.status === "pending" && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleBookingAction(b._id, "approve")}
                            >
                              Approve
                            </button>
                          )}
                          {b.status === "booked" && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleBookingAction(b._id, "checkin")}
                            >
                              Check In
                            </button>
                          )}
                          {b.status === "checked_in" && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleBookingAction(b._id, "checkout")}
                            >
                              Check Out
                            </button>
                          )}
                          {["pending", "booked"].includes(b.status) && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleBookingAction(b._id, "cancel")}
                            >
                              Cancel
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

          {activeTab === "housekeeping" && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Type</th>
                    <th>Floor</th>
                    <th>Housekeeping</th>
                    <th>Availability</th>
                    <th>Update Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((r) => (
                    <tr key={r._id}>
                      <td>Room {r.roomNumber}</td>
                      <td>{r.roomType}</td>
                      <td>{r.floor || 1}</td>
                      <td>
                        <span
                          className={`badge ${
                            r.housekeepingStatus === "clean"
                              ? "badge-success"
                              : r.housekeepingStatus === "maintenance"
                                ? "badge-danger"
                                : "badge-warning"
                          }`}
                        >
                          {r.housekeepingStatus || "clean"}
                        </span>
                      </td>
                      <td>{r.isAvailable ? "Available" : "Unavailable"}</td>
                      <td>
                        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                          {["clean", "dirty", "cleaning", "maintenance"].map((st) => (
                            <button
                              key={st}
                              type="button"
                              className={`btn btn-sm ${
                                r.housekeepingStatus === st ? "btn-primary" : "btn-outline"
                              }`}
                              onClick={() =>
                                handleHousekeepingUpdate(r._id, st, st !== "maintenance")
                              }
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(activeTab === "rooms" || activeTab === "add-room") && (
            <RoomManager
              rooms={rooms}
              loading={loading}
              mode={activeTab}
              onRefresh={loadStaffData}
              onRoomAdded={() => setActiveTab("rooms")}
            />
          )}

          {activeTab === "categories" && (
            <AdminCategoriesTab categories={categories} onRefresh={loadStaffData} />
          )}

          {activeTab === "services" && (
            <div>
              {services.length === 0 ? (
                <div className="empty-state">No guest service requests yet.</div>
              ) : (
                services.map((s) => (
                  <div key={s._id} className="card" style={{ marginBottom: "1rem" }}>
                    <div className="room-top" style={{ marginBottom: "0.5rem" }}>
                      <div>
                        <strong>{s.title}</strong>
                        <p style={{ margin: "0.25rem 0" }}>{s.description}</p>
                        <small style={{ color: "var(--text-muted)" }}>
                          Guest: {s.userId?.name || "Unknown"} ·{" "}
                          {s.roomId ? `Room ${s.roomId.roomNumber}` : "General"} ·{" "}
                          Category: {s.category} · Priority: {s.priority}
                        </small>
                      </div>
                      <span className="badge badge-info">{s.status}</span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: "0.5rem",
                        alignItems: "center",
                        flexWrap: "wrap",
                        marginTop: "0.75rem",
                      }}
                    >
                      <input
                        type="text"
                        className="form-control"
                        style={{ flex: "1 1 220px" }}
                        placeholder="Add staff note..."
                        value={staffNotesMap[s._id] ?? s.staffNotes ?? ""}
                        onChange={(e) =>
                          setStaffNotesMap((p) => ({ ...p, [s._id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleServiceUpdate(s._id, "in_progress")}
                      >
                        In Progress
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleServiceUpdate(s._id, "resolved")}
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "analytics" && (
            <AdminAnalyticsTab analytics={analytics} />
          )}
        </>
      )}
    </div>
  );
}

export default StaffDashboard;
