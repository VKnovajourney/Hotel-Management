import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { getErrorMessage } from "../../utils/api";

function VerifyEmail() {
  const { token } = useParams();
  const [status, setStatus] = useState("verifying");
  const [message, setMessage] = useState("Verifying your email address...");

  useEffect(() => {
    let active = true;
    api
      .get(`/user/verify-email/${token}`)
      .then((res) => {
        if (active) {
          setStatus("success");
          setMessage(res.data?.msg || "Email verified successfully!");
        }
      })
      .catch((error) => {
        if (active) {
          setStatus("error");
          setMessage(getErrorMessage(error, "Verification link is invalid or expired"));
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="auth-wrapper">
      <div className="auth-card" style={{ textAlign: "center" }}>
        <h2>
          {status === "verifying"
            ? "Verifying Email"
            : status === "success"
              ? "Email Verified"
              : "Verification Failed"}
        </h2>
        <p style={{ color: "var(--text-muted)", marginBottom: "1.25rem" }}>
          {message}
        </p>
        <Link to="/login" className="btn btn-primary">
          Continue to Login
        </Link>
      </div>
    </div>
  );
}

export default VerifyEmail;
