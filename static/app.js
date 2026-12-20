const THEME_KEY = "ia_theme_pref";
const USER_LANG_KEY = "ia_lang_user";
const THEME_PREFS = ["auto", "dark", "light"];
const DEFAULT_LANG = document.documentElement.getAttribute("data-default-lang") || "en";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function runtimeConfig() {
  return window.__IA_RUNTIME__ || {};
}

function pathLangMap() {
  return runtimeConfig().pathLangMap || {};
}

function supportedLangs() {
  const langs = runtimeConfig().supportedLangs;
  return Array.isArray(langs) && langs.length ? langs : [DEFAULT_LANG];
}

function safeStorageGet(key) {
  try {
    return window.localStorage ? window.localStorage.getItem(key) : null;
  } catch (_) {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    if (window.localStorage) window.localStorage.setItem(key, value);
  } catch (_) {
    // Ignore storage errors in sandboxed previews/private contexts.
  }
}

function normalizeLang(input) {
  if (!input) return null;
  const value = input.trim().toLowerCase().replace("_", "-");
  return pathLangMap()[value] || null;
}

function currentPageLang() {
  const explicit = document.documentElement.getAttribute("data-current-lang");
  if (supportedLangs().includes(explicit)) return explicit;
  const seg = window.location.pathname.split("/").filter(Boolean)[0];
  const byPath = normalizeLang(seg);
  return supportedLangs().includes(byPath) ? byPath : DEFAULT_LANG;
}

function setActiveOption(options, attrName, activeLang, fallbackLabel) {
  let activeText = fallbackLabel;
  options.forEach((option) => {
    const on = option.getAttribute(attrName) === activeLang;
    option.classList.toggle("active", on);
    if (on) activeText = (option.textContent || "").trim();
  });
  return activeText;
}

function isReducedMotion() {
  return window.matchMedia && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function onMediaChange(media, handler) {
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", handler);
  } else if (typeof media.addListener === "function") {
    media.addListener(handler);
  }
}

function closeLangDropdown(dropdown) {
  dropdown.classList.remove("open");
  const trigger = dropdown.querySelector("button[aria-expanded]");
  if (trigger) trigger.setAttribute("aria-expanded", "false");
}

function closeLangDropdowns(exceptTarget) {
  document.querySelectorAll(".header-lang-dropdown.open, .footer-lang-dropdown.open").forEach((dropdown) => {
    if (exceptTarget && dropdown.contains(exceptTarget)) return;
    closeLangDropdown(dropdown);
  });
}

function bindLangDropdownGlobals() {
  document.addEventListener("click", (e) => {
    if (e.target instanceof Element && e.target.closest(".header-lang-dropdown, .footer-lang-dropdown")) {
      return;
    }
    closeLangDropdowns();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const dropdown = document.activeElement?.closest(".header-lang-dropdown.open, .footer-lang-dropdown.open");
    closeLangDropdowns();
    dropdown?.querySelector("button[aria-expanded]")?.focus({ preventScroll: true });
  });
}

function applyLang(lang) {
  const htmlLang = lang === "zh-Hans" ? "zh-CN" : lang;
  document.documentElement.lang = htmlLang;
  document.documentElement.setAttribute("data-lang", lang);
  if (document.body) document.body.setAttribute("data-lang", lang);
  updateHeaderLangDropdown(lang);
  updateFooterLangDropdown(lang);
}

function updateFooterLangDropdown(activeLang) {
  document.querySelectorAll(".footer-lang-dropdown").forEach((dropdown) => {
    const current = dropdown.querySelector(".footer-lang-current");
    const options = dropdown.querySelectorAll("[data-footer-lang-option]");
    const activeText = setActiveOption(options, "data-footer-lang-option", activeLang, "EN");
    if (current) current.textContent = activeText;
  });
}

function updateHeaderLangDropdown(activeLang) {
  const dropdown = document.querySelector(".header-lang-dropdown");
  if (dropdown) {
    const current = dropdown.querySelector(".header-lang-current");
    const options = dropdown.querySelectorAll("[data-lang-option]");
    const activeText = setActiveOption(options, "data-lang-option", activeLang, "EN");
    if (current) current.textContent = activeText;
  }
  document.querySelectorAll("[data-lang-modal-option]").forEach((option) => {
    option.classList.toggle("active", option.getAttribute("data-lang-modal-option") === activeLang);
  });
}

const desktopLangModal = window.matchMedia?.("(min-width: 961px)");

function closeLangModal() {
  const modal = document.querySelector(".lang-modal");
  if (!modal || modal.hidden) return;
  if (modal.open) modal.close();
  modal.hidden = true;
  document.documentElement.classList.remove("lang-modal-open");
  const trigger = modal._returnFocus;
  trigger?.setAttribute("aria-expanded", "false");
  trigger?.focus({ preventScroll: true });
}

function openLangModal(trigger) {
  const modal = document.querySelector(".lang-modal");
  if (!modal || !modal.hidden) return;
  closeLangDropdowns();
  modal.hidden = false;
  modal._returnFocus = trigger;
  trigger.setAttribute("aria-expanded", "true");
  document.documentElement.classList.add("lang-modal-open");
  modal.showModal?.();
  const closeBtn = modal.querySelector(".lang-modal-close");
  closeBtn?.focus({ preventScroll: true });
}

function bindLangModal() {
  const modal = document.querySelector(".lang-modal");
  if (!modal || modal.dataset.bound === "true") return;
  modal.dataset.bound = "true";
  if (desktopLangModal) onMediaChange(desktopLangModal, closeLangModal);
  modal.querySelectorAll("[data-lang-modal-close]").forEach((node) => {
    node.addEventListener("click", closeLangModal);
  });
  modal.querySelectorAll("[data-lang-modal-option]").forEach((option) => {
    option.addEventListener("click", () => {
      const next = option.getAttribute("data-lang-modal-option");
      if (supportedLangs().includes(next)) safeStorageSet(USER_LANG_KEY, next);
    });
  });
  if (modal.showModal) {
    modal.addEventListener("close", () => {
      if (!modal.open) closeLangModal();
    });
  } else {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeLangModal();
    });
  }
}

function bindDropdown(dropdownSelector, triggerSelector, optionSelector, attrName) {
  document.querySelectorAll(dropdownSelector).forEach((dropdown) => {
    const trigger = dropdown.querySelector(triggerSelector);
    const options = dropdown.querySelectorAll(optionSelector);
    if (!trigger || !options.length) return;

    const updatePopup = () => {
      trigger.setAttribute("aria-haspopup", desktopLangModal?.matches ? "dialog" : "listbox");
      closeLangDropdown(dropdown);
    };
    updatePopup();
    if (desktopLangModal) onMediaChange(desktopLangModal, updatePopup);

    const close = () => {
      closeLangDropdown(dropdown);
    };

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      if (desktopLangModal?.matches) {
        e.preventDefault();
        openLangModal(trigger);
        return;
      }
      closeLangDropdowns(e.target instanceof Element ? e.target : null);
      const nextOpen = !dropdown.classList.contains("open");
      dropdown.classList.toggle("open", nextOpen);
      trigger.setAttribute("aria-expanded", nextOpen ? "true" : "false");
    });

    options.forEach((option) => {
      option.addEventListener("click", () => {
        const next = option.getAttribute(attrName);
        if (!supportedLangs().includes(next)) return;
        safeStorageSet(USER_LANG_KEY, next);
        close();
      });
    });
  });
}

function bindMobileMenu(menuBtn, mobileMenu) {
  if (!menuBtn || !mobileMenu) return;
  const closeMenu = () => {
    mobileMenu.classList.remove("open");
    mobileMenu.setAttribute("aria-hidden", "true");
    menuBtn.setAttribute("aria-expanded", "false");
  };
  const openMenu = () => {
    mobileMenu.classList.add("open");
    mobileMenu.setAttribute("aria-hidden", "false");
    menuBtn.setAttribute("aria-expanded", "true");
  };

  menuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (menuBtn.getAttribute("aria-expanded") === "true") closeMenu();
    else openMenu();
  });
  mobileMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });
  document.addEventListener("click", (e) => {
    if (menuBtn.getAttribute("aria-expanded") !== "true") return;
    if (mobileMenu.contains(e.target) || menuBtn.contains(e.target)) return;
    closeMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu();
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 960) closeMenu();
  });
}

function closeAllPopovers() {
  document.querySelectorAll(".wechat-popover.open").forEach((el) => {
    el.classList.remove("open");
    el.setAttribute("aria-hidden", "true");
  });
}

function bindWechatPreview() {
  const wechatLinks = document.querySelectorAll('.footer-social .social-link[data-social="wechat"]');
  if (!wechatLinks.length) return;
  const qrSrc = (document.body && document.body.getAttribute("data-wechat-qr")) || "https://static.debuginn.com/20260607OpjNs1.jpg?v=20260303d";

  wechatLinks.forEach((link) => {
    const pop = document.createElement("span");
    pop.className = "wechat-popover";
    pop.setAttribute("aria-hidden", "true");
    pop.innerHTML = `<img src="${qrSrc}" alt="WeChat QR code" />`;
    link.appendChild(pop);

    const open = () => {
      closeAllPopovers();
      pop.classList.add("open");
      pop.setAttribute("aria-hidden", "false");
    };
    const close = () => {
      pop.classList.remove("open");
      pop.setAttribute("aria-hidden", "true");
    };

    link.addEventListener("mouseenter", open);
    link.addEventListener("mouseleave", close);
    link.addEventListener("focus", open);
    link.addEventListener("blur", close);
    link.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (pop.classList.contains("open")) close();
      else open();
    });
  });

  document.addEventListener("click", (e) => {
    if (e.target instanceof Element && e.target.closest('.footer-social .social-link[data-social="wechat"]')) return;
    closeAllPopovers();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAllPopovers();
  });
}

function fillTrack(selector) {
  if (isReducedMotion()) return;
  const tracks = document.querySelectorAll(selector);
  if (!tracks.length) return;
  tracks.forEach((track) => {
    if (!track.dataset.baseHtml) track.dataset.baseHtml = track.innerHTML;
    track.innerHTML = track.dataset.baseHtml;
    const minWidth = window.innerWidth * 2;
    let guard = 0;
    while (track.scrollWidth < minWidth && guard < 20) {
      track.insertAdjacentHTML("beforeend", track.dataset.baseHtml);
      guard += 1;
    }
  });
}

function ensureReviewTwoLines() {
  const quotes = document.querySelectorAll(".review blockquote");
  if (!quotes.length) return;
  quotes.forEach((quote) => {
    quote.style.maxWidth = "";
    const style = window.getComputedStyle(quote);
    const lineHeight = Number.parseFloat(style.lineHeight);
    if (!Number.isFinite(lineHeight) || lineHeight <= 0) return;
    if (quote.scrollHeight > lineHeight * 1.35) return;
    const textLen = (quote.textContent || "").trim().length;
    const baseCh = Math.min(26, Math.max(14, Math.ceil(textLen * 0.58)));
    quote.style.maxWidth = `${baseCh}ch`;
    if (quote.scrollHeight <= lineHeight * 1.35) {
      quote.style.maxWidth = `${Math.max(12, baseCh - 4)}ch`;
    }
  });
}

function bindNavLogos() {
  const mark = document.querySelector("[data-nav-logos]");
  if (!mark) return;
  const urls = JSON.parse(mark.dataset.navLogos);
  const interval = Math.max(1000, Number(mark.dataset.interval) || 5000);
  const first = mark.firstElementChild;
  const fallback = () => { first.src = mark.dataset.fallback; };
  if (first.complete && !first.naturalWidth) fallback();
  else first.addEventListener("error", fallback, { once: true });
  if (urls.length < 2 || !window.matchMedia || !first.decode) return;

  const link = mark.closest("a");
  const reduced = window.matchMedia(REDUCED_MOTION_QUERY);
  let index = 0;
  let timer;
  let generation = 0;

  function schedule() {
    clearTimeout(timer);
    const request = ++generation;
    if (urls.length < 2 || document.hidden || reduced.matches || link.matches(":hover, :focus")) return;
    timer = setTimeout(async () => {
      const next = (index + 1) % urls.length;
      const image = new Image(40, 40);
      image.alt = "";
      image.src = urls[next];
      try {
        await image.decode();
      } catch {
        if (request !== generation) return;
        // Skip a broken variant for this visit, keeping the last good frame.
        urls.splice(next, 1);
        if (next < index) index--;
        schedule();
        return;
      }
      if (request !== generation) return;
      index = next;
      const previous = mark.lastElementChild;
      mark.append(image);
      // Leave the old artwork underneath until the new one is fully opaque.
      setTimeout(() => previous.remove(), 300);
      schedule();
    }, interval);
  }

  document.addEventListener("visibilitychange", schedule);
  onMediaChange(reduced, schedule);
  for (const event of ["mouseenter", "mouseleave", "focus", "blur"]) {
    link.addEventListener(event, schedule);
  }
  schedule();
}

function bindHeroFan() {
  const stage = document.querySelector("[data-hero-fan]");
  if (!stage) return;
  const cards = Array.from(stage.querySelectorAll("[data-hero-card]"));
  if (!cards.length) return;
  let swapTimer = null;

  const slotCenters = {
    0: 0.5,
    1: 0.34,
    2: 0.66,
    3: 0.18,
    4: 0.82
  };

  const syncPressedState = () => {
    cards.forEach((card) => {
      const on = card.classList.contains("is-active");
      card.setAttribute("aria-pressed", on ? "true" : "false");
    });
  };

  const assignInitialPositions = () => {
    cards.forEach((card, index) => {
      card.setAttribute("data-pos", String(index));
    });
    if (!cards.some((card) => card.classList.contains("is-active"))) {
      cards[0].classList.add("is-active");
    }
    syncPressedState();
  };

  const activateCard = (nextCard) => {
    if (!nextCard) return;
    if (stage.classList.contains("is-swapping")) return;
    const activeCard = cards.find((card) => card.classList.contains("is-active")) || cards[0];
    if (activeCard === nextCard) return;

    const nextPos = Number.parseInt(nextCard.getAttribute("data-pos") || "0", 10);
    const leftPath = [3, 1, 0];
    const rightPath = [4, 2, 0];
    const travelPath = nextPos === 3 ? leftPath : nextPos === 4 ? rightPath : null;
    const bridgeCard = travelPath ? cardForPos(travelPath[1]) : null;

    stage.classList.add("is-swapping");
    activeCard.classList.add("is-demoting");
    nextCard.classList.add("is-promoting");
    if (bridgeCard && bridgeCard !== activeCard && bridgeCard !== nextCard) {
      bridgeCard.classList.add("is-bridging");
    }

    if (travelPath && bridgeCard) {
      bridgeCard.setAttribute("data-pos", String(travelPath[0]));
      activeCard.setAttribute("data-pos", String(travelPath[1]));
      nextCard.setAttribute("data-pos", "0");
    } else {
      activeCard.setAttribute("data-pos", String(nextPos));
      nextCard.setAttribute("data-pos", "0");
    }

    activeCard.classList.remove("is-active");
    nextCard.classList.add("is-active");
    stage.setAttribute("data-active", nextCard.getAttribute("data-card-index") || "1");
    syncPressedState();

    if (swapTimer) window.clearTimeout(swapTimer);
    swapTimer = window.setTimeout(() => {
      activeCard.classList.remove("is-demoting");
      nextCard.classList.remove("is-promoting");
      if (bridgeCard) bridgeCard.classList.remove("is-bridging");
      stage.classList.remove("is-swapping");
      swapTimer = null;
    }, 620);
  };

  const cardForPos = (pos) =>
    cards.find((card) => (card.getAttribute("data-pos") || "0") === String(pos)) || null;

  const pickCardFromPoint = (clientX) => {
    const rect = stage.getBoundingClientRect();
    if (!rect.width) return null;
    const x = (clientX - rect.left) / rect.width;
    const candidates = cards.filter((card) => !card.classList.contains("is-active"));
    if (!candidates.length) return null;

    let bestCard = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    candidates.forEach((card) => {
      const pos = Number.parseInt(card.getAttribute("data-pos") || "0", 10);
      const center = slotCenters[pos];
      if (!Number.isFinite(center)) return;
      const distance = Math.abs(x - center);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestCard = card;
      }
    });

    return bestCard;
  };

  assignInitialPositions();
  stage.setAttribute("data-active", cards.find((card) => card.classList.contains("is-active"))?.getAttribute("data-card-index") || "1");
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      stage.classList.add("is-ready");
    });
  });

  stage.addEventListener("click", (e) => {
    const slotTarget = e.target instanceof Element ? e.target.closest("[data-hero-slot]") : null;
    if (slotTarget) {
      const slotCard = cardForPos(slotTarget.getAttribute("data-hero-slot"));
      if (slotCard && !slotCard.classList.contains("is-active")) {
        activateCard(slotCard);
      }
      return;
    }
    const targetCard = e.target instanceof Element ? e.target.closest("[data-hero-card]") : null;
    if (targetCard && !targetCard.classList.contains("is-active")) {
      activateCard(targetCard);
      return;
    }
    const inferredCard = pickCardFromPoint(e.clientX);
    if (inferredCard) activateCard(inferredCard);
  });

  cards.forEach((card) => {
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activateCard(card);
      }
    });
  });
}


function bindActivities() {
  const config = document.getElementById("activity-schedule");
  const { windows, links } = config ? JSON.parse(config.textContent) : { windows: {}, links: [] };
  const carousels = [];
  const state = (url, now) => {
    const period = windows[url];
    if (now >= period?.ends_at) return "ended";
    if (now < period?.starts_at) return "upcoming";
    return "active";
  };

  document.querySelectorAll("[data-activities-carousel]").forEach((root) => {
    const allSlides = Array.from(root.querySelectorAll("[data-activity-slide]"));
    const allDots = Array.from(root.querySelectorAll("[data-activity-dot]"));
    const controls = root.querySelector(".activities-ui");
    const prev = root.querySelector("[data-activity-prev]");
    const next = root.querySelector("[data-activity-next]");
    const progress = root.querySelector("[data-activity-progress]");
    if (!allSlides.length) return;

    const interval = Number.parseInt(root.getAttribute("data-activity-interval") || "4500", 10);
    let slides = [];
    let dots = [];
    let canAutoPlay = false;
    let index = 0;
    let timer = null;

    const stop = () => {
      root.classList.add("is-paused");
      if (timer) window.clearTimeout(timer);
      timer = null;
    };

    const schedule = () => {
      if (!canAutoPlay || root.classList.contains("is-paused")) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => activate(index + 1, true), interval);
    };

    const stateFor = (i) => {
      const offset = (i - index + slides.length) % slides.length;
      if (offset === 0) return "active";
      if (offset === 1) return "next";
      if (offset === 2) return "third";
      return "hidden";
    };

    const activate = (nextIndex, fromAuto = false) => {
      if (!slides.length) return;
      index = (nextIndex + slides.length) % slides.length;
      const activeSlide = slides[index];
      const accent = activeSlide ? activeSlide.style.getPropertyValue("--activity-accent") : "";
      if (accent) root.style.setProperty("--activity-accent", accent.trim());

      slides.forEach((slide, i) => {
        const state = stateFor(i);
        const on = state === "active";
        slide.dataset.activityState = state;
        slide.classList.toggle("is-active", on);
        slide.classList.toggle("is-next", state === "next");
        slide.classList.toggle("is-third", state === "third");
        slide.classList.toggle("is-hidden", state === "hidden");
        slide.setAttribute("aria-hidden", on ? "false" : "true");
        slide.inert = !on;
      });
      dots.forEach((dot, i) => {
        const on = i === index;
        dot.classList.toggle("is-active", on);
        dot.setAttribute("aria-pressed", on ? "true" : "false");
      });
      if (progress) progress.style.animation = "none";
      if (progress && canAutoPlay && !root.classList.contains("is-paused")) {
        window.requestAnimationFrame(() => {
          progress.style.animation = `activityProgress ${interval}ms linear forwards`;
        });
      }
      if (!fromAuto) stop();
      if (fromAuto || !root.classList.contains("is-paused")) schedule();
    };

    allDots.forEach((dot) => {
      dot.addEventListener("click", () => activate(dots.indexOf(dot)));
    });
    if (prev) prev.addEventListener("click", () => activate(index - 1));
    if (next) next.addEventListener("click", () => activate(index + 1));

    root.addEventListener("mouseenter", stop);
    root.addEventListener("focusin", stop);
    root.addEventListener("mouseleave", () => {
      root.classList.remove("is-paused");
      schedule();
      if (progress && canAutoPlay) {
        progress.style.animation = "none";
        window.requestAnimationFrame(() => {
          progress.style.animation = `activityProgress ${interval}ms linear forwards`;
        });
      }
    });

    carousels.push((now) => {
      const previous = slides[index];
      clearTimeout(timer);
      slides = allSlides.filter((slide, i) => {
        const visible = state(links[i], now) === "active";
        slide.hidden = !visible;
        const dot = allDots[i];
        if (dot) dot.hidden = !visible;
        if (!visible) {
          dot?.classList.remove("is-active");
          dot?.setAttribute("aria-pressed", "false");
          slide.dataset.activityState = "hidden";
          slide.classList.remove("is-active", "is-next", "is-third");
          slide.inert = true;
          slide.setAttribute("aria-hidden", "true");
        }
        return visible;
      });
      dots = allDots.filter((dot) => !dot.hidden);
      dots.forEach((dot, i) => dot.setAttribute("aria-label", "显示活动 " + (i + 1)));
      if (controls) controls.hidden = slides.length < 2;
      root.closest(".activities-section").hidden = !slides.length;
      canAutoPlay = slides.length > 1 && !isReducedMotion() && Number.isFinite(interval) && interval > 0;
      activate(Math.max(0, slides.indexOf(previous)), true);
    });
  });

  const detail = document.querySelector("[data-activity-detail]");
  const entries = document.querySelectorAll("[data-activity-entry]");
  const boundaries = Object.values(windows).flatMap((period) => Object.values(period));
  let boundaryTimer;
  function refresh() {
    const now = Date.now();
    carousels.forEach((update) => update(now));
    if (!config) return;
    const hasActivity = links.some((url) => state(url, now) === "active");
    document.querySelectorAll("[data-activity-nav]").forEach((link) => {
      link.hidden = !hasActivity;
    });
    const back = document.querySelector("[data-activity-home]");
    if (back) back.href = hasActivity ? back.dataset.activityHome : back.dataset.activityArchive;
    entries.forEach((entry) => {
      entry.hidden = state(entry.dataset.activityEntry, now) !== "active";
    });
    const empty = document.querySelector("[data-activity-empty]");
    if (empty) empty.hidden = !!document.querySelector(".list-card:not([hidden])");
    if (detail) {
      const status = state(detail.dataset.activityDetail, now);
      const notice = detail.querySelector(".activity-status");
      notice.hidden = status === "active";
      notice.textContent = notice.dataset[status] || "";
      detail.querySelectorAll(".activity-detail-redemption, .activity-detail-actions").forEach((actions) => {
        actions.hidden = status !== "active";
      });
    }

    clearTimeout(boundaryTimer);
    const next = Math.min(...boundaries.filter((time) => time > now));
    if (Number.isFinite(next)) {
      boundaryTimer = setTimeout(refresh, Math.min(next - now, 2147483647));
    }
  }

  refresh();
  if (!config) return;
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  // A suspended tab can resume with its deadline timer still queued.
  if (detail) detail.addEventListener("click", (event) => {
    if (event.target.closest(".activity-detail-redemption, .activity-detail-actions") &&
        state(detail.dataset.activityDetail, Date.now()) !== "active") {
      event.preventDefault();
      refresh();
    }
  }, true);
}

function detectTheme() {
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  // The saved preference can differ from the OS used by <picture> before JS runs.
  document.querySelectorAll(".screen-pair > source").forEach((source) => {
    source.media = theme === "dark" ? "all" : "not all";
  });
  const icon = document.getElementById("site-favicon");
  if (!icon) return;
  const next = theme === "dark" ? icon.getAttribute("data-icon-dark") : icon.getAttribute("data-icon-light");
  if (!next) return;
  icon.setAttribute("href", next);
  const shortcut = document.querySelector('link[rel="shortcut icon"]');
  if (shortcut) shortcut.setAttribute("href", next);
}

function readThemePref() {
  const value = safeStorageGet(THEME_KEY);
  return THEME_PREFS.includes(value) ? value : "auto";
}

function nextThemePref(pref) {
  const idx = THEME_PREFS.indexOf(pref);
  return THEME_PREFS[(idx + 1) % THEME_PREFS.length];
}

function applyThemePref(pref) {
  applyTheme(pref === "auto" ? detectTheme() : pref);
}

function updateThemeButton(pref, btn) {
  if (!btn) return;
  const labels = {
    auto: "Theme: Auto",
    dark: "Theme: Dark",
    light: "Theme: Light"
  };
  btn.textContent = pref === "auto" ? "◐" : pref === "dark" ? "☾" : "☀";
  btn.setAttribute("aria-label", labels[pref]);
  btn.setAttribute("title", labels[pref]);
}

function loadChainNode(node) {
  const images = Array.from(node.querySelectorAll("img[data-src]")).filter(
    (img) => !img.getAttribute("src")
  );
  if (!images.length) return Promise.resolve();

  return Promise.all(
    images.map(
      (img) =>
        new Promise((resolve) => {
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
          const source = img.previousElementSibling;
          if (source?.matches(".screen-pair > source[data-srcset]")) {
            source.srcset = source.dataset.srcset;
          }
          img.src = img.getAttribute("data-src");
        })
    )
  );
}

function initCompareElev() {
  document.querySelectorAll(".pc-desktop").forEach((root) => {
    root.addEventListener("mouseover", (event) => {
      const col = event.target.closest("[data-pc-col]");
      if (!col || !root.contains(col)) return;
      root.style.setProperty("--pc-elev", col.getAttribute("data-pc-col"));
    });
    root.addEventListener("mouseleave", () => {
      root.style.removeProperty("--pc-elev");
    });
  });
}

function initCompareTabs() {
  document.querySelectorAll("[data-pc-tabs]").forEach((root) => {
    const tabs = Array.from(root.querySelectorAll("[data-pc-tab]"));
    const panels = Array.from(root.querySelectorAll("[data-pc-panel]"));
    if (!tabs.length || !panels.length) return;

    const show = (id) => {
      tabs.forEach((tab) => {
        const on = tab.getAttribute("data-pc-tab") === id;
        tab.classList.toggle("is-on", on);
        tab.setAttribute("aria-selected", on ? "true" : "false");
      });
      panels.forEach((panel) => {
        panel.hidden = panel.getAttribute("data-pc-panel") !== id;
      });
    };

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => show(tab.getAttribute("data-pc-tab")));
    });
  });
}

function runImageChain() {
  const nodes = Array.from(document.querySelectorAll("[data-img-chain]")).sort(
    (a, b) => Number(a.getAttribute("data-img-chain")) - Number(b.getAttribute("data-img-chain"))
  );
  if (!nodes.length) return;

  nodes.reduce((chain, node) => chain.then(() => loadChainNode(node)), Promise.resolve());
}

(function init() {
  const lang = currentPageLang();
  const themeBtn = document.querySelector(".mode-btn");
  const menuBtn = document.querySelector(".menu-btn");
  const mobileMenu = document.getElementById("mobile-menu");
  const darkMedia = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  let themePref = readThemePref();

  applyLang(lang);
  safeStorageSet(USER_LANG_KEY, lang);

  applyThemePref(themePref);
  updateThemeButton(themePref, themeBtn);

  bindDropdown(".header-lang-dropdown", ".header-lang-trigger", "[data-lang-option]", "data-lang-option");
  bindDropdown(".footer-lang-dropdown", ".footer-lang-trigger", "[data-footer-lang-option]", "data-footer-lang-option");
  bindLangModal();
  bindLangDropdownGlobals();
  bindMobileMenu(menuBtn, mobileMenu);
  bindWechatPreview();
  bindNavLogos();
  bindHeroFan();
  bindActivities();
  initCompareTabs();
  initCompareElev();
  runImageChain();

  if (!isReducedMotion()) {
    fillTrack(".trust-track");
    fillTrack(".review-track");
  }
  window.requestAnimationFrame(ensureReviewTwoLines);

  if (darkMedia) {
    const onChange = (e) => {
      if (themePref !== "auto") return;
      applyTheme(e.matches ? "dark" : "light");
      updateThemeButton(themePref, themeBtn);
    };
    onMediaChange(darkMedia, onChange);
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      themePref = nextThemePref(themePref);
      safeStorageSet(THEME_KEY, themePref);
      applyThemePref(themePref);
      updateThemeButton(themePref, themeBtn);
    });
  }

  let trackTimer = null;
  window.addEventListener("resize", () => {
    if (isReducedMotion()) return;
    if (trackTimer) window.clearTimeout(trackTimer);
    trackTimer = window.setTimeout(() => {
      fillTrack(".trust-track");
      fillTrack(".review-track");
      window.requestAnimationFrame(ensureReviewTwoLines);
    }, 120);
  });
})();
