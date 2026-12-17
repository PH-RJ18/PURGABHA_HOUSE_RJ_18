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

/* ===================== EDIT YOUR 7 HOME PHOTOS HERE ===================== */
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

let settings = {
  whatsapp: "",
  tagline: "Streetwear for everyday expression.",
};

let selectedProduct = null;
let selectedSize = "";
let currentOwner = null;

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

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

  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => el.classList.remove("show"), 2800);
}

function saveCart() {
  localStorage.setItem("ph_cart", JSON.stringify(cart));
}

function setPhotoPlaceholders() {
  $("#heroPhoto").src = STORE_PHOTOS.photo1;
  $("#collectionPhoto1").src = STORE_PHOTOS.photo2;
  $("#collectionPhoto2").src = STORE_PHOTOS.photo3;
  $("#photo4").src = STORE_PHOTOS.photo4;
  $("#photo5").src = STORE_PHOTOS.photo5;
  $("#photo6").src = STORE_PHOTOS.photo6;
  $("#photo7").src = STORE_PHOTOS.photo7;
}

setPhotoPlaceholders();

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

  $("#visitorModal").classList.add("show");
}

$("#visitorForm").addEventListener("submit", async (event) => {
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

  const page = $("#" + name + "Page");
  if (page) page.classList.add("active");

  $$(".navlink").forEach((b) =>
    b.classList.toggle("active", b.dataset.page === name)
  );

  $(".desktop-nav").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (name === "explore") renderProducts();
}

$$("[data-page]").forEach((button) =>
  button.addEventListener("click", () => showPage(button.dataset.page))
);

$("#menuToggle").onclick = () => $(".desktop-nav").classList.toggle("open");

/* ===================== PRODUCT DISPLAY ===================== */
function productCard(p) {
  const inStock = Number(p.stock) > 0;

  return ` <article class="product-card" data-id="${esc(p.id)}"> <img src="${esc(p.image || "")}" alt="${esc(p.name)}" loading="lazy" > <div class="product-info"> <div> <h3>${esc(p.name)}</h3> <p>${esc(p.category)}</p> <div class="stock-label"> ${inStock ? Number(p.stock) + " IN STOCK" : "OUT OF STOCK"} </div> </div> <span class="price">${money(p.price)}</span> </div> <button type="button" class="dark-btn full view-details-btn" ${!inStock ? "disabled" : ""} > VIEW DETAILS ↗ </button> </article> `;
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

  if (sort === "low") {
    list.sort((a, b) => Number(a.price) - Number(b.price));
  }

  if (sort === "high") {
    list.sort((a, b) => Number(b.price) - Number(a.price));
  }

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

      const card = button.closest(".product-card");
      if (card) openProduct(card.dataset.id);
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
  let modal = document.getElementById("deliveryAddressModal");

  if (!modal) {
    modal = document.createElement("div");
    modal.id = "deliveryAddressModal";
    modal.innerHTML = ` <div class="delivery-address-backdrop"> <section class="delivery-address-panel" role="dialog" aria-modal="true" aria-labelledby="deliveryAddressTitle"> <button type="button" class="delivery-address-close" id="deliveryAddressClose" aria-label="Close">×</button> <p class="eyebrow">PURGABHA HOUSE RJ 18</p> <h2 id="deliveryAddressTitle">DELIVERY ADDRESS</h2> <p class="delivery-address-intro">Enter your details to continue your order on WhatsApp.</p> <form id="deliveryAddressForm"> <label>Full name<input name="fullName" autocomplete="name" maxlength="80" required placeholder="Your full name"></label> <label>Mobile number<input name="mobile" type="tel" inputmode="numeric" autocomplete="tel" maxlength="15" required placeholder="10-digit mobile number"></label> <label>House / Flat / Street<input name="street" autocomplete="street-address" maxlength="180" required placeholder="House number, street name"></label> <label>Area / Locality<input name="area" maxlength="100" required placeholder="Area or locality"></label> <div class="delivery-address-grid"> <label>City<input name="city" autocomplete="address-level2" maxlength="80" required placeholder="City"></label> <label>State<input name="state" autocomplete="address-level1" maxlength="80" required placeholder="State"></label> </div> <div class="delivery-address-grid"> <label>PIN code<input name="pin" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required placeholder="6-digit PIN"></label> <label>Landmark <span>(optional)</span><input name="landmark" maxlength="120" placeholder="Nearby landmark"></label> </div> <p class="delivery-address-error" id="deliveryAddressError" role="alert"></p> <button type="submit" class="dark-btn full" id="deliveryAddressSubmit">CONTINUE TO WHATSAPP ↗</button> <p class="delivery-address-privacy">Your address is used to prepare this WhatsApp order and is not saved by this form.</p> </form> </section> </div>`;
    document.body.appendChild(modal);

    const style = document.createElement("style");
    style.id = "deliveryAddressStyles";
    style.textContent = ` #deliveryAddressModal{position:fixed;inset:0;z-index:10050;display:none;font-family:inherit} #deliveryAddressModal.show{display:block} .delivery-address-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.68);display:flex;align-items:center;justify-content:center;padding:18px;overflow-y:auto} .delivery-address-panel{position:relative;background:#f7f4ee;color:#171717;width:min(100%,560px);max-height:92vh;overflow-y:auto;padding:30px;border-radius:12px;box-shadow:0 20px 70px rgba(0,0,0,.3)} .delivery-address-panel h2{margin:5px 35px 8px 0;font-size:25px} .delivery-address-intro,.delivery-address-privacy{font-size:13px;opacity:.72;line-height:1.5} .delivery-address-close{position:absolute;right:17px;top:12px;border:0;background:transparent;font-size:30px;cursor:pointer;color:inherit} #deliveryAddressForm{display:grid;gap:13px;margin-top:18px} #deliveryAddressForm label{display:grid;gap:6px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase} #deliveryAddressForm label span{font-weight:400;text-transform:none;letter-spacing:0} #deliveryAddressForm input{width:100%;min-width:0;padding:12px;border:1px solid #c9c4bb;border-radius:5px;background:#fff;color:#171717;font:inherit;font-size:14px;box-sizing:border-box} .delivery-address-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px} .delivery-address-error{color:#b42318;font-size:13px;margin:0;min-height:0} .delivery-address-privacy{text-align:center;margin:0} @media(max-width:480px){.delivery-address-panel{padding:24px 18px}.delivery-address-grid{grid-template-columns:1fr}} `;
    document.head.appendChild(style);

    const close = () => modal.classList.remove("show");
    modal
      .querySelector("#deliveryAddressClose")
      .addEventListener("click", close);
    modal
      .querySelector(".delivery-address-backdrop")
      .addEventListener("click", (event) => {
        if (event.target === event.currentTarget) close();
      });
    modal
      .querySelector("#deliveryAddressForm")
      .addEventListener("submit", (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const value = (key) => String(data.get(key) || "").trim();
        const mobile = value("mobile").replace(/[\s()+-]/g, "");
        const pin = value("pin");
        const error = modal.querySelector("#deliveryAddressError");

        if (!/^[0-9]{10,13}$/.test(mobile)) {
          error.textContent =
            "Please enter a valid mobile number (10–13 digits).";
          return;
        }
        if (!/^[0-9]{6}$/.test(pin)) {
          error.textContent = "Please enter a valid 6-digit PIN code.";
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
        const finalMessage = `${orderMessage}\n\nDELIVERY DETAILS:\n${addressLines.join( "\n" )}`;

        if (!settings.whatsapp) {
          error.textContent =
            "WhatsApp number is not configured. Please contact the store.";
          return;
        }

        const whatsappUrl = `https://wa.me/${ settings.whatsapp }?text=${encodeURIComponent(finalMessage)}`;
        window.open(whatsappUrl, "_blank", "noopener,noreferrer");
        close();
        form.reset();
      });
  }

  modal.classList.add("show");
  const firstInput = modal.querySelector('input[name="fullName"]');
  if (firstInput) firstInput.focus();
}

/* ===================== PRODUCT DETAILS ===================== */
function openProduct(id) {
  selectedProduct = products.find((p) => p.id === id);
  selectedSize = "";

  if (!selectedProduct) return;

  const p = selectedProduct;
  const inStock = Number(p.stock) > 0;
  const sizes = Array.isArray(p.sizes) ? p.sizes : [];

  $("#productDetail").innerHTML = ` <div class="detail-layout"> <img src="${esc(p.image || "")}" alt="${esc(p.name)}" > <div> <p class="eyebrow">${esc(p.category)}</p> <h2>${esc(p.name)}</h2> <div class="detail-price">${money(p.price)}</div> <p>${esc(p.description || "")}</p> <p class="eyebrow">SELECT SIZE</p> <div class="size-options"> ${ sizes.length ? sizes .map( (size) => ` <button type="button" data-size="${esc(size)}" ${!inStock ? "disabled" : ""} > ${esc(size)} </button> ` ) .join("") : '<p class="small-note">Sizes not available.</p>' } </div> <p class="small-note" id="sizeMessage"> ${ inStock ? "Please select your size first." : "Currently out of stock." } </p> <div class="product-action-buttons"> <button type="button" class="dark-btn full" id="addToBag" disabled > ADD TO BAG </button> <button type="button" class="dark-btn full" id="orderOnWhatsApp" disabled > ORDER ON WHATSAPP ↗ </button> </div> </div> </div> `;

  const addButton = $("#addToBag");
  const whatsappButton = $("#orderOnWhatsApp");
  const sizeMessage = $("#sizeMessage");

  function updateButtons() {
    const ready = Boolean(selectedSize) && inStock;

    addButton.disabled = !ready;
    whatsappButton.disabled = !ready;

    sizeMessage.textContent = selectedSize
      ? `Selected size: ${selectedSize}`
      : inStock
      ? "Please select your size first."
      : "Currently out of stock.";
  }

  // SIZE SELECTION
  $$("#productDetail [data-size]").forEach((button) => {
    button.onclick = () => {
      selectedSize = button.dataset.size;

      $$("#productDetail [data-size]").forEach((b) => {
        b.classList.toggle("selected", b === button);
      });

      updateButtons();
    };
  });

  // ADD TO BAG
  addButton.onclick = () => {
    if (!selectedSize) {
      return toast("Please select a size first");
    }

    if (!inStock) {
      return toast("This product is out of stock");
    }

    const totalInCart = cart
      .filter((item) => item.id === p.id)
      .reduce((sum, item) => sum + Number(item.qty || 0), 0);

    if (totalInCart >= Number(p.stock)) {
      return toast("Maximum available stock is already in your bag");
    }

    const item = cart.find((x) => x.id === p.id && x.size === selectedSize);

    if (item) {
      item.qty++;
    } else {
      cart.push({
        id: p.id,
        size: selectedSize,
        qty: 1,
      });
    }

    saveCart();
    renderCart();

    $("#productModal").classList.remove("show");
    toast("Added to your bag!");
  };

  // ORDER DIRECTLY ON WHATSAPP
  whatsappButton.onclick = () => {
    if (!selectedSize) {
      return toast("Please select a size first");
    }

    if (!inStock) {
      return toast("This product is out of stock");
    }

    if (!settings.whatsapp) {
      return toast("WhatsApp number not configured yet");
    }

    const message =
      `Hello PURGABHA HOUSE RJ 18!\n\n` +
      `I want to order this product:\n\n` +
      `Product: ${p.name}\n` +
      `Category: ${p.category}\n` +
      `Price: ${money(p.price)}\n` +
      `Selected Size: ${selectedSize}\n` +
      `Quantity: 1\n\n` +
      `Please confirm availability and delivery details.`;

    openAddressForm(message);
  };

  updateButtons();

  $("#productModal").classList.add("show");
}

/* ===================== CART ===================== */
function renderCart() {
  const count = cart.reduce((sum, item) => sum + Number(item.qty || 0), 0);

  $("#cartCount").textContent = count;

  $("#cartItems").innerHTML = cart.length
    ? cart
        .map((item) => {
          const p = products.find((x) => x.id === item.id);
          if (!p) return "";

          return ` <div class="cart-row"> <img src="${esc(p.image || "")}" alt="${esc(p.name)}"> <div> <h4>${esc(p.name)}</h4> <p>Size: ${esc(item.size)} · ${money(p.price)}</p> <div class="qty"> <button data-dec="${esc(p.id)}|${esc(item.size)}">−</button> ${item.qty} <button data-inc="${esc(p.id)}|${esc(item.size)}">+</button> </div> </div> <b>${money(Number(p.price) * Number(item.qty))}</b> </div> `;
        })
        .join("")
    : '<p class="muted">Your bag is empty.</p>';

  const total = cart.reduce((sum, item) => {
    const p = products.find((x) => x.id === item.id);
    return sum + (p ? Number(p.price) * Number(item.qty) : 0);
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

  if (delta > 0 && p) {
    const totalInCart = cart
      .filter((x) => x.id === id)
      .reduce((sum, x) => sum + Number(x.qty || 0), 0);

    if (totalInCart >= Number(p.stock)) {
      return toast("Maximum available stock reached");
    }
  }

  item.qty += delta;

  if (item.qty <= 0) {
    cart = cart.filter((x) => x !== item);
  }

  saveCart();
  renderCart();
}

$("#cartOpen").onclick = () => {
  $("#cartModal").classList.add("show");
  renderCart();
};

$("#checkoutBtn").onclick = () => {
  if (!settings.whatsapp) {
    return toast("WhatsApp number not set");
  }

  const lines = cart
    .map((item) => {
      const p = products.find((x) => x.id === item.id);

      return p
        ? `${p.name} | Size ${item.size} | Qty ${item.qty} | ${money( p.price * item.qty )}`
        : "";
    })
    .filter(Boolean);

  const total = cart.reduce((sum, item) => {
    const p = products.find((x) => x.id === item.id);
    return sum + (p ? p.price * item.qty : 0);
  }, 0);

  const message =
    `Hello PURGABHA HOUSE RJ 18!\n` +
    `I want to place an order:\n` +
    `${lines.join("\n")}\n` +
    `Total: ${money(total)}\n` +
    `Please confirm availability and delivery details.`;

  openAddressForm(message);
};

/* ===================== MODALS AND TABS ===================== */
$("#ownerOpen").onclick = () => $("#ownerModal").classList.add("show");

$$("[data-close]").forEach((button) => {
  button.onclick = () => $("#" + button.dataset.close).classList.remove("show");
});

$$(".overlay").forEach((overlay) => {
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay && overlay.id !== "visitorModal") {
      overlay.classList.remove("show");
    }
  });
});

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
    products = snapshot.docs.map((d) => ({
      ...d.data(),
      id: d.id,
    }));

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
  if (!file) {
    throw new Error("Please select a product photo.");
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG or WEBP image.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Photo must be smaller than 5 MB.");
  }

  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", UPLOAD_PRESET);
  form.append("folder", "purgabha-products");

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: form,
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error?.message || "Photo upload failed.");
  }

  return result.secure_url;
}

$("#imageFile").addEventListener("change", (event) => {
  const file = event.target.files[0];
  const preview = $("#imagePreview");

  if (!file) {
    preview.hidden = true;
    return;
  }

  preview.src = URL.createObjectURL(file);
  preview.hidden = false;

  $("#uploadStatus").textContent = "Photo selected. Ready to upload.";
});

$("#productForm").onsubmit = async (event) => {
  event.preventDefault();

  if (!currentOwner || currentOwner.uid !== OWNER_UID) {
    return toast("Owner sign in required");
  }

  const form = event.currentTarget;
  const data = new FormData(form);
  const button = $("#addProductButton");
  const file = data.get("imageFile");

  button.disabled = true;
  button.textContent = "UPLOADING PHOTO...";
  $("#uploadStatus").textContent = "Uploading photo to Cloudinary...";

  try {
    const imageUrl = await uploadProductImage(file);

    $("#uploadStatus").textContent = "Saving product...";

    await addDoc(collection(db, "products"), {
      name: String(data.get("name")).trim(),
      category: data.get("category"),
      price: Number(data.get("price")),
      image: imageUrl,
      sizes: String(data.get("sizes"))
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
      stock: Number(data.get("stock")),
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
    (sum, p) => sum + Number(p.stock || 0),
    0
  );

  $("#inventoryList").innerHTML = products.length
    ? products
        .map(
          (p) => ` <div class="inventory-row"> <span> <b>${esc(p.name)}</b><br> <small>${esc(p.category)} · ${money(p.price)}</small> </span> <span>Stock: <b>${Number(p.stock || 0)}</b></span> <span> <button data-stock="${esc(p.id)}">Update stock</button> <button data-del="${esc(p.id)}">Delete</button> </span> </div> `
        )
        .join("")
    : '<p class="muted">No products added yet.</p>';

  $$("[data-stock]").forEach((button) => {
    button.onclick = async () => {
      const p = products.find((x) => x.id === button.dataset.stock);

      const value = prompt("Enter new stock quantity:", p?.stock ?? 0);

      if (value === null || value.trim() === "") return;

      const stock = Number(value);

      if (!Number.isInteger(stock) || stock < 0) {
        return toast("Enter a valid stock quantity");
      }

      try {
        await updateDoc(doc(db, "products", button.dataset.stock), { stock });

        toast("Stock updated");
      } catch (error) {
        console.error(error);
        toast("Could not update stock");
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

    if (result.exists()) {
      settings = { ...settings, ...result.data() };
    }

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
  const number = $("#ownerWhatsApp").value.replace(/\D/g, "");

  if (number && number.length < 10) {
    return toast("Enter a valid number with country code");
  }

  try {
    await setDoc(
      doc(db, "settings", "store"),
      { whatsapp: number },
      { merge: true }
    );

    settings.whatsapp = number;

    renderProducts();
    renderCart();

    $("#supportStatus").textContent = number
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
  if (!settings.whatsapp) {
    return toast("WhatsApp number is not configured yet");
  }

  window.open(
    `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent( "Hello PURGABHA HOUSE RJ 18, I need help." )}`,
    "_blank",
    "noopener"
  );
};

/* ===================== FOOTER YEAR ===================== */
$("#year").textContent = new Date().getFullYear();

renderProducts();
renderCart();
