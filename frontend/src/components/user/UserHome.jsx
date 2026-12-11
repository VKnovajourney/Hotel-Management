import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaCalendarPlus, FaStar, FaUsers } from "react-icons/fa";
import { toast } from "react-toastify";
import api, {
  getAuthHeaders,
  getErrorMessage,
  getStoredUser,
  getTodayInputValue,
} from "../../utils/api";
import RoomImage from "../common/RoomImage";

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const PAGE_SIZE = 6;

function UserHome() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const today = getTodayInputValue();

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roomTypeFilter, setRoomTypeFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minGuests, setMinGuests] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [page, setPage] = useState(1);

  const [selectedRoom, setSelectedRoom] = useState(null);
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState("");
  const [guestsCount, setGuestsCount] = useState(1);
  const [specialRequests, setSpecialRequests] = useState("");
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
      if (maxPrice !== "" && Number(room.price) > Number(maxPrice)) {
        return false;
      }
      if (minGuests !== "" && Number(room.maxCount) < Number(minGuests)) {
        return false;
      }
      if (!query) return true;
      return (
        String(room.roomNumber).toLowerCase().includes(query) ||
        String(room.roomType).toLowerCase().includes(query) ||
        String(room.description).toLowerCase().includes(query)
      );
    });
  }, [rooms, roomTypeFilter, onlyAvailable, maxPrice, minGuests, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / PAGE_SIZE));
  const paginatedRooms = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRooms.slice(start, start + PAGE_SIZE);
  }, [filteredRooms, page, totalPages]);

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
    setGuestsCount(1);
    setSpecialRequests("");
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
          guestsCount: Number(guestsCount) || 1,
          specialRequests,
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
          <Link to="/guest-dashboard" className="btn btn-primary">
            Guest Portal
          </Link>
        </div>
      </div>

      <div className="card filter-bar">
        <div className="form-group" style={{ flex: "1 1 200px" }}>
          <label htmlFor="room-search">Search Rooms</label>
          <input
            id="room-search"
            type="text"
            className="form-control"
            placeholder="Room number, type, or description..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="form-group">
          <label htmlFor="room-type-filter">Room Type</label>
          <select
            id="room-type-filter"
            className="form-control"
            value={roomTypeFilter}
            onChange={(e) => {
              setRoomTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            {roomTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ width: "130px" }}>
          <label htmlFor="max-price-filter">Max Price ($)</label>
          <input
            id="max-price-filter"
            type="number"
            min={1}
            className="form-control"
            placeholder="Any"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="form-group" style={{ width: "110px" }}>
          <label htmlFor="min-guests-filter">Min Guests</label>
          <input
            id="min-guests-filter"
            type="number"
            min={1}
            className="form-control"
            placeholder="1+"
            value={minGuests}
            onChange={(e) => {
              setMinGuests(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <label className="checkbox-row" style={{ marginBottom: "0.45rem" }}>
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(e) => {
              setOnlyAvailable(e.target.checked);
              setPage(1);
            }}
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
        <>
          <div className="grid-3">
            {paginatedRooms.map((room) => (
              <article key={room._id} className="card room-card">
                <RoomImage
                  key={room.imageUrls?.[0] || room._id}
                  src={room.imageUrls?.[0]}
                  alt={`Room ${room.roomNumber}`}
                  roomType={room.roomType}
                />

                <div className="room-body">
                  <div className="room-top">
                    <div>
                      <h3 style={{ marginBottom: "0.2rem" }}>
                        Room {room.roomNumber}
                      </h3>
                      <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                        <span className="badge badge-neutral">{room.roomType}</span>
                        {room.reviewCount > 0 && (
                          <span className="badge badge-warning">
                            <FaStar style={{ marginRight: "0.2rem" }} />
                            {room.averageRating} ({room.reviewCount})
                          </span>
                        )}
                      </div>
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

                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Link
                      to={`/rooms/${room._id}`}
                      className="btn btn-outline"
                      style={{ flex: 1 }}
                    >
                      Details
                    </Link>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ flex: 1 }}
                      disabled={!room.isAvailable}
                      onClick={() => openBookingModal(room)}
                    >
                      <FaCalendarPlus />
                      {room.isAvailable ? "Book" : "Unavailable"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination-bar">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          )}
        </>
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

              <div className="form-group">
                <label htmlFor="book-guests">Guests</label>
                <input
                  id="book-guests"
                  type="number"
                  min={1}
                  max={selectedRoom.maxCount}
                  className="form-control"
                  value={guestsCount}
                  onChange={(e) => setGuestsCount(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="book-requests">Special Requests (optional)</label>
                <input
                  id="book-requests"
                  type="text"
                  className="form-control"
                  placeholder="Early check-in, high floor..."
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                />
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
