import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "react-toastify";
import api, { formatDate, getAuthHeaders, getErrorMessage } from "../../utils/api";

const CHART_COLORS = ["#1d4ed8", "#16a34a", "#d97706", "#dc2626", "#7c3aed"];

export function AdminAnalyticsTab({ analytics, health }) {
  if (!analytics) {
    return <div className="empty-state">No analytics data loaded yet.</div>;
  }

  const roomTypeData = (analytics.bookingsByRoomType || []).map((item) => ({
    name: item._id,
    revenue: item.revenue || 0,
    bookings: item.bookings || 0,
  }));
  const monthlyData = (analytics.revenueByMonth || []).map((item) => ({
    period: item.period,
    revenue: item.revenue || 0,
  }));
  const statusData = (analytics.bookingsByStatus || []).map((item) => ({
    name: item._id,
    value: item.count || 0,
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Occupancy Rate</div>
          <div className="stat-value">{analytics.summary?.occupancyRate ?? 0}%</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Occupied Rooms</div>
          <div className="stat-value">{analytics.summary?.occupiedRooms ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Open Service Tickets</div>
          <div className="stat-value">{analytics.summary?.openServiceRequests ?? 0}</div>
        </div>
        {health && (
          <div className="stat-card">
            <div className="stat-label">API / DB Health</div>
            <div className="stat-value" style={{ fontSize: "1.1rem" }}>
              {health.databaseState} · {health.memoryMb?.heapUsed || 0} MB
            </div>
          </div>
        )}
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Revenue by Room Type</h3>
          {roomTypeData.length === 0 ? (
            <p style={{ color: "var(--text-muted)" }}>No booking revenue data yet.</p>
          ) : (
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={roomTypeData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <h3>Monthly Paid Revenue</h3>
          {monthlyData.length === 0 ? (
            <p style={{ color: "var(--text-muted)" }}>No completed payments yet.</p>
          ) : (
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="period" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#16a34a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {statusData.length > 0 && (
        <div className="card">
          <h3>Bookings Breakdown by Status</h3>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  label
                >
                  {statusData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminUsersTab({ users, staffProfiles = [], hotels = [], onRefresh }) {
  const [staffForm, setStaffForm] = useState({
    name: "",
    number: "",
    email: "",
    password: "",
    gender: "Male",
    age: "28",
    department: "front_desk",
    position: "Front Desk Agent",
    shift: "morning",
  });
  const [creating, setCreating] = useState(false);

  const handleRoleChange = async (userId, role) => {
    try {
      const res = await api.patch(
        `/user/${userId}/role`,
        { role },
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Role updated");
      await onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update role"));
    }
  };

  const handleToggleActive = async (userId, currentActive) => {
    try {
      const res = await api.patch(
        `/user/${userId}/status`,
        { isActive: !currentActive },
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Status updated");
      await onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update user status"));
    }
  };

  const handleStaffUpdate = async (profileId, patch) => {
    try {
      const res = await api.patch(`/admin/staff/${profileId}`, patch, {
        headers: getAuthHeaders(),
      });
      toast.success(res.data?.msg || "Staff assignment updated");
      await onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update staff roster"));
    }
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await api.post(
        "/user/staff",
        { ...staffForm, age: Number(staffForm.age) },
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Staff created");
      setStaffForm({
        name: "",
        number: "",
        email: "",
        password: "",
        gender: "Male",
        age: "28",
        department: "front_desk",
        position: "Front Desk Agent",
        shift: "morning",
      });
      await onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to create staff member"));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      <div className="card">
        <h3>Create Staff Account</h3>
        <form onSubmit={handleCreateStaff}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="st-name">Name</label>
              <input
                id="st-name"
                type="text"
                className="form-control"
                value={staffForm.name}
                onChange={(e) => setStaffForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="st-email">Email</label>
              <input
                id="st-email"
                type="email"
                className="form-control"
                value={staffForm.email}
                onChange={(e) => setStaffForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="st-phone">Phone</label>
              <input
                id="st-phone"
                type="text"
                className="form-control"
                value={staffForm.number}
                onChange={(e) => setStaffForm((p) => ({ ...p, number: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="st-pass">Temporary Password</label>
              <input
                id="st-pass"
                type="password"
                className="form-control"
                placeholder="Strong password (A-Z, a-z, 0-9, symbol)"
                value={staffForm.password}
                onChange={(e) => setStaffForm((p) => ({ ...p, password: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="st-dept">Department</label>
              <select
                id="st-dept"
                className="form-control"
                value={staffForm.department}
                onChange={(e) => setStaffForm((p) => ({ ...p, department: e.target.value }))}
              >
                <option value="front_desk">Front Desk</option>
                <option value="housekeeping">Housekeeping</option>
                <option value="maintenance">Maintenance</option>
                <option value="concierge">Concierge</option>
                <option value="management">Management</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="st-shift">Shift</label>
              <select
                id="st-shift"
                className="form-control"
                value={staffForm.shift}
                onChange={(e) => setStaffForm((p) => ({ ...p, shift: e.target.value }))}
              >
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="night">Night</option>
              </select>
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={creating}>
            {creating ? "Creating..." : "+ Create Staff Member"}
          </button>
        </form>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Role</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isPrimaryAdmin = u.email === "admin@example.com";
              return (
              <tr key={u._id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>{u.number}</td>
                <td>
                  {isPrimaryAdmin ? (
                    <span className="badge badge-info">admin (Primary)</span>
                  ) : (
                    <select
                      className="form-control"
                      style={{ minWidth: "105px", padding: "0.3rem 0.5rem" }}
                      value={u.role}
                      onChange={(e) => handleRoleChange(u._id, e.target.value)}
                    >
                      <option value="user">user</option>
                      <option value="staff">staff</option>
                    </select>
                  )}
                </td>
                <td>
                  <span className={`badge ${u.isActive !== false ? "badge-success" : "badge-danger"}`}>
                    {u.isActive !== false ? "Active" : "Disabled"}
                  </span>
                </td>
                <td>
                  {isPrimaryAdmin ? (
                    "—"
                  ) : (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleToggleActive(u._id, u.isActive !== false)}
                    >
                      {u.isActive !== false ? "Deactivate" : "Activate"}
                    </button>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Staff Roster & Shift Assignments ({staffProfiles.length})</h3>
        {staffProfiles.length === 0 ? (
          <p style={{ color: "var(--text-muted)" }}>
            No staff profiles yet. Create a staff account above or promote a user to staff.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Position</th>
                  <th>Department</th>
                  <th>Shift</th>
                  <th>Assigned Property</th>
                  <th>Duty Status</th>
                </tr>
              </thead>
              <tbody>
                {staffProfiles.map((sp) => (
                  <tr key={sp._id}>
                    <td>
                      <div>{sp.userId?.name || "Unknown"}</div>
                      <small style={{ color: "var(--text-muted)" }}>
                        {sp.userId?.email}
                      </small>
                    </td>
                    <td>{sp.position}</td>
                    <td>
                      <select
                        className="form-control"
                        style={{ padding: "0.3rem 0.5rem" }}
                        value={sp.department}
                        onChange={(e) =>
                          handleStaffUpdate(sp._id, { department: e.target.value })
                        }
                      >
                        <option value="front_desk">Front Desk</option>
                        <option value="housekeeping">Housekeeping</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="concierge">Concierge</option>
                        <option value="management">Management</option>
                      </select>
                    </td>
                    <td>
                      <select
                        className="form-control"
                        style={{ padding: "0.3rem 0.5rem" }}
                        value={sp.shift}
                        onChange={(e) =>
                          handleStaffUpdate(sp._id, { shift: e.target.value })
                        }
                      >
                        <option value="morning">Morning</option>
                        <option value="afternoon">Afternoon</option>
                        <option value="night">Night</option>
                      </select>
                    </td>
                    <td>
                      <select
                        className="form-control"
                        style={{ padding: "0.3rem 0.5rem" }}
                        value={sp.hotelId?._id || sp.hotelId || ""}
                        onChange={(e) =>
                          handleStaffUpdate(sp._id, {
                            hotelId: e.target.value || null,
                          })
                        }
                      >
                        <option value="">Unassigned</option>
                        {hotels.map((h) => (
                          <option key={h._id} value={h._id}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          sp.isOnDuty ? "btn-primary" : "btn-outline"
                        }`}
                        onClick={() =>
                          handleStaffUpdate(sp._id, { isOnDuty: !sp.isOnDuty })
                        }
                      >
                        {sp.isOnDuty ? "On Duty" : "Off Duty"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminPaymentsTab({ payments, onRefresh }) {
  const handleRefund = async (paymentId) => {
    try {
      const res = await api.patch(
        `/payment/refund/${paymentId}`,
        {},
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Refund processed");
      await onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Refund failed"));
    }
  };

  if (payments.length === 0) {
    return <div className="empty-state">No payment records yet.</div>;
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Invoice</th>
            <th>Guest</th>
            <th>Room</th>
            <th>Provider</th>
            <th>Amount</th>
            <th>Status</th>
            <th>Date</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p._id}>
              <td>{p.invoiceNumber}</td>
              <td>{p.userId?.name || "Unknown"}</td>
              <td>Room {p.bookingId?.roomId?.roomNumber || "N/A"}</td>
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
              <td>
                {p.status === "succeeded" ? (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleRefund(p._id)}
                  >
                    Refund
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
  );
}

export function AdminLogsTab({ logs }) {
  if (logs.length === 0) {
    return <div className="empty-state">No security or activity logs recorded yet.</div>;
  }
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Actor</th>
            <th>Role</th>
            <th>Action</th>
            <th>Resource</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log._id}>
              <td>{formatDate(log.createdAt)}</td>
              <td>{log.actorId?.email || "system"}</td>
              <td>{log.actorRole}</td>
              <td>
                <code>{log.action}</code>
              </td>
              <td>{log.resourceType}</td>
              <td>
                <span
                  className={`badge ${
                    log.status === "success" ? "badge-success" : "badge-danger"
                  }`}
                >
                  {log.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminConfigTab({ hotels, config, onRefresh }) {
  const [hotelForm, setHotelForm] = useState({
    name: "",
    city: "",
    country: "",
    address: "",
  });
  const [cfgForm, setCfgForm] = useState({
    platformName: config?.platformName || "HotelPro",
    taxRatePercent: config?.taxRatePercent ?? 10,
    cancellationRefundPercent: config?.cancellationRefundPercent ?? 100,
    requireBookingApproval: Boolean(config?.requireBookingApproval),
  });

  const handleAddHotel = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/hotel", hotelForm, { headers: getAuthHeaders() });
      toast.success(res.data?.msg || "Hotel added");
      setHotelForm({ name: "", city: "", country: "", address: "" });
      await onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to create hotel"));
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch("/admin/config", cfgForm, {
        headers: getAuthHeaders(),
      });
      toast.success(res.data?.msg || "Configuration saved");
      await onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save configuration"));
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3>Platform Settings</h3>
        <form onSubmit={handleSaveConfig}>
          <div className="form-group">
            <label htmlFor="cfg-name">Platform Name</label>
            <input
              id="cfg-name"
              type="text"
              className="form-control"
              value={cfgForm.platformName}
              onChange={(e) => setCfgForm((p) => ({ ...p, platformName: e.target.value }))}
            />
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="cfg-tax">Tax Rate (%)</label>
              <input
                id="cfg-tax"
                type="number"
                min={0}
                max={50}
                className="form-control"
                value={cfgForm.taxRatePercent}
                onChange={(e) =>
                  setCfgForm((p) => ({ ...p, taxRatePercent: Number(e.target.value) }))
                }
              />
            </div>
            <div className="form-group">
              <label htmlFor="cfg-refund">Refund Policy (%)</label>
              <input
                id="cfg-refund"
                type="number"
                min={0}
                max={100}
                className="form-control"
                value={cfgForm.cancellationRefundPercent}
                onChange={(e) =>
                  setCfgForm((p) => ({
                    ...p,
                    cancellationRefundPercent: Number(e.target.value),
                  }))
                }
              />
            </div>
          </div>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={cfgForm.requireBookingApproval}
              onChange={(e) =>
                setCfgForm((p) => ({ ...p, requireBookingApproval: e.target.checked }))
              }
            />
            Require staff/admin approval before confirming new bookings
          </label>
          <button type="submit" className="btn btn-primary btn-sm">
            Save Configuration
          </button>
        </form>
      </div>

      <div className="card">
        <h3>Properties ({hotels.length})</h3>
        <form onSubmit={handleAddHotel} style={{ marginBottom: "1rem" }}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="ht-name">Hotel Name</label>
              <input
                id="ht-name"
                type="text"
                className="form-control"
                value={hotelForm.name}
                onChange={(e) => setHotelForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="ht-city">City</label>
              <input
                id="ht-city"
                type="text"
                className="form-control"
                value={hotelForm.city}
                onChange={(e) => setHotelForm((p) => ({ ...p, city: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="ht-country">Country</label>
              <input
                id="ht-country"
                type="text"
                className="form-control"
                value={hotelForm.country}
                onChange={(e) => setHotelForm((p) => ({ ...p, country: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="ht-addr">Address</label>
              <input
                id="ht-addr"
                type="text"
                className="form-control"
                value={hotelForm.address}
                onChange={(e) => setHotelForm((p) => ({ ...p, address: e.target.value }))}
                required
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-sm">
            + Add Hotel Property
          </button>
        </form>

        {hotels.map((h) => (
          <div key={h._id} className="notification-item">
            <div>
              <strong>{h.name}</strong>
              <p style={{ margin: "0.2rem 0", fontSize: "0.88rem" }}>
                {h.address}, {h.city}, {h.country}
              </p>
            </div>
            <span className="badge badge-success">Active</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminCategoriesTab({ categories = [], onRefresh }) {
  const [form, setForm] = useState({
    name: "",
    basePrice: "",
    maxOccupancy: "2",
    seasonalMultiplier: "1",
    amenities: "",
    description: "",
  });
  const [saving, setSaving] = useState(false);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post(
        "/hotel/categories",
        {
          name: form.name,
          basePrice: Number(form.basePrice),
          maxOccupancy: Number(form.maxOccupancy),
          seasonalMultiplier: Number(form.seasonalMultiplier) || 1,
          amenities: form.amenities
            .split(",")
            .map((a) => a.trim())
            .filter(Boolean),
          description: form.description,
        },
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Category created");
      setForm({
        name: "",
        basePrice: "",
        maxOccupancy: "2",
        seasonalMultiplier: "1",
        amenities: "",
        description: "",
      });
      await onRefresh();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to create category"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3>Add Room Category</h3>
        <form onSubmit={handleCreateCategory}>
          <div className="form-group">
            <label htmlFor="cat-name">Category Name</label>
            <input
              id="cat-name"
              type="text"
              className="form-control"
              placeholder="e.g. Presidential Suite"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="cat-price">Base Price ($)</label>
              <input
                id="cat-price"
                type="number"
                min={1}
                className="form-control"
                value={form.basePrice}
                onChange={(e) =>
                  setForm((p) => ({ ...p, basePrice: e.target.value }))
                }
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="cat-occ">Max Occupancy</label>
              <input
                id="cat-occ"
                type="number"
                min={1}
                className="form-control"
                value={form.maxOccupancy}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maxOccupancy: e.target.value }))
                }
                required
              />
            </div>
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="cat-mult">Seasonal Multiplier</label>
              <input
                id="cat-mult"
                type="number"
                step="0.1"
                min="0.5"
                max="5"
                className="form-control"
                value={form.seasonalMultiplier}
                onChange={(e) =>
                  setForm((p) => ({ ...p, seasonalMultiplier: e.target.value }))
                }
              />
            </div>
            <div className="form-group">
              <label htmlFor="cat-amen">Amenities (comma-separated)</label>
              <input
                id="cat-amen"
                type="text"
                className="form-control"
                placeholder="Wi-Fi, Mini Bar, Ocean View"
                value={form.amenities}
                onChange={(e) =>
                  setForm((p) => ({ ...p, amenities: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="cat-desc">Description</label>
            <textarea
              id="cat-desc"
              rows={2}
              className="form-control"
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            {saving ? "Saving..." : "+ Create Category"}
          </button>
        </form>
      </div>

      <div className="card">
        <h3>Room Categories ({categories.length})</h3>
        {categories.length === 0 ? (
          <p style={{ color: "var(--text-muted)" }}>No room categories defined yet.</p>
        ) : (
          categories.map((cat) => (
            <div key={cat._id} className="notification-item">
              <div>
                <strong>{cat.name}</strong>
                <p style={{ margin: "0.2rem 0", fontSize: "0.88rem" }}>
                  Base ${cat.basePrice}/night · Max {cat.maxOccupancy} guests · Multiplier{" "}
                  {cat.seasonalMultiplier}x
                </p>
                {cat.description && (
                  <small style={{ color: "var(--text-muted)" }}>{cat.description}</small>
                )}
              </div>
              <span className="badge badge-neutral">
                {cat.amenities?.length || 0} amenities
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
