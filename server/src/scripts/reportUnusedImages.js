// Optional read-only review. Run from server with an explicit database name.
import "dotenv/config";
import mongoose from "mongoose";
import cloudinary from "../config/cloudinary.js";
import Product from "../models/Product.js";
import User from "../models/User.js";

async function report() {
  const expected = process.argv[2];
  const live = process.env.RAZORPAY_MODE === "live";
  if (!expected || live !== (expected === "bizup_production") ||
      !["live","test"].includes(process.env.RAZORPAY_MODE ?? "test")) throw Error();
  const uri = live ? process.env.MONGO_LIVE_URI : process.env.MONGO_URI;
  const client = new mongoose.mongo.MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    const db = client.db();
    if (db.databaseName !== expected) throw Error();
    await client.connect();
    const cutoff = Date.now() - 48 * 3600000;
    let cursor, reviewed = 0, candidates = 0;
    do {
      const page = await cloudinary.api.resources({
        type: "upload", resource_type: "image", prefix: "bizup/",
        max_results: 100, ...(cursor ? { next_cursor: cursor } : {}),
      });
      for (const asset of page.resources) {
        const id = asset.public_id;
        if (!/^bizup[/][a-f0-9]{24}[/](products|logos)[/][a-f0-9-]{36}$/.test(id)
            || !(Date.parse(asset.created_at) < cutoff)) continue;
        const owner = new mongoose.Types.ObjectId(id.split("/")[1]);
        const users = db.collection(User.collection.name);
        const opts = { projection: { _id: 1 } };
        if (!await users.findOne({ _id: owner }, opts)) continue;
        reviewed++;
        if (await users.findOne({ businessLogoPublicId: id }, opts) ||
            await db.collection(Product.collection.name).findOne({ imagePublicId: id }, opts)) continue;
        candidates++;
        console.log("Review only", id, asset.created_at, asset.bytes);
      }
      cursor = page.next_cursor;
    } while (cursor);
    console.log({ reviewed, candidates });
    console.log("No deletions. Check other databases and pending saves before acting.");
  } finally {
    await client.close();
  }
}
report().catch(err => {
  console.error("Review failed. Verify database name, mode and provider configuration.", err.name);
  process.exitCode = 1;
});
