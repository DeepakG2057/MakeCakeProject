
import { useEffect, useState, useRef } from "react";
import {
  UploadCloud,
  ImagePlus,
  Building2,
  X,
  LoaderCircle,
  Save,
  LockKeyhole,
} from "lucide-react";

import API from "../services/api";
import { useSubscription } from "../context/SubscriptionContext";
import SubscriptionNotice from "../components/SubscriptionNotice";
import "../styles/Settings.css";

function Settings() {
  // SUBSCRIPTION CONTEXT
  const {
    canWrite,
    refreshSubscription,
  } = useSubscription();

  const [profile, setProfile] = useState({
    businessName: "",
    ownerName: "",
    businessPhone: "",
    businessAddress: "",
    businessEmail: "",
    businessLogo: "",
    businessLogoPublicId: "",
    businessTagline: "",
  });

  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [removeLogo, setRemoveLogo] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const fileInputRef = useRef(null);
  const savingRef = useRef(false);

  const busy = saving || uploading;

  const writeDisabled =
    busy || !canWrite || loadFailed || loading;

  // HANDLE SUBSCRIPTION ERRORS
  const handleSubscriptionError = async (err) => {
    const code = err.response?.data?.code;

    if (
      code === "SUBSCRIPTION_EXPIRED" ||
      code === "SUBSCRIPTION_REQUIRED"
    ) {
      await refreshSubscription();
    }
  };

  // FETCH BUSINESS PROFILE
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await API.get(
          "/auth/business-profile"
        );

        setProfile((prev) => ({
          ...prev,
          ...response.data.businessProfile,
        }));
      } catch (err) {
        setLoadFailed(true);

        setError(
          err.response?.data?.message ||
            "Failed to load business profile."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  // RESET DRAG STATE IF WRITING IS DISABLED
  useEffect(() => {
    if (writeDisabled) {
      setDragging(false);
    }
  }, [writeDisabled]);

  // GENERATE LOGO PREVIEW
  useEffect(() => {
    if (!selectedFile) {
      setPreview("");
      return;
    }

    const objectUrl =
      URL.createObjectURL(selectedFile);

    setPreview(objectUrl);

    return () =>
      URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  // DISPLAY SELECTED OR SAVED LOGO
  const displayedLogo = removeLogo
    ? ""
    : preview || profile.businessLogo || "";

  useEffect(() => {
    setImageFailed(false);
  }, [displayedLogo]);

  // HANDLE BUSINESS DETAILS
  const handleChange = (e) => {
    if (writeDisabled) return;

    const { name, value } = e.target;

    setProfile((prev) => ({
      ...prev,
      [name]: value,
    }));

    setMessage("");
  };

  // VALIDATE SELECTED FILE
  const handleFile = (file) => {
    if (!file || writeDisabled) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError(
        "Only JPG, PNG and WebP images are allowed."
      );

      return;
    }

    if (!file.size) { setError("The selected file is empty."); return; }

    if (file.size > 5 * 1024 * 1024) {
      setError(
        "Logo size must not exceed 5 MB."
      );

      return;
    }

    setSelectedFile(file);
    setRemoveLogo(false);
    setImageFailed(false);
    setMessage("");
    setError("");
  };

  // HANDLE FILE INPUT
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];

    handleFile(file);

    e.target.value = "";
  };

  // OPEN FILE PICKER
  const handleChooseLogo = () => {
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

  // REMOVE BUSINESS LOGO
  const handleRemoveLogo = () => {
    if (writeDisabled) return;

    setSelectedFile(null);
    setPreview("");
    setRemoveLogo(true);
    setImageFailed(false);
    setMessage("");
    setError("");

    setProfile((prev) => ({
      ...prev,
      businessLogo: "",
      businessLogoPublicId: "",
    }));

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // UPLOAD BUSINESS LOGO
  const uploadBusinessLogo = async (file) => {
    const formData = new FormData();

    formData.append("image", file);
    formData.append("type", "logo");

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

      const uploadedImage =
        response.data.image;

      if (
        !uploadedImage?.url ||
        !uploadedImage?.publicId
      ) {
        throw new Error(
          "Invalid image upload response."
        );
      }

      return uploadedImage;
    } finally {
      setUploading(false);
    }
  };

  // SAVE BUSINESS PROFILE
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (writeDisabled) return;

    if (!profile.businessName.trim()) {
      setError("Business name is required.");
      return;
    }

    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setMessage("");
    setError("");

    try {
      let businessLogoPublicId =
        profile.businessLogoPublicId || "";

      let businessLogo =
        profile.businessLogo || "";

      // UPLOAD NEW LOGO
      if (selectedFile) {
        const uploadedLogo =
          await uploadBusinessLogo(selectedFile);

        businessLogoPublicId =
          uploadedLogo.publicId;

        businessLogo = uploadedLogo.url;

        // PRESERVE UPLOADED IMAGE FOR RETRY
        setProfile((prev) => ({
          ...prev,
          businessLogo,
          businessLogoPublicId,
        }));

        setSelectedFile(null);
        setPreview("");
        setRemoveLogo(false);
      }

      const shouldRemoveLogo =
        removeLogo && !businessLogoPublicId;

      // PREPARE PROFILE DATA
      const profileData = {
        businessName: profile.businessName,
        ownerName: profile.ownerName,
        businessPhone: profile.businessPhone,
        businessAddress: profile.businessAddress,
        businessEmail: profile.businessEmail,
        businessTagline: profile.businessTagline,
        businessLogoPublicId,
        removeLogo: shouldRemoveLogo,
      };

      // SAVE TO DATABASE
      const response = await API.put(
        "/auth/business-profile",
        profileData
      );

      const savedProfile =
        response.data.businessProfile;

      if (!savedProfile) {
        throw new Error(
          "Business profile response is missing."
        );
      }

      // VERIFY BACKEND SAVED UPLOADED LOGO
      if (
        businessLogoPublicId &&
        !shouldRemoveLogo &&
        (
          !savedProfile.businessLogo ||
          savedProfile.businessLogoPublicId !==
            businessLogoPublicId
        )
      ) {
        throw new Error(
          "Logo uploaded but was not saved by the backend."
        );
      }

      // UPDATE SAVED PROFILE
      setProfile((prev) => ({
        ...prev,
        ...savedProfile,
      }));

      setSelectedFile(null);
      setPreview("");
      setRemoveLogo(false);
      setImageFailed(false);

      setMessage(
        "Business profile saved successfully!"
      );
    } catch (err) {
      await handleSubscriptionError(err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Failed to save business profile."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // LOADING STATE
  if (loading) {
    return (
      <div className="settings-page">
        <div className="settings-loading">

          <LoaderCircle
            size={22}
            className="settings-spinner"
          />

          Loading business profile...

        </div>
      </div>
    );
  }

  // FETCH ERROR
  if (loadFailed) {
    return (
      <div className="settings-page">

        <div
          className="settings-error"
          role="alert"
        >
          {error}
        </div>

        <button
          type="button"
          className="settings-save-button"
          onClick={() =>
            window.location.reload()
          }
        >
          Retry
        </button>

      </div>
    );
  }

  return (
    <div className="settings-page">

      {/* PAGE HEADER */}

      <div className="settings-header">

        <h1>Business Settings</h1>

        <p>
          Manage your business information and
          invoice details.
        </p>

      </div>

      {/* SUBSCRIPTION NOTICE */}

      <SubscriptionNotice feature="your business profile" />

      <form
        className="settings-form"
        onSubmit={handleSubmit}
      >

        {/* BUSINESS BRANDING */}

        <div
          className={`settings-section settings-branding ${
            !canWrite
              ? "settings-section-readonly"
              : ""
          }`}
        >

          <div className="settings-section-heading">

            <h2>Business Branding</h2>

            {!canWrite && (
              <span className="settings-locked-label">
                <LockKeyhole size={14} />
                Editing Disabled
              </span>
            )}

          </div>

          <p className="settings-section-description">
            Personalize your business identity
            and customer invoices.
          </p>

          <div className="settings-logo-layout">

            {/* BUSINESS IDENTITY */}

            <div className="settings-logo-display">

              <div className="settings-logo-avatar">

                {displayedLogo && !imageFailed ? (
                  <img
                    key={displayedLogo}
                    src={displayedLogo}
                    alt="Business logo"
                    onError={() =>
                      setImageFailed(true)
                    }
                  />
                ) : (
                  <Building2
                    size={48}
                    strokeWidth={1.5}
                  />
                )}

              </div>

              <h3>
                {profile.businessName ||
                  "Your Business"}
              </h3>

              <p>
                {profile.businessTagline ||
                  "Your business identity"}
              </p>

            </div>

            {/* LOGO UPLOAD */}

            <div className="settings-logo-upload">

              <div className="settings-logo-heading">

                <h3>Business Logo</h3>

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

              {displayedLogo ? (

                /* SELECTED OR SAVED LOGO */

                <div className="settings-logo-preview">

                  <div className="settings-logo-preview-image">

                    {!imageFailed ? (
                      <img
                        key={displayedLogo}
                        src={displayedLogo}
                        alt="Business logo preview"
                        onError={() =>
                          setImageFailed(true)
                        }
                      />
                    ) : (
                      <Building2
                        size={48}
                        strokeWidth={1.5}
                      />
                    )}

                    <button
                      type="button"
                      className="settings-remove-logo"
                      onClick={handleRemoveLogo}
                      disabled={writeDisabled}
                      aria-label="Remove business logo"
                    >
                      <X size={17} />
                    </button>

                  </div>

                  <div className="settings-logo-preview-info">

                    <div>

                      <strong>
                        {selectedFile
                          ? selectedFile.name
                          : "Business Logo"}
                      </strong>

                      <p>
                        {selectedFile
                          ? `${(
                              selectedFile.size / 1024
                            ).toFixed(1)} KB`
                          : "Current logo"}
                      </p>

                    </div>

                    <button
                      type="button"
                      className="settings-replace-logo"
                      onClick={handleChooseLogo}
                      disabled={writeDisabled}
                    >
                      {!canWrite ? (
                        <LockKeyhole size={16} />
                      ) : (
                        <ImagePlus size={16} />
                      )}

                      Replace
                    </button>

                  </div>

                </div>

              ) : (

                /* NO LOGO - UPLOAD AREA */

                <div
                  className={`settings-logo-dropzone ${
                    dragging ? "dragging" : ""
                  } ${
                    writeDisabled
                      ? "settings-dropzone-disabled"
                      : ""
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();

                    if (!writeDisabled) {
                      setDragging(true);
                    }
                  }}
                  onDragLeave={() =>
                    setDragging(false)
                  }
                  onDrop={handleDrop}
                >

                  <div className="settings-upload-icon">

                    {canWrite ? (
                      <UploadCloud size={28} />
                    ) : (
                      <LockKeyhole size={28} />
                    )}

                  </div>

                  <h4>
                    {canWrite
                      ? "Upload your business logo"
                      : "Logo upload disabled"}
                  </h4>

                  <p>
                    {canWrite
                      ? "Drag and drop your logo here"
                      : "Active subscription required"}
                  </p>

                  <button
                    type="button"
                    className="settings-choose-logo"
                    onClick={handleChooseLogo}
                    disabled={writeDisabled}
                  >
                    <ImagePlus size={17} />

                    Choose Logo
                  </button>

                  <span className="settings-upload-hint">
                    JPG, PNG or WebP · Maximum 5 MB
                  </span>

                </div>

              )}

              <p className="settings-logo-note">
                {canWrite
                  ? "Your logo will appear on customer invoices. Changes are applied when you save your profile."
                  : "Your saved logo remains available on customer invoices. An active subscription is required to make changes."}
              </p>

            </div>

          </div>

        </div>

        {/* BUSINESS INFORMATION */}

        <div
          className={`settings-section ${
            !canWrite
              ? "settings-section-readonly"
              : ""
          }`}
        >

          <div className="settings-section-heading">

            <h2>Business Information</h2>

            {!canWrite && (
              <span className="settings-locked-label">
                <LockKeyhole size={14} />
                Editing Disabled
              </span>
            )}

          </div>

          <p className="settings-section-description">
            These details will appear on your
            customer invoices.
          </p>

          <div className="settings-grid">

            <div className="settings-field">

              <label htmlFor="businessName">
                Business Name *
              </label>

              <input
                id="businessName"
                type="text"
                name="businessName"
                value={profile.businessName}
                onChange={handleChange}
                placeholder="Enter your business name"
                disabled={writeDisabled}
                required
              />

            </div>

            <div className="settings-field">

              <label htmlFor="ownerName">
                Owner Name
              </label>

              <input
                id="ownerName"
                type="text"
                name="ownerName"
                value={profile.ownerName}
                onChange={handleChange}
                placeholder="Business owner name"
                disabled={writeDisabled}
              />

            </div>

            <div className="settings-field">

              <label htmlFor="businessPhone">
                Business Phone
              </label>

              <input
                id="businessPhone"
                type="tel"
                name="businessPhone"
                value={profile.businessPhone}
                onChange={handleChange}
                placeholder="Business contact number"
                disabled={writeDisabled}
              />

            </div>

            <div className="settings-field">

              <label htmlFor="businessEmail">
                Business Email
              </label>

              <input
                id="businessEmail"
                type="email"
                name="businessEmail"
                value={profile.businessEmail}
                onChange={handleChange}
                placeholder="business@example.com"
                disabled={writeDisabled}
              />

            </div>

            <div className="settings-field full-width">

              <label htmlFor="businessAddress">
                Business Address
              </label>

              <textarea
                id="businessAddress"
                name="businessAddress"
                value={profile.businessAddress}
                onChange={handleChange}
                placeholder="Enter your complete business address"
                rows="3"
                disabled={writeDisabled}
              />

            </div>

            <div className="settings-field full-width">

              <label htmlFor="businessTagline">
                Business Tagline
              </label>

              <input
                id="businessTagline"
                type="text"
                name="businessTagline"
                value={profile.businessTagline}
                onChange={handleChange}
                placeholder="Enter your business tagline"
                disabled={writeDisabled}
              />

            </div>

          </div>

        </div>

        {/* SUCCESS MESSAGE */}

        {message && (
          <div
            className="settings-success"
            role="status"
          >
            {message}
          </div>
        )}

        {/* ERROR MESSAGE */}

        {error && (
          <div
            className="settings-error"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* SAVE BUTTON */}

        <button
          type="submit"
          className="settings-save-button"
          disabled={writeDisabled}
        >

          {busy ? (
            <LoaderCircle
              size={18}
              className="settings-spinner"
            />
          ) : !canWrite ? (
            <LockKeyhole size={18} />
          ) : (
            <Save size={18} />
          )}

          {uploading
            ? "Uploading Logo..."
            : saving
            ? "Saving Profile..."
            : !canWrite
            ? "Subscription Required"
            : "Save Business Profile"}

        </button>

      </form>

    </div>
  );
}

export default Settings;
