import { FaPrint } from "react-icons/fa";
import { formatDate } from "../../utils/api";

function InvoiceModal({ invoice, onClose }) {
  if (!invoice) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
    >
      <div className="modal-card" style={{ maxWidth: "560px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "1rem",
            marginBottom: "1rem",
          }}
        >
          <div>
            <h2 id="invoice-modal-title" style={{ marginBottom: "0.2rem" }}>
              {invoice.hotelName || "HotelPro"} Invoice
            </h2>
            <small style={{ color: "var(--text-muted)" }}>
              #{invoice.invoiceNumber} · Issued {formatDate(invoice.issuedAt)}
            </small>
          </div>
          <span
            className={`badge ${
              invoice.paymentStatus === "paid"
                ? "badge-success"
                : invoice.paymentStatus === "refunded"
                  ? "badge-info"
                  : "badge-warning"
            }`}
          >
            {invoice.paymentStatus}
          </span>
        </div>

        <div className="booking-summary">
          <div className="booking-summary-row">
            <span>Guest</span>
            <span>
              {invoice.guest?.name || "Guest"} ({invoice.guest?.email || "—"})
            </span>
          </div>
          <div className="booking-summary-row">
            <span>Room</span>
            <span>
              Room {invoice.room?.roomNumber || "N/A"} ({invoice.room?.roomType || "—"})
            </span>
          </div>
          <div className="booking-summary-row">
            <span>Stay Dates</span>
            <span>
              {formatDate(invoice.fromDate)} → {formatDate(invoice.toDate)} ({invoice.totalDays} nights)
            </span>
          </div>
          <div className="booking-summary-row">
            <span>Room Subtotal</span>
            <span>
              {invoice.currency} ${invoice.roomSubtotal}
            </span>
          </div>
          <div className="booking-summary-row">
            <span>Tax ({invoice.taxRatePercent}%)</span>
            <span>
              {invoice.currency} ${invoice.taxAmount}
            </span>
          </div>
          <div className="booking-summary-row">
            <span>Grand Total</span>
            <span>
              {invoice.currency} ${invoice.grandTotal}
            </span>
          </div>
        </div>

        {invoice.transactionId && (
          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1rem" }}>
            Transaction ID: <code>{invoice.transactionId}</code> ({invoice.provider})
          </p>
        )}

        <div
          className="no-print"
          style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}
        >
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => window.print()}
          >
            <FaPrint /> Print / Save PDF
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default InvoiceModal;
