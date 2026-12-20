(() => {
  const preloader = document.getElementById("mrPreloader");
  if (!preloader) return;

  const barEl = document.getElementById("preloaderBar");
  const percentEl = document.getElementById("preloaderPercent");
  const statusEl = document.getElementById("preloaderStatus");
  const trolleyRig = document.getElementById("trolleyRig");
  const dropItems = [1, 2, 3, 4, 5].map((n) => document.getElementById(`dropItem${n}`)).filter(Boolean);

  const startTime = performance.now();
  const enterDurationMs = 700;
  const dropIntervalMs = 240;
  const minReadyTimeMs = enterDurationMs + dropItems.length * dropIntervalMs + 280;
  const fallbackTimeoutMs = 8000;

  const images = Array.from(document.querySelectorAll("img"));
  const totalImages = images.length;
  let settledImages = 0;
  let windowLoaded = document.readyState === "complete";
  let fallbackReached = false;
  let finishing = false;

  let displayProgress = 0;
  let targetProgress = 12;
  let droppedCount = 0;
  let lastDropTime = 0;

  function computeTarget() {
    if (fallbackReached || (windowLoaded && settledImages >= totalImages)) {
      targetProgress = 100;
      return;
    }
    const imgRatio = totalImages > 0 ? settledImages / totalImages : 1;
    // Cap at 92% until all essential images and window.load actually complete
    targetProgress = Math.min(92, 12 + Math.round(imgRatio * 80));
  }

  function onAssetSettled() {
    settledImages = Math.min(totalImages, settledImages + 1);
    computeTarget();
  }

  images.forEach((img) => {
    if (img.complete) {
      settledImages += 1;
    } else {
      img.addEventListener("load", onAssetSettled, { once: true });
      img.addEventListener("error", onAssetSettled, { once: true });
    }
  });

  if (!windowLoaded) {
    window.addEventListener(
      "load",
      () => {
        windowLoaded = true;
        computeTarget();
      },
      { once: true }
    );
  }

  // Sensible fallback timeout so visitors are never stuck on slow/hanging resources
  const fallbackTimer = setTimeout(() => {
    fallbackReached = true;
    computeTarget();
  }, fallbackTimeoutMs);

  function dropNextItem(now) {
    if (droppedCount >= dropItems.length) return;
    const elapsed = now - startTime;
    if (elapsed < enterDurationMs) return;
    if (lastDropTime !== 0 && now - lastDropTime < dropIntervalMs) return;
    // Tie each product drop to actual progress milestones unless loading already completed
    const requiredProgress = 18 + droppedCount * 15;
    if (targetProgress < 100 && displayProgress < requiredProgress) return;

    const item = dropItems[droppedCount];
    item.classList.add("is-dropped");
    droppedCount += 1;
    lastDropTime = now;

    if (trolleyRig) {
      trolleyRig.classList.remove("is-catching");
      void trolleyRig.offsetWidth;
      trolleyRig.classList.add("is-catching");
    }
  }

  function updateUI(value) {
    const rounded = Math.round(value);
    barEl.style.width = `${rounded}%`;
    percentEl.textContent = `${rounded}%`;

    if (rounded >= 100) {
      statusEl.textContent = "Freshness ready!";
    } else if (droppedCount >= 4) {
      statusEl.textContent = "Packing your basket...";
    } else if (droppedCount >= 1) {
      statusEl.textContent = "Adding fresh groceries...";
    } else {
      statusEl.textContent = "Bringing your trolley...";
    }
  }

  function hidePreloader() {
    clearTimeout(fallbackTimer);
    preloader.classList.add("is-hidden");
    document.body.classList.remove("preloader-active");
    document.body.classList.add("page-revealed");

    setTimeout(() => {
      preloader.style.display = "none";
    }, 600);
  }

  function tick(now) {
    const elapsed = now - startTime;
    dropNextItem(now);

    const allDropped = droppedCount >= dropItems.length;
    const readyToFinish = targetProgress === 100 && allDropped && elapsed >= minReadyTimeMs;
    const effectiveTarget = readyToFinish ? 100 : Math.min(targetProgress, 96);

    if (displayProgress < effectiveTarget) {
      const diff = effectiveTarget - displayProgress;
      const step = Math.max(0.65, diff * 0.14);
      displayProgress = Math.min(effectiveTarget, displayProgress + step);
      updateUI(displayProgress);
    }

    if (readyToFinish && displayProgress >= 99.5 && !finishing) {
      finishing = true;
      displayProgress = 100;
      updateUI(100);

      // Roll the loaded trolley off to the right before fading out
      if (trolleyRig) {
        trolleyRig.classList.remove("is-catching");
        trolleyRig.classList.add("phase-exit");
        setTimeout(hidePreloader, 600);
      } else {
        setTimeout(hidePreloader, 180);
      }
      return;
    }

    requestAnimationFrame(tick);
  }

  computeTarget();
  requestAnimationFrame(tick);
})();

document.addEventListener("DOMContentLoaded", () => {
  // Initial cart state matching the "2" badge in the reference header
  const cart = [
    {
      name: "Fresh Red Apples",
      unit: "1 kg",
      price: 120,
      qty: 1,
      image: "images/prod-apples.jpg",
    },
    {
      name: "Banana",
      unit: "1 kg",
      price: 45,
      qty: 1,
      image: "images/prod-banana.jpg",
    },
  ];

  const cartCountEl = document.getElementById("cartCount");
  const drawerCountEl = document.getElementById("drawerCount");
  const cartDrawer = document.getElementById("cartDrawer");
  const cartOverlay = document.getElementById("cartOverlay");
  const cartToggleBtn = document.getElementById("cartToggleBtn");
  const closeCartBtn = document.getElementById("closeCartBtn");
  const cartItemsList = document.getElementById("cartItemsList");
  const cartSubtotalEl = document.getElementById("cartSubtotal");
  const deliveryProgressEl = document.getElementById("deliveryProgressText");
  const toastEl = document.getElementById("toast");

  let toastTimer;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2400);
  }

  function popCartBadge() {
    cartCountEl.classList.remove("pop");
    void cartCountEl.offsetWidth;
    cartCountEl.classList.add("pop");
  }

  function renderCart() {
    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    cartCountEl.textContent = totalItems;
    drawerCountEl.textContent = totalItems;
    cartSubtotalEl.textContent = `₹${subtotal}`;

    if (subtotal >= 499) {
      deliveryProgressEl.textContent = "Yay! You unlocked FREE Delivery on this order.";
    } else {
      deliveryProgressEl.textContent = `Add ₹${499 - subtotal} more for Free Delivery!`;
    }

    if (cart.length === 0) {
      cartItemsList.innerHTML = `<p style="text-align:center;color:#566558;padding:30px 0;">Your basket is currently empty.</p>`;
      return;
    }

    cartItemsList.innerHTML = cart
      .map(
        (item, index) => `
      <div class="cart-item">
        <img src="${item.image}" alt="${item.name}" />
        <div class="cart-item-info">
          <h4>${item.name} (${item.unit})</h4>
          <p>₹${item.price * item.qty}</p>
        </div>
        <div class="qty-controls">
          <button class="qty-btn" data-action="dec" data-index="${index}" aria-label="Decrease quantity">-</button>
          <span>${item.qty}</span>
          <button class="qty-btn" data-action="inc" data-index="${index}" aria-label="Increase quantity">+</button>
        </div>
      </div>`
      )
      .join("");
  }

  function openCart() {
    cartDrawer.classList.add("open");
    cartOverlay.classList.add("open");
  }

  function closeCart() {
    cartDrawer.classList.remove("open");
    cartOverlay.classList.remove("open");
  }

  cartToggleBtn.addEventListener("click", openCart);
  closeCartBtn.addEventListener("click", closeCart);
  cartOverlay.addEventListener("click", closeCart);

  cartItemsList.addEventListener("click", (e) => {
    const btn = e.target.closest(".qty-btn");
    if (!btn) return;
    const idx = Number(btn.dataset.index);
    const action = btn.dataset.action;

    if (action === "inc") {
      cart[idx].qty += 1;
    } else if (action === "dec") {
      cart[idx].qty -= 1;
      if (cart[idx].qty <= 0) {
        cart.splice(idx, 1);
      }
    }
    renderCart();
  });

  // Fly-to-Cart parabolic flight animation
  function flyProductToCart(sourceImg, onArrive) {
    if (!sourceImg || !cartToggleBtn) {
      if (onArrive) onArrive();
      return;
    }

    const imgRect = sourceImg.getBoundingClientRect();
    const cartRect = cartToggleBtn.getBoundingClientRect();

    const startSize = Math.min(imgRect.width, imgRect.height, 108);
    const startX = imgRect.left + (imgRect.width - startSize) / 2;
    const startY = imgRect.top + (imgRect.height - startSize) / 2;
    const targetX = cartRect.left + cartRect.width / 2 - startSize / 2;
    const targetY = cartRect.top + cartRect.height / 2 - startSize / 2;

    const clone = document.createElement("div");
    clone.className = "fly-to-cart-clone";
    clone.style.left = `${startX}px`;
    clone.style.top = `${startY}px`;
    clone.style.width = `${startSize}px`;
    clone.style.height = `${startSize}px`;

    const cloneImg = document.createElement("img");
    cloneImg.src = sourceImg.getAttribute("src");
    cloneImg.alt = "";
    clone.appendChild(cloneImg);
    document.body.appendChild(clone);

    const duration = 680;
    const arcHeight = Math.max(70, Math.abs(startY - targetY) * 0.25);
    const startTs = performance.now();

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function step(now) {
      const rawT = Math.min(1, (now - startTs) / duration);
      const t = easeInOutCubic(rawT);

      const dx = (targetX - startX) * t;
      const linearY = (targetY - startY) * t;
      const arcOffset = -Math.sin(Math.PI * t) * arcHeight;
      const scale = 1 - 0.78 * t;
      const rotate = 18 * t;
      const opacity = rawT > 0.78 ? Math.max(0, 1 - (rawT - 0.78) / 0.22) : 1;

      clone.style.transform = `translate3d(${dx}px, ${linearY + arcOffset}px, 0) scale(${scale}) rotate(${rotate}deg)`;
      clone.style.opacity = `${opacity}`;

      if (rawT < 1) {
        requestAnimationFrame(step);
      } else {
        clone.remove();

        // Tactile cart bounce & floating "+1" badge on arrival
        cartToggleBtn.classList.remove("cart-bounce");
        void cartToggleBtn.offsetWidth;
        cartToggleBtn.classList.add("cart-bounce");
        popCartBadge();

        const plusOne = document.createElement("span");
        plusOne.className = "cart-plus-one";
        plusOne.textContent = "+1";
        plusOne.style.left = `${cartRect.left + cartRect.width / 2}px`;
        plusOne.style.top = `${cartRect.top}px`;
        document.body.appendChild(plusOne);
        setTimeout(() => plusOne.remove(), 760);

        if (onArrive) onArrive();
      }
    }

    requestAnimationFrame(step);
  }

  // Add to Cart buttons with Fly-to-Cart animation
  document.querySelectorAll(".btn-add-cart").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".product-card");
      const name = card.dataset.name;
      const price = Number(card.dataset.price);
      const unit = card.dataset.unit;
      const sourceImg = card.querySelector(".product-img-wrap img");
      const image = sourceImg.getAttribute("src");

      const existing = cart.find((item) => item.name === name);
      if (existing) {
        existing.qty += 1;
      } else {
        cart.push({ name, unit, price, qty: 1, image });
      }
      renderCart();

      flyProductToCart(sourceImg, () => {
        showToast(`${name} added to cart!`);
      });

      const labelSpan = btn.querySelector("span");
      if (labelSpan) {
        labelSpan.textContent = "Added!";
        setTimeout(() => {
          labelSpan.textContent = "Add to Cart";
        }, 950);
      }
    });
  });

  // Wishlist heart toggle
  document.querySelectorAll(".wishlist-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.classList.toggle("liked");
      const name = btn.closest(".product-card").dataset.name;
      showToast(
        btn.classList.contains("liked")
          ? `${name} saved to wishlist`
          : `${name} removed from wishlist`
      );
    });
  });

  // Search filtering
  const searchForm = document.getElementById("searchForm");
  const searchInput = document.getElementById("searchInput");
  const productCards = Array.from(document.querySelectorAll(".product-card"));

  function filterProducts({ query = "", category = "" }) {
    const q = query.trim().toLowerCase();
    let visibleCount = 0;

    productCards.forEach((card) => {
      const name = card.dataset.name.toLowerCase();
      const cat = card.dataset.category.toLowerCase();
      const matchesQuery = !q || name.includes(q) || cat.includes(q);
      const matchesCat = !category || cat === category.toLowerCase();

      if (matchesQuery && matchesCat) {
        card.style.display = "flex";
        visibleCount += 1;
      } else {
        card.style.display = "none";
      }
    });

    if (visibleCount === 0) {
      showToast("No matching products found. Showing all.");
      productCards.forEach((c) => (c.style.display = "flex"));
    }
  }

  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    filterProducts({ query: searchInput.value });
    document.getElementById("products").scrollIntoView({ behavior: "smooth" });
  });

  // Category filter clicks
  document.querySelectorAll(".category-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      e.preventDefault();
      const selectedCat = card.dataset.category;
      document.querySelectorAll(".category-card").forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");

      if (selectedCat === "Fruits" || selectedCat === "Vegetables") {
        filterProducts({ category: selectedCat });
      } else {
        filterProducts({});
        showToast(`Browsing ${selectedCat} category`);
      }
      document.getElementById("products").scrollIntoView({ behavior: "smooth" });
    });
  });

  document.getElementById("resetFilterLink").addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelectorAll(".category-card").forEach((c) => c.classList.remove("selected"));
    searchInput.value = "";
    filterProducts({});
  });

  // Hero Carousel Dots with smooth text transition
  const heroSlides = [
    {
      eyebrow: "Fresh & Healthy",
      titleMain: "Groceries",
      titleSub: "at Your Doorstep",
      subtitle: "Best Quality  •  Best Price  •  Anytime",
    },
    {
      eyebrow: "100% Farm Fresh",
      titleMain: "Organic",
      titleSub: "Fruits & Veggies",
      subtitle: "Handpicked Daily  •  Zero Preservatives",
    },
    {
      eyebrow: "Express 30-Min",
      titleMain: "Fastest",
      titleSub: "Grocery Delivery",
      subtitle: "Free Above ₹499  •  100% Safe Payments",
    },
    {
      eyebrow: "Daily Essentials",
      titleMain: "Super Saver",
      titleSub: "Weekly Deals",
      subtitle: "Up to 50% OFF  •  Top Trusted Brands",
    },
    {
      eyebrow: "Fresh Dairy & More",
      titleMain: "Morning",
      titleSub: "Milk & Breakfast",
      subtitle: "Delivered Fresh by 7 AM  •  Every Day",
    },
  ];

  const heroContent = document.getElementById("heroContent");
  const dots = document.querySelectorAll(".hero-dots .dot");

  function setHeroSlide(idx) {
    dots.forEach((d) => d.classList.remove("active"));
    dots[idx].classList.add("active");

    const s = heroSlides[idx];
    heroContent.style.opacity = "0";
    heroContent.style.transform = "translateY(8px)";
    setTimeout(() => {
      heroContent.querySelector(".hero-eyebrow").textContent = s.eyebrow;
      heroContent.querySelector(".hero-title").innerHTML = `${s.titleMain} <span>${s.titleSub}</span>`;
      heroContent.querySelector(".hero-subtitle").textContent = s.subtitle;
      heroContent.style.transition = "opacity 0.3s ease, transform 0.3s ease";
      heroContent.style.opacity = "1";
      heroContent.style.transform = "translateY(0)";
    }, 140);
  }

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      setHeroSlide(Number(dot.dataset.slide));
    });
  });

  // Brand & Testimonial arrow rotation interactions
  const brandsTrack = document.getElementById("brandsTrack");
  document.getElementById("brandsNext").addEventListener("click", () => {
    const first = brandsTrack.firstElementChild;
    brandsTrack.appendChild(first);
  });
  document.getElementById("brandsPrev").addEventListener("click", () => {
    const last = brandsTrack.lastElementChild;
    brandsTrack.prepend(last);
  });

  const testimonialsGrid = document.getElementById("testimonialsGrid");
  document.getElementById("testNext").addEventListener("click", () => {
    const first = testimonialsGrid.firstElementChild;
    testimonialsGrid.appendChild(first);
  });
  document.getElementById("testPrev").addEventListener("click", () => {
    const last = testimonialsGrid.lastElementChild;
    testimonialsGrid.prepend(last);
  });

  // Scroll Reveal Observer for smooth section & card entrance animations
  const revealSections = document.querySelectorAll(".reveal-section");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );
    revealSections.forEach((sec) => observer.observe(sec));
  } else {
    revealSections.forEach((sec) => sec.classList.add("is-visible"));
  }

  // Newsletter form
  document.getElementById("newsletterForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("newsletterEmail").value.trim();
    if (email) {
      showToast(`Subscribed ${email} to MR MART offers!`);
      e.target.reset();
    }
  });

  // Checkout & Mobile menu
  document.getElementById("checkoutBtn").addEventListener("click", () => {
    if (cart.length === 0) {
      showToast("Add items to your basket first!");
      return;
    }
    showToast("Proceeding to checkout...");
    closeCart();
  });

  document.getElementById("mobileMenuBtn").addEventListener("click", () => {
    document.querySelector(".main-nav").classList.toggle("mobile-open");
  });

  renderCart();
});
