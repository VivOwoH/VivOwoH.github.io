// Site motion: scroll reveals, plus the pixel grid that radio waves ripple across.
(function () {
  window.signalReady = true;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  // --- Scroll reveals -------------------------------------------------------
  const targets = document.querySelectorAll("[data-reveal], .post-list > li, .cv > .card, .repositories > .repo");
  if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver(
      (entries) => {
        let order = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          seen.unobserve(entry.target);
          // items that arrive together come in one after another
          setTimeout(() => entry.target.classList.add("is-in"), 80 * order++);
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    targets.forEach((el) => seen.observe(el));
  } else {
    targets.forEach((el) => el.classList.add("is-in"));
  }

  // --- Project pop-ups --------------------------------------------------------
  // A card grows into its dialog. The address gets a #slug so it can be shared,
  // and the browser's back button closes it.
  const cards = new Map();
  document.querySelectorAll("a[data-dialog]").forEach((card) => {
    const dialog = document.getElementById(card.dataset.dialog);
    if (dialog && dialog.showModal) cards.set(dialog, card);
  });

  const morph = (from, to, change) => {
    if (!document.startViewTransition || reduced.matches) return change();
    from.style.viewTransitionName = "project";
    const transition = document.startViewTransition(() => {
      from.style.viewTransitionName = "";
      to.style.viewTransitionName = "project";
      change();
    });
    const clear = () => (to.style.viewTransitionName = "");
    transition.finished.then(clear, clear);
  };

  const openDialog = (dialog) => morph(cards.get(dialog), dialog, () => dialog.open || dialog.showModal());
  const closeDialog = (dialog) => morph(dialog, cards.get(dialog), () => dialog.close());

  const syncDialog = () => {
    const wanted = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const current = document.querySelector("dialog.project-dialog[open]");
    if (current && current !== wanted) closeDialog(current);
    else if (!current && cards.has(wanted)) openDialog(wanted);
  };

  let pushed = false; // did opening add a history entry?
  const dismiss = () => {
    if (pushed) return history.back();
    history.replaceState(null, "", location.pathname + location.search);
    syncDialog();
  };

  cards.forEach((card, dialog) => {
    card.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return; // opens GitHub in a new tab
      e.preventDefault();
      history.pushState(null, "", "#" + dialog.id);
      pushed = true;
      syncDialog();
    });
    dialog.querySelector(".dialog-close").addEventListener("click", dismiss);
    dialog.addEventListener("click", (e) => e.target === dialog && dismiss()); // backdrop
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault(); // Esc
      dismiss();
    });
  });
  if (cards.size) {
    window.addEventListener("popstate", () => {
      syncDialog();
      pushed = false;
    });
    syncDialog();
  }

  // --- Live repo stats --------------------------------------------------------
  // One request covers every repo. The built-in numbers stay if it fails.
  const statLists = document.querySelectorAll(".repo-stats[data-repo]");
  const showStats = (repos) => {
    statLists.forEach((list) => {
      const repo = repos[list.dataset.repo];
      if (!repo) return;
      ["stars", "forks"].forEach((key) => {
        const item = list.querySelector(`[data-stat="${key}"]`);
        item.hidden = !repo[key];
        item.querySelector("span").textContent = repo[key];
      });
      list.querySelector('[data-stat="updated"] span').textContent = new Date(repo.updated).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      });
    });
  };
  const loadStats = async () => {
    const owner = statLists[0].dataset.repo.split("/")[0];
    const cached = JSON.parse(sessionStorage.getItem("repo-stats") || "null");
    if (cached && Date.now() - cached.at < 36e5) return showStats(cached.repos);
    const response = await fetch(`https://api.github.com/users/${owner}/repos?per_page=100`);
    if (!response.ok) return;
    const repos = {};
    for (const r of await response.json()) {
      repos[r.full_name] = { stars: r.stargazers_count, forks: r.forks_count, updated: r.pushed_at };
    }
    showStats(repos);
    sessionStorage.setItem("repo-stats", JSON.stringify({ at: Date.now(), repos }));
  };
  if (statLists.length) loadStats().catch(() => {});

  // --- Pixel grid -----------------------------------------------------------
  const CELL = 26;
  const GAP = 3;
  const LEVELS = 6; // brightness is stepped, so waves read as pixels
  const FRAME = 1000 / 30;

  function signalGrid(canvas) {
    const ctx = canvas.getContext("2d");
    const quiet = canvas.dataset.signalGrid === "quiet";
    const peak = quiet ? 0.3 : 0.62;
    let cols, rows, width, height, color;
    let pulses = [];
    let pointer = null;
    let visible = true;
    let last = 0;
    let nextPulse = 1200;

    const readColor = () => {
      color = getComputedStyle(document.documentElement).getPropertyValue("--global-theme-color").trim();
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);
      if (!width) return;
      draw(last);
    };

    // Two transmitters whose waves interfere, plus the pointer and any pulses
    const strength = (x, y, t) => {
      const reach = Math.max(width, height) * 0.62;
      const wave = (sx, sy, length, speed) => {
        const d = Math.hypot(x - sx, y - sy);
        return Math.sin(d / length - t * speed) * Math.max(0, 1 - d / reach);
      };
      let v = wave(width * 0.86, height * 0.22, 34, 0.0016) + wave(width * 0.1, height * 0.88, 42, 0.0013);
      if (pointer) {
        const d = Math.hypot(x - pointer.x, y - pointer.y);
        if (d < 150) v += 0.9 * (1 - d / 150);
      }
      for (const p of pulses) {
        const age = t - p.t;
        const off = Math.abs(Math.hypot(x - p.x, y - p.y) - age * 0.42);
        if (off < 46) v += 1.3 * (1 - off / 46) * (1 - age / 2200);
      }
      // keep the middle calm so the text stays easy to read
      const dx = (x - width / 2) / Math.max(width * 0.46, 320);
      const dy = (y - height / 2) / Math.max(height * 0.24, 170);
      const calm = Math.min(1, 0.15 + 0.85 * Math.min(1, dx * dx + dy * dy));
      return Math.max(0, Math.min(1, v)) * calm;
    };

    function draw(t) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const level = Math.round(strength((i + 0.5) * CELL, (j + 0.5) * CELL, t) * LEVELS) / LEVELS;
          if (level) {
            ctx.globalAlpha = level * peak;
            ctx.fillRect(i * CELL, j * CELL, CELL - GAP, CELL - GAP);
          } else {
            // idle cells show as a faint dot, like holes in a perfboard
            ctx.globalAlpha = 0.28;
            ctx.fillRect(i * CELL + CELL / 2 - 2.5, j * CELL + CELL / 2 - 2.5, 2, 2);
          }
        }
      }
    }

    function tick(t) {
      if (!visible || reduced.matches) return;
      requestAnimationFrame(tick);
      if (t - last < FRAME) return;
      last = t;
      pulses = pulses.filter((p) => t - p.t < 2200);
      if (t > nextPulse) {
        pulses.push({ x: width * Math.random(), y: height * Math.random(), t });
        nextPulse = t + 3800;
      }
      draw(t);
    }

    const area = canvas.parentElement;
    const at = (e) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    area.addEventListener("pointermove", (e) => (pointer = e.pointerType === "mouse" ? at(e) : null));
    area.addEventListener("pointerleave", () => (pointer = null));
    area.addEventListener("pointerdown", (e) => pulses.push({ ...at(e), t: performance.now() }));

    readColor();
    new ResizeObserver(resize).observe(canvas);
    new MutationObserver(() => {
      readColor();
      draw(last);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was) requestAnimationFrame(tick);
    }).observe(canvas);
    reduced.addEventListener("change", () => requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  }

  document.querySelectorAll("canvas[data-signal-grid]").forEach(signalGrid);
})();
