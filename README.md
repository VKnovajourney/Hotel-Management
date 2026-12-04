# HotelPro — Hotel Management System

**HotelPro** is a full-stack Hotel Management System built with the MERN stack (MongoDB, Express.js, React, and Node.js). It provides role-based workflows for **guests** (browsing rooms, checking availability, booking stays, viewing booking history, and cancelling reservations) and **administrators** (adding rooms, tracking active revenue, and overseeing all reservations).

---

## Key Features

- **Authentication & Role-Based Access Control:** Secure user registration and login using `bcryptjs` password hashing and JSON Web Tokens (`JWT`), with protected routes for `user` and `admin` roles.
- **Room Discovery & Filtering:** Guests can search rooms by number, type, or description, filter by room type (`Single`, `Double`, `Deluxe`, `Suite`), and toggle availability.
- **Date-Overlap Reservation Protection:** Backend booking validation checks active `"booked"` reservations so overlapping dates cannot be double-booked, and automatically computes `totalDays` and `totalAmount`.
- **Guest Booking Management:** Dedicated **Booking Status** and **Booking History** views let guests track stays, review past/cancelled bookings, and cancel active reservations.
- **Admin Dashboard:** Real-time metrics (total rooms, available rooms, active bookings, cancelled count, active revenue), room creation form, room inventory table, and reservation oversight with admin cancellation support.

---

## Screenshots

### Guest Sign Up
![Guest Sign Up](./docs/screenshots/signup.png)

### Login
![Login Page](./docs/screenshots/login.png)

### Guest Room Browsing
![Guest Rooms View](./docs/screenshots/user-rooms.png)

### Admin Dashboard
![Admin Dashboard](./docs/screenshots/admin-dashboard.png)

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite, React Router DOM, Axios, React Toastify, React Icons |
| **Backend** | Node.js, Express 5, Mongoose, JSON Web Token (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv` |
| **Database** | MongoDB (local or MongoDB Atlas) |

---

## Project Structure

```text
Hotel-Management/
├── backend/
│   ├── middlewares/
│   │   └── authMiddleware.js     # JWT verification & admin guard
│   ├── models/
│   │   ├── bookingModel.js       # Booking schema (Date range, status enum)
│   │   ├── roomModel.js          # Room schema
│   │   └── userModel.js          # User schema (normalized email, role enum)
│   ├── routes/
│   │   ├── bookingRoute.js       # Booking CRUD, overlap check & cancellation
│   │   ├── roomRoute.js          # Room listing & admin room creation
│   │   └── userRoute.js          # SignUp & Login routes
│   ├── .env.example              # Environment variable template
│   ├── config.js                 # MongoDB connection helper
│   ├── index.js                  # Express server entry point (port 8000)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── admin/AdminHome.jsx
│   │   │   ├── common/           # Navbar, Footer, Home, About, Login, SignUp, ProtectedRoute
│   │   │   └── user/             # UserHome, BookingStatus, BookingHistory
│   │   ├── utils/api.js          # Axios instance & auth/date helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
└── docs/
    └── screenshots/              # UI screenshots
```

---

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** (MongoDB Atlas cluster or local MongoDB instance)

### 1. Configure & Run the Backend (`http://localhost:8000`)

1. Navigate to the backend folder and install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Create a `.env` file in `backend/` using `backend/.env.example` as a template:
   ```env
   PORT=8000
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/<db-name>
   JWT_SECRET=<strong-random-secret>
   ```
3. Start the backend server:
   ```bash
   npm start
   ```
   You should see:
   - `Server is running on http://localhost:8000`
   - `Connected to MongoDB successfully!`

### 2. Run the Frontend (`http://localhost:5173`)

1. Open a second terminal, navigate to `frontend/`, and install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. *(Optional)* Set `VITE_API_URL` in `frontend/.env` if your backend runs on a non-default URL (defaults to `http://localhost:8000`).
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open **`http://localhost:5173`** in your browser.

### 3. Creating an Admin Account

New accounts registered via `/signup` default to `role: "user"`. To promote an account to admin:

1. Register the account on `http://localhost:5173/signup` (so the password is hashed with `bcryptjs`).
2. Open your MongoDB database (e.g., MongoDB Atlas **Browse Collections** or MongoDB Compass), locate the user in the `users` collection, and update `"role": "user"` to `"role": "admin"`.
3. Log in at `http://localhost:5173/login` to access **`/admin`**.

---

## API Reference

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/user/SignUp` | Public | Register a new guest user (`name, number, email, password, gender, age`) |
| `POST` | `/user/Login` | Public | Authenticate user and return JWT `token` and `user` object |
| `GET` | `/room/getallrooms` | Public | List all rooms |
| `POST` | `/room/addroom` | Admin (`Bearer` JWT) | Create a new room |
| `POST` | `/booking/bookroom` | Authenticated | Book a room for `fromDate`–`toDate` with overlap validation |
| `GET` | `/booking/mybookings` | Authenticated | Get bookings for the logged-in user (populated with room details) |
| `PATCH` | `/booking/cancel/:id` | Owner or Admin | Cancel an active `"booked"` reservation |
| `GET` | `/booking/allbookings` | Admin (`Bearer` JWT) | Get all bookings (populated with room and user excluding password) |

---

## Verification & Build Checks

- **Frontend lint:**
  ```bash
  npm --prefix frontend run lint
  ```
- **Frontend production build:**
  ```bash
  npm --prefix frontend run build
  ```
- **Backend syntax check (PowerShell):**
  ```powershell
  Get-ChildItem backend\index.js, backend\config.js, backend\middlewares\*.js, backend\models\*.js, backend\routes\*.js | ForEach-Object { node --check $_.FullName }
  ```
