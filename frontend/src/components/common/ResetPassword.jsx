import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import api, { getErrorMessage } from "../../utils/api";
import {
  evaluatePassword,
  PASSWORD_POLICY_ERROR,
} from "../../utils/passwordRules";
import PasswordChecklist from "./PasswordChecklist";

function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const { ruleStatus, isValid: isPasswordValid } = useMemo(
    () => evaluatePassword(password),
    [password]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isPasswordValid) {
      toast.error(PASSWORD_POLICY_ERROR);
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post(`/user/reset-password/${token}`, {
        password,
      });
      toast.success(
        res.data?.msg || "Password reset successful. Please log in."
      );
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(
        getErrorMessage(error, "Password reset link is invalid or has expired")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <h2>Reset Password</h2>
        <p style={{ color: "var(--text-muted)", marginBottom: "1.5rem" }}>
          Choose a strong new password for your HotelPro account.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="reset-password">New Password</label>
            <input
              id="reset-password"
              type="password"
              name="password"
              className="form-control"
              placeholder="Min 8 chars (A-Z, a-z, 0-9, special symbol)"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <PasswordChecklist password={password} ruleStatus={ruleStatus} />
          </div>

          <div className="form-group">
            <label htmlFor="reset-confirm-password">Confirm Password</label>
            <input
              id="reset-confirm-password"
              type="password"
              name="confirmPassword"
              className="form-control"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: "0.5rem" }}
            disabled={loading}
          >
            {loading ? "Updating password..." : "Reset Password"}
          </button>
        </form>

        <p style={{ marginTop: "1.25rem", textAlign: "center", fontSize: "0.92rem" }}>
          Need a new link? <Link to="/forgot-password">Request another</Link>
        </p>
      </div>
    </div>
  );
}

export default ResetPassword;
