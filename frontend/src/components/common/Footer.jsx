import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <strong>HotelPro</strong> — Modern Hotel Management System
        </div>
        <div className="footer-links">
          <Link to="/">Home</Link>
          <Link to="/about">About</Link>
          <Link to="/login">Login</Link>
          <Link to="/signup">Sign Up</Link>
        </div>
        <div>© {new Date().getFullYear()} HotelPro. All rights reserved.</div>
      </div>
    </footer>
  );
}

export default Footer;
