import { useCallback, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import api, {
  formatDate,
  getAuthHeaders,
  getErrorMessage,
} from "../../utils/api";
import { updateStoredUser } from "../../store/authSlice";
import { decrementUnread, resetUnread } from "../../store/notificationsSlice";

function GuestDashboard() {
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState("notifications");
  const [profile, setProfile] = useState(null);
  const [profileForm, setProfileForm] = useState({
    name: "",
    number: "",
    gender: "Male",
    age: "",
    emailNotifications: true,
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
  });

  const [notifications, setNotifications] = useState([]);
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [serviceForm, setServiceForm] = useState({
    category: "housekeeping",
    roomId: "",
    title: "",
    description: "",
    priority: "medium",
  });
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [submittingService, setSubmittingService] = useState(false);

  const fetchPortalData = useCallback(async () => {
    const headers = getAuthHeaders();
    const [profileRes, notifRes, serviceRes, bookingsRes, paymentsRes] =
      await Promise.all([
        api.get("/user/profile", { headers }),
        api.get("/notification/my", { headers }),
        api.get("/service/my", { headers }),
        api.get("/booking/mybookings", { headers }),
        api.get("/payment/my", { headers }),
      ]);

    return {
      user: profileRes.data?.user || null,
      notifications: Array.isArray(notifRes.data?.notifications)
        ? notifRes.data.notifications
        : [],
      services: Array.isArray(serviceRes.data) ? serviceRes.data : [],
      bookings: Array.isArray(bookingsRes.data) ? bookingsRes.data : [],
      payments: Array.isArray(paymentsRes.data) ? paymentsRes.data : [],
    };
  }, []);

  const applyPortalData = useCallback((data) => {
    if (data.user) {
      setProfile(data.user);
      setProfileForm({
        name: data.user.name || "",
        number: data.user.number || "",
        gender: data.user.gender || "Male",
        age: String(data.user.age ?? ""),
        emailNotifications: data.user.preferences?.emailNotifications !== false,
      });
    }
    setNotifications(data.notifications);
    setServices(data.services);
    setBookings(data.bookings);
    setPayments(data.payments);
  }, []);

  const loadPortalData = useCallback(async () => {
    try {
      const data = await fetchPortalData();
      applyPortalData(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to load guest portal"));
    } finally {
      setLoading(false);
    }
  }, [fetchPortalData, applyPortalData]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const data = await fetchPortalData();
        if (active) {
          applyPortalData(data);
        }
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, "Failed to load guest portal"));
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
  }, [fetchPortalData, applyPortalData]);

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notification/${id}/read`, {}, { headers: getAuthHeaders() });
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      dispatch(decrementUnread());
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not update notification"));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch("/notification/read-all", {}, { headers: getAuthHeaders() });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      dispatch(resetUnread());
      toast.success("All notifications marked as read");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update notifications"));
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.patch(
        "/user/profile",
        {
          name: profileForm.name,
          number: profileForm.number,
          gender: profileForm.gender,
          age: Number(profileForm.age),
          preferences: {
            emailNotifications: profileForm.emailNotifications,
          },
        },
        { headers: getAuthHeaders() }
      );
      if (res.data?.user) {
        setProfile(res.data.user);
        dispatch(updateStoredUser(res.data.user));
      }
      toast.success(res.data?.msg || "Profile updated");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update profile"));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch("/user/change-password", passwordForm, {
        headers: getAuthHeaders(),
      });
      toast.success(res.data?.msg || "Password changed");
      setPasswordForm({ currentPassword: "", newPassword: "" });
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to change password"));
    }
  };

  const handleSendVerification = async () => {
    try {
      const res = await api.post("/user/send-verification", {}, { headers: getAuthHeaders() });
      toast.info(res.data?.msg || "Verification email triggered");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to send verification email"));
    }
  };

  const handleCreateService = async (e) => {
    e.preventDefault();
    setSubmittingService(true);
    try {
      const res = await api.post("/service", serviceForm, { headers: getAuthHeaders() });
      toast.success(res.data?.msg || "Service request created");
      setServiceForm({
        category: "housekeeping",
        roomId: "",
        title: "",
        description: "",
        priority: "medium",
      });
      await loadPortalData();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to submit service request"));
    } finally {
      setSubmittingService(false);
    }
  };

  const activeRoomsFromBookings = bookings
    .filter((b) => ["booked", "checked_in"].includes(b.status) && b.roomId)
    .map((b) => b.roomId);

  return (
    <div className="container">
      <div className="section-header">
        <div>
          <h1>Guest Portal</h1>
          <p>Manage notifications, service requests, payments, and your profile.</p>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === "notifications" ? "active" : ""}`}
          onClick={() => setActiveTab("notifications")}
        >
          Notifications ({notifications.filter((n) => !n.isRead).length} unread)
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
          className={`tab-btn ${activeTab === "payments" ? "active" : ""}`}
          onClick={() => setActiveTab("payments")}
        >
          Payments ({payments.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "profile" ? "active" : ""}`}
          onClick={() => setActiveTab("profile")}
        >
          Profile & Security
        </button>
      </div>

      {loading ? (
        <div className="empty-state">Loading guest portal...</div>
      ) : (
        <>
          {activeTab === "notifications" && (
            <div className="card">
              <div className="section-header" style={{ marginBottom: "1rem" }}>
                <h2>Notifications Center</h2>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleMarkAllRead}
                >
                  Mark All Read
                </button>
              </div>
              {notifications.length === 0 ? (
                <div className="empty-state">You have no notifications yet.</div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n._id}
                    className={`notification-item ${!n.isRead ? "unread" : ""}`}
                  >
                    <div>
                      <strong>{n.title}</strong>
                      <p style={{ margin: "0.25rem 0" }}>{n.message}</p>
                      <small style={{ color: "var(--text-muted)" }}>
                        {formatDate(n.createdAt)} · {n.type}
                      </small>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleMarkRead(n._id)}
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "services" && (
            <div className="grid-2" style={{ alignItems: "start" }}>
              <div className="card">
                <h2>Request Guest Service / Support</h2>
                <form onSubmit={handleCreateService}>
                  <div className="form-grid">
                    <div className="form-group">
                      <label htmlFor="svc-cat">Category</label>
                      <select
                        id="svc-cat"
                        className="form-control"
                        value={serviceForm.category}
                        onChange={(e) =>
                          setServiceForm((p) => ({ ...p, category: e.target.value }))
                        }
                      >
                        <option value="housekeeping">Housekeeping</option>
                        <option value="room_service">Room Service</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="support">Customer Support</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="svc-priority">Priority</label>
                      <select
                        id="svc-priority"
                        className="form-control"
                        value={serviceForm.priority}
                        onChange={(e) =>
                          setServiceForm((p) => ({ ...p, priority: e.target.value }))
                        }
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </div>
                  </div>

                  {activeRoomsFromBookings.length > 0 && (
                    <div className="form-group">
                      <label htmlFor="svc-room">Related Room (optional)</label>
                      <select
                        id="svc-room"
                        className="form-control"
                        value={serviceForm.roomId}
                        onChange={(e) =>
                          setServiceForm((p) => ({ ...p, roomId: e.target.value }))
                        }
                      >
                        <option value="">General Inquiry</option>
                        {activeRoomsFromBookings.map((r) => (
                          <option key={r._id} value={r._id}>
                            Room {r.roomNumber} ({r.roomType})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="form-group">
                    <label htmlFor="svc-title">Title</label>
                    <input
                      id="svc-title"
                      type="text"
                      className="form-control"
                      placeholder="Fresh towels / AC check / Billing question"
                      value={serviceForm.title}
                      onChange={(e) =>
                        setServiceForm((p) => ({ ...p, title: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="svc-desc">Details</label>
                    <textarea
                      id="svc-desc"
                      rows={3}
                      className="form-control"
                      value={serviceForm.description}
                      onChange={(e) =>
                        setServiceForm((p) => ({ ...p, description: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submittingService}
                  >
                    {submittingService ? "Submitting..." : "Submit Request"}
                  </button>
                </form>
              </div>

              <div className="card">
                <h2>My Service Requests</h2>
                {services.length === 0 ? (
                  <p style={{ color: "var(--text-muted)" }}>No service requests submitted yet.</p>
                ) : (
                  services.map((s) => (
                    <div key={s._id} className="notification-item">
                      <div>
                        <strong>{s.title}</strong>
                        <p style={{ margin: "0.25rem 0" }}>{s.description}</p>
                        {s.staffNotes && (
                          <p style={{ margin: "0.25rem 0", fontSize: "0.88rem", color: "var(--primary)" }}>
                            Staff note: {s.staffNotes}
                          </p>
                        )}
                        <small style={{ color: "var(--text-muted)" }}>
                          {s.category.replace("_", " ")} · Priority: {s.priority}
                        </small>
                      </div>
                      <span className="badge badge-info">{s.status.replace("_", " ")}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "payments" && (
            <div className="table-wrap">
              {payments.length === 0 ? (
                <div className="empty-state">No payment transactions recorded yet.</div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Room</th>
                      <th>Provider</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p._id}>
                        <td>{p.invoiceNumber}</td>
                        <td>
                          Room {p.bookingId?.roomId?.roomNumber || "N/A"}
                        </td>
                        <td>{p.provider}</td>
                        <td>
                          {p.currency} ${p.amount}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              p.status === "succeeded"
                                ? "badge-success"
                                : p.status === "refunded"
                                  ? "badge-info"
                                  : "badge-danger"
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td>{formatDate(p.paidAt || p.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === "profile" && (
            <div className="grid-2" style={{ alignItems: "start" }}>
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <h2>Profile Details</h2>
                  {profile?.isEmailVerified ? (
                    <span className="badge badge-success">Email Verified</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handleSendVerification}
                    >
                      Verify Email
                    </button>
                  )}
                </div>

                <form onSubmit={handleProfileSave}>
                  <div className="form-group">
                    <label htmlFor="prof-name">Full Name</label>
                    <input
                      id="prof-name"
                      type="text"
                      className="form-control"
                      value={profileForm.name}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, name: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="prof-number">Phone Number</label>
                    <input
                      id="prof-number"
                      type="text"
                      className="form-control"
                      value={profileForm.number}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, number: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="form-grid">
                    <div className="form-group">
                      <label htmlFor="prof-gender">Gender</label>
                      <select
                        id="prof-gender"
                        className="form-control"
                        value={profileForm.gender}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, gender: e.target.value }))
                        }
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="prof-age">Age</label>
                      <input
                        id="prof-age"
                        type="number"
                        min={18}
                        className="form-control"
                        value={profileForm.age}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, age: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={profileForm.emailNotifications}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          emailNotifications: e.target.checked,
                        }))
                      }
                    />
                    Receive booking confirmation & update emails
                  </label>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={savingProfile}
                  >
                    {savingProfile ? "Saving..." : "Save Profile"}
                  </button>
                </form>
              </div>

              <div className="card">
                <h2>Change Password</h2>
                <form onSubmit={handleChangePassword}>
                  <div className="form-group">
                    <label htmlFor="cur-pw">Current Password</label>
                    <input
                      id="cur-pw"
                      type="password"
                      className="form-control"
                      value={passwordForm.currentPassword}
                      onChange={(e) =>
                        setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="new-pw">New Password</label>
                    <input
                      id="new-pw"
                      type="password"
                      className="form-control"
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Update Password
                  </button>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default GuestDashboard;
