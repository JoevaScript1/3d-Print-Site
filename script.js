import { getCheckoutEndpoint } from "./checkout-config.js";

const cartList = document.getElementById("cart-list");
const cartTotal = document.getElementById("cart-total");
const cartSubtotal = document.getElementById("cart-subtotal");
const cartCount = document.getElementById("cart-count");
const cartHeadingCount = document.getElementById("cart-heading-count");
const cartEmptyNote = document.getElementById("cart-empty-note");
const cartShipping = document.getElementById("cart-shipping");
const headerCartLink = document.querySelector(".header-cart-link");
const addToCartButtons = document.querySelectorAll(".add-to-cart");
const checkoutEmail = document.getElementById("checkout-email");
const checkoutError = document.getElementById("checkout-error");
const cartStorageKey = "jo3dprints-cart-v1";
const shippingPrice = 1.99;
const maxQuantity = 10;
const maxTotalQuantity = 30;

function loadCart() {
  try {
    const savedCart = JSON.parse(localStorage.getItem(cartStorageKey) || "[]");
    if (!Array.isArray(savedCart)) return [];
    const restored = [];
    let remaining = maxTotalQuantity;
    for (const item of savedCart.slice(0, 100)) {
      const button = [...addToCartButtons].find(
        (candidate) =>
          item &&
          (item.id
            ? candidate.dataset.id === item.id
            : candidate.dataset.name === item.name),
      );
      const quantity = Number(item?.quantity);
      if (
        !button ||
        restored.some((entry) => entry.id === button.dataset.id) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        remaining < 1
      )
        continue;
      const accepted = Math.min(quantity, maxQuantity, remaining);
      restored.push({
        id: button.dataset.id,
        name: button.dataset.name,
        price: Number(button.dataset.price),
        quantity: accepted,
      });
      remaining -= accepted;
    }
    return restored;
  } catch {
    return [];
  }
}

let cartItems = loadCart();

function formatPrice(amount) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function saveCart() {
  try {
    localStorage.setItem(cartStorageKey, JSON.stringify(cartItems));
  } catch (error) {
    console.warn("Unable to save cart in this browser.", error);
  }
}

function renderCart() {
  if (!cartList) return;

  cartList.replaceChildren();
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const shipping = itemCount > 0 ? shippingPrice : 0;
  const total = subtotal + shipping;

  cartItems.forEach((item) => {
    const li = document.createElement("li");
    li.className = "cart-item";

    const details = document.createElement("div");
    details.className = "cart-item__details";

    const name = document.createElement("span");
    name.className = "cart-item__name";
    name.textContent = item.name;

    const lineTotal = document.createElement("span");
    lineTotal.className = "cart-item__line-total";
    lineTotal.textContent = formatPrice(item.price * item.quantity);

    details.append(name, lineTotal);

    const controls = document.createElement("div");
    controls.className = "cart-item__controls";

    const decreaseBtn = document.createElement("button");
    decreaseBtn.className = "cart-item__quantity-button";
    decreaseBtn.type = "button";
    decreaseBtn.textContent = "−";
    decreaseBtn.setAttribute("aria-label", `Decrease quantity of ${item.name}`);
    decreaseBtn.addEventListener("click", () => changeQuantity(item.name, -1));

    const quantity = document.createElement("span");
    quantity.className = "cart-item__quantity";
    quantity.textContent = String(item.quantity);
    quantity.setAttribute("aria-label", `Quantity: ${item.quantity}`);

    const increaseBtn = document.createElement("button");
    increaseBtn.className = "cart-item__quantity-button";
    increaseBtn.type = "button";
    increaseBtn.textContent = "+";
    increaseBtn.setAttribute("aria-label", `Increase quantity of ${item.name}`);
    increaseBtn.addEventListener("click", () => changeQuantity(item.name, 1));

    const removeBtn = document.createElement("button");
    removeBtn.className = "cart-item__remove";
    removeBtn.type = "button";
    removeBtn.textContent = "Remove";
    removeBtn.setAttribute("aria-label", `Remove ${item.name} from cart`);
    removeBtn.addEventListener("click", () => removeFromCart(item.name));

    controls.append(decreaseBtn, quantity, increaseBtn, removeBtn);
    li.append(details, controls);
    cartList.append(li);
  });

  if (cartSubtotal) cartSubtotal.textContent = formatPrice(subtotal);
  if (cartShipping) cartShipping.textContent = formatPrice(shipping);
  if (cartTotal) cartTotal.textContent = formatPrice(total);
  if (cartEmptyNote) cartEmptyNote.hidden = itemCount > 0;
  if (cartCount) cartCount.textContent = String(itemCount);
  if (cartHeadingCount)
    cartHeadingCount.textContent = `(${itemCount} ${itemCount === 1 ? "item" : "items"})`;
  if (headerCartLink)
    headerCartLink.setAttribute(
      "aria-label",
      `View cart, ${itemCount} ${itemCount === 1 ? "item" : "items"}`,
    );
  if (checkoutButton) checkoutButton.disabled = itemCount === 0;
}

function changeQuantity(name, change) {
  const item = cartItems.find((cartItem) => cartItem.name === name);
  if (!item) return;

  if (
    change > 0 &&
    (item.quantity >= maxQuantity ||
      cartItems.reduce((sum, entry) => sum + entry.quantity, 0) >=
        maxTotalQuantity)
  ) {
    if (checkoutError) {
      checkoutError.textContent = `Limit ${maxQuantity} per product and ${maxTotalQuantity} items per order.`;
      checkoutError.hidden = false;
    }
    return;
  }

  item.quantity += change;
  if (item.quantity <= 0) {
    removeFromCart(name);
    return;
  }

  saveCart();
  renderCart();
}

function removeFromCart(name) {
  cartItems = cartItems.filter((item) => item.name !== name);
  saveCart();
  renderCart();
}

addToCartButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const id = button.dataset.id;
    const name = button.dataset.name;
    const price = Number(button.dataset.price);
    if (!id || !name || !Number.isFinite(price) || price <= 0) return;

    const existingItem = cartItems.find((item) => item.id === id);
    if (
      (existingItem?.quantity || 0) >= maxQuantity ||
      cartItems.reduce((sum, item) => sum + item.quantity, 0) >=
        maxTotalQuantity
    ) {
      if (checkoutError) {
        checkoutError.textContent = `Limit ${maxQuantity} per product and ${maxTotalQuantity} items per order.`;
        checkoutError.hidden = false;
      }
      return;
    }
    if (existingItem) existingItem.quantity += 1;
    else cartItems.push({ id, name, price, quantity: 1 });

    saveCart();
    renderCart();

    const originalText = button.dataset.originalText || button.textContent;
    button.dataset.originalText = originalText;
    button.textContent = "Added ✓";
    window.setTimeout(() => {
      button.textContent = originalText;
    }, 1000);
  });
});

const checkoutButton = document.getElementById("checkout-button");
renderCart();

if (checkoutButton) {
  checkoutButton.addEventListener("click", async () => {
    if (cartItems.length === 0) return;
    if (!checkoutEmail?.reportValidity()) return;

    const email = checkoutEmail.value.trim();
    if (checkoutError) {
      checkoutError.hidden = true;
      checkoutError.textContent = "";
    }

    checkoutButton.disabled = true;
    checkoutButton.textContent = "Connecting to secure checkout…";

    try {
      const endpoint = getCheckoutEndpoint();
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cartItems.map(({ id, quantity }) => ({ id, quantity })),
          email,
        }),
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.error || "Network response was not ok");
      }

      const data = await res.json();
      if (data.url) {
        window.location = data.url;
      } else {
        throw new Error("No redirect URL returned");
      }
    } catch (err) {
      console.error(err);
      if (checkoutError) {
        checkoutError.textContent =
          err.message || "Unable to start checkout. Please try again.";
        checkoutError.hidden = false;
      }
      checkoutButton.textContent = "Continue to secure checkout";
      renderCart();
    }
  });
}

// Image carousel functionality
function initCarousels() {
  document
    .querySelectorAll("#store .product-card img, #showcase img")
    .forEach((image) => {
      image.loading = "lazy";
      image.decoding = "async";
    });

  const carousels = document.querySelectorAll(
    ".gallery-carousel, .product-carousel",
  );

  carousels.forEach((carousel) => {
    const images = carousel.querySelectorAll(".carousel-image");
    const prevBtn = carousel.querySelector(".carousel-prev");
    const nextBtn = carousel.querySelector(".carousel-next");
    const dots = carousel.querySelectorAll(".carousel-dot");
    if (!images.length || !prevBtn || !nextBtn) return;

    let currentIndex = 0;

    function showImage(index) {
      images.forEach((img, i) => {
        img.hidden = i !== index;
      });

      dots.forEach((dot, i) => {
        dot.classList.toggle("active", i === index);
      });
    }

    prevBtn.addEventListener("click", (event) => {
      event.preventDefault();
      currentIndex = (currentIndex - 1 + images.length) % images.length;
      showImage(currentIndex);
    });

    nextBtn.addEventListener("click", (event) => {
      event.preventDefault();
      currentIndex = (currentIndex + 1) % images.length;
      showImage(currentIndex);
    });

    dots.forEach((dot) => {
      dot.addEventListener("click", () => {
        currentIndex = Math.max(
          0,
          Math.min(images.length - 1, Number(dot.dataset.index) || 0),
        );
        showImage(currentIndex);
      });
    });

    showImage(currentIndex);
  });
}

document.addEventListener("DOMContentLoaded", initCarousels);
