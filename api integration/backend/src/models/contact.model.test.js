import assert from "node:assert/strict";
import test from "node:test";
import Contact from "./contact.model.js";

test("contacts keep optional company and phone details", async () => {
  const contact = new Contact({
    name: "Asha Mehta",
    email: "ASHA@example.com",
    company: "Northstar Studio",
    phone: "+1 555 0100",
  });

  await assert.doesNotReject(() => contact.validate());
  assert.equal(contact.email, "asha@example.com");
  assert.equal(contact.company, "Northstar Studio");
  assert.equal(contact.phone, "+1 555 0100");
});

test("contact names are required and trimmed", async () => {
  const missingName = new Contact({ email: "asha@example.com" });
  const paddedName = new Contact({ name: "  Asha Mehta  " });

  await assert.rejects(missingName.validate(), (error) => {
    assert.ok(error.errors.name);
    return true;
  });
  await assert.doesNotReject(() => paddedName.validate());
  assert.equal(paddedName.name, "Asha Mehta");
});
