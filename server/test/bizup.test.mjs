// Run from server/ using node --test test/bizup.test.mjs.
// Only the replica set created below is used. No server.js or connectDB import.
import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";

const root = process.cwd();
const secret = () => randomBytes(32).toString("hex");
const password = secret();
const day = 86400000;
let temp, replica, server, base, User, Product, Subscription, Payment, activate;
let a, b, expired;

async function request(path, account, method = "GET", body) {
  const headers = {};
  if (account) headers.Authorization = "Bearer " + account.token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const result = await fetch(base + path, {
    method, headers, redirect: "error", signal: AbortSignal.timeout(15000),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await result.text();
  let data;
  try { data = JSON.parse(text); } catch { data = {}; }
  return { status: result.status, data };
}

function expectStatus(result, status) {
  assert.equal(result.status, status,
    "Expected HTTP " + status + ", got " + result.status +
    " (" + (result.data.code || result.data.message || "no JSON message") + ")");
}
function denied(result) {
  assert.ok([403, 404].includes(result.status), "Expected 403/404, got " + result.status);
  assert.equal(result.data.success, false);
  assert.equal(result.data.product, undefined);
}

async function fixture(label, hash, inactive = false) {
  const email = "bizup-" + label + "@example.com";
  const user = await User.create({
    name: "Test " + label, email, password: hash, tokenVersion: 0,
    businessName: "Shop " + label,
  });
  const now = Date.now();
  await Subscription.create({
    user: user._id, plan: "trial", status: "active",
    trialStart: new Date(now - (inactive ? 15 : 1) * day),
    trialEnd: new Date(now + (inactive ? -1 : 13) * day),
  });
  const product = await Product.create({
    user: user._id, name: "Item " + label, category: "Other",
    price: 100, costPrice: 50, stock: 10, lowStockThreshold: 5,
  });
  const login = await request("/auth/login", null, "POST", { email, password });
  expectStatus(login, 200);
  assert.ok(login.data.token, "Login must issue a token");
  return { id: user._id, token: login.data.token, product, label };
}

function payment(owner, suffix, status = "created") {
  return {
    user: owner.id, razorpayOrderId: "order_Test" + suffix,
    amount: 14900, currency: "INR", plan: "pro", durationDays: 30, status,
    ...(status === "created" ? {} : {
      razorpayPaymentId: "pay_Test" + suffix, paidAt: new Date(),
    }),
  };
}

before(async () => {
  // No connection string is accepted from the user or the project.
  replica = await MongoMemoryReplSet.create({
    replSet: { count: 1, ip: "127.0.0.1", storageEngine: "wiredTiger" },
  });
  const uri = replica.getUri();
  assert.ok(uri.startsWith("mongodb://127.0.0.1:"), "Expected a local disposable database");
  temp = await mkdtemp(join(tmpdir(), "bizup-tests-"));
  process.chdir(temp); // dotenv.config() now sees an empty working directory.
  Object.assign(process.env, {
    NODE_ENV: "test", MONGODB_URI: uri, MONGO_URI: uri, MONGO_URL: uri,
    CLIENT_URL: "http://127.0.0.1:5173", JWT_SECRET: secret(),
    RAZORPAY_KEY_ID: "rzp_test_BizUpLocal", RAZORPAY_KEY_SECRET: secret(),
    RAZORPAY_WEBHOOK_SECRET: secret(), REFUND_SYNC_ENABLED: "false",
    CLOUDINARY_CLOUD_NAME: "bizup-test", CLOUDINARY_API_KEY: "123456789",
    CLOUDINARY_API_SECRET: secret(), EMAIL_USER: "test@example.com",
    EMAIL_PASS: secret(), EMAIL_PASSWORD: secret(), DOTENV_CONFIG_QUIET: "true",
  });
  delete process.env.CLOUDINARY_URL;
  await mongoose.connect(uri, { dbName: "bizup_local_tests" });
  assert.equal(mongoose.connection.host, "127.0.0.1");
  assert.equal(mongoose.connection.name, "bizup_local_tests");
  const { default: app } = await import("../src/app.js");
  ({ default: User } = await import("../src/models/User.js"));
  ({ default: Product } = await import("../src/models/Product.js"));
  ({ default: Subscription } = await import("../src/models/Subscription.js"));
  ({ default: Payment } = await import("../src/models/Payment.js"));
  ({ activatePaidSubscription: activate } = await import("../src/services/paymentService.js"));
  // Make accidental provider calls fail locally during these tests.
  const { default: razorpay } = await import("../src/config/razorpay.js");
  const blocked = async () => { throw Error("Real Razorpay calls are disabled in tests"); };
  razorpay.orders.create = blocked;
  razorpay.orders.fetchPayments = blocked;
  razorpay.payments.fetch = blocked;
  await Promise.all([User.init(), Product.init(), Subscription.init(), Payment.init()]);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api";
  const hash = await bcrypt.hash(password, 10);
  a = await fixture("alpha", hash);
  b = await fixture("beta", hash);
  expired = await fixture("expired", hash, true);
  await Payment.create([
    payment(a, "Alpha", "paid"), payment(b, "Beta", "paid"),
    payment(a, "PendingA"), payment(b, "PendingB"),
    { ...payment(b, "RefundB", "refunded"), refundedAmount: 14900 },
  ]);
}, { timeout: 600000 });

after(async () => {
  try {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
  } finally {
    process.chdir(root);
    try { await mongoose.disconnect(); }
    finally {
      if (replica) await replica.stop();
      if (temp) await rmdir(temp);
    }
  }
});

for (const path of [
  "/auth/me", "/auth/business-profile", "/products", "/stock/history",
  "/sales", "/sales/customers", "/expenses", "/subscriptions/status",
  "/payments/history", "/payments/pending",
]) {
  test("Anonymous GET denied " + path, async () => {
    expectStatus(await request(path), 401);
  });
}

test("Both accounts see only their own products and profile", async () => {
  for (const account of [a,b]) {
    const products = await request("/products", account);
    expectStatus(products, 200);
    assert.deepEqual(products.data.products.map(p => p._id), [String(account.product._id)]);
    const profile = await request("/auth/business-profile", account);
    expectStatus(profile, 200);
    assert.equal(profile.data.businessProfile.businessName, "Shop " + account.label);
  }
});

test("Owner can read product, other account cannot", async () => {
  const path = "/products/" + b.product._id;
  expectStatus(await request(path,b), 200);
  denied(await request(path,a));
});

test("Account A cannot rename B's test product", async () => {
  const path = "/products/" + b.product._id;
  const body = { name: "Updated test item" };
  expectStatus(await request("/products/" + a.product._id,a,"PUT",body), 200);
  assert.equal((await Product.findById(a.product._id)).name, body.name);
  denied(await request(path,a,"PUT",body));
  assert.equal((await Product.findById(b.product._id)).name, b.product.name);
});

test("Account A cannot delete B's test product", async () => {
  denied(await request("/products/" + b.product._id,a,"DELETE"));
  assert.ok(await Product.exists({ _id:b.product._id, user:b.id }));
});

test("Expired trial still permits reading existing products", async () => {
  const result = await request("/products",expired);
  expectStatus(result,200);
  assert.equal(result.data.products[0]._id,String(expired.product._id));
  const status = await request("/subscriptions/status",expired);
  expectStatus(status,200);
  assert.equal(status.data.subscription.canWrite,false);
});

test("Expired trial cannot change its own product", async () => {
  const result = await request("/products/" + expired.product._id,expired,"PUT",{name:"Changed"});
  expectStatus(result,403);
  assert.equal(result.data.code,"SUBSCRIPTION_EXPIRED");
  assert.equal((await Product.findById(expired.product._id)).name,expired.product.name);
});

test("Payment history and totals exclude the other account", async () => {
  const history = await request("/payments/history",a);
  expectStatus(history,200);
  assert.deepEqual(history.data.payments.map(p=>p.razorpayPaymentId),["pay_TestAlpha"]);
  assert.equal(history.data.summary.totalPayments,1);
  assert.equal(history.data.summary.netAmount,14900);
  const other = await request("/payments/history",b);
  expectStatus(other,200);
  assert.equal(other.data.summary.totalAmount,29800);
  assert.equal(other.data.summary.totalRefundedAmount,14900);
  assert.equal(other.data.summary.netAmount,14900);
});

test("Pending orders and reconciliation enforce ownership", async () => {
  const pending = await request("/payments/pending",a);
  expectStatus(pending,200);
  assert.deepEqual(pending.data.orders.map(o=>o.razorpayOrderId),["order_TestPendingA"]);
  const result = await request("/payments/reconcile",a,"POST",{orderId:"order_TestPendingB"});
  expectStatus(result,404);
  assert.equal((await Payment.findOne({razorpayOrderId:"order_TestPendingB"})).status,"created");
});

test("Invalid pagination and empty sale rejected", async () => {
  expectStatus(await request("/payments/history?limit=51",a),400);
  expectStatus(await request("/sales",a,"POST",{items:[]}),400);
});

test("Duplicate local capture grants exactly one 30-day period", async () => {
  const record = await Payment.create(payment(a,"Replay"));
  const input = {
    paymentId:record._id,
    razorpayPayment:{
      id:"pay_TestReplay", order_id:record.razorpayOrderId, amount:14900,
      currency:"INR", captured:true, status:"captured", amount_refunded:0,
    },
  };
  const first = await activate(input);
  const second = await activate(input);
  assert.equal(first.alreadyVerified,false);
  assert.equal(second.alreadyVerified,true);
  const sub = await Subscription.findOne({user:a.id});
  assert.equal(sub.plan,"pro");
  assert.equal(+sub.currentPeriodEnd - +sub.currentPeriodStart,30*day);
  assert.equal(+sub.currentPeriodEnd,+first.subscriptionEnd);
  assert.equal(+second.subscriptionEnd,+first.subscriptionEnd);
  assert.equal((await Subscription.findOne({user:b.id})).plan,"trial");
});

test("Session version change invalidates the previous login", async () => {
  expectStatus(await request("/auth/me",b),200);
  await User.updateOne({_id:b.id},{$inc:{tokenVersion:1}});
  expectStatus(await request("/auth/me",b),401);
});


// AUTHENTICATION SECURITY TESTS

test("Auth field limits", async () => {
  expectStatus(
    await request(
      "/auth/register",
      null,
      "POST",
      {
        name: "a".repeat(101),
        email: "limits@example.com",
        password: "TestOnly123",
      }
    ),
    400
  );

  expectStatus(
    await request(
      "/auth/business-profile",
      a,
      "PUT",
      {
        businessName: "a".repeat(151),
      }
    ),
    400
  );
});

test("User queries and profile exclude credentials", async () => {
  const user = await User.findById(a.id).lean();

  assert.ok(user);

  assert.equal(user.password, undefined);

  const result = await request("/auth/me", a);

  expectStatus(result, 200);

  assert.ok(result.data.user.email);

  for (const key of [
    "password",
    "passwordResetToken",
    "passwordResetExpires",
    "tokenVersion",
  ]) {
    assert.equal(
      Object.hasOwn(result.data.user, key),
      false
    );
  }
});

// These tests use the existing disposable local replica set only.
const bizId = n => n.toString(16).padStart(32,"0");
async function bizFixture(n, stock = 8) {
  const data = {name:"Fixture "+n, category:"Local", price:12.35, costPrice:8,
    stock, lowStockThreshold:2, requestId:bizId(n)};
  const result = await request("/products",a,"POST",data);
  expectStatus(result,201);
  const product = result.data.product;
  assert.equal(product.lowStockThreshold,2);
  return product._id;
}

test("Opening stock is logged, stale product edits cannot replace stock",async () => {
  const id = await bizFixture(101);
  const history = await request("/stock/history",a);
  expectStatus(history,200);
  const entry = history.data.history.find(h=>h.product?._id===id);
  assert.equal(entry.previousStock,0);
  assert.equal(entry.newStock,8);
  expectStatus(await request("/products/"+id,a,"PUT",{stock:90}),400);
  expectStatus(await request("/products/"+id,a,"PUT",{price:true}),400);
  expectStatus(await request("/products/"+id,a,"PUT",{lowStockThreshold:0}),200);
  const p = await Product.findById(id);
  assert.equal(p.stock,8);
  assert.equal(p.lowStockThreshold,0);
});

test("Repeated stock request changes quantity only once", async()=>{
  const productId=await bizFixture(102);
  const body={productId,quantity:2,requestId:bizId(202)};
  const move = data => request("/stock/out",a,"POST",data);
  expectStatus(await move(body),200);
  expectStatus(await move(body),200);
  expectStatus(await move({...body,quantity:1}),409);
  expectStatus(await move({...body,quantity:9,requestId:bizId(203)}),400);
  assert.equal((await Product.findById(productId)).stock,6);
});

test("Stale cart price rolls back all product changes", async()=>{
  const first=await bizFixture(103), second=await bizFixture(104);
  const result=await request("/sales",a,"POST",{requestId:bizId(204),items:[
    {productId:first,quantity:1,expectedPaise:1235},
    {productId:second,quantity:1,expectedPaise:1299},
  ]});
  expectStatus(result,409);
  assert.equal(result.data.code,"PRICE_CHANGED");
  for(const id of [first,second])assert.equal((await Product.findById(id)).stock,8);
});

test("Simultaneous sale retries reuse invoice and preserve sold product",async()=>{
  const productId=await bizFixture(105,2);
  const data={requestId:bizId(205),items:[{productId,quantity:2,expectedPaise:1235}]};
  const send = () => request("/sales",a,"POST",data);
  const [one,two]=await Promise.all([send(),send()]);
  expectStatus(one,201);
  expectStatus(two,201);
  assert.equal(one.data.sale._id,two.data.sale._id);
  assert.equal(one.data.sale.totalAmount,24.7);
  assert.equal((await Product.findById(productId)).stock,0);
  expectStatus(await request("/products/"+productId,a,"DELETE"),409);
  assert.ok(await Product.exists({_id:productId}));
  expectStatus(await request("/sales",a,"POST",{...data,notes:"changed"}),409);
});

test("Local sales reset restores stock and a late retry cannot recreate the sale",async()=>{
  assert.equal(mongoose.connection.host,"127.0.0.1");
  assert.equal(mongoose.connection.name,"bizup_local_tests");
  const productId=await bizFixture(110,4);
  const data={requestId:bizId(210),items:[{productId,quantity:1,expectedPaise:1235}]};
  expectStatus(await request("/sales",a,"POST",data),201);
  assert.equal((await Product.findById(productId)).stock,3);
  expectStatus(await request("/sales/reset",a,"DELETE"),200);
  assert.equal((await Product.findById(productId)).stock,4);
  expectStatus(await request("/sales",a,"POST",data),409);
  assert.equal((await Product.findById(productId)).stock,4);
  expectStatus(await request("/products/"+productId,a,"DELETE"),200);
});

test("Stock movement model rejects fractional or inconsistent records",async()=>{
  const Movement=mongoose.model("StockTransaction");
  const row={user:a.id,product:a.product._id,type:"OUT",quantity:1,previousStock:5,newStock:4};
  await new Movement(row).validate();
  await assert.rejects(new Movement({...row,newStock:2}).validate(),{name:"ValidationError"});
  await assert.rejects(new Movement({...row,quantity:1.5,newStock:3.5}).validate(),{name:"ValidationError"});
});



// Part 4. Isolated local fixtures, no live services.
const expenseInput = () => ({
  title: "Office", amount: "12.30", category: "Rent",
  date: "2026-02-28", requestId: randomBytes(16).toString("hex"),
});

test("Expense retries write once and reject changed or deleted requests", async () => {
  const body = expenseInput();
  const send = () => request("/expenses", a, "POST", body);
  const pair = await Promise.all([send(), send()]);
  assert.deepEqual(pair.map(x => x.status).sort(), [200, 201]);
  const id = pair[0].data.expense._id;
  assert.equal(pair[1].data.expense._id, id);
  expectStatus(await request("/expenses", a, "POST", { ...body, amount: "13" }), 409);
  expectStatus(await request("/expenses/" + id, a, "DELETE"), 200);
  expectStatus(await send(), 409);
});

test("Expense validation and expired account permissions", async () => {
  for (const change of [{ amount: "1.234" }, { amount: 0 }, { category: "Packaging" },
    { date: "2026-02-29" }, { requestId: null }, { notes: "x".repeat(2001) }]) {
    expectStatus(await request("/expenses", a, "POST", { ...expenseInput(), ...change }), 400);
  }
  expectStatus(await request("/expenses", expired, "POST", expenseInput()), 403);
});

test("Expense isolation, integer totals and chart response", async () => {
  const account = await fixture("expense4", await bcrypt.hash(password, 4));
  for (const amount of ["0.10", "0.20"]) {
    const result = await request("/expenses", account, "POST", { ...expenseInput(), amount });
    expectStatus(result, 201);
    const url = "/expenses/" + result.data.expense._id;
    expectStatus(await request(url, a, "PUT", { title: "Edited" }), 404);
    expectStatus(await request(url, a, "DELETE"), 404);
  }
  const legacy = await mongoose.model("Expense").create({
    user: account.id, category: "Ingredients", title: "Legacy", amount: 90,
  });
  expectStatus(await request("/expenses/" + legacy._id, account, "PUT", { category: "Rent" }), 404);
  const result = await request("/expenses/analytics", account);
  expectStatus(result, 200);
  assert.equal(result.data.totalExpenses, 0.3);
  assert.deepEqual(result.data.categoryExpenses, [
    { category: "Rent", totalAmount: 0.3, totalRecords: 2, percentage: 100 },
  ]);
});

test("Upload rejects extra fields, invalid content and expired access locally", async () => {
  const { default: cloud } = await import("../src/config/cloudinary.js");
  const original = cloud.uploader.upload_stream;
  let calls = 0;
  cloud.uploader.upload_stream = () => { calls++; throw Error("Provider disabled"); };
  try {
    for (const [owner, extra, status] of [[a,true,400],[a,false,400],[expired,false,403]]) {
      const body = new FormData();
      body.append("type", "logo");
      if (extra) body.append("unknown", "1");
      const bytes = extra ? await (await import("sharp")).default({
        create: { width: 2, height: 2, channels: 3, background: "white" }
      }).png().toBuffer() : "not an image";
      body.append("image", new Blob([bytes], { type: "image/png" }), "file.png");
      const res = await fetch(base + "/uploads/image", {
        method: "POST", headers: { Authorization: "Bearer " + owner.token },
        body, signal: AbortSignal.timeout(10000),
      });
      await res.text();
      assert.equal(res.status, status);
    }
    assert.equal(calls, 0);
  } finally { cloud.uploader.upload_stream = original; }
});
