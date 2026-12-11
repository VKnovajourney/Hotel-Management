import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft, FaCalendarPlus, FaStar, FaUsers } from "react-icons/fa";
import { toast } from "react-toastify";
import api, {
  formatDate,
  getAuthHeaders,
  getErrorMessage,
  getStoredUser,
  getTodayInputValue,
} from "../../utils/api";
import RoomImage from "./RoomImage";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function RoomDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const user = token ? getStoredUser() : null;
  const today = getTodayInputValue();

  const [room, setRoom] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [bookedDates, setBookedDates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState("");
  const [guestsCount, setGuestsCount] = useState(1);
  const [specialRequests, setSpecialRequests] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);

  const [reviewForm, setReviewForm] = useState({
    rating: 5,
    title: "",
    comment: "",
  });
  const [submittingReview, setSubmittingReview] = useState(false);

  const fetchRoomDetails = useCallback(async () => {
    const res = await api.get(`/room/${id}`);
    return {
      room: res.data?.room || null,
      reviews: Array.isArray(res.data?.reviews) ? res.data.reviews : [],
      bookedDates: Array.isArray(res.data?.bookedDates) ? res.data.bookedDates : [],
    };
  }, [id]);

  const loadRoomDetails = useCallback(async () => {
    try {
      const data = await fetchRoomDetails();
      setRoom(data.room);
      setReviews(data.reviews);
      setBookedDates(data.bookedDates);
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to load room details"));
    } finally {
      setLoading(false);
    }
  }, [fetchRoomDetails]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const data = await fetchRoomDetails();
        if (active) {
          setRoom(data.room);
          setReviews(data.reviews);
          setBookedDates(data.bookedDates);
        }
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, "Failed to load room details"));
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
  }, [fetchRoomDetails]);

  const stayEstimate = useMemo(() => {
    if (!room || !fromDate || !toDate) return { totalDays: 0, totalAmount: 0 };
    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) {
      return { totalDays: 0, totalAmount: 0 };
    }
    const totalDays = Math.ceil((to.getTime() - from.getTime()) / MS_PER_DAY);
    const rules = Array.isArray(room.seasonalPricing) ? room.seasonalPricing : [];
    let totalAmount = 0;
    for (let i = 0; i < totalDays; i += 1) {
      const nightTime = from.getTime() + i * MS_PER_DAY;
      const rule = rules.find((r) => {
        const s = new Date(r.startDate).getTime();
        const e = new Date(r.endDate).getTime();
        return nightTime >= s && nightTime < e;
      });
      totalAmount += rule ? Number(rule.pricePerNight) : Number(room.price);
    }
    return { totalDays, totalAmount };
  }, [room, fromDate, toDate]);

  const handleBookRoom = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.info("Please sign in to reserve this room");
      navigate("/login");
      return;
    }
    if (stayEstimate.totalDays <= 0) {
      toast.error("Check-out date must be after check-in date");
      return;
    }

    setBookingLoading(true);
    try {
      const res = await api.post(
        "/booking/bookroom",
        {
          roomId: room._id,
          fromDate,
          toDate,
          guestsCount: Number(guestsCount) || 1,
          specialRequests,
        },
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Room booked successfully!");
      navigate("/booking-status");
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to complete booking"));
    } finally {
      setBookingLoading(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.info("Sign in to write a review");
      navigate("/login");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await api.post(
        "/review",
        {
          roomId: room._id,
          rating: Number(reviewForm.rating),
          title: reviewForm.title,
          comment: reviewForm.comment,
        },
        { headers: getAuthHeaders() }
      );
      toast.success(res.data?.msg || "Review submitted");
      setReviewForm({ rating: 5, title: "", comment: "" });
      await loadRoomDetails();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to submit review"));
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="empty-state">Loading room details...</div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="container">
        <div className="empty-state">
          <p>Room not found.</p>
          <Link to="/user" className="btn btn-primary" style={{ marginTop: "0.75rem" }}>
            Back to Rooms
          </Link>
        </div>
      </div>
    );
  }

  const photos = Array.isArray(room.imageUrls) ? room.imageUrls : [];
  const activePhoto = photos[activePhotoIndex] || photos[0];

  return (
    <div className="container">
      <div style={{ marginBottom: "1rem" }}>
        <Link to={user?.role === "user" ? "/user" : "/"} className="btn btn-outline btn-sm">
          <FaArrowLeft /> Back to Rooms
        </Link>
      </div>

      <div className="grid-2" style={{ alignItems: "start", marginBottom: "2rem" }}>
        <div className="card">
          <RoomImage
            src={activePhoto}
            alt={`Room ${room.roomNumber}`}
            roomType={room.roomType}
          />
          {photos.length > 1 && (
            <div className="gallery-thumbs">
              {photos.map((url, idx) => (
                <img
                  key={`${url}-${idx}`}
                  src={url}
                  alt={`Room thumbnail ${idx + 1}`}
                  className={`gallery-thumb ${idx === activePhotoIndex ? "active" : ""}`}
                  onClick={() => setActivePhotoIndex(idx)}
                />
              ))}
            </div>
          )}

          <div style={{ marginTop: "1.25rem" }}>
            <div className="room-top">
              <div>
                <h1 style={{ marginBottom: "0.25rem" }}>Room {room.roomNumber}</h1>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <span className="badge badge-neutral">{room.roomType}</span>
                  <span className="badge badge-info">Floor {room.floor || 1}</span>
                  <span className="badge badge-warning">
                    <FaStar style={{ marginRight: "0.25rem" }} />
                    {room.averageRating || 0} ({room.reviewCount || 0} reviews)
                  </span>
                </div>
              </div>
              <span className={`badge ${room.isAvailable ? "badge-success" : "badge-danger"}`}>
                {room.isAvailable ? "Available" : "Unavailable"}
              </span>
            </div>

            <div className="room-meta" style={{ marginTop: "1rem" }}>
              <span className="room-price">${room.price} / night</span>
              <span>
                <FaUsers /> Max {room.maxCount} guests
              </span>
            </div>

            <p style={{ marginTop: "0.75rem" }}>{room.description}</p>

            {room.amenities?.length > 0 && (
              <div style={{ marginTop: "1rem" }}>
                <h4 style={{ marginBottom: "0.45rem" }}>Amenities</h4>
                <div className="amenities-list">
                  {room.amenities.map((amenity) => (
                    <span key={amenity} className="badge badge-neutral">
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {room.seasonalPricing?.length > 0 && (
              <div style={{ marginTop: "1rem" }}>
                <h4 style={{ marginBottom: "0.45rem" }}>Seasonal Pricing</h4>
                {room.seasonalPricing.map((rule, idx) => (
                  <div key={`${rule.label}-${idx}`} style={{ fontSize: "0.88rem", color: "var(--text-muted)" }}>
                    {rule.label}: ${rule.pricePerNight}/night ({formatDate(rule.startDate)} – {formatDate(rule.endDate)})
                  </div>
                ))}
              </div>
            )}

            {bookedDates.length > 0 && (
              <div style={{ marginTop: "1rem" }}>
                <h4 style={{ marginBottom: "0.45rem" }}>Upcoming Reserved Dates</h4>
                <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                  {bookedDates.map((range, idx) => (
                    <span key={idx} className="badge badge-danger">
                      {formatDate(range.fromDate)} – {formatDate(range.toDate)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <h2>Reserve This Room</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "1rem" }}>
            Instant date-conflict protection and transparent total calculation.
          </p>

          <form onSubmit={handleBookRoom}>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="detail-from">Check-in Date</label>
                <input
                  id="detail-from"
                  type="date"
                  className="form-control"
                  min={today}
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="detail-to">Check-out Date</label>
                <input
                  id="detail-to"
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
              <label htmlFor="detail-guests">Guests (max {room.maxCount})</label>
              <input
                id="detail-guests"
                type="number"
                className="form-control"
                min={1}
                max={room.maxCount}
                value={guestsCount}
                onChange={(e) => setGuestsCount(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="detail-requests">Special Requests (optional)</label>
              <textarea
                id="detail-requests"
                rows={2}
                className="form-control"
                placeholder="Late check-in, extra pillows, airport pickup..."
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
              />
            </div>

            <div className="booking-summary">
              <div className="booking-summary-row">
                <span>Base Nightly Rate</span>
                <span>${room.price}</span>
              </div>
              <div className="booking-summary-row">
                <span>Total Nights</span>
                <span>{stayEstimate.totalDays}</span>
              </div>
              <div className="booking-summary-row">
                <span>Estimated Subtotal</span>
                <span>${stayEstimate.totalAmount}</span>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%" }}
              disabled={!room.isAvailable || bookingLoading}
            >
              <FaCalendarPlus />
              {bookingLoading
                ? "Booking..."
                : room.isAvailable
                  ? "Book Room"
                  : "Currently Unavailable"}
            </button>
          </form>
        </div>
      </div>

      <section className="card">
        <h2>Guest Reviews & Ratings</h2>
        <form onSubmit={handleSubmitReview} style={{ marginBottom: "1.5rem" }}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="rev-rating">Rating</label>
              <select
                id="rev-rating"
                className="form-control"
                value={reviewForm.rating}
                onChange={(e) => setReviewForm((p) => ({ ...p, rating: e.target.value }))}
              >
                <option value={5}>5 Stars — Excellent</option>
                <option value={4}>4 Stars — Very Good</option>
                <option value={3}>3 Stars — Good</option>
                <option value={2}>2 Stars — Fair</option>
                <option value={1}>1 Star — Poor</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="rev-title">Headline</label>
              <input
                id="rev-title"
                type="text"
                className="form-control"
                placeholder="Great ocean view and quiet sleep"
                value={reviewForm.title}
                onChange={(e) => setReviewForm((p) => ({ ...p, title: e.target.value }))}
              />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="rev-comment">Your Review</label>
            <textarea
              id="rev-comment"
              rows={3}
              className="form-control"
              placeholder="Share your experience with this room..."
              value={reviewForm.comment}
              onChange={(e) => setReviewForm((p) => ({ ...p, comment: e.target.value }))}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={submittingReview}>
            {submittingReview ? "Submitting..." : "Submit Review"}
          </button>
        </form>

        {reviews.length === 0 ? (
          <p style={{ color: "var(--text-muted)" }}>No reviews yet. Be the first to review this room.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {reviews.map((rev) => (
              <div
                key={rev._id}
                style={{
                  padding: "0.9rem",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                  <strong>{rev.title || "Guest Review"}</strong>
                  <span className="badge badge-warning">
                    <FaStar style={{ marginRight: "0.25rem" }} />
                    {rev.rating}/5
                  </span>
                </div>
                <p style={{ margin: "0.4rem 0" }}>{rev.comment}</p>
                <small style={{ color: "var(--text-muted)" }}>
                  By {rev.userId?.name || "Guest"} · {formatDate(rev.createdAt)}
                </small>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default RoomDetails;
