import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import api, { getErrorMessage } from "../../utils/api";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post("/user/forgot-password", {
        email: email.trim(),
      });
      toast.success(
        res.data?.msg ||
          "If an account with that email exists, a password reset link has been sent."
      );
      setSubmitted(true);
    } catch (error) {
      toast.error(
        getErrorMessage(error, "Unable to process password reset request")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <h2>Forgot Password</h2>
        <p style={{ color: "var(--text-muted)", marginBottom: "1.5rem" }}>
          Enter your registered email address and we&apos;ll send you a link to
          reset your password.
        </p>

        {submitted ? (
          <div
            style={{
              background: "var(--surface-alt)",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              padding: "1rem",
              marginBottom: "1rem",
              fontSize: "0.92rem",
            }}
          >
            Check your inbox (and spam folder) for a reset link sent to{" "}
            <strong>{email.trim()}</strong>. The link expires in 15 minutes.
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="forgot-email">Email Address</label>
              <input
                id="forgot-email"
                type="email"
                name="email"
                className="form-control"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%", marginTop: "0.5rem" }}
              disabled={loading}
            >
              {loading ? "Sending link..." : "Send Reset Link"}
            </button>
          </form>
        )}

        <p style={{ marginTop: "1.25rem", textAlign: "center", fontSize: "0.92rem" }}>
          Remembered your password? <Link to="/login">Back to Login</Link>
        </p>
      </div>
    </div>
  );
}

export default ForgotPassword;
