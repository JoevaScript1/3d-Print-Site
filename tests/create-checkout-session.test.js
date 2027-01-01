// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import {
  buildLineItems,
  checkoutParams,
  publicSession,
  PRODUCTS,
} from "../shared/checkout.js";

const stripe = vi.hoisted(() => ({ create: vi.fn(), retrieve: vi.fn() }));
vi.mock("stripe", () => ({
  default: class Stripe {
    checkout = {
      sessions: { create: stripe.create, retrieve: stripe.retrieve },
    };
  },
}));

import createSession, {
  config as createConfig,
} from "../netlify/functions/create-checkout-session.js";
import retrieveSession, {
  config as retrieveConfig,
} from "../netlify/functions/checkout-session.js";

const request = (body, headers = {}) =>
  new Request("https://jo3dprints.com/api/test", {
    method: "POST",
    headers,
    body,
  });

describe("trusted checkout catalog", () => {
  it("ignores client-supplied prices and names", () => {
    const [item] = buildLineItems([
      { id: "raccoon-set", name: "Fake", price: 0.01, quantity: 2 },
    ]);
    expect(item.price_data.unit_amount).toBe(1200);
    expect(item.price_data.product_data.name).toBe("Raccoon Set");
    expect(item.quantity).toBe(2);
  });

  it.each([
    [],
    [{ id: "unknown", quantity: 1 }],
    [{ id: "__proto__", quantity: 1 }],
    [{ id: "raccoon-set", quantity: 0 }],
    [{ id: "raccoon-set", quantity: 1.5 }],
    [{ id: "raccoon-set", quantity: "1" }],
    [{ id: "raccoon-set", quantity: 11 }],
    [
      { id: "raccoon-set", quantity: 1 },
      { id: "raccoon-set", quantity: 1 },
    ],
    Object.keys(PRODUCTS)
      .slice(0, 4)
      .map((id) => ({ id, quantity: 10 })),
  ])("rejects invalid carts: %j", (...items) => {
    expect(() => buildLineItems(items)).toThrow();
  });

  it("validates email and adds server-controlled shipping", () => {
    const items = [{ id: "raccoon-set", quantity: 1 }];
    expect(() => checkoutParams(items, "bad", "https://example.com")).toThrow(
      /email/i,
    );
    expect(
      checkoutParams(items, "a@example.com", "https://example.com")
        .line_items[1].price_data.unit_amount,
    ).toBe(199);
  });

  it("matches all displayed product IDs, names, and prices", () => {
    const html = readFileSync(
      new URL("../index.html", import.meta.url),
      "utf8",
    );
    const products = [
      ...html.matchAll(
        /class="add-to-cart" data-id="([^"]+)" data-name="([^"]+)" data-price="([^"]+)"/g,
      ),
    ];
    expect(products).toHaveLength(Object.keys(PRODUCTS).length);
    expect(new Set(products.map(([, id]) => id)).size).toBe(products.length);
    for (const [, id, name, price] of products) {
      expect(PRODUCTS[id]).toEqual({ name, cents: Number(price) * 100 });
    }
  });
});

describe("Netlify checkout endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
    process.env.SITE_URL = "https://jo3dprints.com";
  });

  it("uses trusted values and ignores a spoofed origin", async () => {
    stripe.create.mockResolvedValue({
      url: "https://checkout.stripe.com/example",
    });
    const response = await createSession(
      request(
        JSON.stringify({
          items: [{ id: "raccoon-set", quantity: 1, price: 0.01 }],
          email: "a@example.com",
        }),
        { origin: "https://example.org" },
      ),
    );
    expect(response.status).toBe(200);
    const params = stripe.create.mock.calls[0][0];
    expect(params.line_items[0].price_data.unit_amount).toBe(1200);
    expect(params.success_url).toMatch(/^https:\/\/jo3dprints\.com\//);
  });

  it("rejects malformed, oversized and invalid requests without calling Stripe", async () => {
    for (const body of [
      "{",
      "x".repeat(8193),
      JSON.stringify({
        items: [{ id: "unknown", quantity: 1 }],
        email: "a@example.com",
      }),
    ]) {
      expect((await createSession(request(body))).status).toBe(400);
    }
    expect(stripe.create).not.toHaveBeenCalled();
    expect(
      (await createSession(new Request("https://jo3dprints.com/"))).status,
    ).toBe(405);
  });

  it("returns only the order fields used by the confirmation page", async () => {
    const session = {
      id: "cs_test_abc123",
      status: "complete",
      payment_status: "paid",
      amount_total: 1399,
      currency: "usd",
      customer_details: {
        email: "a@example.com",
        address: { line1: "private" },
      },
      shipping_details: { address: "private" },
      client_secret: "private",
      line_items: {
        data: [
          {
            description: "Raccoon Set",
            quantity: 1,
            amount_total: 1200,
            currency: "usd",
            extra: "private",
          },
        ],
      },
    };
    stripe.retrieve.mockResolvedValue(session);
    const result = await retrieveSession(
      request(JSON.stringify({ sessionId: session.id })),
    );
    expect(result.status).toBe(200);
    expect(result.headers.get("Cache-Control")).toBe("no-store");
    const body = await result.text();
    expect(JSON.parse(body).session).toEqual(publicSession(session));
    expect(body).not.toContain("private");
    expect(body).not.toContain("a@example.com");
    expect(
      (await retrieveSession(new Request("https://jo3dprints.com/"))).status,
    ).toBe(405);
    expect((await retrieveSession(request('{"sessionId":"bad"}'))).status).toBe(
      400,
    );
  });

  it("declares per-IP rate limits on both public function routes", () => {
    expect(createConfig).toMatchObject({
      path: "/api/create-checkout-session",
      rateLimit: { windowLimit: 10, aggregateBy: ["ip", "domain"] },
    });
    expect(retrieveConfig).toMatchObject({
      path: "/api/checkout-session",
      rateLimit: { windowLimit: 20, aggregateBy: ["ip", "domain"] },
    });
  });
});
