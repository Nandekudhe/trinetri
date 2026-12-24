/* ==========================================================================
   trial — Interactive HOT Carousel (GSAP + CustomEase) & Navigation
   ========================================================================== */

gsap.registerPlugin(CustomEase);

const HOT_EASE = CustomEase.create("hotEase", "0.51, 0, 0, 0.98");
const TRANSITION_DURATION = 1.4; // 1400ms exact duration from Figma recording

/* Exact four products in NEXT order, looping */
const PRODUCTS = [
  {
    id: "mainka",
    title: "Mainka",
    price: "₹699.00",
    priceNum: 699,
    rating: "4.7",
    reviews: "(650 Reviews)",
    sizes: ["XS", "S", "M", "L"],
    description:
      "Halter neck kurti with tie-up at neck, backless design. Snug fit at bust pad & waist for a sleek, flattering look.",
    image: "assets/hot_1.png",
    alt: "Mainka — green and white chevron halter kurti with wide-leg washed blue jeans",
    headScale: 1.0,
    headCenterFrac: 582 / 1200,
  },
  {
    id: "princess-bella",
    title: "Princess bella🎀",
    price: "₹599.00",
    priceNum: 599,
    rating: "4.7",
    reviews: "(650 Reviews)",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    description: "Every size available in limited stock.",
    image: "assets/hot_2.png",
    alt: "Princess bella — pale yellow cap with pink and cream paisley bell-sleeve kurti and studded jeans",
    headScale: 1.05,
    headCenterFrac: 628 / 1200,
  },
  {
    id: "kalyani",
    title: "Kalyani 🔱",
    price: "₹599.00",
    priceNum: 599,
    rating: "4.7",
    reviews: "(650 Reviews)",
    sizes: ["XS", "S", "M", "L"],
    description:
      "Full churidar sleeves with an elegant square neckline. Simple, classy & perfect for a graceful everyday look.",
    image: "assets/hot_3.png",
    alt: "Kalyani — navy blue and white floral print square-neck full-sleeve kurti",
    headScale: 0.98,
    headCenterFrac: 612 / 1200,
  },
  {
    id: "kumkum",
    title: "kumkum🎀",
    price: "₹399.00",
    priceNum: 399,
    rating: "4.7",
    reviews: "(650 Reviews)",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    description: "",
    image: "assets/hot_4.png",
    alt: "kumkum — deep maroon elephant-print sleeveless strap kurti with black trousers",
    headScale: 0.95,
    headCenterFrac: 609 / 1200,
  },
];

const CART_STORAGE_KEY = "trial_cart_v1";

/* Canvas percentage slot table (of 1440 x 822 canvas; left stage is 0..60.6%):
   Slot 0 (main):    cx = 40% canvas, top = 19%, width = 29% (height = 81%), blur = 0px
   Slot 1 (queued):  cx = 17% canvas, top = 57%, width = 16% (height = 43%), blur = 4px
   Slot 2 (far):     cx =  4% canvas, top = 79%, width =  8% (height = 21%), blur = 5px
   Slot 3 (waiting): off left edge,   top = 85%, width =  6% (height = 15%), blur = 5px
*/
const STAGE_WIDTH_FRAC = 0.606; // left stage = 60.6% of 1440px canvas

const DESKTOP_SLOTS = [
  // Slot 0 — main
  { cxStageFrac: 0.40 / STAGE_WIDTH_FRAC, heightFrac: 0.81, blur: 0, z: 4 },
  // Slot 1 — queued
  { cxStageFrac: 0.17 / STAGE_WIDTH_FRAC, heightFrac: 0.43, blur: 4, z: 3 },
  // Slot 2 — far
  { cxStageFrac: 0.04 / STAGE_WIDTH_FRAC, heightFrac: 0.21, blur: 5, z: 2 },
  // Slot 3 — waiting (completely off left edge)
  { cxStageFrac: -0.14 / STAGE_WIDTH_FRAC, heightFrac: 0.15, blur: 5, z: 1 },
];

const DESKTOP_EXIT_RIGHT = {
  cxStageFrac: 1.48,
  heightFrac: 0.81,
  blur: 0,
  z: 5,
};

// Mobile stacked layout keeps the exact same slot hierarchy & motion
const MOBILE_SLOTS = [
  { cxStageFrac: 0.56, heightFrac: 0.82, blur: 0, z: 4 },
  { cxStageFrac: 0.22, heightFrac: 0.44, blur: 4, z: 3 },
  { cxStageFrac: 0.04, heightFrac: 0.24, blur: 5, z: 2 },
  { cxStageFrac: -0.26, heightFrac: 0.16, blur: 5, z: 1 },
];

const MOBILE_EXIT_RIGHT = {
  cxStageFrac: 1.62,
  heightFrac: 0.82,
  blur: 0,
  z: 5,
};

// Base PNG aspect ratio (1200 x 1500)
const IMG_ASPECT = 1200 / 1500;

/* State */
let activeIndex = 0; // Start: Mira=slot0, Elara=slot1, Hazel=slot2, Luna=slot3
let isAnimating = false;
let bagCount = 0;

/* DOM refs */
const hotStage = document.getElementById("hotStage");
const hotModelsLayer = document.getElementById("hotModelsLayer");
const hotSlidesViewport = document.getElementById("hotSlidesViewport");
const hotPrevBtn = document.getElementById("hotPrevBtn");
const hotNextBtn = document.getElementById("hotNextBtn");
const bagBadge = document.getElementById("bagBadge");

const modelEls = [];
const slideEls = [];

function isMobileLayout() {
  return window.innerWidth < 768;
}

function getSlotTable() {
  return isMobileLayout()
    ? { slots: MOBILE_SLOTS, exitRight: MOBILE_EXIT_RIGHT }
    : { slots: DESKTOP_SLOTS, exitRight: DESKTOP_EXIT_RIGHT };
}

/**
 * Compute GPU-only transform state (x, scale, blur, zIndex) for a given model in a given slot.
 * Each model <img> keeps a fixed base layout box matching Slot 0 (1200x1500 scaled to heightFrac=0.81),
 * so every transition between slots animates ONLY transform (x, scale) and filter (blur).
 */
function getBaseDimensions() {
  const stageW = hotStage.clientWidth;
  const stageH = hotStage.clientHeight;
  const { slots } = getSlotTable();
  const baseH = stageH * slots[0].heightFrac;
  const baseW = baseH * IMG_ASPECT;
  return { stageW, stageH, baseW, baseH, baseHeightFrac: slots[0].heightFrac };
}

function computeModelTransform(modelIndex, slotDef) {
  const product = PRODUCTS[modelIndex];
  const { stageW, baseW, baseHeightFrac } = getBaseDimensions();

  // Combine slot size ratio with per-model head normalization scale
  const scale = (slotDef.heightFrac / baseHeightFrac) * product.headScale;

  // Align the model's actual head center horizontally onto slotDef.cxStageFrac * stageW
  // With transform-origin: center bottom, element center x is (baseW * 0.5 + x),
  // and head offset from element center is (product.headCenterFrac - 0.5) * baseW * scale.
  const targetCenterX = slotDef.cxStageFrac * stageW;
  const headOffset = (product.headCenterFrac - 0.5) * baseW * scale;
  const x = targetCenterX - baseW * 0.5 - headOffset;

  return {
    x,
    y: 0,
    scale,
    filter: `blur(${slotDef.blur}px)`,
    zIndex: slotDef.z,
  };
}

function layoutModelElementsBase() {
  const { baseW, baseH } = getBaseDimensions();
  modelEls.forEach((el) => {
    el.style.width = `${baseW}px`;
    el.style.height = `${baseH}px`;
  });
}

function applyAllSlotsInstant() {
  layoutModelElementsBase();
  const { slots } = getSlotTable();
  for (let i = 0; i < PRODUCTS.length; i++) {
    const slotIdx = (i - activeIndex + PRODUCTS.length) % PRODUCTS.length;
    const tf = computeModelTransform(i, slots[slotIdx]);
    // Queued visible models (slot 1 & slot 2) are directly tappable/clickable to advance!
    modelEls[i].classList.toggle("is-clickable-queue", slotIdx === 1 || slotIdx === 2);
    gsap.set(modelEls[i], {
      x: tf.x,
      y: tf.y,
      scale: tf.scale,
      filter: tf.filter,
      zIndex: tf.zIndex,
      force3D: true,
    });
  }
}

/* Build DOM for models and slides */
function starSVG() {
  return `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.6l2.58 5.23 5.77.84-4.18 4.07.99 5.75L10 14.77l-5.16 2.72.99-5.75-4.18-4.07 5.77-.84L10 1.6z"/></svg>`;
}

function cartSVG() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17.5" cy="19.5" r="1.4"/><path d="M3 4h2.2l2.1 10.6a1.5 1.5 0 001.47 1.2h8.8a1.5 1.5 0 001.45-1.14L21 8H6.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function initHotDOM() {
  PRODUCTS.forEach((product, idx) => {
    // Model image (single file reused in every slot)
    const img = document.createElement("img");
    img.src = product.image;
    img.alt = product.alt;
    img.className = "hot-model-item";
    img.dataset.modelIndex = String(idx);
    img.decoding = "async";
    img.draggable = false;
    // Tap/click on a queued model switches smoothly one step forward!
    img.addEventListener("click", () => {
      if (isAnimating || suppressTapAfterDrag) return;
      const slotIdx = (idx - activeIndex + PRODUCTS.length) % PRODUCTS.length;
      if (slotIdx === 1 || slotIdx === 2) {
        transitionHot("next");
      }
    });
    hotModelsLayer.appendChild(img);
    modelEls.push(img);

    // Product slide panel
    const slide = document.createElement("article");
    slide.className = "hot-slide";
    slide.dataset.slideIndex = String(idx);
    slide.setAttribute("aria-hidden", idx === 0 ? "false" : "true");

    const defaultSize = product.sizes.includes("M") ? "M" : product.sizes[0];
    const sizeButtonsHTML = product.sizes
      .map(
        (sz) =>
          `<button type="button" class="size-btn${sz === defaultSize ? " selected" : ""}" data-size="${sz}">${sz}</button>`
      )
      .join("");

    const descHTML = product.description
      ? `<p class="product-description">${product.description}</p>`
      : "";

    slide.innerHTML = `
      <div class="hot-slide-body">
        <a href="#home" class="back-home-link">← BACK TO HOME</a>

        <div class="product-rating" aria-label="Rated ${product.rating} out of 5 stars, ${product.reviews}">
          <span class="stars">${starSVG().repeat(5)}</span>
          <span class="rating-score">${product.rating}</span>
          <span class="rating-count">${product.reviews}</span>
        </div>

        <h2 class="product-title">${product.title}</h2>
        <p class="product-price">${product.price}</p>

        <div class="selector-group">
          <p class="selector-label">SELECT SIZE</p>
          <div class="size-options">${sizeButtonsHTML}</div>
        </div>

        ${descHTML}
      </div>

      <div class="hot-actions">
        <button type="button" class="hot-buy-now-btn js-coming-soon">BUY NOW</button>
        <button type="button" class="add-to-cart-btn">
          <span>ADD TO CART</span>
          ${cartSVG()}
        </button>
      </div>
    `;

    // Interactive size selection
    let selectedSize = defaultSize;
    slide.querySelectorAll(".size-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedSize = btn.dataset.size;
        slide.querySelectorAll(".size-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
      });
    });

    // Interactive Add to Cart -> persists product + selected size into localStorage cart
    slide.querySelector(".add-to-cart-btn").addEventListener("click", () => {
      addToCart({
        id: product.id,
        name: product.title,
        size: selectedSize,
        priceNum: product.priceNum,
        image: product.image,
      });
    });

    hotSlidesViewport.appendChild(slide);
    slideEls.push(slide);
  });

  // Initial panel state: slide 0 visible at xPercent 0, others parked off-left
  slideEls.forEach((s, idx) => {
    gsap.set(s, {
      xPercent: idx === 0 ? 0 : -100,
      zIndex: idx === 0 ? 2 : 1,
      visibility: idx === 0 ? "visible" : "hidden",
    });
  });

  applyAllSlotsInstant();
}

/**
 * Trigger exact 1400ms cubic-bezier(0.51, 0, 0, 0.98) transition.
 * direction: "next" | "prev"
 */
function transitionHot(direction) {
  if (isAnimating) return;
  isAnimating = true;

  const total = PRODUCTS.length;
  const oldIndex = activeIndex;
  const newIndex =
    direction === "next" ? (activeIndex + 1) % total : (activeIndex - 1 + total) % total;

  const { slots, exitRight } = getSlotTable();
  layoutModelElementsBase();

  const tl = gsap.timeline({
    defaults: {
      duration: TRANSITION_DURATION,
      ease: HOT_EASE,
      force3D: true,
    },
    onComplete: () => {
      activeIndex = newIndex;

      // Instantly park non-visible slides cleanly and reset model z-order/positions
      slideEls.forEach((s, idx) => {
        s.classList.remove("is-sliding");
        if (idx === activeIndex) {
          gsap.set(s, { xPercent: 0, zIndex: 2, visibility: "visible" });
          s.setAttribute("aria-hidden", "false");
        } else {
          gsap.set(s, { xPercent: -100, zIndex: 1, visibility: "hidden" });
          s.setAttribute("aria-hidden", "true");
        }
      });

      // Instantly move the model that exited right to slot 3 (out of sight, never crosses back!)
      applyAllSlotsInstant();
      isAnimating = false;
    },
  });

  if (direction === "next") {
    // MODELS:
    // slot 0 -> exit right (clipped by stage edge)
    // slot 1 -> slot 0 (scales up, blur -> 0)
    // slot 2 -> slot 1
    // slot 3 -> slot 2 (enters from left)
    for (let i = 0; i < total; i++) {
      const currSlot = (i - oldIndex + total) % total;
      const targetDef = currSlot === 0 ? exitRight : slots[currSlot - 1];
      const toTf = computeModelTransform(i, targetDef);

      gsap.set(modelEls[i], { zIndex: currSlot === 0 ? 5 : targetDef.z });
      tl.to(
        modelEls[i],
        {
          x: toTf.x,
          y: toTf.y,
          scale: toTf.scale,
          filter: toTf.filter,
        },
        0
      );
    }

    // RIGHT PANEL FILMSTRIP (NO fade, edge-to-edge including Add to Cart bar):
    // Current leaves to the RIGHT (0 -> +100%), next enters from the LEFT (-100% -> 0)
    const outSlide = slideEls[oldIndex];
    const inSlide = slideEls[newIndex];
    outSlide.classList.add("is-sliding");
    inSlide.classList.add("is-sliding");
    gsap.set(outSlide, { xPercent: 0, zIndex: 2, visibility: "visible" });
    gsap.set(inSlide, { xPercent: -100, zIndex: 3, visibility: "visible" });

    tl.to(outSlide, { xPercent: 100 }, 0);
    tl.to(inSlide, { xPercent: 0 }, 0);
  } else {
    // PREV — exact reverse:
    // Incoming model (currently in slot 3) jumps instantly off-right, then slides IN to slot 0!
    // slot 0 -> slot 1 (shrinks + blurs to 4px)
    // slot 1 -> slot 2 (shrinks + blurs to 5px)
    // slot 2 -> slot 3 (exits off left edge)
    for (let i = 0; i < total; i++) {
      const currSlot = (i - oldIndex + total) % total;
      if (currSlot === total - 1) {
        // Place instantly off-right before sliding into main slot 0
        const startTf = computeModelTransform(i, exitRight);
        const endTf = computeModelTransform(i, slots[0]);
        gsap.set(modelEls[i], {
          x: startTf.x,
          y: startTf.y,
          scale: startTf.scale,
          filter: startTf.filter,
          zIndex: 5,
        });
        tl.to(
          modelEls[i],
          {
            x: endTf.x,
            y: endTf.y,
            scale: endTf.scale,
            filter: endTf.filter,
          },
          0
        );
      } else {
        const targetDef = slots[currSlot + 1];
        const toTf = computeModelTransform(i, targetDef);
        gsap.set(modelEls[i], { zIndex: targetDef.z });
        tl.to(
          modelEls[i],
          {
            x: toTf.x,
            y: toTf.y,
            scale: toTf.scale,
            filter: toTf.filter,
          },
          0
        );
      }
    }

    // RIGHT PANEL FILMSTRIP (exact reverse):
    // Current leaves to the LEFT (0 -> -100%), previous enters from the RIGHT (+100% -> 0)
    const outSlide = slideEls[oldIndex];
    const inSlide = slideEls[newIndex];
    outSlide.classList.add("is-sliding");
    inSlide.classList.add("is-sliding");
    gsap.set(outSlide, { xPercent: 0, zIndex: 2, visibility: "visible" });
    gsap.set(inSlide, { xPercent: 100, zIndex: 3, visibility: "visible" });

    tl.to(outSlide, { xPercent: -100 }, 0);
    tl.to(inSlide, { xPercent: 0 }, 0);
  }
}

/* Preload all model PNGs before wiring interactions */
function preloadImages(urls) {
  return Promise.all(
    urls.map(
      (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.src = url;
          if (img.decode) {
            img.decode().then(resolve).catch(resolve);
          } else {
            img.onload = resolve;
            img.onerror = resolve;
          }
        })
    )
  );
}

/* Active nav underline on scroll */
function initScrollSpy() {
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const sections = navLinks
    .map((l) => document.getElementById(l.dataset.section))
    .filter(Boolean);

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((e) => e.isIntersecting);
      if (!visible.length) return;
      const id = visible[0].target.id;
      navLinks.forEach((link) => {
        link.classList.toggle("active", link.dataset.section === id);
      });
    },
    { rootMargin: "-42% 0px -42% 0px", threshold: 0 }
  );

  sections.forEach((sec) => observer.observe(sec));
}

/* Contact form placeholder handler */
function initContactForm() {
  const form = document.getElementById("contactForm");
  const feedback = document.getElementById("contactFeedback");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      feedback.textContent = "Please fill in your name, email, and message.";
      feedback.style.color = "#A33030";
      return;
    }
    feedback.textContent = "Thank you — your message has been noted.";
    feedback.style.color = "#2D5A36";
    form.reset();
  });
}

/* Debounced resize re-layout keeps canvas proportions pixel-locked */
let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!isAnimating) applyAllSlotsInstant();
  }, 80);
});

/* Boot */
let suppressTapAfterDrag = false;

/**
 * Smooth finger/touch & pointer swipe switching (one look at a time)
 * on both the HOT stage and the right product panel.
 * Supports subtle live rubber-band drag follow + velocity flick detection.
 */
function initHotSwipe() {
  const hotPanel = document.getElementById("hotPanel");
  const targets = [hotStage, hotPanel];

  const SWIPE_THRESHOLD = 48; // px horizontal drag to switch
  const VELOCITY_THRESHOLD = 0.32; // px/ms quick flick to switch

  let pointerActive = false;
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let lockedAxis = null; // "x" | "y" | null
  let dragTarget = null;
  let currentDx = 0;

  function resetDragVisuals(animate = true) {
    if (animate) {
      gsap.to(hotModelsLayer, { x: 0, duration: 0.28, ease: "power2.out", overwrite: "auto" });
      gsap.to(slideEls[activeIndex], { xPercent: 0, duration: 0.28, ease: "power2.out", overwrite: "auto" });
    } else {
      gsap.set(hotModelsLayer, { x: 0 });
    }
    hotStage.classList.remove("is-dragging");
  }

  function onPointerDown(e) {
    // Only primary mouse button or touch/pen; never intercept interactive buttons/links/inputs
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (isAnimating) return;
    if (e.target.closest("button, a, input, textarea, label")) return;

    pointerActive = true;
    pointerId = e.pointerId;
    dragTarget = e.currentTarget;
    startX = e.clientX;
    startY = e.clientY;
    startTime = performance.now();
    lockedAxis = null;
    currentDx = 0;
    suppressTapAfterDrag = false;
  }

  function onPointerMove(e) {
    if (!pointerActive || e.pointerId !== pointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!lockedAxis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      lockedAxis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (lockedAxis === "x") {
        hotStage.classList.add("is-dragging");
        try { dragTarget.setPointerCapture(pointerId); } catch (_) {}
      } else {
        pointerActive = false;
        return;
      }
    }

    if (lockedAxis === "x") {
      currentDx = dx;
      suppressTapAfterDrag = Math.abs(dx) > 10;
      // Subtle damped tactile feedback following the finger smoothly (max ±48px)
      const damped = Math.sign(dx) * Math.min(Math.abs(dx) * 0.38, 48);
      gsap.set(hotModelsLayer, { x: damped * 0.6 });
      const activeSlide = slideEls[activeIndex];
      if (activeSlide) {
        const pct = (damped / Math.max(hotPanel.clientWidth, 1)) * 100 * 0.45;
        gsap.set(activeSlide, { xPercent: pct });
      }
    }
  }

  function onPointerUp(e) {
    if (!pointerActive || e.pointerId !== pointerId) return;
    const elapsed = Math.max(performance.now() - startTime, 1);
    const dx = currentDx;
    const velocity = Math.abs(dx) / elapsed;
    const wasHorizontal = lockedAxis === "x";

    pointerActive = false;
    pointerId = null;
    lockedAxis = null;
    hotStage.classList.remove("is-dragging");

    if (wasHorizontal && (Math.abs(dx) >= SWIPE_THRESHOLD || (velocity >= VELOCITY_THRESHOLD && Math.abs(dx) >= 22))) {
      // Clear tiny rubber-band offset immediately so the main GSAP timeline takes over seamlessly
      gsap.set(hotModelsLayer, { x: 0 });
      // Natural swipe UX: finger slides LEFT -> NEXT; finger slides RIGHT -> PREV
      transitionHot(dx < 0 ? "next" : "prev");
      setTimeout(() => { suppressTapAfterDrag = false; }, 120);
      return;
    }

    if (wasHorizontal) {
      resetDragVisuals(true);
      setTimeout(() => { suppressTapAfterDrag = false; }, 120);
    }
  }

  targets.forEach((el) => {
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerUp);
  });

  // Also allow keyboard Left/Right arrows when HOT is visible in viewport
  window.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea")) return;
    const rect = document.getElementById("hot").getBoundingClientRect();
    const inView = rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4;
    if (!inView) return;
    if (e.key === "ArrowRight") transitionHot("next");
    if (e.key === "ArrowLeft") transitionHot("prev");
  });
}

/* ==========================================================================
   PERSISTENT SHOPPING CART (localStorage) + SIDE DRAWER
   ========================================================================== */
let cart = loadCart();

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch (_) {}
}

function formatINR(num) {
  return "₹" + Number(num).toLocaleString("en-IN");
}

function updateCartBadge(bump = false) {
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  bagCount = totalQty;
  bagBadge.textContent = String(totalQty);
  if (bump) {
    bagBadge.classList.remove("bump");
    void bagBadge.offsetWidth;
    bagBadge.classList.add("bump");
    setTimeout(() => bagBadge.classList.remove("bump"), 260);
  }
}

function addToCart(entry) {
  const existing = cart.find((item) => item.id === entry.id && item.size === entry.size);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ ...entry, qty: 1 });
  }
  saveCart();
  updateCartBadge(true);
  renderCart();
}

function renderCart() {
  const body = document.getElementById("cartItems");
  const totalEl = document.getElementById("cartTotal");
  const buyAllBtn = document.getElementById("cartBuyAllBtn");
  if (!body || !totalEl) return;

  if (!cart.length) {
    body.innerHTML = `<p class="cart-empty">Your cart is empty</p>`;
    totalEl.textContent = "₹0";
    if (buyAllBtn) buyAllBtn.disabled = true;
    return;
  }

  let total = 0;
  const frag = document.createDocumentFragment();
  cart.forEach((item, index) => {
    total += item.priceNum * item.qty;
    const row = document.createElement("div");
    row.className = "cart-item";
    row.innerHTML = `
      <img src="${item.image}" alt="${item.name}" class="cart-item-img" />
      <div class="cart-item-info">
        <div class="cart-item-top">
          <p class="cart-item-name">${item.name}</p>
          <button type="button" class="cart-remove-btn" data-index="${index}">Remove</button>
        </div>
        <p class="cart-item-meta">Size: ${item.size}</p>
        <div class="cart-item-bottom">
          <div class="cart-qty-controls">
            <button type="button" class="cart-qty-btn" data-action="dec" data-index="${index}" aria-label="Decrease quantity">−</button>
            <span class="cart-qty-val">${item.qty}</span>
            <button type="button" class="cart-qty-btn" data-action="inc" data-index="${index}" aria-label="Increase quantity">+</button>
          </div>
          <span class="cart-item-price">${formatINR(item.priceNum * item.qty)}</span>
        </div>
      </div>
    `;
    frag.appendChild(row);
  });

  body.innerHTML = "";
  body.appendChild(frag);
  totalEl.textContent = formatINR(total);
  if (buyAllBtn) buyAllBtn.disabled = false;

  body.querySelectorAll(".cart-qty-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.index);
      if (!cart[idx]) return;
      if (btn.dataset.action === "inc") {
        cart[idx].qty += 1;
      } else {
        cart[idx].qty -= 1;
        if (cart[idx].qty <= 0) cart.splice(idx, 1);
      }
      saveCart();
      updateCartBadge();
      renderCart();
    });
  });

  body.querySelectorAll(".cart-remove-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.index);
      cart.splice(idx, 1);
      saveCart();
      updateCartBadge();
      renderCart();
    });
  });
}

function initCartDrawer() {
  const bagBtn = document.getElementById("bagBtn");
  const drawer = document.getElementById("cartDrawer");
  const backdrop = document.getElementById("cartBackdrop");
  const closeBtn = document.getElementById("cartCloseBtn");
  if (!bagBtn || !drawer || !backdrop) return;

  function openCart() {
    renderCart();
    drawer.classList.add("is-open");
    backdrop.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    backdrop.setAttribute("aria-hidden", "false");
  }

  function closeCart() {
    drawer.classList.remove("is-open");
    backdrop.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    backdrop.setAttribute("aria-hidden", "true");
  }

  bagBtn.addEventListener("click", openCart);
  if (closeBtn) closeBtn.addEventListener("click", closeCart);
  backdrop.addEventListener("click", closeCart);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer.classList.contains("is-open")) closeCart();
  });

  updateCartBadge(false);
  renderCart();
}

/* ==========================================================================
   COMING SOON POPUP (wired to every BUY NOW, GET NOW & BUY ALL button)
   ========================================================================== */
function initComingSoonPopup() {
  const modal = document.getElementById("comingSoonModal");
  const xBtn = document.getElementById("popupXBtn");
  const closeBtn = document.getElementById("popupCloseBtn");
  if (!modal) return;

  function openPopup() {
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
  }

  function closePopup() {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".js-coming-soon");
    if (!trigger || trigger.disabled) return;
    e.preventDefault();
    openPopup();
  });

  if (xBtn) xBtn.addEventListener("click", closePopup);
  if (closeBtn) closeBtn.addEventListener("click", closePopup);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closePopup();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("is-open")) closePopup();
  });
}

/* ==========================================================================
   FOOTER (populated cleanly from site-config.js)
   ========================================================================== */
function initFooter() {
  const footer = document.getElementById("siteFooter");
  if (!footer || typeof SITE_CONFIG === "undefined") return;
  const c = SITE_CONFIG;

  const instaSVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>`;
  const waSVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.6a8.5 8.5 0 01-12.6 7.5L3 20.5l1.4-4.7a8.5 8.5 0 1116.1-4.2z"/><path d="M9.5 8.8c.2-.3.5-.4.8-.3l1.1.7c.2.2.3.5.2.8l-.5.9c.7 1.1 1.6 2 2.7 2.6l.8-.5c.3-.2.6-.1.8.1l.8 1c.2.3.1.6-.1.9-.6.5-1.4.7-2.2.4-2.5-.8-4.9-3.2-5.8-5.7-.3-.7-.1-1.4.4-1.9z"/></svg>`;

  footer.innerHTML = `
    <div class="footer-inner">
      <div class="footer-grid">
        <div class="footer-brand-col">
          <a href="#home" class="brand-logo footer-logo">${c.brandName}</a>
          <p class="footer-about">${c.aboutLine}</p>
          <div class="footer-socials">
            <a href="${c.instagramUrl}" target="_blank" rel="noopener noreferrer" class="footer-social-link" aria-label="Instagram">${instaSVG}</a>
            <a href="${c.whatsappUrl}" target="_blank" rel="noopener noreferrer" class="footer-social-link" aria-label="WhatsApp">${waSVG}</a>
          </div>
        </div>

        <div>
          <h3 class="footer-col-title">Sections</h3>
          <ul class="footer-list">
            <li><a href="#home">Home</a></li>
            <li><a href="#hot">Hot</a></li>
            <li><a href="#collections">Collections</a></li>
            <li><a href="#dynamic">Dynamic</a></li>
            <li><a href="#contact">Contact</a></li>
          </ul>
        </div>

        <div>
          <h3 class="footer-col-title">Contact</h3>
          <ul class="footer-list">
            <li><a href="${c.phoneHref}">${c.phone}</a></li>
            <li><a href="${c.emailHref}">${c.email}</a></li>
            <li class="footer-contact-line">${c.address}</li>
          </ul>
        </div>

        <div>
          <h3 class="footer-col-title">Help & Policies</h3>
          <ul class="footer-list">
            <li><a href="${c.links.shipping}">Shipping</a></li>
            <li><a href="${c.links.returns}">Returns</a></li>
            <li><a href="${c.links.privacy}">Privacy</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <p class="footer-copy">${c.copyright}</p>
      </div>
    </div>
  `;
}

/* Render COLLECTIONS cards directly from products.js (name, price, optional struck price, BUY NOW; descriptions saved for later) */
function initCollections() {
  const grid = document.getElementById("collectionsGrid");
  if (!grid || typeof COLLECTION_PRODUCTS === "undefined" || !Array.isArray(COLLECTION_PRODUCTS)) {
    return;
  }
  const frag = document.createDocumentFragment();
  COLLECTION_PRODUCTS.forEach((item) => {
    const card = document.createElement("article");
    card.className = "collection-card";

    const media = document.createElement("div");
    media.className = "collection-media";

    const img = document.createElement("img");
    img.src = item.image;
    img.alt = item.name;
    img.loading = "lazy";
    img.decoding = "async";
    media.appendChild(img);

    const name = document.createElement("h3");
    name.className = "collection-name";
    name.textContent = item.name;

    const priceRow = document.createElement("div");
    priceRow.className = "collection-price-row";

    const price = document.createElement("p");
    price.className = "collection-price";
    price.textContent = item.price;
    priceRow.appendChild(price);

    if (item.originalPrice) {
      const oldPrice = document.createElement("span");
      oldPrice.className = "collection-price-old";
      oldPrice.textContent = item.originalPrice;
      priceRow.appendChild(oldPrice);
    }

    const buyBtn = document.createElement("button");
    buyBtn.type = "button";
    buyBtn.className = "collection-buy-btn js-coming-soon";
    buyBtn.textContent = "BUY NOW";

    card.appendChild(media);
    card.appendChild(name);
    card.appendChild(priceRow);
    card.appendChild(buyBtn);
    frag.appendChild(card);
  });
  grid.innerHTML = "";
  grid.appendChild(frag);
}

/* Simultaneous fade-in for the featured product section (#dynamic) */
function initFeaturedFade() {
  const stage = document.getElementById("featuredStage");
  if (!stage) return;

  const reveal = () => {
    stage.classList.add("is-visible");
  };

  // Guarantee visibility immediately if already near/in viewport on reload
  const checkNow = () => {
    const r = stage.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) {
      reveal();
      return true;
    }
    return false;
  };

  const obs = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        reveal();
        obs.disconnect();
      }
    },
    { threshold: 0.04 }
  );
  if (!checkNow()) obs.observe(stage);
  window.addEventListener("scroll", () => {
    if (!stage.classList.contains("is-visible")) checkNow();
  }, { passive: true });
}

initHotDOM();
initCollections();
initFeaturedFade();
initCartDrawer();
initComingSoonPopup();
initFooter();
initScrollSpy();
initContactForm();
initHotSwipe();

preloadImages(PRODUCTS.map((p) => p.image)).then(() => {
  applyAllSlotsInstant();
});

hotNextBtn.addEventListener("click", () => transitionHot("next"));
hotPrevBtn.addEventListener("click", () => transitionHot("prev"));

// Expose clean hook for inspection/testing if needed
window.__trialHot = {
  next: () => transitionHot("next"),
  prev: () => transitionHot("prev"),
  getState: () => ({ activeIndex, isAnimating }),
};
