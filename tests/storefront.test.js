import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

describe("storefront checkout", () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    document.body.innerHTML = `
      <ul id="cart-list"></ul><span id="cart-total"></span><span id="cart-subtotal"></span>
      <span id="cart-count"></span><span id="cart-heading-count"></span>
      <span id="cart-empty-note"></span><span id="cart-shipping"></span>
      <a class="header-cart-link"></a><p id="checkout-error" hidden></p>
      <input id="checkout-email" type="email" required value="buyer@example.com">
      <button id="checkout-button"></button>
      <button class="add-to-cart" data-id="raccoon-set" data-name="Raccoon Set" data-price="12">Add to Cart</button>
    `;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("migrates older carts using current displayed prices", async () => {
    localStorage.setItem(
      "jo3dprints-cart-v1",
      JSON.stringify([{ name: "Raccoon Set", price: 0.01, quantity: 2 }]),
    );
    await import("../script.js");
    expect(document.getElementById("cart-subtotal").textContent).toBe("$24.00");
    expect(document.getElementById("cart-count").textContent).toBe("2");
  });

  it("sends product IDs and quantities, never client prices", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue({ ok: false, json: async () => ({ error: "test" }) });
    vi.stubGlobal("fetch", fetch);
    await import("../script.js");
    document.querySelector(".add-to-cart").click();
    document.getElementById("checkout-button").click();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      items: [{ id: "raccoon-set", quantity: 1 }],
      email: "buyer@example.com",
    });
  });

  it("limits per-product quantity in the cart", async () => {
    await import("../script.js");
    for (let i = 0; i < 11; i++) document.querySelector(".add-to-cart").click();
    expect(document.getElementById("cart-count").textContent).toBe("10");
    expect(document.getElementById("checkout-error").textContent).toMatch(
      /limit 10/i,
    );
  });
});
