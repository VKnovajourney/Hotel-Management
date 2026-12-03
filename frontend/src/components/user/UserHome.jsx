import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaBed, FaCalendarPlus, FaUsers } from "react-icons/fa";
import { toast } from "react-toastify";
import api, {
  getAuthHeaders,
  getErrorMessage,
  getStoredUser,
  getTodayInputValue,
} from "../../utils/api";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function UserHome() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const today = getTodayInputValue();

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roomTypeFilter, setRoomTypeFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [selectedRoom, setSelectedRoom] = useState(null);
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function fetchRooms() {
      try {
        const res = await api.get("/room/getallrooms");
        if (active) {
          setRooms(Array.isArray(res.data) ? res.data : []);
        }
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, "Failed to load rooms"));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    fetchRooms();
    return () => {
      active = false;
    };
  }, []);

  const roomTypes = useMemo(() => {
    const types = new Set(rooms.map((r) => r.roomType).filter(Boolean));
    return ["All", ...Array.from(types)];
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return rooms.filter((room) => {
      if (roomTypeFilter !== "All" && room.roomType !== roomTypeFilter) {
        return false;
      }
      if (onlyAvailable && !room.isAvailable) {
        return false;
      }
      if (!query) return true;
      return (
        String(room.roomNumber).toLowerCase().includes(query) ||
        String(room.roomType).toLowerCase().includes(query) ||
        String(room.description).toLowerCase().includes(query)
      );
    });
  }, [rooms, roomTypeFilter, onlyAvailable, searchTerm]);

  const stayCalculation = useMemo(() => {
    if (!selectedRoom || !fromDate || !toDate) {
      return { totalDays: 0, totalAmount: 0 };
    }
    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      to <= from
    ) {
      return { totalDays: 0, totalAmount: 0 };
    }
    const totalDays = Math.ceil((to.getTime() - from.getTime()) / MS_PER_DAY);
    return {
      totalDays,
      totalAmount: totalDays * selectedRoom.price,
    };
  }, [selectedRoom, fromDate, toDate]);

  const openBookingModal = (room) => {
    setSelectedRoom(room);
    setFromDate(today);
    setToDate("");
  };

  const closeBookingModal = () => {
    if (bookingLoading) return;
    setSelectedRoom(null);
  };

  const handleBookRoom = async (e) => {
    e.preventDefault();
    if (!selectedRoom) return;

    if (!fromDate || !toDate || stayCalculation.totalDays <= 0) {
      toast.error("Check-out date must be after check-in date");
      return;
    }

    setBookingLoading(true);
    try {
      const res = await api.post(
        "/booking/bookroom",
        {
          roomId: selectedRoom._id,
          fromDate,
          toDate,
        },
        { headers: getAuthHeaders() }
      );

      toast.success(res.data?.msg || "Room booked successfully!");
      setSelectedRoom(null);
      navigate("/booking-status");
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to complete booking"));
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="section-header">
        <div>
          <h1>Welcome, {user?.name || "Guest"}</h1>
          <p>Browse available rooms and reserve your upcoming stay.</p>
        </div>
        <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
          <Link to="/booking-status" className="btn btn-outline">
            Active Bookings
          </Link>
          <Link to="/booking-history" className="btn btn-outline">
            Booking History
          </Link>
        </div>
      </div>

      <div className="card filter-bar">
        <div className="form-group" style={{ flex: "1 1 220px" }}>
          <label htmlFor="room-search">Search Rooms</label>
          <input
            id="room-search"
            type="text"
            className="form-control"
            placeholder="Search by room number, type, or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="room-type-filter">Room Type</label>
          <select
            id="room-type-filter"
            className="form-control"
            value={roomTypeFilter}
            onChange={(e) => setRoomTypeFilter(e.target.value)}
          >
            {roomTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <label className="checkbox-row" style={{ marginBottom: "0.45rem" }}>
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(e) => setOnlyAvailable(e.target.checked)}
          />
          Available only
        </label>
      </div>

      {loading ? (
        <div className="empty-state">Loading rooms...</div>
      ) : filteredRooms.length === 0 ? (
        <div className="empty-state">
          No rooms match your current filters.
        </div>
      ) : (
        <div className="grid-3">
          {filteredRooms.map((room) => (
            <article key={room._id} className="card room-card">
              <div className="room-image-wrap">
                {room.imageUrls?.[0] ? (
                  <img
                    src={room.imageUrls[0]}
                    alt={`Room ${room.roomNumber}`}
                    className="room-image"
                  />
                ) : (
                  <span>
                    <FaBed /> {room.roomType}
                  </span>
                )}
              </div>

              <div className="room-body">
                <div className="room-top">
                  <div>
                    <h3 style={{ marginBottom: "0.2rem" }}>
                      Room {room.roomNumber}
                    </h3>
                    <span className="badge badge-neutral">{room.roomType}</span>
                  </div>
                  <span
                    className={`badge ${
                      room.isAvailable ? "badge-success" : "badge-danger"
                    }`}
                  >
                    {room.isAvailable ? "Available" : "Unavailable"}
                  </span>
                </div>

                <div className="room-meta">
                  <span className="room-price">${room.price} / night</span>
                  <span>
                    <FaUsers /> Max {room.maxCount} guests
                  </span>
                </div>

                <p className="room-desc">{room.description}</p>

                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!room.isAvailable}
                  onClick={() => openBookingModal(room)}
                >
                  <FaCalendarPlus />
                  {room.isAvailable ? "Book Room" : "Unavailable"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedRoom && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
        >
          <div className="modal-card">
            <h2 id="booking-modal-title">
              Book Room {selectedRoom.roomNumber} ({selectedRoom.roomType})
            </h2>
            <p style={{ color: "var(--text-muted)", marginBottom: "1rem" }}>
              ${selectedRoom.price} per night · Max {selectedRoom.maxCount}{" "}
              guests
            </p>

            <form onSubmit={handleBookRoom}>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="book-from-date">Check-in Date</label>
                  <input
                    id="book-from-date"
                    type="date"
                    className="form-control"
                    min={today}
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="book-to-date">Check-out Date</label>
                  <input
                    id="book-to-date"
                    type="date"
                    className="form-control"
                    min={fromDate || today}
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="booking-summary">
                <div className="booking-summary-row">
                  <span>Rate per night</span>
                  <span>${selectedRoom.price}</span>
                </div>
                <div className="booking-summary-row">
                  <span>Total nights</span>
                  <span>{stayCalculation.totalDays}</span>
                </div>
                <div className="booking-summary-row">
                  <span>Estimated total</span>
                  <span>${stayCalculation.totalAmount}</span>
                </div>
              </div>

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
                  onClick={closeBookingModal}
                  disabled={bookingLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={bookingLoading}
                >
                  {bookingLoading ? "Confirming..." : "Confirm Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserHome;
