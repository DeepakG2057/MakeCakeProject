import useSubmission from "../services/useSubmission";

import { useEffect, useState } from "react";
import {
  LockKeyhole,
  LoaderCircle,
} from "lucide-react";

import API from "../services/api";
import SaleInvoice from "../components/SaleInvoice";
import SubscriptionNotice from "../components/SubscriptionNotice";
import { useSubscription } from "../context/SubscriptionContext";
import "../styles/Sales.css";

function Sales() {
  const submission = useSubmission();

  // SUBSCRIPTION CONTEXT
  const {
    canWrite,
    refreshSubscription,
  } = useSubscription();

  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const [latestSale, setLatestSale] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [businessProfile, setBusinessProfile] = useState({});

  const [customer, setCustomer] = useState({
    customerName: "",
    customerPhone: "",
    paymentMethod: "Cash",
    notes: "",
  });

  const [selectedProduct, setSelectedProduct] = useState("");
  const [quantity, setQuantity] = useState(1);

  const writeDisabled = saving || !canWrite;

  // HANDLE SUBSCRIPTION ERRORS
  const handleSubscriptionError = async (error) => {
    const code = error.response?.data?.code;

    if (
      code === "SUBSCRIPTION_EXPIRED" ||
      code === "SUBSCRIPTION_REQUIRED"
    ) {
      await refreshSubscription();
    }
  };

  // FETCH SALES DATA ON PAGE LOAD
  useEffect(() => {
    fetchSalesData();
  }, []);

  // FETCH PRODUCTS, SALES AND BUSINESS PROFILE
  const fetchSalesData = async () => {
    try {
      const [productsResponse, salesResponse] =
        await Promise.all([
          API.get("/products"),
          API.get("/sales"),
        ]);

      setProducts(
        productsResponse.data.products || []
      );

      setSales(
        salesResponse.data.sales || []
      );
    } catch (error) {
      console.error("Error fetching sales:", error.name);

      setMessage(
        error.response?.data?.message ||
          "Unable to load sales data."
      );

      setMessageType("error");
    }

    try {
      const profileResponse = await API.get(
        "/auth/business-profile"
      );

      setBusinessProfile(
        profileResponse.data.businessProfile || {}
      );
    } catch (error) {
      console.error("Error fetching business profile:", error.name);
    } finally {
      setLoading(false);
    }
  };

  // SELECT PRODUCT
  const handleProductChange = (e) => {
    if (writeDisabled) return;

    setSelectedProduct(e.target.value);
  };

  // CHANGE QUANTITY
  const handleQuantityChange = (e) => {
    if (writeDisabled) return;

    setQuantity(e.target.value);
  };

  // ADD PRODUCT TO CART
  const addToCart = () => {
    if (writeDisabled) return;

    const product = products.find(
      (item) => item._id === selectedProduct
    );

    if (!product) {
      setMessage("Please select a product.");
      setMessageType("error");
      return;
    }

    const existingItem = cart.find(
      (item) => item.productId === product._id
    );

    const alreadyAdded = existingItem
      ? existingItem.quantity
      : 0;

    const newQuantity = Number(quantity);

    if (
      !Number.isSafeInteger(newQuantity) ||
      newQuantity <= 0
    ) {
      setMessage(
        "Please enter a valid whole-number quantity."
      );

      setMessageType("error");
      return;
    }

    if (
      alreadyAdded + newQuantity > product.stock
    ) {
      setMessage(
        `Insufficient stock for ${product.name}.`
      );

      setMessageType("error");
      return;
    }

    if (!existingItem && cart.length >= 200) {
      setMessage("A sale supports up to 200 products.");
      setMessageType("error");
      return;
    }
    if (existingItem) {
      setCart((prev) =>
        prev.map((item) =>
          item.productId === product._id
            ? {
                ...item,
                quantity:
                  item.quantity + newQuantity,
              }
            : item
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          price: product.price,
          quantity: newQuantity,
        },
      ]);
    }

    setSelectedProduct("");
    setQuantity(1);
    setMessage("");
    setMessageType("");
  };

  // REMOVE PRODUCT FROM CART
  const removeFromCart = (productId) => {
    if (writeDisabled) return;

    setCart((prev) =>
      prev.filter(
        (item) => item.productId !== productId
      )
    );
  };

  // TOTAL SALE AMOUNT
  const paise = price => Math.round(price * 100);
  const totalPaise = cart.reduce((sum, item) => sum + paise(item.price) * item.quantity, 0);
  const totalAmount = totalPaise / 100;

  // CUSTOMER DETAILS
  const handleCustomerChange = (e) => {
    if (writeDisabled) return;

    setCustomer((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  // CREATE SALE
  const handleSale = async (e) => {
    e.preventDefault();

    if (writeDisabled) return;

    setMessage("");
    setMessageType("");

    if (cart.length === 0) {
      setMessage(
        "Please add at least one product."
      );

      setMessageType("error");
      return;
    }

    if (!Number.isSafeInteger(totalPaise)) {
      setMessage("Total is outside the supported range.");
      setMessageType("error");
      return;
    }
    if (!submission.start()) return;
    try {
      setSaving(true);

      setLatestSale(null);
      const response = await API.post("/sales", submission.payload("sale", {
        ...customer,
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          expectedPaise: paise(item.price),
        })),
      }));
      submission.clear();

      setMessage(
        response.data.message ||
          "Sale created successfully!"
      );

      setMessageType("success");

      setLatestSale(response.data.sale);

      setCart([]);
      setSelectedProduct("");
      setQuantity(1);

      setCustomer({
        customerName: "",
        customerPhone: "",
        paymentMethod: "Cash",
        notes: "",
      });

      await fetchSalesData();
    } catch (error) {
      if (error.response?.data?.code === "PRICE_CHANGED") {
        try {
          const fresh = (await API.get("/products")).data.products;
          setProducts(fresh);
          setCart(previous => previous.map(item => {
            const product = fresh.find(row => row._id === item.productId);
            return product ? {...item, price:product.price, name:product.name} : item;
          }));
          setMessage("Prices changed. No sale was saved. Review the updated total and press Complete Sale again to confirm.");
        } catch {
          setMessage("Prices changed. No sale was saved. Refresh and review the cart.");
        }
        setMessageType("error");
        return;
      }
      await handleSubscriptionError(error);


      setMessage(
        error.response?.data?.message ||
          "Sale unconfirmed. Check history before retrying. Retry unchanged in this tab to reuse the request."
      );

      setMessageType("error");
    } finally {
      submission.end();
      setSaving(false);
    }
  };

  // LOADING STATE
  if (loading) {
    return (
      <div className="sales-page">
        Loading sales...
      </div>
    );
  }

  return (
    <div className="sales-page">

      {/* PAGE HEADER */}

      <h1>Sales Management</h1>

      <p>
        Create new sales and track your business revenue.
      </p>

      {/* SUBSCRIPTION NOTICE */}

      <SubscriptionNotice feature="your sales" />

      {/* CREATE SALE */}

      <div
        className={`sales-section ${
          !canWrite ? "sales-section-readonly" : ""
        }`}
      >

        <div className="sales-form-heading">

          <h2>Create New Sale</h2>

          {!canWrite && (
            <span className="sales-locked-label">
              <LockKeyhole size={14} />
              Editing Disabled
            </span>
          )}

        </div>

        <div className="sales-product-form">

          <div>
            <label htmlFor="sale-product">
              Select Product
            </label>

            <select
              id="sale-product"
              value={selectedProduct}
              onChange={handleProductChange}
              disabled={writeDisabled}
            >
              <option value="">
                Choose a product
              </option>

              {products.map((product) => (
                <option
                  key={product._id}
                  value={product._id}
                  disabled={product.stock <= 0}
                >
                  {product.name} — ₹{product.price}
                  {" "}(Stock: {product.stock})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sale-quantity">
              Quantity
            </label>

            <input
              id="sale-quantity"
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={handleQuantityChange}
              disabled={writeDisabled}
            />
          </div>

          <button
            type="button"
            className="sales-add-product-btn"
            onClick={addToCart}
            disabled={
              writeDisabled ||
              products.length === 0
            }
          >
            {!canWrite && (
              <LockKeyhole size={15} />
            )}

            Add Product
          </button>

        </div>

        {/* CART */}

        <h3>Sale Items</h3>

        {cart.length === 0 ? (
          <p>No products added yet.</p>
        ) : (
          <div className="sales-table-wrapper">

            <table className="sales-table">

              <thead>
                <tr>
                  <th>Product</th>
                  <th>Price</th>
                  <th>Quantity</th>
                  <th>Subtotal</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {cart.map((item) => (
                  <tr key={item.productId}>

                    <td>{item.name}</td>

                    <td>₹{item.price}</td>

                    <td>{item.quantity}</td>

                    <td>
                      ₹{(paise(item.price) * item.quantity / 100).toFixed(2)}
                    </td>

                    <td>
                      <button
                        type="button"
                        onClick={() =>
                          removeFromCart(item.productId)
                        }
                        disabled={writeDisabled}
                      >
                        Remove
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>

          </div>
        )}

        {/* TOTAL AMOUNT */}

        <h3 className="sales-total">
          Total Amount: ₹{totalAmount.toFixed(2)}
        </h3>

        {/* CUSTOMER DETAILS */}

        <form onSubmit={handleSale}>

          <div className="sales-customer-grid">

            <div>
              <label htmlFor="sale-customer-name">
                Customer Name
              </label>

              <input
                id="sale-customer-name"
                type="text"
                name="customerName" maxLength={150}
                value={customer.customerName}
                onChange={handleCustomerChange}
                placeholder="Walk-in Customer"
                disabled={writeDisabled}
              />
            </div>

            <div>
              <label htmlFor="sale-customer-phone">
                Customer Phone
              </label>

              <input
                id="sale-customer-phone"
                type="tel"
                name="customerPhone" maxLength={30}
                value={customer.customerPhone}
                onChange={handleCustomerChange}
                placeholder="Phone number"
                disabled={writeDisabled}
              />
            </div>

            <div>
              <label htmlFor="sale-payment-method">
                Payment Method
              </label>

              <select
                id="sale-payment-method"
                name="paymentMethod"
                value={customer.paymentMethod}
                onChange={handleCustomerChange}
                disabled={writeDisabled}
              >
                <option value="Cash">
                  Cash
                </option>

                <option value="UPI">
                  UPI
                </option>

                <option value="Card">
                  Card
                </option>
              </select>
            </div>

            <div>
              <label htmlFor="sale-notes">
                Notes
              </label>

              <input
                id="sale-notes"
                type="text"
                name="notes" maxLength={2000}
                value={customer.notes}
                onChange={handleCustomerChange}
                placeholder="Optional notes"
                disabled={writeDisabled}
              />
            </div>

          </div>

          <button
            type="submit"
            className="sales-complete-btn"
            disabled={
              writeDisabled ||
              cart.length === 0
            }
          >
            {saving ? (
              <>
                <LoaderCircle
                  size={18}
                  className="sales-subscription-spinner"
                />
                Processing Sale...
              </>
            ) : !canWrite ? (
              <>
                <LockKeyhole size={17} />
                Subscription Required
              </>
            ) : (
              "Complete Sale"
            )}
          </button>

        </form>

        {message && (
          <p
            className={`sales-message ${messageType}`}
            role={
              messageType === "error"
                ? "alert"
                : "status"
            }
          >
            {message}
          </p>
        )}

        {/* LATEST SALE INVOICE */}

        {latestSale && (
          <div className="latest-sale">

            <h3>Sale Created Successfully!</h3>

            <p>
              Bill Amount: ₹
              {Number(
                latestSale.totalAmount
              ).toFixed(2)}
            </p>

            {/* INVOICE VIEWING REMAINS AVAILABLE */}

            <button
              type="button"
              onClick={() =>
                setSelectedInvoice(latestSale)
              }
            >
              View Latest Bill
            </button>

          </div>
        )}

      </div>

      {/* SALES HISTORY */}

      <div className="sales-section">

        <h2>Sales History</h2>

        {sales.length === 0 ? (
          <p>No sales recorded yet.</p>
        ) : (
          <div className="sales-table-wrapper">

            <table className="sales-table">

              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Products</th>
                  <th>Total Amount</th>
                  <th>Payment</th>
                  <th>Date</th>
                  <th>Invoice</th>
                </tr>
              </thead>

              <tbody>
                {sales.map((sale) => (
                  <tr key={sale._id}>

                    <td>
                      {sale.customerName}
                    </td>

                    <td>
                      {sale.items.map((item, index) => (
                        <div key={item._id || index}>
                          {item.name} × {item.quantity}
                        </div>
                      ))}
                    </td>

                    <td>₹{sale.totalAmount}</td>

                    <td>{sale.paymentMethod}</td>

                    <td>
                      {new Date(
                        sale.createdAt
                      ).toLocaleDateString("en-IN")}
                    </td>

                    <td>

                      {/* ALWAYS ALLOW INVOICE VIEWING */}

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedInvoice(sale)
                        }
                      >
                        View Bill
                      </button>

                    </td>

                  </tr>
                ))}
              </tbody>

            </table>

          </div>
        )}

      </div>

      {/* INVOICE MODAL */}

      {selectedInvoice && (
        <SaleInvoice
          sale={selectedInvoice}
          businessProfile={businessProfile}
          onClose={() => setSelectedInvoice(null)}
        />
      )}

    </div>
  );
}

export default Sales;
