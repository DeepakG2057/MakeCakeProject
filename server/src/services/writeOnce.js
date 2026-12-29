import mongoose from "mongoose";
import { createHash } from "node:crypto";

const Receipt = mongoose.model("WriteReceipt", new mongoose.Schema({
  _id: String, digest: { type: String, required: true },
  resultId: mongoose.Schema.Types.ObjectId,
}, { timestamps: true }));

class WriteError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requestKey(req, kind) {
  const key = req.body?.requestId;
  if (typeof key !== "string" || !/^[a-f0-9]{32}$/.test(key))
    throw new WriteError(400, "Please refresh BizUp and submit again.");
  return req.userId + ":" + kind + ":" + key;
}

// Only use this inside the same transaction as the stock/sale writes.
async function writeOnce(req, kind, session, work) {
  const id = requestKey(req, kind);
  const digest = createHash("sha256").update(JSON.stringify(req.body)).digest("hex");
  function replay(receipt) {
    if (receipt.digest !== digest || !receipt.resultId)
      throw new WriteError(409, "This request was already used for a different operation.");
    return { id: receipt.resultId, replay: true };
  }
  try {
    return await session.withTransaction(async () => {
      const prior = await Receipt.findById(id).session(session).lean();
      if (prior) return replay(prior);
      await Receipt.create([{ _id: id, digest }], { session });
      const doc = await work();
      await Receipt.updateOne({ _id: id }, { $set: { resultId: doc._id } }, { session });
      return { id: doc._id, replay: false, doc };
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const winner = await Receipt.findById(id).lean();
    if (!winner) throw error;
    return replay(winner);
  }
}


export { writeOnce, WriteError };
