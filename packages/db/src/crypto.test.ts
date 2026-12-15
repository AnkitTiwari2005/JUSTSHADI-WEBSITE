import assert from "node:assert/strict";
import test from "node:test";
import {
  decryptAtRest,
  encryptAtRest,
  hashPassword,
  hashPasswordAsync,
  isEncryptedPayload,
  passwordNeedsRehash,
  sha256Hex,
  verifyPassword,
  verifyPasswordAsync,
} from "./crypto.ts";
import crypto from "node:crypto";

const KEY = "k".repeat(64);

function withEnv<T>(env: Record<string, string | undefined>, fn: () => T): T {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(env)) {
    prev[k] = process.env[k];
    if (env[k] === undefined) delete process.env[k];
    else process.env[k] = env[k];
  }
  try {
    return fn();
  } finally {
    for (const k of Object.keys(env)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
}

test("production fails closed when no HMAC secret is configured", () => {
  withEnv({ NODE_ENV: "production", SESSION_SECRET: undefined, OTP_HASH_SECRET: undefined, DATABASE_URL: "postgres://x" }, () => {
    assert.throws(() => sha256Hex("token"), /not configured/);
  });
  withEnv({ NODE_ENV: "production", SESSION_SECRET: "short", OTP_HASH_SECRET: undefined }, () => {
    assert.throws(() => sha256Hex("token"), /too short/);
  });
  withEnv({ NODE_ENV: "production", SESSION_SECRET: KEY, OTP_HASH_SECRET: undefined }, () => {
    assert.equal(sha256Hex("token").length, 64);
  });
  withEnv({ NODE_ENV: "development", SESSION_SECRET: undefined, OTP_HASH_SECRET: undefined }, () => {
    assert.equal(sha256Hex("token").length, 64);
  });
});

test("scrypt v2 hashing round-trips and legacy hashes still verify but are flagged for rehash", async () => {
  const h = hashPassword("Tulsi#Kunj_91");
  assert.match(h, /^scrypt\$v2\$32768\$8\$1\$/);
  assert.equal(verifyPassword("Tulsi#Kunj_91", h), true);
  assert.equal(verifyPassword("wrong", h), false);
  assert.equal(passwordNeedsRehash(h), false);
  const ha = await hashPasswordAsync("Another#Pass_22");
  assert.equal(await verifyPasswordAsync("Another#Pass_22", ha), true);
  assert.equal(await verifyPasswordAsync("nope", ha), false);

  const salt = crypto.randomBytes(16).toString("hex");
  const legacy = `scrypt$${salt}$${crypto.scryptSync("Legacy#Pass1", salt, 64).toString("hex")}`;
  assert.equal(verifyPassword("Legacy#Pass1", legacy), true);
  assert.equal(await verifyPasswordAsync("Legacy#Pass1", legacy), true);
  assert.equal(passwordNeedsRehash(legacy), true);
});

test("tampered or hostile hash strings are rejected without throwing", async () => {
  for (const bad of ["", "scrypt", "scrypt$a$b$c", "bcrypt$x$y", "scrypt$v2$999999999$8$1$aa$bb", "scrypt$v2$32768$99$1$aa$bb", "scrypt$v2$3$8$1$aa$bb"]) {
    assert.equal(verifyPassword("x", bad), false, bad);
    assert.equal(await verifyPasswordAsync("x", bad), false, bad);
  }
});

test("AES-256-GCM at-rest encryption round-trips, binds to AAD and detects tampering", () => {
  withEnv({ DATA_ENCRYPTION_KEY: KEY, NODE_ENV: "production" }, () => {
    const plain = Buffer.from("fake-govt-id-image-bytes").toString("base64");
    const enc = encryptAtRest(plain, "media-1");
    assert.equal(isEncryptedPayload(enc), true);
    assert.notEqual(enc, plain);
    assert.equal(decryptAtRest(enc, "media-1"), plain);
    assert.throws(() => decryptAtRest(enc, "media-2"), "AAD mismatch must fail");
    const flipped = enc.slice(0, -4) + (enc.endsWith("AAAA") ? "BBBB" : "AAAA");
    assert.throws(() => decryptAtRest(flipped, "media-1"));
    assert.equal(decryptAtRest("legacy-plain-base64", "x"), "legacy-plain-base64");
  });
});

test("production refuses to store data unencrypted when no data key exists", () => {
  withEnv({ DATA_ENCRYPTION_KEY: undefined, MEDIA_ENCRYPTION_KEY: undefined, NODE_ENV: "production" }, () => {
    assert.throws(() => encryptAtRest("secret"), /DATA_ENCRYPTION_KEY/);
  });
  withEnv({ DATA_ENCRYPTION_KEY: undefined, MEDIA_ENCRYPTION_KEY: undefined, NODE_ENV: "development" }, () => {
    assert.equal(encryptAtRest("secret"), "secret");
  });
});
