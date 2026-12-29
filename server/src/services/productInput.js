
function productInput(req, res, next) {
  const data = req.body;
  const bad = message => res.status(400).json({ success: false, message });
  if (!data || typeof data !== "object" || Array.isArray(data)) return bad("Invalid product.");
  const create = req.method === "POST";
  if (!create && Object.hasOwn(data, "stock"))
    return bad("Update stock in Inventory. Refresh this page if needed.");
  for (const [key, max] of Object.entries({name:150, category:100, description:2000})) {
    const v = data[key];
    if (v === undefined && (!create || key === "description")) continue;
    if (typeof v !== "string" || v.trim().length > max || (key !== "description" && !v.trim()))
      return bad("Invalid product " + key + ".");
  }
  for (const key of ["stock", "lowStockThreshold"]) {
    const v = data[key];
    if (v !== undefined && (!Number.isSafeInteger(v) || v < 0))
      return bad("Use a non-negative whole number for " + key + ".");
  }
  for (const key of ["price","costPrice"]) {
    const v = data[key];
    if (v === undefined && (!create || key !== "price")) continue;
    if (typeof v !== "number") return bad("Price must be numeric.");
    const paise = Math.round(v * 100);
    if (typeof v !== "number" || v < 0 || !Number.isSafeInteger(paise) || paise / 100 !== v)
      return bad("Use a non-negative price with up to two decimal places.");
  }
  if (data.removeImage !== undefined && typeof data.removeImage !== "boolean")
    return bad("Invalid image selection.");
  const image = data.imagePublicId;
  if (image !== undefined && (typeof image !== "string" || image.length > 255 ||
      (image && (!image.startsWith("bizup/" + req.userId + "/products/") ||
      image.includes("..") || data.removeImage === true))))
    return bad("Invalid product image.");
  return next();
}


export default productInput;
