import useSubmission from "../services/useSubmission";

import { useEffect, useState, useRef } from "react";
import {
  UploadCloud,
  ImagePlus,
  X,
  LoaderCircle,
  Package,
  LockKeyhole,
} from "lucide-react";

import API from "../services/api";
import { useSubscription } from "../context/SubscriptionContext";
import SubscriptionNotice from "../components/SubscriptionNotice";
import "../styles/Products.css";

const initialForm = {
  name: "",
  description: "",
  category: "",
  costPrice: "",
  price: "",
  stock: "",
  lowStockThreshold: "5",
  image: "",
  imagePublicId: "",
};

// DEFAULT PRODUCT ICON
function ProductPlaceholder() {
  return (
    <div
      className="product-image product-image-placeholder"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Package
        size={58}
        color="#34d399"
        strokeWidth={1.5}
        style={{
          display: "block",
          flexShrink: 0,
          opacity: 1,
        }}
      />
    </div>
  );
}

// PRODUCT IMAGE WITH FALLBACK
function ProductImage({ src, name }) {
  const [failed, setFailed] = useState(false);

  if (
    typeof src !== "string" ||
    !src.trim() ||
    failed
  ) {
    return <ProductPlaceholder />;
  }

  return (
    <img
      src={src}
      alt={name}
      className="product-image"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function Products() {
  const submission = useSubmission();

  // SUBSCRIPTION CONTEXT
  const {
    canWrite,
    refreshSubscription,
  } = useSubscription();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(initialForm);

  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const [dragging, setDragging] = useState(false);

  const fileInputRef = useRef(null);

  const busy = saving || uploading;
  const writeDisabled = busy || !canWrite;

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

  // RESET DRAG STATE WHEN WRITING IS DISABLED
  useEffect(() => {
    if (writeDisabled) {
      setDragging(false);
    }
  }, [writeDisabled]);

  // GENERATE LOCAL IMAGE PREVIEW
  useEffect(() => {
    if (!selectedFile) {
      setPreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreview(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  // RESET FORM
  const resetForm = () => {
    submission.clear();
    setForm({ ...initialForm });
    setEditingId(null);
    setSelectedFile(null);
    setPreview("");
    setRemoveImage(false);
    setDragging(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // FETCH PRODUCTS
  const fetchProducts = async () => {
    try {
      const response = await API.get("/products");

      setProducts(response.data.products || []);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Could not fetch products"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // HANDLE FORM INPUT
  const handleChange = (e) => {
    if (writeDisabled) return;

    setForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  };

  // VALIDATE IMAGE
  const handleFile = (file) => {
    if (!file || writeDisabled) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessage(
        "Only JPG, PNG and WebP images are allowed."
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image size must not exceed 5 MB.");
      return;
    }

    setSelectedFile(file);
    setRemoveImage(false);
    setMessage("");
  };

  // FILE INPUT
  const handleFileChange = (e) => {
    handleFile(e.target.files?.[0]);
    e.target.value = "";
  };

  // OPEN FILE PICKER
  const handleChooseImage = () => {
    if (writeDisabled) return;

    fileInputRef.current?.click();
  };

  // DRAG AND DROP
  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);

    if (writeDisabled) return;

    handleFile(e.dataTransfer.files?.[0]);
  };

  // REMOVE IMAGE
  const handleRemoveImage = () => {
    if (writeDisabled) return;

    setSelectedFile(null);
    setPreview("");
    setRemoveImage(true);

    setForm((previous) => ({
      ...previous,
      image: "",
      imagePublicId: "",
    }));

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // UPLOAD IMAGE TO CLOUDINARY
  const uploadProductImage = async (file) => {
    const formData = new FormData();

    formData.append("image", file);
    formData.append("type", "product");

    setUploading(true);

    try {
      const response = await API.post(
        "/uploads/image",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const image = response.data.image;

      if (!image?.publicId || !image?.url) {
        throw new Error("Invalid image upload response.");
      }

      return image;
    } finally {
      setUploading(false);
    }
  };

  // CURRENCY FORMAT
  const formatCurrency = (amount) =>
    `₹${Number(amount).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  // PROFIT CALCULATIONS
  const costPrice = Number(form.costPrice) || 0;
  const sellingPrice = Number(form.price) || 0;

  const unitProfit = sellingPrice - costPrice;

  const profitMargin =
    sellingPrice > 0
      ? (unitProfit / sellingPrice) * 100
      : 0;

  // EDIT PRODUCT
  const handleEdit = (product) => {
    if (writeDisabled) return;

    resetForm();
    setEditingId(product._id);

    setForm({
      name: product.name,
      description: product.description || "",
      category: product.category,
      costPrice: product.costPrice ?? 0,
      price: product.price,
      stock: product.stock,
      lowStockThreshold: product.lowStockThreshold ?? 5,
      image: product.image || "",
      imagePublicId: product.imagePublicId || "",
    });

    setMessage("Editing product: " + product.name);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // CREATE OR UPDATE PRODUCT
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (writeDisabled) return;

    if (!form.name.trim() || !form.category.trim() ||
        (!editingId && !Number.isSafeInteger(Number(form.stock))) ||
        !Number.isSafeInteger(Number(form.lowStockThreshold)) ||
        [form.costPrice,form.price].some(value => {
          const n = Number(value), cents = Math.round(n*100);
          return n < 0 || !Number.isSafeInteger(cents) || cents/100 !== n;
        })) {
      setMessage("Check name, category, whole quantities and prices (up to two decimal places).");
      return;
    }
    if (!submission.start()) return;
    setSaving(true);
    setMessage("");


    try {
      let imagePublicId = form.imagePublicId;

      // Upload only when saving product
      if (selectedFile) {
        const uploadedImage =
          await uploadProductImage(selectedFile);

        imagePublicId = uploadedImage.publicId;

        setForm((previous) => ({
          ...previous,
          image: uploadedImage.url,
          imagePublicId: uploadedImage.publicId,
        }));

        setSelectedFile(null);
        setRemoveImage(false);
      }

      const productData = {
        name: form.name,
        description: form.description,
        category: form.category,
        costPrice: Number(form.costPrice),
        price: Number(form.price),
        ...(!editingId ? { stock: Number(form.stock) } : {}),
        lowStockThreshold: Number(form.lowStockThreshold),
        imagePublicId,
        removeImage: removeImage && !imagePublicId,
      };

      if (editingId) {
        await API.put(
          `/products/${editingId}`,
          productData
        );

        setMessage("Product updated successfully!");
      } else {
        await API.post("/products", submission.payload("product", productData));
        submission.clear();

        setMessage("Product added successfully!");
      }

      resetForm();
      await fetchProducts();
    } catch (error) {
      await handleSubscriptionError(error);

      setMessage(
        error.response?.data?.message ||
          (editingId
            ? "Could not update product"
            : "Could not add product")
      );
    } finally {
      submission.end();
      setSaving(false);
    }
  };

  // DELETE PRODUCT
  const handleDelete = async (id) => {
    if (writeDisabled) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this product?"
    );

    if (!confirmed || !submission.start()) return;

    setSaving(true);

    try {
      await API.delete(`/products/${id}`);

      if (editingId === id) {
        resetForm();
      }

      setMessage("Product deleted successfully!");

      await fetchProducts();
    } catch (error) {
      await handleSubscriptionError(error);

      setMessage(
        error.response?.data?.message ||
          "Could not delete product"
      );
    } finally {
      submission.end();
      setSaving(false);
    }
  };

  const displayedImage =
    preview || (!removeImage ? form.image : "");

  return (
    <div className="products-page">

      {/* PAGE HEADER */}

      <div className="products-header">
        <h1>My Products</h1>
        <p>Manage your products and inventory.</p>
      </div>

      {/* SUBSCRIPTION NOTICE */}

      <SubscriptionNotice feature="your products" />

      {/* PRODUCT FORM */}

      <div
        className={`product-form-card ${
          !canWrite ? "product-form-readonly" : ""
        }`}
      >
        <div className="product-form-heading">
          <h2>
            {editingId
              ? "Edit Product"
              : "Add New Product"}
          </h2>

          {!canWrite && (
            <span className="product-locked-label">
              <LockKeyhole size={14} />
              Editing Disabled
            </span>
          )}
        </div>

        <form
          className="product-form"
          onSubmit={handleSubmit}
        >
          <input
            name="name" maxLength={150}
            placeholder="Product Name"
            value={form.name}
            onChange={handleChange}
            disabled={writeDisabled}
            required
          />

          <input
            name="category" maxLength={100}
            placeholder="Product Category"
            value={form.category}
            onChange={handleChange}
            disabled={writeDisabled}
            required
          />

          <textarea
            className="form-full-width"
            name="description" maxLength={2000}
            placeholder="Product Description"
            value={form.description}
            onChange={handleChange}
            disabled={writeDisabled}
          />

          <input
            type="number"
            name="costPrice"
            placeholder="Cost Price (₹)"
            min="0"
            step="0.01"
            value={form.costPrice}
            onChange={handleChange}
            disabled={writeDisabled}
            required
          />

          <input
            type="number"
            name="price"
            placeholder="Selling Price (₹)"
            min="0"
            step="0.01"
            value={form.price}
            onChange={handleChange}
            disabled={writeDisabled}
            required
          />

          <input
            type="number"
            name="stock"
            aria-label={editingId ? "Stock when editing began" : "Opening stock"}
            readOnly={!!editingId}
            placeholder="Stock Quantity"
            min="0"
            step="1"
            value={form.stock}
            onChange={handleChange}
            disabled={writeDisabled}
            required
          />


          <input
            type="number"
            name="lowStockThreshold"
            aria-label="Low stock alert threshold"
            placeholder="Low stock threshold"
            min="0" step="1" required
            value={form.lowStockThreshold}
            onChange={handleChange}
            disabled={writeDisabled}
          />
          <small className="form-full-width" style={{color:"var(--text-secondary)"}}>
            {editingId ? "Stock shown is a snapshot. Change quantities in Inventory. " : "Set opening stock above. "}
            Low stock alert at {form.lowStockThreshold || "0"} units or fewer.
          </small>

          {/* IMAGE UPLOAD SECTION */}

          <div className="form-full-width product-upload-section">
            <div className="product-upload-heading">
              <h3>Product Image</h3>
              <span>Optional</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={writeDisabled}
              hidden
            />

            {displayedImage ? (
              <div className="product-upload-preview">
                <img
                  src={displayedImage}
                  alt="Product preview"
                />

                <button
                  type="button"
                  className="product-remove-image"
                  onClick={handleRemoveImage}
                  disabled={writeDisabled}
                  aria-label="Remove image"
                >
                  <X size={18} />
                </button>

                <div className="product-preview-info">
                  <div>
                    <strong>
                      {selectedFile
                        ? selectedFile.name
                        : "Product Image"}
                    </strong>

                    <p>
                      {selectedFile
                        ? `${(
                            selectedFile.size / 1024
                          ).toFixed(1)} KB`
                        : "Existing image"}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="product-replace-image"
                    onClick={handleChooseImage}
                    disabled={writeDisabled}
                  >
                    <ImagePlus size={17} />
                    Replace
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`product-dropzone ${
                  dragging ? "dragging" : ""
                } ${
                  writeDisabled
                    ? "product-dropzone-disabled"
                    : ""
                }`}
                onDragOver={(e) => {
                  e.preventDefault();

                  if (!writeDisabled) {
                    setDragging(true);
                  }
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
              >
                <div className="product-upload-icon">
                  {canWrite ? (
                    <UploadCloud size={30} />
                  ) : (
                    <LockKeyhole size={28} />
                  )}
                </div>

                <h4>
                  {canWrite
                    ? "Upload product image"
                    : "Image upload disabled"}
                </h4>

                <p>
                  {canWrite
                    ? "Drag and drop your image here"
                    : "Active subscription required"}
                </p>

                <button
                  type="button"
                  className="product-choose-image"
                  onClick={handleChooseImage}
                  disabled={writeDisabled}
                >
                  <ImagePlus size={17} />
                  Choose Image
                </button>

                <span className="product-upload-hint">
                  JPG, PNG or WebP · Maximum 5 MB
                </span>
              </div>
            )}
          </div>

          {/* PROFIT PREVIEW */}

          <div className="form-full-width product-profit-preview">
            <h3>Profit Preview</h3>

            <div className="profit-preview-grid">
              <div>
                <span>Profit per Unit</span>

                <strong>
                  {formatCurrency(unitProfit)}
                </strong>
              </div>

              <div>
                <span>Profit Margin</span>

                <strong>
                  {profitMargin.toFixed(2)}%
                </strong>
              </div>
            </div>

            <p>
              Selling Price - Cost Price = Profit per Unit
            </p>
          </div>

          {/* FORM BUTTONS */}

          <div className="form-full-width">
            <button
              type="submit"
              className="product-primary-btn"
              disabled={writeDisabled}
            >
              {busy ? (
                <LoaderCircle
                  size={18}
                  className="product-upload-spinner"
                />
              ) : !canWrite ? (
                <LockKeyhole size={17} />
              ) : null}

              {uploading
                ? "Uploading Image..."
                : saving
                ? "Saving..."
                : !canWrite
                ? "Subscription Required"
                : editingId
                ? "Update Product"
                : "Add Product"}
            </button>

            {editingId && (
              <button
                type="button"
                className="product-cancel-btn"
                onClick={resetForm}
                disabled={busy}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        {message && (
          <p
            className="product-message"
            role="status"
          >
            {message}
          </p>
        )}
      </div>

      {/* PRODUCT LIST */}

      <h2 className="products-list-title">
        My Products ({products.length})
      </h2>

      {loading ? (
        <p className="product-message">
          Loading products...
        </p>
      ) : products.length === 0 ? (
        <p className="product-message">
          {canWrite
            ? "No products added yet. Add your first product!"
            : "No products available."}
        </p>
      ) : (
        <div className="product-grid">
          {products.map((product) => {
            const productCost = Number(
              product.costPrice || 0
            );

            const productPrice = Number(
              product.price || 0
            );

            const productProfit =
              productPrice - productCost;

            const productMargin =
              productPrice > 0
                ? (productProfit / productPrice) * 100
                : 0;

            const isLowStock =
              Number(product.stock) <=
              (product.lowStockThreshold ?? 5);

            return (
              <div
                className="product-card"
                key={product._id}
              >
                {/* IMAGE OR DEFAULT PACKAGE ICON */}

                <ProductImage
                  key={product.image || "placeholder"}
                  src={product.image}
                  name={product.name}
                />

                <div className="product-card-content">
                  <h3>{product.name}</h3>

                  <p>{product.description}</p>

                  <p>
                    Category: {product.category}
                  </p>

                  <p>
                    Cost Price:{" "}
                    {formatCurrency(productCost)}
                  </p>

                  <p className="product-price">
                    Selling Price:{" "}
                    {formatCurrency(productPrice)}
                  </p>

                  <p>
                    Profit per Unit:{" "}
                    {formatCurrency(productProfit)}
                  </p>

                  <p>
                    Profit Margin:{" "}
                    {productMargin.toFixed(2)}%
                  </p>

                  <p
                    className={
                      isLowStock
                        ? "stock-low"
                        : "stock-good"
                    }
                  >
                    Stock: {product.stock}

                    {isLowStock
                      ? " Low Stock"
                      : " ✓"}
                  </p>

                  <div className="product-actions">
                    <button
                      type="button"
                      className="product-edit-btn"
                      onClick={() =>
                        handleEdit(product)
                      }
                      disabled={writeDisabled}
                      title={
                        !canWrite
                          ? "Active subscription required"
                          : "Edit product"
                      }
                    >
                      {!canWrite && (
                        <LockKeyhole size={13} />
                      )}
                      Edit
                    </button>

                    <button
                      type="button"
                      className="product-delete-btn"
                      onClick={() =>
                        handleDelete(product._id)
                      }
                      disabled={writeDisabled}
                      title={
                        !canWrite
                          ? "Active subscription required"
                          : "Delete product"
                      }
                    >
                      {!canWrite && (
                        <LockKeyhole size={13} />
                      )}
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Products;
