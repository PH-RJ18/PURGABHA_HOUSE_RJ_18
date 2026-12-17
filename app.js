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

    window.open(
      `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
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

  window.open(
    `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(message)}`,
    "_blank",
    "noopener"
  );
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
