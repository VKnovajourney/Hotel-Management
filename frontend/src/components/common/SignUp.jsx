import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api, { getErrorMessage } from "../../utils/api";
import {
  evaluatePassword,
  PASSWORD_POLICY_ERROR,
} from "../../utils/passwordRules";
import PasswordChecklist from "./PasswordChecklist";

function SignUp() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    number: "",
    email: "",
    password: "",
    gender: "Male",
    age: "",
  });
  const [loading, setLoading] = useState(false);

  const { ruleStatus, isValid: isPasswordValid } = useMemo(
    () => evaluatePassword(formData.password),
    [formData.password]
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isPasswordValid) {
      toast.error(PASSWORD_POLICY_ERROR);
      return;
    }

    const parsedAge = Number(formData.age);
    if (Number.isNaN(parsedAge) || parsedAge < 18) {
      toast.error("Age must be at least 18");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/user/SignUp", {
        name: formData.name.trim(),
        number: formData.number.trim(),
        email: formData.email.trim(),
        password: formData.password,
        gender: formData.gender,
        age: parsedAge,
      });

      toast.success(res.data?.msg || "Account created! Please log in.");
      navigate("/login");
    } catch (error) {
      toast.error(getErrorMessage(error, "Registration failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card" style={{ maxWidth: "520px" }}>
        <h2>Create Guest Account</h2>
        <p style={{ color: "var(--text-muted)", marginBottom: "1.5rem" }}>
          Join HotelPro to browse rooms and book your stay.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="signup-name">Full Name</label>
              <input
                id="signup-name"
                type="text"
                name="name"
                className="form-control"
                placeholder="Jane Doe"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="signup-number">Phone Number</label>
              <input
                id="signup-number"
                type="tel"
                name="number"
                className="form-control"
                placeholder="+1 555 010 9988"
                value={formData.number}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="signup-email">Email Address</label>
            <input
              id="signup-email"
              type="email"
              name="email"
              className="form-control"
              placeholder="jane@example.com"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              type="password"
              name="password"
              className="form-control"
              placeholder="Min 8 chars (A-Z, a-z, 0-9, special symbol)"
              minLength={8}
              value={formData.password}
              onChange={handleChange}
              required
            />
            <PasswordChecklist
              password={formData.password}
              ruleStatus={ruleStatus}
            />
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="signup-gender">Gender</label>
              <select
                id="signup-gender"
                name="gender"
                className="form-control"
                value={formData.gender}
                onChange={handleChange}
                required
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="signup-age">Age</label>
              <input
                id="signup-age"
                type="number"
                name="age"
                className="form-control"
                min={18}
                max={120}
                placeholder="25"
                value={formData.age}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: "0.5rem" }}
            disabled={loading}
          >
            {loading ? "Creating account..." : "Sign Up"}
          </button>
        </form>

        <p style={{ marginTop: "1.25rem", textAlign: "center", fontSize: "0.92rem" }}>
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}

export default SignUp;
