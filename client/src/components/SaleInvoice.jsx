
import "../styles/SaleInvoice.css";

function SaleInvoice({
  sale,
  businessProfile = {},
  onClose,
}) {
  if (!sale) return null;

  const invoiceDate = new Date(sale.createdAt);

  const invoiceNumber = sale._id
    ? sale._id.slice(-8).toUpperCase()
    : "N/A";

  const businessName =
    businessProfile.businessName?.trim() ||
    "My Business";

  const businessLogo =
    businessProfile.businessLogo?.trim() || "";

  const formatDate = (date) =>
    date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

  const formatTime = (date) =>
    date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="invoice-overlay">
      <div className="invoice-container">

        {/* INVOICE ACTIONS */}

        <div className="invoice-actions no-print">
          <button onClick={() => window.print()}>
            Print / Save PDF
          </button>

          <button
            className="invoice-close"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div
          className="invoice-paper"
          id="sale-invoice"
        >

          {/* BUSINESS HEADER */}

          <div className="invoice-header">

            <div className="invoice-business">

              {/* BUSINESS LOGO */}

              {businessLogo && (
                <img
                  key={businessLogo}
                  src={businessLogo}
                  alt={`${businessName} logo`}
                  className="invoice-business-logo"
                  loading="eager"
                />
              )}

              {/* BUSINESS DETAILS */}

              <div className="invoice-business-details">
                <h1>{businessName}</h1>

                {businessProfile.businessTagline && (
                  <p>
                    {businessProfile.businessTagline}
                  </p>
                )}

                {businessProfile.ownerName && (
                  <p>
                    Owner: {businessProfile.ownerName}
                  </p>
                )}

                {businessProfile.businessPhone && (
                  <p>
                    Phone: {businessProfile.businessPhone}
                  </p>
                )}

                {businessProfile.businessEmail && (
                  <p>
                    Email: {businessProfile.businessEmail}
                  </p>
                )}

                {businessProfile.businessAddress && (
                  <p>
                    {businessProfile.businessAddress}
                  </p>
                )}
              </div>
            </div>

            <div className="invoice-title">
              <h2>INVOICE</h2>
              <p>#{invoiceNumber}</p>
            </div>
          </div>

          <div className="invoice-divider" />

          {/* CUSTOMER INFORMATION */}

          <div className="invoice-info">
            <div>
              <h3>Bill To</h3>

              <p>
                {sale.customerName ||
                  "Walk-in Customer"}
              </p>

              {sale.customerPhone && (
                <p>{sale.customerPhone}</p>
              )}
            </div>

            <div className="invoice-date">
              <p>
                <strong>Date:</strong>{" "}
                {formatDate(invoiceDate)}
              </p>

              <p>
                <strong>Time:</strong>{" "}
                {formatTime(invoiceDate)}
              </p>

              <p>
                <strong>Payment:</strong>{" "}
                {sale.paymentMethod}
              </p>
            </div>
          </div>

          {/* PRODUCTS TABLE */}

          <table className="invoice-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Product</th>
                <th>Price</th>
                <th>Qty</th>
                <th>Subtotal</th>
              </tr>
            </thead>

            <tbody>
              {sale.items.map((item, index) => (
                <tr key={item._id || index}>
                  <td>{index + 1}</td>

                  <td>{item.name}</td>

                  <td>
                    ₹{Number(item.price).toFixed(2)}
                  </td>

                  <td>{item.quantity}</td>

                  <td>
                    ₹{Number(item.subtotal).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* GRAND TOTAL */}

          <div className="invoice-total-section">
            <div className="invoice-grand-total">
              <span>Grand Total</span>

              <strong>
                ₹{Number(sale.totalAmount).toFixed(2)}
              </strong>
            </div>
          </div>

          {/* NOTES */}

          {sale.notes && (
            <div className="invoice-notes">
              <strong>Notes:</strong>
              <p>{sale.notes}</p>
            </div>
          )}

          {/* FOOTER */}

          <div className="invoice-footer">
            <h3>Thank You!</h3>

            <p>
              Thank you for choosing {businessName}.
            </p>

            <p>We hope to serve you again!</p>
          </div>

        </div>
      </div>
    </div>
  );
}

export default SaleInvoice;
