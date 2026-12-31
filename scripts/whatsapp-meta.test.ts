import { describe, expect, test } from "bun:test";
import {
  extractMetaIncomingMessages,
  resolveMetaWebhookChallenge,
  verifyMetaWebhookSignature,
} from "../supabase/functions/_shared/whatsapp-meta";

async function sign(body: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return "sha256=" + hex;
}

describe("WhatsApp Meta webhook security helpers", () => {
  test("accepts a valid SHA-256 HMAC signature over the exact raw body", async () => {
    const body = '{"object":"whatsapp_business_account","entry":[]}';
    const signature = await sign(body, "test-app-secret");
    expect(await verifyMetaWebhookSignature(body, signature, "test-app-secret")).toBe(true);
  });

  test("rejects a changed body, wrong secret, missing or malformed signature", async () => {
    const body = '{"entry":[]}';
    const signature = await sign(body, "test-app-secret");
    expect(await verifyMetaWebhookSignature(body + " ", signature, "test-app-secret")).toBe(false);
    expect(await verifyMetaWebhookSignature(body, signature, "wrong-secret")).toBe(false);
    expect(await verifyMetaWebhookSignature(body, null, "test-app-secret")).toBe(false);
    expect(await verifyMetaWebhookSignature(body, "sha256=xyz", "test-app-secret")).toBe(false);
    expect(await verifyMetaWebhookSignature(body, "sha1=" + "a".repeat(40), "test-app-secret")).toBe(false);
    expect(await verifyMetaWebhookSignature(body, signature, "")).toBe(false);
  });

  test("accepts only Meta subscription challenges with the configured verify token", () => {
    expect(resolveMetaWebhookChallenge({
      mode: "subscribe",
      token: "expected-token",
      challenge: "challenge-123",
    }, "expected-token")).toBe("challenge-123");
  });

  test("rejects wrong mode, token and missing challenge", () => {
    expect(resolveMetaWebhookChallenge({
      mode: "unsubscribe",
      token: "expected-token",
      challenge: "challenge-123",
    }, "expected-token")).toBeNull();
    expect(resolveMetaWebhookChallenge({
      mode: "subscribe",
      token: "wrong-token",
      challenge: "challenge-123",
    }, "expected-token")).toBeNull();
    expect(resolveMetaWebhookChallenge({
      mode: "subscribe",
      token: "expected-token",
      challenge: null,
    }, "expected-token")).toBeNull();
  });
  test("extracts inbound text messages with the Meta phone_number_id tenant key", () => {
    const result = extractMetaIncomingMessages({
      object: "whatsapp_business_account",
      entry: [{
        id: "business-account-id",
        changes: [{
          field: "messages",
          value: {
            metadata: { phone_number_id: "phone-number-123" },
            messages: [{
              id: "wamid.test-1",
              from: "51987654321",
              timestamp: "1798765432",
              type: "text",
              text: { body: "Hola, quisiera información" },
            }],
            statuses: [{ id: "wamid.status", status: "delivered" }],
          },
        }],
      }],
    });
    expect(result).toEqual([{
      messageId: "wamid.test-1",
      phoneNumberId: "phone-number-123",
      from: "51987654321",
      timestamp: "1798765432",
      type: "text",
      text: "Hola, quisiera información",
    }]);
  });

  test("ignores delivery statuses, invalid senders and malformed webhook payloads", () => {
    expect(extractMetaIncomingMessages(null)).toEqual([]);
    expect(extractMetaIncomingMessages({ object: "other", entry: [] })).toEqual([]);
    expect(extractMetaIncomingMessages({
      object: "whatsapp_business_account",
      entry: [{
        changes: [{
          field: "messages",
          value: {
            metadata: { phone_number_id: "phone-1" },
            statuses: [{ id: "status-1" }],
            messages: [
              { id: "wamid.invalid", from: "not-a-phone", type: "text", text: { body: "x" } },
              { id: "wamid.valid", from: "51987654321", type: "image" },
            ],
          },
        }],
      }],
    })).toEqual([{
      messageId: "wamid.valid",
      phoneNumberId: "phone-1",
      from: "51987654321",
      timestamp: null,
      type: "image",
      text: null,
    }]);
  });

});
