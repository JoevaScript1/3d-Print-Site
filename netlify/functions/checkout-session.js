import Stripe from "stripe";
import {
  isValidSessionId,
  MAX_BODY_BYTES,
  publicSession,
} from "../../shared/checkout.js";

export const config = {
  path: "/api/checkout-session",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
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
  let sessionId;
  try {
    if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES)
      throw new Error();
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) throw new Error();
    sessionId = JSON.parse(body).sessionId;
    if (!isValidSessionId(sessionId)) throw new Error();
  } catch {
    return response(400, { error: "Invalid order reference." });
  }
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items"],
    });
    return response(200, { session: publicSession(session) });
  } catch {
    return response(400, { error: "Unable to retrieve order." });
  }
};
