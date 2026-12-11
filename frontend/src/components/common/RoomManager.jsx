import { useRef, useState } from "react";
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

function RoomManager({
  rooms = [],
  loading = false,
  mode = "rooms",
  onRefresh,
  onRoomAdded,
}) {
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
      setRoomForm(INITIAL_ROOM_FORM);
      setImageFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      toast.success(`Room ${res.data?.roomNumber || ""} added successfully`);
      if (onRefresh) await onRefresh();
      if (onRoomAdded) onRoomAdded();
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
      toast.success(res.data?.msg || "Room updated successfully");
      setEditingRoom(null);
      if (onRefresh) await onRefresh();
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
      toast.success(res.data?.msg || "Room deleted successfully");
      setDeletingRoom(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete room"));
    } finally {
      setDeletingLoading(false);
    }
  };

  return (
    <>
      {mode === "add-room" ? (
        <div className="card" style={{ maxWidth: "680px" }}>
          <h2>Add New Room</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem" }}>
            Create a room listing to make it available for guest reservations.
          </p>

          <form onSubmit={handleAddRoom}>
            <RoomFormFields
              idPrefix="manage-add"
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
      ) : loading ? (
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
                  if (onRefresh) await onRefresh();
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
                idPrefix="manage-edit"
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
                  onClick={() => !updatingRoom && setEditingRoom(null)}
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
    </>
  );
}

export default RoomManager;
