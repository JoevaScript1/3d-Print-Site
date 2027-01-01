import Stripe from "stripe";
import { checkoutParams, MAX_BODY_BYTES } from "../../shared/checkout.js";

export const config = {
  path: "/api/create-checkout-session",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

const response = (statusCode, body) =>
  Response.json(body, {
    status: statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

export default async (request) => {
  if (request.method !== "POST")
    return response(405, { error: "Method not allowed" });

  let params;
  try {
    if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES)
      throw new Error("Invalid request.");
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES)
      throw new Error("Invalid request.");
    const { items, email } = JSON.parse(body);
    const configuredUrl =
      process.env.SITE_URL ||
      process.env.URL ||
      process.env.DEPLOY_PRIME_URL ||
      process.env.DEPLOY_URL ||
      "https://jo3dprints.com";
    const origin = new URL(configuredUrl).origin;
    if (
      !origin.startsWith("https://") &&
      !/^http:\/\/localhost(?::\d+)?$/.test(origin)
    )
      throw new Error("Invalid site URL.");
    params = checkoutParams(items, email, origin);
  } catch (error) {
    return response(400, {
      error: error instanceof SyntaxError ? "Invalid request." : error.message,
    });
  }

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.create(params);
    return response(200, { url: session.url });
  } catch (error) {
    console.error("Unable to create checkout session:", error.message);
    return response(500, {
      error: "Unable to start checkout. Please try again.",
    });
  }
};
