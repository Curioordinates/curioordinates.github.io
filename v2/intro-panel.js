/* Intro panel: a dismissible note over the map explaining what Untamed Earth is, or — when the URL names a
   single category (e.g. ?haunting) — what that category is, using its description from src/metadata.json.
   Dismissal is remembered in localStorage per panel ("intro" for the general note, the tag for a category),
   so dismissing the general note does not hide a category note arrived at by a shared link, and vice versa.
   A single-category URL also gets that category in the document title and meta description. */
(() => {
  const STORAGE_KEY = "introPanelDismissed";
  // URL parameters that position or configure the map rather than naming a category (see pins.js)
  const RESERVED = new Set(["l", "z", "follow", "radar", "satellite", "sat", "ungroup", "debug", "all", "open"]);

  // The bare category words in a query string: "?haunting&z=5" -> ["haunting"]; "?l=51.5,-0.1&z=5" -> []
  const categoryTokens = (search) =>
    (search || "")
      .replace(/^\?/, "")
      .split("&")
      .map((pair) => decodeURIComponent(pair.split("=")[0] || "").toLowerCase())
      .filter((key) => key && !RESERVED.has(key));

  // The one category a query string names, or null: an exact tag ("haunting"), or a simple plural of one
  // ("witches" -> "witch", which is also how the map's own substring matching reads it).
  const resolveCategory = (search, metadata) => {
    const tokens = categoryTokens(search);
    if (tokens.length !== 1) return null;
    const token = tokens[0];
    const candidates = [token, token.replace(/s$/, ""), token.replace(/es$/, "")];
    const tag = candidates.find((candidate) => metadata && metadata[candidate]);
    return tag || null;
  };

  const categoryLabel = (tag, metadata) =>
    (metadata[tag] && metadata[tag].typeLabel) ||
    tag.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

  const dismissedPanels = (storage) => {
    try {
      const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  };

  const rememberDismissal = (storage, panelId) => {
    try {
      const dismissed = dismissedPanels(storage);
      if (!dismissed.includes(panelId)) {
        dismissed.push(panelId);
        storage.setItem(STORAGE_KEY, JSON.stringify(dismissed));
      }
    } catch (e) {}
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { categoryTokens, resolveCategory, categoryLabel, dismissedPanels, rememberDismissal };
  }
  if (typeof document === "undefined") return;

  const panel = document.getElementById("intro-panel");
  if (!panel) return;
  const heading = document.getElementById("intro-panel-heading");
  const text = document.getElementById("intro-panel-text");
  const closeButton = document.getElementById("intro-panel-close");

  const setMeta = (selector, content) => {
    const meta = document.querySelector(selector);
    if (meta && content) meta.setAttribute("content", content);
  };

  const show = (panelId) => {
    if (dismissedPanels(localStorage).includes(panelId)) return;
    panel.hidden = false;
    const dismiss = () => {
      panel.hidden = true;
      rememberDismissal(localStorage, panelId);
      // hand focus back to the map controls rather than dropping it on <body>
      document.querySelector("#settingsbutton a")?.focus();
    };
    closeButton.addEventListener("click", dismiss);
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") dismiss();
    });
  };

  fetch(new URL("../src/metadata.json", document.currentScript.src))
    .then((response) => (response.ok ? response.json() : {}))
    .catch(() => ({}))
    .then((metadata) => {
      const tag = resolveCategory(window.location.search, metadata);
      if (!tag) {
        // the general note is already written into the page; just reveal it unless dismissed
        show("intro");
        return;
      }
      const label = categoryLabel(tag, metadata);
      const description = metadata[tag].short_description;
      heading.textContent = label;
      text.textContent =
        description ||
        `Places on the Untamed Earth map tagged “${label.toLowerCase()}”. Tap a pin to read its story, ` +
          "or use the sliders at the bottom left to choose what the map shows.";
      document.title = `${label} — Untamed Earth`;
      // point the canonical (and og:url) at this category URL, matching the sitemap entry,
      // rather than the homepage canonical baked into the page
      const categoryUrl = `https://untamed.earth/?${tag}`;
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) canonical.setAttribute("href", categoryUrl);
      setMeta('meta[property="og:url"]', categoryUrl);
      if (description) {
        const metaDescription = `${description} Explore them on the Untamed Earth map.`;
        setMeta('meta[name="description"]', metaDescription);
        setMeta('meta[property="og:title"]', document.title);
        setMeta('meta[property="og:description"]', metaDescription);
        setMeta('meta[name="twitter:title"]', document.title);
        setMeta('meta[name="twitter:description"]', metaDescription);
      }
      show(tag);
    });
})();
