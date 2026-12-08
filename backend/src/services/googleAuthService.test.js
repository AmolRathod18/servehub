import test from "node:test";
import assert from "node:assert/strict";
import {
  createGoogleAuthService,
  GoogleAuthError,
  verifyGoogleCredential
} from "./googleAuthService.js";
import User from "../models/User.js";

const clientId = "servehub-web-client";
const credential = "valid-google-id-token".padEnd(80, "x");

function googlePayload(overrides = {}) {
  return {
    sub: "google-account-123",
    email: "Person@Example.com",
    email_verified: true,
    name: "Person Example",
    iss: "https://accounts.google.com",
    aud: clientId,
    exp: 2_000_000_000,
    ...overrides
  };
}

function fakeGoogleClient(payloadOrError) {
  return {
    async verifyIdToken(options) {
      assert.deepEqual(options, { idToken: credential, audience: clientId });
      if (payloadOrError instanceof Error) throw payloadOrError;
      return { getPayload: () => payloadOrError };
    }
  };
}

function fakeModels(initialUsers = []) {
  const users = [...initialUsers];
  const providers = [];
  let nextId = users.length;

  function find(filter) {
    return users.find((user) => Object.entries(filter).every(([key, value]) => user[key] === value)) || null;
  }

  const UserModel = {
    findOne(filter) {
      const query = {
        select() { return query; },
        then(resolve, reject) { return Promise.resolve(find(filter)).then(resolve, reject); }
      };
      return query;
    },
    async create(values) {
      if (users.some((user) => user.email === values.email || user.googleId === values.googleId)) {
        throw Object.assign(new Error("Duplicate account"), { code: 11000 });
      }
      nextId += 1;
      const user = {
        ...values,
        _id: `user-${nextId}`,
        id: `user-${nextId}`,
        async save() {}
      };
      users.push(user);
      return user;
    },
    async deleteOne({ _id }) {
      const index = users.findIndex((user) => user._id === _id);
      if (index >= 0) users.splice(index, 1);
    }
  };

  const ProviderModel = {
    async create(values) {
      const provider = { ...values, applicationStatus: "Draft", publicListingEnabled: false };
      providers.push(provider);
      return provider;
    }
  };

  return { UserModel, ProviderModel, users, providers };
}

function googleAuthFor(models, identity = {
  sub: "google-account-123",
  email: "person@example.com",
  name: "Person Example"
}) {
  return createGoogleAuthService({
    ...models,
    verifyCredential: async () => identity,
    hashPassword: async (value) => `hashed:${value}`,
    makeRandomPassword: () => "unguessable-random-password"
  });
}

test("Google ID tokens are verified for the configured audience and normalized from signed claims", async () => {
  const client = fakeGoogleClient(googlePayload());
  const identity = await verifyGoogleCredential(credential, { clientId, client, now: 1_900_000_000_000 });

  assert.deepEqual(identity, {
    sub: "google-account-123",
    email: "person@example.com",
    name: "Person Example"
  });
});

test("invalid Google ID tokens and unverified emails are rejected", async () => {
  await assert.rejects(
    verifyGoogleCredential(credential, {
      clientId,
      client: fakeGoogleClient(new Error("Invalid token signature"))
    }),
    (error) => error instanceof GoogleAuthError && error.status === 401
  );
  await assert.rejects(
    verifyGoogleCredential(credential, {
      clientId,
      client: fakeGoogleClient(googlePayload({ email_verified: false }))
    }),
    (error) => error instanceof GoogleAuthError && error.status === 401 && /verified email/.test(error.message)
  );
});

test("Google sign-in reports missing server configuration", async () => {
  await assert.rejects(
    verifyGoogleCredential(credential, { clientId: "" }),
    (error) => error instanceof GoogleAuthError && error.status === 503
  );
});

test("Google account identifiers have a sparse unique database index", () => {
  const index = User.schema.indexes().find(([fields]) => fields.googleId);
  assert.ok(index);
  assert.deepEqual(index[0], { googleId: 1 });
  assert.equal(index[1].unique, true);
  assert.equal(index[1].sparse, true);
});

test("Google tokens with an incorrect audience, issuer, or expiry are rejected", async () => {
  for (const payload of [
    googlePayload({ aud: "another-client" }),
    googlePayload({ iss: "https://untrusted.example" }),
    googlePayload({ exp: 1 })
  ]) {
    await assert.rejects(
      verifyGoogleCredential(credential, {
        clientId,
        client: fakeGoogleClient(payload),
        now: 1_900_000_000_000
      }),
      (error) => error instanceof GoogleAuthError && error.status === 401
    );
  }
});

test("a new Google customer is created with a random password and customer role", async () => {
  const models = fakeModels();
  const authenticate = googleAuthFor(models);
  const user = await authenticate({ credential, role: "customer" });

  assert.equal(user.role, "customer");
  assert.equal(user.email, "person@example.com");
  assert.equal(user.passwordHash, "hashed:unguessable-random-password");
  assert.equal(models.providers.length, 0);
});

test("a new Google provider gets a Draft onboarding profile", async () => {
  const models = fakeModels();
  const authenticate = googleAuthFor(models);
  const user = await authenticate({ credential, role: "provider" });

  assert.equal(user.role, "provider");
  assert.deepEqual(models.providers, [{
    userId: user.id,
    phone: "",
    applicationStatus: "Draft",
    publicListingEnabled: false
  }]);
});

test("a verified Google email links an existing password account without replacing its role or profile", async () => {
  const existing = {
    _id: "provider-1",
    id: "provider-1",
    name: "Existing Profile Name",
    email: "person@example.com",
    passwordHash: "existing-password-hash",
    role: "provider",
    applicationStatus: "Approved",
    googleId: undefined,
    async save() {}
  };
  const models = fakeModels([existing]);
  const authenticate = googleAuthFor(models);
  const user = await authenticate({ credential, role: "customer" });

  assert.equal(user, existing);
  assert.equal(user.googleId, "google-account-123");
  assert.equal(user.role, "provider");
  assert.equal(user.name, "Existing Profile Name");
  assert.equal(user.passwordHash, "existing-password-hash");
  assert.equal(user.applicationStatus, "Approved");
});

test("a linked Google account keeps its existing role and admin accounts cannot use Google auth", async () => {
  const customer = {
    _id: "customer-1",
    id: "customer-1",
    googleId: "google-account-123",
    email: "person@example.com",
    role: "customer"
  };
  const authenticateCustomer = googleAuthFor(fakeModels([customer]));
  assert.equal((await authenticateCustomer({ credential, role: "provider" })).role, "customer");

  const adminByEmail = {
    _id: "admin-1",
    id: "admin-1",
    email: "person@example.com",
    role: "admin"
  };
  await assert.rejects(
    googleAuthFor(fakeModels([adminByEmail]))({ credential, role: "customer" }),
    (error) => error instanceof GoogleAuthError && error.status === 403
  );
  await assert.rejects(
    googleAuthFor(fakeModels([{ ...customer, role: "admin" }]))({ credential, role: "customer" }),
    (error) => error instanceof GoogleAuthError && error.status === 403
  );
});

test("Google registration rejects missing or admin roles and conflicting Google links", async () => {
  await assert.rejects(
    googleAuthFor(fakeModels())({ credential }),
    (error) => error instanceof GoogleAuthError && error.status === 400
  );
  await assert.rejects(
    googleAuthFor(fakeModels())({ credential, role: "admin" }),
    (error) => error instanceof GoogleAuthError && error.status === 400
  );

  const linkedToAnotherGoogleAccount = {
    _id: "customer-2",
    id: "customer-2",
    email: "person@example.com",
    googleId: "another-google-account",
    role: "customer",
    async save() {}
  };
  await assert.rejects(
    googleAuthFor(fakeModels([linkedToAnotherGoogleAccount]))({ credential, role: "customer" }),
    (error) => error instanceof GoogleAuthError && error.status === 409
  );
});
