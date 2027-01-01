import express from "express";
import Stripe from "stripe";
import cors from "cors";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import {
  checkoutParams,
  isValidSessionId,
  publicSession,
} from "../shared/checkout.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 4242;
const stripeSecret = process.env.STRIPE_SECRET_KEY;

if (!stripeSecret) {
  console.error("Missing STRIPE_SECRET_KEY in environment. See .env.example");
}

const stripe = new Stripe(stripeSecret, { apiVersion: "2022-11-15" });

app.use(cors({ origin: "http://localhost:5173" }));
// The webhook needs the unparsed request body for signature verification.
app.use((req, res, next) =>
  req.path === "/webhook"
    ? next()
    : express.json({ limit: "8kb" })(req, res, next),
);
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.get("/", (req, res) => {
  res.send("Stripe demo server running");
});

app.post("/create-checkout-session", async (req, res) => {
  let params;
  try {
    params = checkoutParams(
      req.body?.items,
      req.body?.email,
      "http://localhost:5173",
    );
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
  try {
    const session = await stripe.checkout.sessions.create(params);
    return res.json({ url: session.url });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal error" });
  }
});

app.post("/checkout-session", async (req, res) => {
  try {
    const sessionId = req.body?.sessionId;
    if (!isValidSessionId(sessionId)) {
      return res.status(400).json({ error: "Invalid order reference" });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items"],
    });

    return res.json({ session: publicSession(session) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Unable to retrieve session" });
  }
});

// Webhook endpoint (optional). Use raw body for signature verification.
app.post(
  "/webhook",
  bodyParser.raw({ type: "application/json" }),
  (req, res) => {
    const sig = req.headers["stripe-signature"];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error(
        "STRIPE_WEBHOOK_SECRET is required for webhook verification.",
      );
      return res.status(503).json({ error: "Webhook not configured" });
    }

    try {
      const event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        webhookSecret,
      );
      console.log("Verified webhook event:", event.type);
      // Handle specific events (payment_intent.succeeded, charge.refunded, etc.) here
      res.json({ received: true });
    } catch (err) {
      console.error("Webhook signature verification failed.", err.message);
      res.status(400).send(`Webhook Error: ${err.message}`);
    }
  },
);

app.listen(port, () => {
  console.log(`Stripe demo server listening on http://localhost:${port}`);
});
