// This catalog is authoritative for checkout. Keep store display prices in sync.
export const PRODUCTS = Object.freeze({
  "penjamin-earrings": { name: "Penjamin Earrings", cents: 1000 },
  "axolotl-otters": {
    name: "Perfect 4 Pack of Axolotl and Otters",
    cents: 1700,
  },
  "raccoon-set": { name: "Raccoon Set", cents: 1200 },
  "plow-marker-brackets": {
    name: "Plow Marker Brackets with screws 4 pack",
    cents: 1500,
  },
  ferdinand: { name: "Ferdinand the Ice Cream Holder", cents: 2000 },
  "charlie-crab": { name: "Charlie the Comfort Crab", cents: 1000 },
});

export const MAX_QUANTITY = 10;
export const MAX_TOTAL_QUANTITY = 30;
export const MAX_BODY_BYTES = 8192;

export function buildLineItems(items) {
  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > Object.keys(PRODUCTS).length
  ) {
    throw new Error("Please provide a valid cart.");
  }
  const seen = new Set();
  let total = 0;
  return items.map((item) => {
    if (
      !item ||
      typeof item.id !== "string" ||
      !Object.hasOwn(PRODUCTS, item.id) ||
      seen.has(item.id)
    ) {
      throw new Error("Your cart contains an invalid product.");
    }
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_QUANTITY
    ) {
      throw new Error(
        `Please order between 1 and ${MAX_QUANTITY} of each product.`,
      );
    }
    seen.add(item.id);
    total += item.quantity;
    if (total > MAX_TOTAL_QUANTITY)
      throw new Error(
        `Please order no more than ${MAX_TOTAL_QUANTITY} items at a time.`,
      );
    const product = PRODUCTS[item.id];
    return {
      price_data: {
        currency: "usd",
        product_data: { name: product.name },
        unit_amount: product.cents,
      },
      quantity: item.quantity,
    };
  });
}

export function checkoutParams(items, email, origin) {
  const normalizedEmail = typeof email === "string" ? email.trim() : "";
  if (
    normalizedEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  ) {
    throw new Error("A valid email is required for your receipt.");
  }
  const line_items = buildLineItems(items);
  line_items.push({
    price_data: {
      currency: "usd",
      product_data: { name: "Shipping & Handling" },
      unit_amount: 199,
    },
    quantity: 1,
  });
  return {
    payment_method_types: ["card"],
    line_items,
    mode: "payment",
    customer_email: normalizedEmail,
    payment_intent_data: { receipt_email: normalizedEmail },
    shipping_address_collection: { allowed_countries: ["US"] },
    success_url: `${origin}/success.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/canceled.html`,
  };
}

export function isValidSessionId(id) {
  return (
    typeof id === "string" && /^cs_(test|live)_[A-Za-z0-9]{1,200}$/.test(id)
  );
}

// Never expose Stripe's entire session or shipping/customer objects to browsers.
export function publicSession(session) {
  return {
    id: session.id,
    status: session.status,
    payment_status: session.payment_status,
    amount_total: session.amount_total,
    currency: session.currency,
    line_items: {
      data: (session.line_items?.data || []).map((item) => ({
        description: item.description,
        quantity: item.quantity,
        amount_total: item.amount_total,
        currency: item.currency,
      })),
    },
  };
}
