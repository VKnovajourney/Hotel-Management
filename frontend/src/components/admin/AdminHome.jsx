import { useCallback, useEffect, useMemo, useState } from "react";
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
  AdminConfigTab,
  AdminLogsTab,
  AdminPaymentsTab,
  AdminUsersTab,
} from "./AdminOperationsTabs";

function AdminHome() {
  const [activeTab, setActiveTab] = useState("bookings");
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [staffProfiles, setStaffProfiles] = useState([]);
  const [payments, setPayments] = useState([]);
  const [logs, setLogs] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [categories, setCategories] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [health, setHealth] = useState(null);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  const fetchAdminData = useCallback(async () => {
    const headers = getAuthHeaders();
    const [
      roomsRes,
      bookingsRes,
      usersRes,
      staffRes,
      paymentsRes,
      logsRes,
      hotelsRes,
      categoriesRes,
      analyticsRes,
      healthRes,
      configRes,
    ] = await Promise.all([
      api.get("/room/getallrooms"),
      api.get("/booking/allbookings", { headers }),
      api.get("/user/all", { headers }),
      api.get("/admin/staff", { headers }),
      api.get("/payment/all", { headers }),
      api.get("/admin/logs?limit=50", { headers }),
      api.get("/hotel"),
      api.get("/hotel/categories"),
      api.get("/admin/analytics", { headers }),
      api.get("/admin/health", { headers }),
      api.get("/admin/config", { headers }),
    ]);
    return {
      rooms: Array.isArray(roomsRes.data) ? roomsRes.data : [],
      bookings: Array.isArray(bookingsRes.data) ? bookingsRes.data : [],
      users: Array.isArray(usersRes.data) ? usersRes.data : [],
      staffProfiles: Array.isArray(staffRes.data) ? staffRes.data : [],
      payments: Array.isArray(paymentsRes.data) ? paymentsRes.data : [],
      logs: Array.isArray(logsRes.data?.logs) ? logsRes.data.logs : [],
      hotels: Array.isArray(hotelsRes.data) ? hotelsRes.data : [],
      categories: Array.isArray(categoriesRes.data) ? categoriesRes.data : [],
      analytics: analyticsRes.data || null,
      health: healthRes.data || null,
      config: configRes.data?.config || null,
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
          setUsers(data.users);
          setStaffProfiles(data.staffProfiles);
          setPayments(data.payments);
          setLogs(data.logs);
          setHotels(data.hotels);
          setCategories(data.categories);
          setAnalytics(data.analytics);
          setHealth(data.health);
          setConfig(data.config);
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
      setUsers(data.users);
      setStaffProfiles(data.staffProfiles);
      setPayments(data.payments);
      setLogs(data.logs);
      setHotels(data.hotels);
      setCategories(data.categories);
      setAnalytics(data.analytics);
      setHealth(data.health);
      setConfig(data.config);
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
          <p>Manage hotel rooms, staff, users, reservations, and platform settings.</p>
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
          Bookings ({bookings.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "rooms" ? "active" : ""}`}
          onClick={() => setActiveTab("rooms")}
        >
          Rooms ({rooms.length})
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
          className={`tab-btn ${activeTab === "analytics" ? "active" : ""}`}
          onClick={() => setActiveTab("analytics")}
        >
          Analytics
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "users" ? "active" : ""}`}
          onClick={() => setActiveTab("users")}
        >
          Users & Staff ({users.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "payments" ? "active" : ""}`}
          onClick={() => setActiveTab("payments")}
        >
          Payments ({payments.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "logs" ? "active" : ""}`}
          onClick={() => setActiveTab("logs")}
        >
          Audit Logs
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
          className={`tab-btn ${activeTab === "config" ? "active" : ""}`}
          onClick={() => setActiveTab("config")}
        >
          Hotels & Config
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

      {(activeTab === "rooms" || activeTab === "add-room") && (
        <RoomManager
          rooms={rooms}
          loading={loading}
          mode={activeTab}
          onRefresh={handleRefresh}
          onRoomAdded={() => setActiveTab("rooms")}
        />
      )}

      {activeTab === "analytics" && (
        <AdminAnalyticsTab analytics={analytics} health={health} />
      )}

      {activeTab === "users" && (
        <AdminUsersTab
          users={users}
          staffProfiles={staffProfiles}
          hotels={hotels}
          onRefresh={handleRefresh}
        />
      )}

      {activeTab === "payments" && (
        <AdminPaymentsTab payments={payments} onRefresh={handleRefresh} />
      )}

      {activeTab === "logs" && <AdminLogsTab logs={logs} />}

      {activeTab === "categories" && (
        <AdminCategoriesTab categories={categories} onRefresh={handleRefresh} />
      )}

      {activeTab === "config" && (
        <AdminConfigTab
          hotels={hotels}
          config={config}
          onRefresh={handleRefresh}
        />
      )}
    </div>
  );
}

export default AdminHome;
