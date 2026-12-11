import { Navigate } from "react-router-dom";

function ProtectedRoute({ children, allowedRoles }) {
    const token = localStorage.getItem("token");
    const rawUser = localStorage.getItem("user");

    let user = null;
    if (rawUser) {
        try {
            user = JSON.parse(rawUser);
        } catch {
            user = null;
        }
    }

    if (!token || !user) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        const fallbackPath =
            user.role === "admin"
                ? "/admin"
                : user.role === "staff"
                  ? "/staff"
                  : "/user";
        return <Navigate to={fallbackPath} replace />;
    }

    return children;
}

export default ProtectedRoute;