import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import api, {
  formatDate,
  getAuthHeaders,
  getErrorMessage,
} from "../../utils/api";
import {
  AdminAnalyticsTab,
  AdminCategoriesTab,
  AdminConfigTab,
  AdminLogsTab,
  AdminPaymentsTab,
  AdminUsersTab,
} from "./AdminOperationsTabs";

const INITIAL_ROOM_FORM = {
  roomNumber: "",
  roomType: "Single",
  price: "",
  maxCount: "",
  floor: "1",
  amenities: "",
  description: "",
  imageUrls: "",
  isAvailable: true,
};

function buildRoomFormData(formValues, files) {
  const parsedPrice = Number(formValues.price);
  const parsedMaxCount = Number(formValues.maxCount);

  if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
    return { error: "Price must be greater than 0" };
  }
  if (Number.isNaN(parsedMaxCount) || parsedMaxCount < 1) {
    return { error: "Max guests must be at least 1" };
  }
  if (files.length > 5) {
    return { error: "You can upload at most 5 room photos" };
  }

  const formData = new FormData();
  formData.append("roomNumber", formValues.roomNumber.trim());
  formData.append("roomType", formValues.roomType);
  formData.append("price", String(parsedPrice));
  formData.append("maxCount", String(parsedMaxCount));
  formData.append("floor", String(Number(formValues.floor) || 1));
  formData.append("amenities", (formValues.amenities || "").trim());
  formData.append("description", formValues.description.trim());
  formData.append("isAvailable", String(formValues.isAvailable));
  formData.append("imageUrls", formValues.imageUrls.trim());

  files.forEach((file) => {
    formData.append("images", file);
  });

  return { formData };
}

function RoomFormFields({
  idPrefix,
  formValues,
  onChange,
  files,
  onFilesChange,
  fileInputRef,
  onClearFiles,
}) {
  return (
    <>
      <div className="form-grid">
        <div className="form-group">
          <label htmlFor={`${idPrefix}-room-number`}>Room Number</label>
          <input
            id={`${idPrefix}-room-number`}
            type="text"
            name="roomNumber"
            className="form-control"
            placeholder="e.g. 101"
            value={formValues.roomNumber}
            onChange={onChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor={`${idPrefix}-room-type`}>Room Type</label>
          <select
            id={`${idPrefix}-room-type`}
            name="roomType"
            className="form-control"
            value={formValues.roomType}
            onChange={onChange}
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
          <label htmlFor={`${idPrefix}-room-price`}>Price per Night ($)</label>
          <input
            id={`${idPrefix}-room-price`}
            type="number"
            name="price"
            className="form-control"
            min={1}
            placeholder="150"
            value={formValues.price}
            onChange={onChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor={`${idPrefix}-room-max`}>Max Guests</label>
          <input
            id={`${idPrefix}-room-max`}
            type="number"
            name="maxCount"
            className="form-control"
            min={1}
            placeholder="2"
            value={formValues.maxCount}
            onChange={onChange}
            required
          />
        </div>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label htmlFor={`${idPrefix}-room-floor`}>Floor</label>
          <input
            id={`${idPrefix}-room-floor`}
            type="number"
            name="floor"
            className="form-control"
            min={1}
            placeholder="1"
            value={formValues.floor}
            onChange={onChange}
          />
        </div>

        <div className="form-group">
          <label htmlFor={`${idPrefix}-room-amenities`}>
            Amenities (comma-separated)
          </label>
          <input
            id={`${idPrefix}-room-amenities`}
            type="text"
            name="amenities"
            className="form-control"
            placeholder="Wi-Fi, AC, Smart TV, Balcony"
            value={formValues.amenities}
            onChange={onChange}
          />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor={`${idPrefix}-room-files`}>
          Upload Room Photos (optional, up to 5 images)
        </label>
        <input
          ref={fileInputRef}
          id={`${idPrefix}-room-files`}
          type="file"
          accept="image/*"
          multiple
          className="form-control"
          onChange={(e) => onFilesChange(Array.from(e.target.files || []))}
        />
        {files.length > 0 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              marginTop: "0.25rem",
            }}
          >
            <small style={{ color: "var(--text-muted)" }}>
              {files.length} file(s) selected:{" "}
              {files.map((f) => f.name).join(", ")}
            </small>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onClearFiles}
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <div className="form-group">
        <label htmlFor={`${idPrefix}-room-images`}>
          Or Paste Image URLs (comma-separated, optional)
        </label>
        <input
          id={`${idPrefix}-room-images`}
          type="text"
          name="imageUrls"
          className="form-control"
          placeholder="https://example.com/room1.jpg, https://example.com/room2.jpg"
          value={formValues.imageUrls}
          onChange={onChange}
        />
      </div>

      <div className="form-group">
        <label htmlFor={`${idPrefix}-room-desc`}>Description</label>
        <textarea
          id={`${idPrefix}-room-desc`}
          name="description"
          className="form-control"
          rows={3}
          placeholder="Spacious room with ocean view, king bed, and complimentary Wi-Fi."
          value={formValues.description}
          onChange={onChange}
          required
        />
      </div>

      <label className="checkbox-row">
        <input
          type="checkbox"
          name="isAvailable"
          checked={formValues.isAvailable}
          onChange={onChange}
        />
        Room is immediately available for booking
      </label>
    </>
  );
}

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

  const [roomForm, setRoomForm] = useState(INITIAL_ROOM_FORM);
  const [imageFiles, setImageFiles] = useState([]);
  const [submittingRoom, setSubmittingRoom] = useState(false);
  const fileInputRef = useRef(null);

  const [editingRoom, setEditingRoom] = useState(null);
  const [editForm, setEditForm] = useState(INITIAL_ROOM_FORM);
  const [editFiles, setEditFiles] = useState([]);
  const [updatingRoom, setUpdatingRoom] = useState(false);
  const editFileInputRef = useRef(null);

  const [deletingRoom, setDeletingRoom] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const [seasonalRoom, setSeasonalRoom] = useState(null);
  const [seasonalRule, setSeasonalRule] = useState({
    label: "Peak Season",
    startDate: "",
    endDate: "",
    pricePerNight: "",
  });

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

  const updateFormField = (setter) => (e) => {
    const { name, value, type, checked } = e.target;
    setter((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleAddRoom = async (e) => {
    e.preventDefault();
    const { formData, error } = buildRoomFormData(roomForm, imageFiles);
    if (error) {
      toast.error(error);
      return;
    }

    setSubmittingRoom(true);
    try {
      const res = await api.post("/room/addroom", formData, {
        headers: getAuthHeaders(),
      });

      setRooms((prev) => [...prev, res.data]);
      setRoomForm(INITIAL_ROOM_FORM);
      setImageFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      toast.success(`Room ${res.data?.roomNumber || ""} added successfully`);
      setActiveTab("rooms");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to add room"));
    } finally {
      setSubmittingRoom(false);
    }
  };

  const openEditModal = (room) => {
    setEditingRoom(room);
    setEditForm({
      roomNumber: room.roomNumber || "",
      roomType: room.roomType || "Single",
      price: String(room.price ?? ""),
      maxCount: String(room.maxCount ?? ""),
      floor: String(room.floor ?? 1),
      amenities: Array.isArray(room.amenities) ? room.amenities.join(", ") : "",
      description: room.description || "",
      imageUrls: Array.isArray(room.imageUrls) ? room.imageUrls.join(", ") : "",
      isAvailable: Boolean(room.isAvailable),
    });
    setEditFiles([]);
    if (editFileInputRef.current) {
      editFileInputRef.current.value = "";
    }
  };

  const closeEditModal = () => {
    if (updatingRoom) return;
    setEditingRoom(null);
  };

  const handleUpdateRoom = async (e) => {
    e.preventDefault();
    if (!editingRoom) return;

    const { formData, error } = buildRoomFormData(editForm, editFiles);
    if (error) {
      toast.error(error);
      return;
    }

    setUpdatingRoom(true);
    try {
      const res = await api.patch(
        `/room/updateroom/${editingRoom._id}`,
        formData,
        { headers: getAuthHeaders() }
      );

      const updated = res.data?.room;
      if (updated) {
        setRooms((prev) =>
          prev.map((item) => (item._id === editingRoom._id ? updated : item))
        );
      }
      toast.success(res.data?.msg || "Room updated successfully");
      setEditingRoom(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update room"));
    } finally {
      setUpdatingRoom(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!deletingRoom) return;

    setDeletingLoading(true);
    try {
      const res = await api.delete(`/room/deleteroom/${deletingRoom._id}`, {
        headers: getAuthHeaders(),
      });
      setRooms((prev) => prev.filter((item) => item._id !== deletingRoom._id));
      toast.success(res.data?.msg || "Room deleted successfully");
      setDeletingRoom(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete room"));
    } finally {
      setDeletingLoading(false);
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
                    <th>Photos</th>
                    <th>Description</th>
                    <th>Actions</th>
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
                      <td>{room.imageUrls?.length || 0}</td>
                      <td style={{ whiteSpace: "normal", minWidth: "220px" }}>
                        {room.description}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "0.45rem" }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openEditModal(room)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setSeasonalRoom(room)}
                          >
                            Pricing
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setDeletingRoom(room)}
                          >
                            Delete
                          </button>
                        </div>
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
            <RoomFormFields
              idPrefix="admin-add"
              formValues={roomForm}
              onChange={updateFormField(setRoomForm)}
              files={imageFiles}
              onFilesChange={setImageFiles}
              fileInputRef={fileInputRef}
              onClearFiles={() => {
                setImageFiles([]);
                if (fileInputRef.current) {
                  fileInputRef.current.value = "";
                }
              }}
            />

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

      {seasonalRoom && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>Seasonal Pricing — Room {seasonalRoom.roomNumber}</h2>
            {(seasonalRoom.seasonalPricing || []).map((rule, idx) => (
              <div key={idx} className="notification-item">
                <div>
                  <strong>{rule.label}</strong> — ${rule.pricePerNight}/night
                  <div>
                    <small>
                      {formatDate(rule.startDate)} to {formatDate(rule.endDate)}
                    </small>
                  </div>
                </div>
              </div>
            ))}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const nextRules = [
                    ...(seasonalRoom.seasonalPricing || []),
                    {
                      ...seasonalRule,
                      pricePerNight: Number(seasonalRule.pricePerNight),
                    },
                  ];
                  const res = await api.patch(
                    `/room/${seasonalRoom._id}/seasonal-pricing`,
                    { seasonalPricing: nextRules },
                    { headers: getAuthHeaders() }
                  );
                  toast.success(res.data?.msg || "Seasonal pricing saved");
                  setSeasonalRoom(null);
                  setSeasonalRule({
                    label: "Peak Season",
                    startDate: "",
                    endDate: "",
                    pricePerNight: "",
                  });
                  await handleRefresh();
                } catch (err) {
                  toast.error(getErrorMessage(err, "Failed to update pricing"));
                }
              }}
            >
              <div className="form-group">
                <label htmlFor="sp-label">Season Label</label>
                <input
                  id="sp-label"
                  type="text"
                  className="form-control"
                  value={seasonalRule.label}
                  onChange={(e) =>
                    setSeasonalRule((p) => ({ ...p, label: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="sp-start">Start Date</label>
                  <input
                    id="sp-start"
                    type="date"
                    className="form-control"
                    value={seasonalRule.startDate}
                    onChange={(e) =>
                      setSeasonalRule((p) => ({ ...p, startDate: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="sp-end">End Date</label>
                  <input
                    id="sp-end"
                    type="date"
                    className="form-control"
                    value={seasonalRule.endDate}
                    onChange={(e) =>
                      setSeasonalRule((p) => ({ ...p, endDate: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="sp-price">Price per Night ($)</label>
                <input
                  id="sp-price"
                  type="number"
                  min={1}
                  className="form-control"
                  value={seasonalRule.pricePerNight}
                  onChange={(e) =>
                    setSeasonalRule((p) => ({
                      ...p,
                      pricePerNight: e.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.65rem" }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setSeasonalRoom(null)}
                >
                  Close
                </button>
                <button type="submit" className="btn btn-primary">
                  Add Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingRoom && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-room-modal-title"
        >
          <div
            className="modal-card"
            style={{ maxWidth: "620px", maxHeight: "90vh", overflowY: "auto" }}
          >
            <h2 id="edit-room-modal-title">
              Edit Room {editingRoom.roomNumber}
            </h2>
            <p style={{ color: "var(--text-muted)", marginBottom: "1rem" }}>
              Update room details, availability, or photos.
            </p>

            <form onSubmit={handleUpdateRoom}>
              <RoomFormFields
                idPrefix="admin-edit"
                formValues={editForm}
                onChange={updateFormField(setEditForm)}
                files={editFiles}
                onFilesChange={setEditFiles}
                fileInputRef={editFileInputRef}
                onClearFiles={() => {
                  setEditFiles([]);
                  if (editFileInputRef.current) {
                    editFileInputRef.current.value = "";
                  }
                }}
              />

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.75rem",
                  marginTop: "0.5rem",
                }}
              >
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeEditModal}
                  disabled={updatingRoom}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={updatingRoom}
                >
                  {updatingRoom ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingRoom && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-room-modal-title"
        >
          <div className="modal-card">
            <h2 id="delete-room-modal-title">Delete Room</h2>
            <p style={{ color: "var(--text)", marginBottom: "1.25rem" }}>
              Are you sure you want to delete{" "}
              <strong>
                Room {deletingRoom.roomNumber} ({deletingRoom.roomType})
              </strong>
              ? This action cannot be undone.
            </p>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "0.75rem",
              }}
            >
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDeletingRoom(null)}
                disabled={deletingLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleDeleteRoom}
                disabled={deletingLoading}
              >
                {deletingLoading ? "Deleting..." : "Delete Room"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminHome;
