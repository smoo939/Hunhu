/*
  site-content.js
  Applies the changes the secretary saved in the admin page to the public page.

  - The saved changes live in ONE public file in Supabase Storage (site/home.json).
  - If that file cannot be read, the page simply shows the text that is already in the HTML.
  - Only plain text and https image addresses are ever applied.
*/
(function () {
  "use strict";

  // Your Supabase project address (the same one your backend uses as SUPABASE_URL).
  var SUPABASE_URL = "https://beljqdftiehsmbfgtksa.supabase.co";

  var PAGE = (document.body && document.body.getAttribute("data-page")) || "home";
  var DATA_URL =
    window.OMI_CONTENT_URL ||
    SUPABASE_URL + "/storage/v1/object/public/news-images/site/" + PAGE + ".json";
  var CACHE_KEY = "omi_content_" + PAGE;

  function has(map, key) {
    return Object.prototype.hasOwnProperty.call(map, key);
  }

  function firstTextNode(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim()) return n;
    }
    return null;
  }

  // Remember how each element looked originally so changes can be undone.
  function touch(el) {
    if (!el.__omi) {
      el.__omi = {
        html: el.innerHTML,
        src: el.getAttribute("src"),
        disp: el.style.display,
        node: null,
        nodeVal: null,
        changed: false
      };
      if (el.getAttribute("data-mode") === "textnode") {
        var n = firstTextNode(el);
        if (n) {
          el.__omi.node = n;
          el.__omi.nodeVal = n.nodeValue;
        }
      }
    }
    return el.__omi;
  }

  function apply(map) {
    if (!map || typeof map !== "object") return;

    Array.prototype.forEach.call(document.querySelectorAll("[data-edit]"), function (el) {
      var key = el.getAttribute("data-edit");
      var s = touch(el);

      if (el.getAttribute("data-kind") === "img") {
        var url = has(map, key) ? map[key] : null;
        if (typeof url === "string" && /^https:\/\//i.test(url)) {
          el.removeAttribute("srcset");
          el.setAttribute("src", url);
        } else if (s.src !== null) {
          el.setAttribute("src", s.src);
        }
        el.style.display = map[key + "~hide"] === "1" ? "none" : s.disp;
        return;
      }

      var mode = el.getAttribute("data-mode") || "text";
      var overridden = has(map, key) && typeof map[key] === "string";

      if (mode === "textnode") {
        if (s.node) {
          if (overridden) {
            var lead = s.nodeVal.match(/^\s*/)[0];
            var trail = s.nodeVal.match(/\s*$/)[0];
            s.node.nodeValue = lead + map[key] + trail;
          } else {
            s.node.nodeValue = s.nodeVal;
          }
        }
      } else if (overridden) {
        el.textContent = map[key];
        s.changed = true;
      } else if (s.changed) {
        el.innerHTML = s.html;
        s.changed = false;
      }
    });

    Array.prototype.forEach.call(document.querySelectorAll("[data-block]"), function (el) {
      var s = touch(el);
      el.style.display = map[el.getAttribute("data-block") + "~hide"] === "1" ? "none" : s.disp;
    });
  }

  function load() {
    // 1) show what we saw last time straight away (no waiting)
    try {
      var cached = localStorage.getItem(CACHE_KEY);
      if (cached) apply(JSON.parse(cached));
    } catch (e) {}

    // 2) then fetch the latest (the file is cached for about 30 seconds)
    var url = DATA_URL + (DATA_URL.indexOf("?") === -1 ? "?" : "&") + "v=" + Math.floor(Date.now() / 30000);
    fetch(url)
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (map) {
        if (!map) return;
        apply(map);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(map));
        } catch (e) {}
      })
      .catch(function () {});
  }

  load();
})();
