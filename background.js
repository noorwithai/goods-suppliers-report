/* ==========================================================================
   Daily Report - Checking Goods
   Animated background (screen only)

   - A softly drifting "supply network" of nodes and links on a canvas
   - Nodes near the pointer connect to it and are gently pushed away
   - A spotlight that follows the pointer (CSS variables on .bg-scene)

   Kept lightweight: particle count scales with screen size, the loop pauses
   while the tab is hidden, and only one still frame is drawn when the user
   prefers reduced motion. The whole scene is hidden when printing.
   ========================================================================== */
(function () {
  "use strict";

  const scene = document.querySelector(".bg-scene");
  const canvas = document.getElementById("bgCanvas");
  if (!scene || !canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const LINK_DISTANCE = 130;
  const POINTER_DISTANCE = 170;
  const MAX_SPEED = 0.25;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let nodes = [];
  let rafId = 0;
  const pointer = { x: -9999, y: -9999, active: false };

  function palette() {
    const dark = document.documentElement.getAttribute("data-bs-theme") === "dark";
    return dark
      ? { node: "148, 186, 255", link: "120, 160, 255", accent: "94, 234, 212", nodeAlpha: 0.65, linkAlpha: 0.28 }
      : { node: "30, 79, 163", link: "37, 99, 235", accent: "13, 148, 136", nodeAlpha: 0.5, linkAlpha: 0.2 };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // fewer nodes on small screens keeps phones smooth and the network uncluttered
    const min = width < 768 ? 16 : 24;
    const target = Math.max(min, Math.min(80, Math.round((width * height) / 20000)));
    while (nodes.length < target) nodes.push(makeNode());
    nodes.length = target;
    nodes.forEach(n => { n.x = Math.min(n.x, width); n.y = Math.min(n.y, height); });
  }

  function makeNode() {
    return {
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * MAX_SPEED * 2,
      vy: (Math.random() - 0.5) * MAX_SPEED * 2,
      r: 1.2 + Math.random() * 1.8,
      hub: Math.random() < 0.12          // a few larger "hub" nodes (warehouses)
    };
  }

  function step() {
    for (const n of nodes) {
      // gentle push away from the pointer
      if (pointer.active) {
        const dx = n.x - pointer.x;
        const dy = n.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 90 * 90 && d2 > 0.01) {
          const f = 0.02 / Math.sqrt(d2);
          n.vx += dx * f;
          n.vy += dy * f;
        }
      }
      // keep speed calm
      const speed = Math.hypot(n.vx, n.vy);
      if (speed > MAX_SPEED * 2.5) { n.vx *= 0.92; n.vy *= 0.92; }

      n.x += n.vx;
      n.y += n.vy;
      if (n.x < -20) n.x = width + 20; else if (n.x > width + 20) n.x = -20;
      if (n.y < -20) n.y = height + 20; else if (n.y > height + 20) n.y = -20;
    }
  }

  function draw() {
    const c = palette();
    ctx.clearRect(0, 0, width, height);

    // links between nearby nodes
    ctx.lineWidth = 1;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < LINK_DISTANCE) {
          ctx.strokeStyle = `rgba(${c.link}, ${(1 - d / LINK_DISTANCE) * c.linkAlpha})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // links to the pointer
    if (pointer.active) {
      for (const n of nodes) {
        const d = Math.hypot(n.x - pointer.x, n.y - pointer.y);
        if (d < POINTER_DISTANCE) {
          ctx.strokeStyle = `rgba(${c.accent}, ${(1 - d / POINTER_DISTANCE) * 0.45})`;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.stroke();
        }
      }
    }

    // nodes
    for (const n of nodes) {
      if (n.hub) {
        ctx.fillStyle = `rgba(${c.accent}, ${c.nodeAlpha * 0.35})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(${n.hub ? c.accent : c.node}, ${c.nodeAlpha})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.hub ? n.r * 1.5 : n.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop() {
    step();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    cancelAnimationFrame(rafId);
    if (reduceMotion.matches) { draw(); return; }   // one calm, static frame
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  /* ---------- pointer: spotlight + network interaction ---------- */
  let spotPending = false;
  window.addEventListener("pointermove", e => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    if (!spotPending) {
      spotPending = true;
      requestAnimationFrame(() => {
        scene.style.setProperty("--sx", pointer.x + "px");
        scene.style.setProperty("--sy", pointer.y + "px");
        spotPending = false;
      });
    }
  }, { passive: true });

  document.addEventListener("pointerleave", () => { pointer.active = false; });
  // a finger lifting off the screen should not leave a "ghost" pointer behind
  window.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") pointer.active = false; }, { passive: true });
  window.addEventListener("pointercancel", () => { pointer.active = false; }, { passive: true });
  window.addEventListener("blur", () => { pointer.active = false; });

  /* ---------- lifecycle ---------- */
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { resize(); if (!rafId) draw(); }, 150);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop(); else start();
  });

  if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", start);

  // redraw immediately when the theme changes (matters for the static frame)
  new MutationObserver(() => { if (!rafId) draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-bs-theme"] });

  resize();
  start();
})();
