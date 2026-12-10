import assert from "node:assert/strict";
import test from "node:test";
import { createContactHandlers } from "./contactHandlers.js";

const response = () => ({
  statusCode: 200,
  headers: {},
  status(code) {
    this.statusCode = code;
    return this;
  },
  setHeader(name, value) {
    this.headers[name] = value;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("collection handler loads and creates contacts with only supported fields", async () => {
  const created = [];
  const Contact = {
    find: async () => [{ _id: "1", name: "Asha" }],
    create: async (contact) => {
      created.push(contact);
      return { _id: "2", ...contact };
    },
  };
  const handlers = createContactHandlers({
    Contact,
    connectDB: async () => {},
    isAuthenticated: () => true,
  });

  const listResponse = response();
  await handlers.collection({ method: "GET" }, listResponse);
  assert.equal(listResponse.statusCode, 200);
  assert.deepEqual(listResponse.body.data, [{ _id: "1", name: "Asha" }]);

  const createResponse = response();
  await handlers.collection({
    method: "POST",
    body: { name: "Asha", company: "Northstar", role: "admin" },
  }, createResponse);
  assert.equal(createResponse.statusCode, 201);
  assert.deepEqual(created, [{ name: "Asha", email: undefined, company: "Northstar", phone: undefined }]);
});

test("missing database configuration is reported as a service error", async () => {
  const handlers = createContactHandlers({
    Contact: {},
    connectDB: async () => {
      const error = new Error("Set MONGODB_URI in the Vercel project environment variables.");
      error.code = "MONGODB_URI_MISSING";
      throw error;
    },
    isAuthenticated: () => true,
  });
  const res = response();

  await handlers.collection({ method: "GET" }, res);

  assert.equal(res.statusCode, 503);
  assert.match(res.body.message, /MONGODB_URI/);
});

test("contact updates and deletes return not found for missing IDs", async () => {
  const Contact = {
    findByIdAndUpdate: async () => null,
    findByIdAndDelete: async () => null,
  };
  const handlers = createContactHandlers({
    Contact,
    connectDB: async () => {},
    isAuthenticated: () => true,
  });

  for (const method of ["PUT", "DELETE"]) {
    const res = response();
    await handlers.byId({ method, query: { id: "missing" }, body: {} }, res);
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.message, "Contact not found");
  }
});

test("contact detail handler reads, updates, and deletes a contact", async () => {
  const calls = [];
  const Contact = {
    findById: async (id) => ({ _id: id, name: "Asha" }),
    findByIdAndUpdate: async (...args) => {
      calls.push(args);
      return { _id: args[0], ...args[1] };
    },
    findByIdAndDelete: async (id) => ({ _id: id }),
  };
  const handlers = createContactHandlers({
    Contact,
    connectDB: async () => {},
    isAuthenticated: () => true,
  });

  const getResponse = response();
  await handlers.byId({ method: "GET", query: { id: "1" } }, getResponse);
  assert.equal(getResponse.statusCode, 200);
  assert.equal(getResponse.body.data.name, "Asha");

  const updateResponse = response();
  await handlers.byId({
    method: "PUT",
    query: { id: "1" },
    body: { name: "Asha Mehta", role: "admin" },
  }, updateResponse);
  assert.equal(updateResponse.statusCode, 200);
  assert.deepEqual(calls, [[
    "1",
    { name: "Asha Mehta", email: undefined, company: undefined, phone: undefined },
    { new: true, runValidators: true },
  ]]);

  const deleteResponse = response();
  await handlers.byId({ method: "DELETE", query: { id: "1" } }, deleteResponse);
  assert.equal(deleteResponse.statusCode, 200);
  assert.equal(deleteResponse.body.success, true);
});

test("unauthenticated requests are rejected before database access", async () => {
  let connected = false;
  const handlers = createContactHandlers({
    Contact: {},
    connectDB: async () => {
      connected = true;
    },
    isAuthenticated: () => false,
  });
  const res = response();

  await handlers.collection({ method: "GET" }, res);

  assert.equal(res.statusCode, 401);
  assert.equal(connected, false);
});
