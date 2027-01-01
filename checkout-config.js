export function getCheckoutEndpoint(
  origin = typeof window !== "undefined" ? window.location.origin : "",
) {
  if (!origin || origin.includes("localhost") || origin.includes("127.0.0.1")) {
    return "http://localhost:4242/create-checkout-session";
  }

  return "/api/create-checkout-session";
}

export function getCheckoutSessionEndpoint(
  origin = typeof window !== "undefined" ? window.location.origin : "",
) {
  if (!origin || origin.includes("localhost") || origin.includes("127.0.0.1")) {
    return "http://localhost:4242/checkout-session";
  }

  return "/api/checkout-session";
}
