import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { login } from "./authController.js";

test("existing email and password login continues issuing the application JWT", async () => {
  const originalFindOne = User.findOne;
  const originalJwtSecret = process.env.JWT_SECRET;
  const jwtSecret = "test-jwt-secret-that-is-at-least-thirty-two-characters";
  const passwordHash = await bcrypt.hash("ValidPassword123", 4);
  const user = {
    id: "customer-123",
    name: "Existing Customer",
    email: "customer@example.com",
    role: "customer",
    passwordHash
  };
  let responseBody;

  User.findOne = () => ({ select: async () => user });
  process.env.JWT_SECRET = jwtSecret;

  try {
    await login(
      { body: { email: "CUSTOMER@example.com", password: "ValidPassword123" } },
      { json(value) { responseBody = value; } },
      (error) => { throw error; }
    );
    assert.deepEqual(responseBody.user, {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    });
    assert.equal(jwt.verify(responseBody.token, jwtSecret).sub, user.id);
  } finally {
    User.findOne = originalFindOne;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});
