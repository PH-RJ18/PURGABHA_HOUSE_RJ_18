import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  getDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import emailjs from "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/+esm";

/* ===================== ACCOUNT SETTINGS ===================== */
const firebaseConfig = {
  apiKey: "AIzaSyDoqOvxmbJysjcthhcCqj1-vyuNcJjpJNw",
  authDomain: "purgabha-house-rj18-e75fa.firebaseapp.com",
  projectId: "purgabha-house-rj18-e75fa",
  storageBucket: "purgabha-house-rj18-e75fa.firebasestorage.app",
  messagingSenderId: "69606212206",
  appId: "1:69606212206:web:a1fef594a2743f1dccdc7f",
};
const OWNER_UID = "srizTZmgrMaB6BJELcAbfWmu8pc2";
const CLOUD_NAME = "kcrlny4c";
const UPLOAD_PRESET = "purgabha_products";
const EMAILJS_SERVICE_ID = "service_xlu8g6j";
const EMAILJS_TEMPLATE_ID = "template_ac17z1e";
const EMAILJS_PUBLIC_KEY = "GilkhNMC_W_K9gSmw";
const OWNER_NOTIFICATION_EMAIL = "";

const STORE_PHOTOS = {
  photo1: "./Photo.1.jpg",
  photo2: "./Photos.002.jpg",
  photo3: "./Photos.003.jpg",
  photo4: "./Photos.004.jpg",
  photo5: "./Photos.005.jpg",
  photo6: "./Photos.006.jpg",
  photo7: "./Photos.007.jpg",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

let products = [];
let cart = [];
try {
  cart = JSON.parse(localStorage.getItem("ph_cart") || "[]");
} catch {
  cart = [];
}

let settings = { whatsapp: "", tagline: "Streetwear for everyday expression." };
let selectedProduct = null;
let selectedSize = "";
let currentOwner = null;

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const number = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);

function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c])
  );
}
function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2800);
}
function saveCart() {
  localStorage.setItem("ph_cart", JSON.stringify(cart));
}
function setPhotoPlaceholders() {
  const photos = {
    heroPhoto: STORE_PHOTOS.photo1,
    collectionPhoto1: STORE_PHOTOS.photo2,
    collectionPhoto2: STORE_PHOTOS.photo3,
    photo4: STORE_PHOTOS.photo4,
    photo5: STORE_PHOTOS.photo5,
    photo6: STORE_PHOTOS.photo6,
    photo7: STORE_PHOTOS.photo7,
  };
  Object.entries(photos).forEach(([id, src]) => {
    const el = $("#" + id);
    if (el) el.src = src;
  });
}
setPhotoPlaceholders();

/* ===================== PRICE + SIZE STOCK HELPERS ===================== */
function productSizes(p) {
  return Array.isArray(p.sizes) ? p.sizes.map(String) : [];
}
function sizeStock(p, size) {
  if (p.stockBySize && typeof p.stockBySize === "object")
    return Math.max(0, number(p.stockBySize[size]));
  // Legacy products have one combined stock number. Do not guess its size distribution.
  return 0;
}
function totalStock(p) {
  if (p.stockBySize && typeof p.stockBySize === "object") {
    return Object.values(p.stockBySize).reduce(
      (sum, qty) => sum + Math.max(0, number(qty)),
      0
    );
  }
  return 0;
}
function mrpOf(p) {
  return Math.max(number(p.mrp) || number(p.price), number(p.price));
}
function priceOf(p) {
  return Math.max(0, number(p.price));
}
function discountPercent(p) {
  const mrp = mrpOf(p),
    price = priceOf(p);
  return mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;
}
function priceMarkup(p, extraClass = "") {
  const mrp = mrpOf(p),
    price = priceOf(p),
    discount = discountPercent(p);
  return `<div class="ph-pricing ${extraClass}"> ${discount ? `<span class="ph-mrp">${money(mrp)}</span>` : ""} <span class="ph-selling-price">${money(price)}</span> ${ discount ? `<span class="ph-saving">Save ${money(mrp - price)}</span>` : "" } </div>`;
}
function isSizeStockConfigured(p) {
  return !!(
    p.stockBySize &&
    typeof p.stockBySize === "object" &&
    productSizes(p).length
  );
}
function availableSizes(p) {
  return productSizes(p).filter((size) => sizeStock(p, size) > 0);
}

/* ===================== VISITOR TRACKING ===================== */
async function recordVisitor(name) {
  const now = new Date();
  const visitTime = now.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Kolkata",
  });
  await addDoc(collection(db, "visitors"), {
    name: name.slice(0, 60),
    visitedAt: serverTimestamp(),
    visitTimeIndia: visitTime,
    page: window.location.href,
    userAgent: navigator.userAgent.slice(0, 180),
  });
  try {
    await emailjs.send(
      EMAILJS_SERVICE_ID,
      EMAILJS_TEMPLATE_ID,
      {
        visitor_name: name,
        visit_time: visitTime,
        website_url: window.location.href,
        to_email: OWNER_NOTIFICATION_EMAIL,
      },
      { publicKey: EMAILJS_PUBLIC_KEY }
    );
  } catch (error) {
    console.warn("Visitor email notification did not send:", error);
    toast("Visit saved. Email notification could not be sent.");
  }
}
async function initialiseVisitor() {
  const savedName = localStorage.getItem("ph_visitor_name");
  if (savedName) {
    try {
      await recordVisitor(savedName);
    } catch (error) {
      console.error("Visitor record error:", error);
    }
    return;
  }
  $("#visitorModal")?.classList.add("show");
}
$("#visitorForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = $("#visitorName").value.trim();
  if (!name) return;
  const button = $("#visitorSubmit");
  button.disabled = true;
  button.textContent = "PLEASE WAIT...";
  localStorage.setItem("ph_visitor_name", name);
  try {
    await recordVisitor(name);
    $("#visitorModal").classList.remove("show");
    toast("Welcome to PURGABHA HOUSE!");
  } catch (error) {
    console.error("Could not save visitor:", error);
    $("#visitorModal").classList.remove("show");
    toast("Welcome! Visit log could not be saved.");
  } finally {
    button.disabled = false;
    button.textContent = "ENTER STORE ↗";
  }
});
initialiseVisitor();

/* ===================== NAVIGATION ===================== */
function showPage(name) {
  $$(".page").forEach((p) => p.classList.remove("active"));
  $("#" + name + "Page")?.classList.add("active");
  $$(".navlink").forEach((b) =>
    b.classList.toggle("active", b.dataset.page === name)
  );
  $(".desktop-nav")?.classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "explore") renderProducts();
}
$$("[data-page]").forEach((button) =>
  button.addEventListener("click", () => showPage(button.dataset.page))
);
$("#menuToggle").onclick = () => $(".desktop-nav").classList.toggle("open");

/* ===================== PRODUCT DISPLAY ===================== */
function productCard(p) {
  const stock = totalStock(p);
  const configured = isSizeStockConfigured(p);
  const available = configured && stock > 0;
  const discount = discountPercent(p);
  return `<article class="product-card" data-id="${esc(p.id)}"> <div class="product-image-wrap"> <img src="${esc(p.image || "")}" alt="${esc(p.name)}" loading="lazy"> ${discount ? `<span class="discount-badge">${discount}% OFF</span>` : ""} </div> <div class="product-info"> <div><h3>${esc(p.name)}</h3><p>${esc(p.category)}</p> <div class="stock-label">${ !configured ? "SIZE STOCK NOT SET" : available ? "IN STOCK" : "OUT OF STOCK" }</div> </div> ${priceMarkup(p)} </div> <button type="button" class="dark-btn full view-details-btn" ${ !available ? "disabled" : "" }>VIEW DETAILS ↗</button> </article>`;
}
function renderProducts() {
  const search = ($("#searchInput")?.value || "").toLowerCase();
  const category = $("#categoryFilter")?.value || "All";
  const sort = $("#sortFilter")?.value || "featured";
  let list = products.filter(
    (p) =>
      (category === "All" || p.category === category) &&
      `${p.name} ${p.category}`.toLowerCase().includes(search)
  );
  if (sort === "low") list.sort((a, b) => priceOf(a) - priceOf(b));
  if (sort === "high") list.sort((a, b) => priceOf(b) - priceOf(a));
  $("#allProducts").innerHTML = list.length
    ? list.map(productCard).join("")
    : '<p class="muted">No products available yet.</p>';
  $("#homeProducts").innerHTML = products.slice(0, 3).map(productCard).join("");
  $$(".product-card").forEach((card) => {
    card.onclick = () => openProduct(card.dataset.id);
  });
  $$(".view-details-btn").forEach((button) => {
    button.onclick = (event) => {
      event.stopPropagation();
      openProduct(button.closest(".product-card").dataset.id);
    };
  });
}
["searchInput", "categoryFilter", "sortFilter"].forEach((id) => {
  const el = $("#" + id);
  if (el) {
    el.addEventListener("input", renderProducts);
    el.addEventListener("change", renderProducts);
  }
});
$$(".collection-card").forEach((button) => {
  button.onclick = () => {
    showPage("explore");
    $("#categoryFilter").value = button.dataset.category;
    renderProducts();
  };
});

/* ===================== DELIVERY ADDRESS FORM ===================== */
function openAddressForm(orderMessage) {
  let modal = $("#deliveryAddressModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "deliveryAddressModal";
    modal.innerHTML = `<div class="delivery-address-backdrop"><section class="delivery-address-panel" role="dialog" aria-modal="true" aria-labelledby="deliveryAddressTitle"> <button type="button" class="delivery-address-close" id="deliveryAddressClose" aria-label="Close">×</button> <p class="eyebrow">PURGABHA HOUSE RJ 18</p><h2 id="deliveryAddressTitle">DELIVERY ADDRESS</h2> <p class="delivery-address-intro">Enter your details to continue your order on WhatsApp.</p> <form id="deliveryAddressForm"> <label>Full name<input name="fullName" autocomplete="name" maxlength="80" required placeholder="Your full name"></label> <label>Mobile number<input name="mobile" type="tel" inputmode="numeric" autocomplete="tel" maxlength="15" required placeholder="10-digit mobile number"></label> <label>House / Flat / Street<input name="street" autocomplete="street-address" maxlength="180" required placeholder="House number, street name"></label> <label>Area / Locality<input name="area" maxlength="100" required placeholder="Area or locality"></label> <div class="delivery-address-grid"> <label>City<input name="city" autocomplete="address-level2" maxlength="80" required placeholder="City"></label> <label>State<input name="state" autocomplete="address-level1" maxlength="80" required placeholder="State"></label> </div> <div class="delivery-address-grid"> <label>PIN code<input name="pin" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required placeholder="6-digit PIN"></label> <label>Landmark <span>(optional)</span><input name="landmark" maxlength="120" placeholder="Nearby landmark"></label> </div> <p class="delivery-address-error" id="deliveryAddressError" role="alert"></p> <button type="submit" class="dark-btn full" id="deliveryAddressSubmit">CONTINUE TO WHATSAPP ↗</button> <p class="delivery-address-privacy">Your address is used to prepare this WhatsApp order and is not saved by this form.</p> </form></section></div>`;
    document.body.appendChild(modal);
    const close = () => modal.classList.remove("show");
    $("#deliveryAddressClose").addEventListener("click", close);
    modal
      .querySelector(".delivery-address-backdrop")
      .addEventListener("click", (event) => {
        if (event.target === event.currentTarget) close();
      });
    $("#deliveryAddressForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget,
        data = new FormData(form);
      const value = (key) => String(data.get(key) || "").trim();
      const mobile = value("mobile").replace(/[\s()+-]/g, "");
      const pin = value("pin");
      const error = $("#deliveryAddressError");
      if (!/^[0-9]{10,13}$/.test(mobile)) {
        error.textContent =
          "Please enter a valid mobile number (10–13 digits).";
        return;
      }
      if (!/^[0-9]{6}$/.test(pin)) {
        error.textContent = "Please enter a valid 6-digit PIN code.";
        return;
      }
      if (!settings.whatsapp) {
        error.textContent =
          "WhatsApp number is not configured. Please contact the store.";
        return;
      }
      const addressLines = [
        `Customer: ${value("fullName")}`,
        `Mobile: ${mobile}`,
        `Address: ${value("street")}`,
        `Area: ${value("area")}`,
        `City: ${value("city")}`,
        `State: ${value("state")}`,
        `PIN Code: ${pin}`,
        value("landmark") ? `Landmark: ${value("landmark")}` : "",
      ].filter(Boolean);
      const finalMessage = `${ modal.dataset.orderMessage || "" }\n\nDELIVERY DETAILS:\n${addressLines.join("\n")}`;
      const url = `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent( finalMessage )}`;
      window.open(url, "_blank", "noopener,noreferrer");
      close();
      form.reset();
    });
  }
  modal.dataset.orderMessage = orderMessage;
  modal.classList.add("show");
  modal.querySelector('input[name="fullName"]')?.focus();
}

/* ===================== PRODUCT DETAILS ===================== */
function openProduct(id) {
  selectedProduct = products.find((p) => p.id === id);
  selectedSize = "";
  if (!selectedProduct) return;
  const p = selectedProduct,
    sizes = productSizes(p);
  const configured = isSizeStockConfigured(p);
  const discount = discountPercent(p);
  $("#productDetail").innerHTML = `<div class="detail-layout"> <div class="detail-image-wrap"><img src="${esc(p.image || "")}" alt="${esc( p.name )}"> ${ discount ? `<span class="discount-badge detail-discount-badge">${discount}% OFF</span>` : "" } </div> <div><p class="eyebrow">${esc(p.category)}</p><h2>${esc(p.name)}</h2> ${priceMarkup(p, "detail-pricing")} <p>${esc(p.description || "")}</p><p class="eyebrow">SELECT SIZE</p> <div class="size-options">${ sizes.length ? sizes .map((size) => { const qty = sizeStock(p, size); return `<button type="button" data-size="${esc(size)}" ${ !configured || qty <= 0 ? "disabled" : "" }>${esc(size)}${configured ? ` · ${qty}` : ""}</button>`; }) .join("") : '<p class="small-note">Sizes not available.</p>' }</div> <p class="small-note" id="sizeMessage">${ configured ? "Please select your size first." : "Size-wise stock is not set yet. Please contact the store." }</p> <div class="product-action-buttons"><button type="button" class="dark-btn full" id="addToBag" disabled>ADD TO BAG</button> <button type="button" class="dark-btn full" id="orderOnWhatsApp" disabled>ORDER ON WHATSAPP ↗</button></div> </div></div>`;
  const addButton = $("#addToBag"),
    whatsappButton = $("#orderOnWhatsApp"),
    sizeMessage = $("#sizeMessage");
  function updateButtons() {
    const ready =
      Boolean(selectedSize) && configured && sizeStock(p, selectedSize) > 0;
    addButton.disabled = !ready;
    whatsappButton.disabled = !ready;
    sizeMessage.textContent = selectedSize
      ? `Selected size: ${selectedSize} · ${sizeStock( p, selectedSize )} available`
      : configured
      ? "Please select your size first."
      : "Size-wise stock is not set yet. Please contact the store.";
  }
  $$("#productDetail [data-size]").forEach((button) => {
    button.onclick = () => {
      selectedSize = button.dataset.size;
      $$("#productDetail [data-size]").forEach((b) =>
        b.classList.toggle("selected", b === button)
      );
      updateButtons();
    };
  });
  addButton.onclick = () => {
    if (!selectedSize || sizeStock(p, selectedSize) <= 0)
      return toast("Please select an available size");
    const item = cart.find((x) => x.id === p.id && x.size === selectedSize);
    if (item && Number(item.qty) >= sizeStock(p, selectedSize))
      return toast("Maximum stock for this size is already in your bag");
    if (item) item.qty++;
    else cart.push({ id: p.id, size: selectedSize, qty: 1 });
    saveCart();
    renderCart();
    $("#productModal").classList.remove("show");
    toast("Added to your bag!");
  };
  whatsappButton.onclick = () => {
    if (!selectedSize || sizeStock(p, selectedSize) <= 0)
      return toast("Please select an available size");
    if (!settings.whatsapp) return toast("WhatsApp number not configured yet");
    const mrp = mrpOf(p),
      price = priceOf(p),
      discount = discountPercent(p);
    const message = `Hello PURGABHA HOUSE RJ 18!\n\nI want to order this product:\n\nProduct: ${ p.name }\nCategory: ${p.category}\n${ discount ? `MRP: ${money(mrp)}\n` : "" }Price: ${money(price)}${ discount ? `\nDiscount: ${discount}% OFF` : "" }\nSelected Size: ${selectedSize}\nQuantity: 1\n\nPlease confirm availability and delivery details.`;
    openAddressForm(message);
  };
  updateButtons();
  $("#productModal").classList.add("show");
}

/* ===================== CART ===================== */
function renderCart() {
  const count = cart.reduce((sum, item) => sum + number(item.qty), 0);
  $("#cartCount").textContent = count;
  $("#cartItems").innerHTML = cart.length
    ? cart
        .map((item) => {
          const p = products.find((x) => x.id === item.id);
          if (!p) return "";
          const qty = number(item.qty),
            available = sizeStock(p, item.size);
          return `<div class="cart-row"><img src="${esc( p.image || "" )}" alt="${esc(p.name)}"><div> <h4>${esc(p.name)}</h4><p>Size: ${esc(item.size)} · ${money( priceOf(p) )}</p> <div class="qty"><button data-dec="${esc(p.id)}|${esc( item.size )}">−</button>${qty}<button data-inc="${esc(p.id)}|${esc( item.size )}">+</button></div> <small class="cart-stock-note">${available} available in this size</small></div><b>${money( priceOf(p) * qty )}</b></div>`;
        })
        .join("")
    : '<p class="muted">Your bag is empty.</p>';
  const total = cart.reduce((sum, item) => {
    const p = products.find((x) => x.id === item.id);
    return sum + (p ? priceOf(p) * number(item.qty) : 0);
  }, 0);
  $("#cartTotal").textContent = money(total);
  $("#checkoutBtn").disabled = !cart.length || !settings.whatsapp;
  $("#checkoutNote").textContent = settings.whatsapp
    ? "Review your order in WhatsApp."
    : "WhatsApp number will be added by the owner.";
  $$("[data-dec]").forEach((b) => {
    b.onclick = () => changeQty(b.dataset.dec, -1);
  });
  $$("[data-inc]").forEach((b) => {
    b.onclick = () => changeQty(b.dataset.inc, 1);
  });
}
function changeQty(key, delta) {
  const [id, size] = key.split("|");
  const item = cart.find((x) => x.id === id && x.size === size);
  if (!item) return;
  const p = products.find((x) => x.id === id);
  if (delta > 0 && (!p || number(item.qty) >= sizeStock(p, size)))
    return toast("Maximum stock for this size reached");
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter((x) => x !== item);
  saveCart();
  renderCart();
}
$("#cartOpen").onclick = () => {
  $("#cartModal").classList.add("show");
  renderCart();
};
$("#checkoutBtn").onclick = () => {
  if (!settings.whatsapp) return toast("WhatsApp number not set");
  if (!cart.length) return toast("Your bag is empty");
  const lines = [];
  let total = 0;
  for (const item of cart) {
    const p = products.find((x) => x.id === item.id);
    if (
      !p ||
      !isSizeStockConfigured(p) ||
      number(item.qty) > sizeStock(p, item.size)
    ) {
      return toast(
        `Stock changed for ${p?.name || "a product"} (${ item.size }). Please review your bag.`
      );
    }
    const lineTotal = priceOf(p) * number(item.qty);
    total += lineTotal;
    lines.push(
      `${p.name} | Size ${item.size} | Qty ${item.qty} | ${money(lineTotal)}`
    );
  }
  const message = `Hello PURGABHA HOUSE RJ 18!\nI want to place an order:\n\n${lines.join( "\n" )}\n\nTotal: ${money( total )}\nPlease confirm availability and delivery details.`;
  openAddressForm(message);
};

/* ===================== MODALS AND TABS ===================== */
$("#ownerOpen").onclick = () => $("#ownerModal").classList.add("show");
$$("[data-close]").forEach((button) => {
  button.onclick = () => $("#" + button.dataset.close).classList.remove("show");
});
$$(".overlay").forEach((overlay) =>
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay && overlay.id !== "visitorModal")
      overlay.classList.remove("show");
  })
);
$$(".owner-tab").forEach((button) => {
  button.onclick = () => {
    $$(".owner-tab").forEach((b) => b.classList.toggle("active", b === button));
    $$(".owner-panel").forEach((panel) => panel.classList.remove("active"));
    $("#" + button.dataset.tab + "Tab").classList.add("active");
  };
});

/* ===================== AUTHENTICATION ===================== */
$("#ownerLoginForm").onsubmit = async (event) => {
  event.preventDefault();
  $("#loginMessage").textContent = "Signing in...";
  try {
    await signInWithEmailAndPassword(
      auth,
      $("#ownerEmail").value.trim(),
      $("#ownerPassword").value
    );
  } catch (error) {
    console.error(error);
    $("#loginMessage").textContent =
      "Sign in failed. Check your email and password.";
  }
};
onAuthStateChanged(auth, async (user) => {
  if (user && user.uid === OWNER_UID) {
    currentOwner = user;
    $("#ownerLogin").hidden = true;
    $("#ownerDashboard").hidden = false;
    $("#loginMessage").textContent = "";
    renderOwner();
  } else {
    if (user) await signOut(auth);
    currentOwner = null;
    $("#ownerLogin").hidden = false;
    $("#ownerDashboard").hidden = true;
  }
});
$("#ownerLogout").onclick = async () => {
  await signOut(auth);
  toast("Signed out");
};

/* ===================== PUBLIC PRODUCT FEED ===================== */
onSnapshot(
  collection(db, "products"),
  (snapshot) => {
    products = snapshot.docs.map((d) => ({ ...d.data(), id: d.id }));
    renderProducts();
    renderCart();
    renderOwner();
  },
  (error) => {
    console.error("Products listener:", error);
    toast("Could not load products. Check Firestore rules.");
  }
);

/* ===================== CLOUDINARY IMAGE UPLOAD ===================== */
async function uploadProductImage(file) {
  if (!file) throw new Error("Please select a product photo.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPG, PNG or WEBP image.");
  if (file.size > 5 * 1024 * 1024)
    throw new Error("Photo must be smaller than 5 MB.");
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", UPLOAD_PRESET);
  form.append("folder", "purgabha-products");
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: "POST", body: form }
  );
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error?.message || "Photo upload failed.");
  return result.secure_url;
}
$("#imageFile").addEventListener("change", (event) => {
  const file = event.target.files[0],
    preview = $("#imagePreview");
  if (!file) {
    preview.hidden = true;
    return;
  }
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
  $("#uploadStatus").textContent = "Photo selected. Ready to upload.";
});

/* Parse size stock text like: S:5, M:8, L:4, XL:2 */
function parseSizeStock(sizesText, stockText) {
  const sizes = sizesText
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const map = {};
  const pairs = stockText
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  for (const pair of pairs) {
    const match = pair.match(/^(.+?)\s*:\s*(\d+)$/);
    if (!match)
      throw new Error(
        `Invalid stock entry "${pair}". Use format S:5, M:8, L:3.`
      );
    const size = match[1].trim(),
      qty = Number(match[2]);
    if (!sizes.includes(size))
      throw new Error(`Stock size "${size}" is not in the Sizes field.`);
    map[size] = qty;
  }
  for (const size of sizes) if (!(size in map)) map[size] = 0;
  return { sizes, stockBySize: map };
}
$("#productForm").onsubmit = async (event) => {
  event.preventDefault();
  if (!currentOwner || currentOwner.uid !== OWNER_UID)
    return toast("Owner sign in required");
  const form = event.currentTarget,
    data = new FormData(form),
    button = $("#addProductButton"),
    file = data.get("imageFile");
  const mrp = Number(data.get("mrp")),
    price = Number(data.get("price"));
  if (
    !Number.isFinite(mrp) ||
    !Number.isFinite(price) ||
    mrp <= 0 ||
    price <= 0 ||
    price > mrp
  ) {
    return toast(
      "Enter valid prices. Selling price cannot be higher than MRP."
    );
  }
  let stockData;
  try {
    stockData = parseSizeStock(
      String(data.get("sizes")),
      String(data.get("sizeStock"))
    );
  } catch (error) {
    $("#uploadStatus").textContent = error.message;
    return toast(error.message);
  }
  button.disabled = true;
  button.textContent = "UPLOADING PHOTO...";
  $("#uploadStatus").textContent = "Uploading photo to Cloudinary...";
  try {
    const imageUrl = await uploadProductImage(file);
    $("#uploadStatus").textContent = "Saving product...";
    const stockTotal = Object.values(stockData.stockBySize).reduce(
      (a, b) => a + b,
      0
    );
    await addDoc(collection(db, "products"), {
      name: String(data.get("name")).trim(),
      category: data.get("category"),
      mrp,
      price,
      image: imageUrl,
      sizes: stockData.sizes,
      stockBySize: stockData.stockBySize,
      stock: stockTotal,
      description: String(data.get("description") || "").trim(),
      createdAt: serverTimestamp(),
    });
    form.reset();
    $("#imagePreview").hidden = true;
    $("#uploadStatus").textContent = "Product added successfully!";
    toast("Product added!");
  } catch (error) {
    console.error(error);
    $("#uploadStatus").textContent = error.message;
    toast(error.message);
  } finally {
    button.disabled = false;
    button.textContent = "UPLOAD PHOTO & ADD PRODUCT";
  }
};

/* ===================== OWNER INVENTORY ===================== */
function renderOwner() {
  if (!currentOwner) return;
  $("#statProducts").textContent = products.length;
  $("#statStock").textContent = products.reduce(
    (sum, p) => sum + totalStock(p),
    0
  );
  $("#inventoryList").innerHTML = products.length
    ? products
        .map((p) => {
          const configured = isSizeStockConfigured(p);
          const stockText = configured
            ? productSizes(p)
                .map((s) => `${esc(s)}: ${sizeStock(p, s)}`)
                .join(" · ")
            : "Size-wise stock not set";
          const discount = discountPercent(p);
          return `<div class="inventory-row inventory-row-product"> <div class="inventory-product-main"><b>${esc(p.name)}</b><br><small>${esc( p.category )} · MRP ${money(mrpOf(p))} · Selling ${money(priceOf(p))}${ discount ? ` · ${discount}% OFF` : "" }</small><br><small class="inventory-size-stock">${stockText}</small></div> <div class="inventory-actions"><button data-stock="${esc( p.id )}">Edit size stock</button><button data-price="${esc( p.id )}">Edit prices</button><button data-del="${esc( p.id )}">Delete</button></div> </div>`;
        })
        .join("")
    : '<p class="muted">No products added yet.</p>';

  $$("[data-stock]").forEach((button) => {
    button.onclick = async () => {
      const p = products.find((x) => x.id === button.dataset.stock);
      if (!p) return;
      const sizes = productSizes(p);
      if (!sizes.length)
        return toast("This product has no sizes. Edit the product data first.");
      const existing = isSizeStockConfigured(p) ? p.stockBySize : {};
      const newMap = {};
      for (const size of sizes) {
        const value = prompt(
          `Enter available stock for size ${size}:`,
          existing[size] ?? 0
        );
        if (value === null) return;
        if (!/^\d+$/.test(value.trim()))
          return toast(`Enter a whole number for size ${size}`);
        newMap[size] = Number(value);
      }
      try {
        const stock = Object.values(newMap).reduce((a, b) => a + b, 0);
        await updateDoc(doc(db, "products", p.id), {
          stockBySize: newMap,
          stock,
        });
        toast("Size-wise stock updated");
      } catch (error) {
        console.error(error);
        toast("Could not update size stock");
      }
    };
  });
  $$("[data-price]").forEach((button) => {
    button.onclick = async () => {
      const p = products.find((x) => x.id === button.dataset.price);
      if (!p) return;
      const mrpInput = prompt("Enter MRP (₹):", mrpOf(p));
      if (mrpInput === null) return;
      const priceInput = prompt("Enter selling price (₹):", priceOf(p));
      if (priceInput === null) return;
      const mrp = Number(mrpInput),
        price = Number(priceInput);
      if (
        !Number.isFinite(mrp) ||
        !Number.isFinite(price) ||
        mrp <= 0 ||
        price <= 0 ||
        price > mrp
      ) {
        return toast(
          "Invalid prices. Selling price must be equal to or below MRP."
        );
      }
      try {
        await updateDoc(doc(db, "products", p.id), { mrp, price });
        toast("Prices updated. Discount recalculated automatically.");
      } catch (error) {
        console.error(error);
        toast("Could not update prices");
      }
    };
  });
  $$("[data-del]").forEach((button) => {
    button.onclick = async () => {
      if (!confirm("Delete this product?")) return;
      try {
        await deleteDoc(doc(db, "products", button.dataset.del));
        toast("Product deleted");
      } catch (error) {
        console.error(error);
        toast("Could not delete product");
      }
    };
  });
}

/* ===================== STORE SETTINGS ===================== */
async function loadSettings() {
  try {
    const result = await getDoc(doc(db, "settings", "store"));
    if (result.exists()) settings = { ...settings, ...result.data() };
    $("#ownerWhatsApp").value = settings.whatsapp || "";
    $("#ownerTagline").value = settings.tagline || "";
    $("#supportStatus").textContent = settings.whatsapp
      ? "WhatsApp support is configured."
      : "WhatsApp number not configured yet.";
    renderProducts();
    renderCart();
  } catch (error) {
    console.error(error);
    toast("Could not load store settings");
  }
}
loadSettings();
$("#saveWhatsApp").onclick = async () => {
  const numberValue = $("#ownerWhatsApp").value.replace(/\D/g, "");
  if (numberValue && numberValue.length < 10)
    return toast("Enter a valid number with country code");
  try {
    await setDoc(
      doc(db, "settings", "store"),
      { whatsapp: numberValue },
      { merge: true }
    );
    settings.whatsapp = numberValue;
    renderProducts();
    renderCart();
    $("#supportStatus").textContent = numberValue
      ? "WhatsApp support is configured."
      : "WhatsApp number not configured yet.";
    toast("WhatsApp number saved");
  } catch (error) {
    console.error(error);
    toast("Could not save WhatsApp number");
  }
};
$("#saveTagline").onclick = async () => {
  const tagline = $("#ownerTagline").value.trim();
  try {
    await setDoc(doc(db, "settings", "store"), { tagline }, { merge: true });
    settings.tagline = tagline;
    toast("Tagline saved");
  } catch (error) {
    console.error(error);
    toast("Could not save tagline");
  }
};
$("#supportWhatsApp").onclick = () => {
  if (!settings.whatsapp) return toast("WhatsApp number is not configured yet");
  window.open(
    `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent( "Hello PURGABHA HOUSE RJ 18, I need help." )}`,
    "_blank",
    "noopener"
  );
};

$("#year").textContent = new Date().getFullYear();
renderProducts();
renderCart();
