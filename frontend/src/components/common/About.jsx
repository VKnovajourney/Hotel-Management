import { Link } from "react-router-dom";
import { FaCalendarAlt, FaCheckCircle, FaConciergeBell, FaLock } from "react-icons/fa";

function About() {
  return (
    <div className="container">
      <div className="section-header">
        <div>
          <h1>About HotelPro</h1>
          <p>
            A unified hospitality platform built for guests and hotel operations
            teams.
          </p>
        </div>
        <Link to="/signup" className="btn btn-primary">
          Create an Account
        </Link>
      </div>

      <div className="card" style={{ marginBottom: "1.5rem" }}>
        <h2>Our Mission</h2>
        <p>
          HotelPro streamlines room discovery, reservation scheduling, stay
          tracking, and administrative room management. Guests can view live
          room availability, reserve specific check-in and check-out dates, and
          manage active bookings from a single dashboard, while administrators
          maintain full visibility into rooms and reservations.
        </p>
      </div>

      <div className="grid-3">
        <div className="card">
          <h3>
            <FaConciergeBell /> Guest Experience
          </h3>
          <p>
            Filter rooms by type, preview pricing per night, and confirm stays
            with clear check-in and check-out calculations.
          </p>
        </div>
        <div className="card">
          <h3>
            <FaCalendarAlt /> Overlap Protection
          </h3>
          <p>
            Every booking request checks active reservations to prevent date
            collisions and ensure accurate room availability.
          </p>
        </div>
        <div className="card">
          <h3>
            <FaLock /> Secure Access
          </h3>
          <p>
            Authenticated JSON Web Tokens and role-based route protection keep
            guest bookings and admin tools safely separated.
          </p>
        </div>
        <div className="card">
          <h3>
            <FaCheckCircle /> Instant Status & History
          </h3>
          <p>
            Guests can cancel active reservations or review complete stay
            history anytime.
          </p>
        </div>
      </div>
    </div>
  );
}

export default About;
