/* ==========================================================================
   Daily Report - Checking Goods
   Loaded at the end of <body>, after the DOM and Bootstrap are available.
   ========================================================================== */

/* -------------------- Rotating header logo -------------------- */
(function () {
  const flag = document.getElementById("flag");
  const flags = [
    "wao-removebg-preview.png",   // Pakistan flag
    "logo-removebg-preview.png"   // Makhazen logo
  ];
  let current = 0;

  function switchFlag() {
    // Fade out
    flag.style.opacity = 0;

    setTimeout(() => {
      // Change the flag after fade-out
      current = (current + 1) % flags.length;
      flag.src = flags[current];

      // Fade back in
      flag.style.opacity = 1;
    }, 2000); // matches the CSS opacity transition on img
  }

  // Switch every minute (60,000 ms)
  setInterval(switchFlag, 1 * 60 * 1000);
})();

/* -------------------- Initialization & Pagination -------------------- */
let currentSet = 0;
const editableDate = document.getElementById("editableDate");

const reportDateInput = document.getElementById("reportDateInput");
const specialistNameInput = document.getElementById("specialistNameInput");
const storeInput = document.getElementById("storeInput");

/** Escape user-entered text before it is injected into HTML. */
function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/** Serialise a value as a JS string literal that is safe inside an HTML attribute. */
function jsArg(value) {
  return escapeHtml(JSON.stringify(String(value)));
}

function pad2(n) { return String(n).padStart(2, "0"); }
function toISODate(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function formatHumanDateFromISO(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return `${dt.getDate()} ${dt.toLocaleString('default', { month: 'long' })} ${dt.getFullYear()}`;
}

// Initialize header fields (professional + consistent)
const now = new Date();
reportDateInput.value = toISODate(now);
editableDate.innerText = formatHumanDateFromISO(reportDateInput.value);
storeInput.value = (document.getElementById("editableStore").innerText || "جَدَّہ").trim();

reportDateInput.addEventListener("change", () => {
  editableDate.innerText = formatHumanDateFromISO(reportDateInput.value);
  updateStats();
});

specialistNameInput.addEventListener("input", () => {
  document.getElementById("specialistNamePlaceholder").innerText = specialistNameInput.value.trim() || "—";
});

storeInput.addEventListener("input", () => {
  document.getElementById("editableStore").innerText = storeInput.value.trim() || "";
});

function updateNumbers() {
  document.querySelectorAll("#reportTable tbody tr").forEach((row, index) => {
    row.cells[0].innerText = index + 1 + (currentSet * 12);
  });
  document.getElementById("setInfo").innerText = `Page ${currentSet + 1}`;
  updateStats();
}
function nextSet() { currentSet++; updateNumbers(); }
function resetNumbers() { currentSet = 0; updateNumbers(); }
function clearTable() { document.querySelectorAll("#reportTable tbody tr input").forEach(i => i.value = ""); }

/* -------------------- SUPPLIERS (stored in the database, see db.js) -------------------- */
let suppliers = {}; // code -> name; loaded from the database in initApp()

function persistSuppliers() { DB.saveSuppliers(suppliers); }

// Seed/merge suppliers from supplier.json (if present) for a more professional out-of-box experience.
// This never overwrites suppliers already in the database; it only adds missing codes.
function seedSuppliersFromFile() {
  return fetch("supplier.json")
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (!data || typeof data !== "object" || Array.isArray(data)) return;
      let changed = false;
      Object.entries(data).forEach(([code, name]) => {
        if (!suppliers[code] && name) {
          suppliers[code] = String(name);
          changed = true;
        }
      });
      if (changed) persistSuppliers();
      refreshAdminPanel();
    })
    .catch(() => { /* ignore if file missing */ });
}

// Save supplier pair (called when either name/code blurred or when selecting suggestion)
function saveSupplierPair(input) {
  const row = input.closest("tr");
  const name = row.cells[1].querySelector("input").value.trim();
  const code = row.cells[2].querySelector("input").value.trim();
  if (name && code) {
    suppliers[code] = name;
    persistSuppliers();
    refreshAdminPanel();
  }
}

// Autofill on blur: name -> code
function autoFillFromNameOnBlur(input) {
  const row = input.closest("tr");
  const name = input.value.trim();
  const codeInput = row.cells[2].querySelector("input");
  const found = Object.entries(suppliers).find(([c, n]) => n.toLowerCase() === name.toLowerCase());
  if (found) codeInput.value = found[0]; // exact match only
  saveSupplierPair(input);
}

// Autofill on blur: code -> name
function autoFillFromCodeOnBlur(input) {
  const row = input.closest("tr");
  const code = input.value.trim();
  const nameInput = row.cells[1].querySelector("input");
  if (suppliers[code]) nameInput.value = suppliers[code];
  saveSupplierPair(input);
}

/* -------------------- SUGGESTIONS (autocomplete) -------------------- */
function showSuggestions(input, type) {
  closeSuggestions();
  const value = input.value.trim().toLowerCase();
  if (!value) return;

  let matches = [];
  if (type === 'name') {
    matches = Object.values(suppliers).filter(n => n.toLowerCase().includes(value));
  } else if (type === 'code') {
    matches = Object.keys(suppliers).filter(c => c.startsWith(value));
  }
  if (!matches.length) return;

  const list = document.createElement("div");
  list.className = "autocomplete-list";
  Object.assign(list.style, {
    position: "absolute", border: "1px solid #ccc",
    background: "#fff", zIndex: 1000, maxHeight: "150px",
    overflowY: "auto", width: input.offsetWidth + "px"
  });

  matches.forEach(item => {
    const option = document.createElement("div");
    if (type === 'name') {
      const code = Object.entries(suppliers).find(([c, n]) => n === item)[0];
      option.textContent = `${item} (${code})`;
    } else {
      option.textContent = `${item} (${suppliers[item]})`;
    }
    option.style.padding = "6px 8px"; option.style.cursor = "pointer";
    option.onmousedown = () => {
      const row = input.closest("tr");
      if (type === 'name') {
        const code = Object.entries(suppliers).find(([c, n]) => n === item)[0];
        row.cells[1].querySelector("input").value = item;
        row.cells[2].querySelector("input").value = code;
      } else {
        row.cells[2].querySelector("input").value = item;
        row.cells[1].querySelector("input").value = suppliers[item];
      }
      saveSupplierPair(input);
      closeSuggestions();
    };
    list.appendChild(option);
  });

  // attach to cell so absolute positioning is relative to td
  const td = input.closest('td');
  td.style.position = 'relative';
  td.appendChild(list);
}

function closeSuggestions() { document.querySelectorAll(".autocomplete-list").forEach(el => el.remove()); }
document.addEventListener("click", closeSuggestions);

/* -------------------- ADMIN PANEL -------------------- */
function toggleAdminPanel() {
  const panel = document.getElementById("adminPanel");
  panel.style.display = panel.style.display === "none" ? "block" : "none";
  refreshAdminPanel();
}

function refreshAdminPanel() {
  const tbody = document.getElementById("adminTableBody");
  tbody.innerHTML = "";
  Object.entries(suppliers).forEach(([code, name]) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${escapeHtml(name)}</td><td>${escapeHtml(code)}</td>
      <td><button class="btn btn-sm btn-danger" onclick="deleteSupplier(${jsArg(code)})">Delete</button></td>`;
    tbody.appendChild(tr);
  });
  updateStats();
}

function deleteSupplier(code) {
  if (confirm("Delete supplier with code: " + code + "?")) {
    delete suppliers[code];
    persistSuppliers();
    refreshAdminPanel();
  }
}

/* -------------------- BACKUP & RESTORE -------------------- */
function backupSuppliers() {
  const data = JSON.stringify(suppliers);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "suppliers-backup.json"; a.click();
  URL.revokeObjectURL(url); alert("Suppliers backup downloaded!");
}

function restoreSuppliers(event) {
  const file = event.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const imported = JSON.parse(e.target.result);
      if (typeof imported === "object" && !Array.isArray(imported)) {
        suppliers = imported;
        persistSuppliers();
        refreshAdminPanel();
        alert("Suppliers restored!");
      } else alert("Invalid file!");
    } catch { alert("Error reading file!"); }
  };
  reader.readAsText(file);
}

/* -------------------- Toast UX (professional feedback) -------------------- */
let toastInstance = null;
function showToast(message) {
  const el = document.getElementById("appToast");
  const body = document.getElementById("appToastBody");
  if (!el || !body) return;
  body.textContent = message;
  if (!toastInstance) toastInstance = bootstrap.Toast.getOrCreateInstance(el, { delay: 2600 });
  toastInstance.show();
}

/* -------------------- REPORT STORAGE (professional save/load) -------------------- */
function getStoredReports() {
  return DB.getReports();
}
function setStoredReports(reports) {
  DB.saveReports(reports);
  refreshReportsTable();
}
function uid() {
  // readable + sortable id
  return `R-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function serializeCurrentTable() {
  const rows = document.querySelectorAll("#reportTable tbody tr");
  const numbers = [];
  const suppliersRows = [];

  rows.forEach(row => {
    const inputs = Array.from(row.querySelectorAll("input")).map(i => i.value.trim());
    // inputs order matches tbody generation:
    // 0 name, 1 code, 2 invoice, 3 items, 4 qty, 5 expItems, 6 expQty, 7 dmgItems, 8 dmgQty,
    // 9 shortItems, 10 shortQty, 11 arabicItems, 12 arabicQty, 13 othersQty, 14 othersText
    const rowObj = {
      supplierName: inputs[0] || "",
      supplierCode: inputs[1] || "",
      invoiceNumber: inputs[2] || "",
      invoiceItems: inputs[3] || "",
      invoiceQty: inputs[4] || "",
      expItems: inputs[5] || "",
      expQty: inputs[6] || "",
      damageItems: inputs[7] || "",
      damageQty: inputs[8] || "",
      shortageItems: inputs[9] || "",
      shortageQty: inputs[10] || "",
      arabicItems: inputs[11] || "",
      arabicQty: inputs[12] || "",
      othersQty: inputs[13] || "",
      othersNotes: inputs[14] || ""
    };
    suppliersRows.push(rowObj);
    numbers.push(row.cells[0].innerText);
  });
  return { suppliersRows, numbers };
}

function saveSpecialist() {
  const reportISODate = reportDateInput.value;
  const specialistName = specialistNameInput.value.trim();
  const storeName = storeInput.value.trim();
  if (!reportISODate) { showToast("Please select a date."); return; }
  if (!specialistName) { showToast("Please enter the quality specialist name."); specialistNameInput.focus(); return; }
  if (!storeName) { showToast("Please enter the store location."); storeInput.focus(); return; }

  const { suppliersRows, numbers } = serializeCurrentTable();
  const hasAnyData = suppliersRows.some(r => Object.values(r).some(v => String(v).trim() !== ""));
  if (!hasAnyData) { showToast("Enter at least one supplier / invoice row."); return; }

  document.getElementById("specialistNamePlaceholder").innerText = specialistName;
  editableDate.innerText = formatHumanDateFromISO(reportISODate);
  document.getElementById("editableStore").innerText = storeName;

  const createdAt = new Date().toISOString();
  const report = {
    id: uid(),
    dateISO: reportISODate,
    date: formatHumanDateFromISO(reportISODate), // kept for existing print layout
    store: storeName,
    name: specialistName,
    page: currentSet + 1,
    createdAt,
    numbers,
    suppliers: suppliersRows
  };

  try {
    const storedData = getStoredReports();
    storedData.push(report);
    setStoredReports(storedData);
  } catch (e) {
    showToast("Could not save (storage full). Try Export, then Clear All.");
    return;
  }

  showToast(`Saved: ${specialistName} • ${report.date}`);
  clearTable();
  resetNumbers();
}

function loadReport(reportId) {
  const reports = getStoredReports();
  const report = reports.find(r => r.id === reportId);
  if (!report) { showToast("Report not found."); return; }

  reportDateInput.value = report.dateISO || "";
  editableDate.innerText = report.date || formatHumanDateFromISO(report.dateISO);
  storeInput.value = report.store || "";
  document.getElementById("editableStore").innerText = report.store || "";

  specialistNameInput.value = report.name || "";
  document.getElementById("specialistNamePlaceholder").innerText = report.name || "—";

  // set page
  currentSet = Math.max(0, (report.page || 1) - 1);
  updateNumbers();

  // write table rows
  const tbodyRows = Array.from(document.querySelectorAll("#reportTable tbody tr"));
  tbodyRows.forEach((tr, idx) => {
    const r = (report.suppliers || [])[idx] || {};
    const values = [
      r.supplierName, r.supplierCode, r.invoiceNumber, r.invoiceItems, r.invoiceQty,
      r.expItems, r.expQty, r.damageItems, r.damageQty,
      r.shortageItems, r.shortageQty, r.arabicItems, r.arabicQty,
      r.othersQty, r.othersNotes
    ].map(v => (v ?? "").toString());
    const inputs = Array.from(tr.querySelectorAll("input"));
    inputs.forEach((inp, i) => { inp.value = values[i] || ""; });
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
  showToast("Report loaded.");
}

function deleteReport(reportId) {
  if (!confirm("Delete this saved report?")) return;
  const reports = getStoredReports().filter(r => r.id !== reportId);
  setStoredReports(reports);
  showToast("Report deleted.");
}

function exportReports() {
  const reports = getStoredReports();
  const blob = new Blob([JSON.stringify(reports, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `reports-${toISODate(new Date())}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Export downloaded.");
}

function importReports(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const imported = JSON.parse(e.target.result);
      if (!Array.isArray(imported)) { showToast("Invalid reports file."); return; }
      const existing = getStoredReports();
      // merge by id (keep existing if same id)
      const byId = new Map(existing.map(r => [r.id, r]));
      imported.forEach(r => {
        if (r && typeof r === "object" && r.id && !byId.has(r.id)) byId.set(r.id, r);
      });
      setStoredReports(Array.from(byId.values()));
      showToast("Reports imported.");
    } catch {
      showToast("Error reading file.");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

/* -------------------- REPORT GENERATION (for print) -------------------- */
function generateCombinedReport() {
  const container = document.getElementById("combinedReports");
  container.innerHTML = "";
  const specialistsData = getStoredReports();
  if (!specialistsData.length) { showToast("No saved reports to generate."); return; }

  // Prefer the current on-screen store input when printing (so changes print immediately)
  const currentStoreOverride = (document.getElementById("storeInput")?.value || "").trim();
  const currentSpecialistOverride = (document.getElementById("specialistNameInput")?.value || "").trim();

  // "Numeric-like" (digits with common separators). Works with Arabic-Indic digits too.
  const isNumericLike = (v) => {
    const s = String(v ?? "").trim();
    if (!s) return false;
    return /^[\p{N}][\p{N}\s,،./-]*$/u.test(s);
  };

  const renderCellValue = (v) => {
    const s = String(v ?? "").trim();
    const safe = escapeHtml(s);
    return isNumericLike(s) ? `<span class="print-number">${safe}</span>` : safe;
  };

  specialistsData.forEach((spec, sIndex) => {
    if (sIndex > 0) container.innerHTML += '<div class="page-break"></div>';
    const pageDiv = document.createElement("div");
    const storeForPrint = currentStoreOverride || (spec.store || "");
    const specialistForPrint = currentSpecialistOverride || (spec.name || "");
    pageDiv.innerHTML = `<div class="print-page-content">
      <div class="d-flex justify-content-between align-items-start mb-2">
        <div class="header-info">
<p>Date: <span>${escapeHtml(spec.date)}</span></p>
<p class="editableStore">Store location: <span class="store-location-value">${escapeHtml(storeForPrint)}</span></p>
<p class="specialistNamePlaceholder">Quality specialist: <span id="specialistNamePlaceholder">${escapeHtml(specialistForPrint)}</span></p>
</div>

        <div class="text-center flex-grow-1">
          <h6 class="fw-bold text-decoration-underline" style="font-size:13px; margin-top:10px;">
            Daily report of checking goods received from suppliers
          </h6>
        </div>
        <div class="text-end header-info">
          <p>Makhazen Alenayah</p>
          <p>Quality section</p>
        </div>
      </div>
      <div class="page-number">Page ${spec.page}</div>
      <div class="table-signature-wrapper">
        <table class="table table-bordered table-sm">
          <thead>${document.querySelector("#reportTable thead").innerHTML}</thead>
          <tbody></tbody>
        </table>
        <div class="signature"><span>Signature</span></div>
      </div>
    </div>`;
    container.appendChild(pageDiv);
    const tbody = pageDiv.querySelector("tbody");

    (spec.suppliers || []).forEach((rowObj, idx) => {
      // Backward compatibility: older saves may have arrays instead of objects.
      const isArray = Array.isArray(rowObj);
      const rowData = isArray ? rowObj : [
        rowObj.supplierName, rowObj.supplierCode, rowObj.invoiceNumber, rowObj.invoiceItems, rowObj.invoiceQty,
        rowObj.expItems, rowObj.expQty, rowObj.damageItems, rowObj.damageQty,
        rowObj.shortageItems, rowObj.shortageQty, rowObj.arabicItems, rowObj.arabicQty,
        rowObj.othersQty, rowObj.othersNotes
      ];

      const supplierName = (rowData[0] || "").toString().trim();
      if (!supplierName) {
        const n = (spec.numbers || [])[idx] || "";
        tbody.innerHTML += `<tr><td>${n ? `<span class="print-number">${escapeHtml(n)}</span>` : ""}</td>` +
          rowData.map(() => `<td></td>`).join('') + `</tr>`;
      } else {
        const n = (spec.numbers || [])[idx] || "";
        const rowHTML = `<tr class="with-dash"><td>${n ? `<span class="print-number">${escapeHtml(n)}</span>` : ""}</td>` +
          rowData
            .map(v => (v ?? "").toString().trim() !== "" ? v : "-")
            .map(v => `<td>${renderCellValue(v)}</td>`)
            .join("") +
          `</tr>`;
        tbody.innerHTML += rowHTML;
      }
    });
  });
  showToast("Combined report generated (ready to print).");
}

// Print helper: always generate the printable view first
function printReport() {
  generateCombinedReport();
  // let DOM update before opening the print dialog
  requestAnimationFrame(() => {
    setTimeout(() => window.print(), 150);
  });
}

// Also support Ctrl/Cmd+P: ensure printable content exists
window.addEventListener("beforeprint", () => {
  const container = document.getElementById("combinedReports");
  if (!container || (container.innerHTML || "").trim() !== "") return;
  generateCombinedReport();
});

/* -------------------- CLEAR ALL SPECIALISTS -------------------- */
function clearAllSpecialists() {
  if (confirm("Clear ALL saved specialists’ reports?")) {
    DB.saveReports([]);
    clearTable();
    document.getElementById("combinedReports").innerHTML = "";
    resetNumbers();
    refreshReportsTable();
    showToast("All reports cleared.");
  }
}

/* -------------------- Keyboard Navigation (Excel-like) -------------------- */
document.addEventListener('keydown', function (e) {
  const active = document.activeElement;
  if (active && active.tagName === 'INPUT' && active.closest('table')) {
    const cell = active.closest('td');
    const row = cell.parentElement;
    const table = row.closest('table');
    // index of the td among all cells (not counting colspans here; your table uses uniform cells in tbody)
    const cellIndex = Array.from(row.children).indexOf(cell);
    const rowIndex = Array.from(table.tBodies[0].rows).indexOf(row);
    let targetInput = null;

    // helper to find next input safely (skips cells without inputs)
    function inputIn(rowEl, idx) {
      const cellEl = rowEl && rowEl.cells[idx];
      if (!cellEl) return null;
      return cellEl.querySelector('input');
    }

    switch (e.key) {
      case 'ArrowRight':
        // look right until find an input or end
        for (let i = cellIndex + 1; i < row.cells.length; i++) {
          const cand = inputIn(row, i);
          if (cand) { targetInput = cand; break; }
        }
        break;
      case 'ArrowLeft':
        for (let i = cellIndex - 1; i >= 0; i--) {
          const cand = inputIn(row, i);
          if (cand) { targetInput = cand; break; }
        }
        break;
      case 'ArrowDown':
        // same column index in next rows
        for (let r = rowIndex + 1; r < table.tBodies[0].rows.length; r++) {
          const cand = inputIn(table.tBodies[0].rows[r], cellIndex);
          if (cand) { targetInput = cand; break; }
        }
        break;
      case 'ArrowUp':
        for (let r = rowIndex - 1; r >= 0; r--) {
          const cand = inputIn(table.tBodies[0].rows[r], cellIndex);
          if (cand) { targetInput = cand; break; }
        }
        break;
    }

    if (targetInput) {
      targetInput.focus();
      e.preventDefault();
    }
  }
});

/* -------------------- Saved Reports Table -------------------- */
const reportsTableBody = document.getElementById("reportsTableBody");
const reportSearchInput = document.getElementById("reportSearchInput");
const savedReportsCount = document.getElementById("savedReportsCount");
const reportsEmptyState = document.getElementById("reportsEmptyState");

function suppliersPreview(spec) {
  const rows = spec.suppliers || [];
  const names = rows
    .map(r => Array.isArray(r) ? (r[0] || "") : (r.supplierName || ""))
    .map(s => String(s).trim())
    .filter(Boolean);
  return {
    names,
    extra: Math.max(0, names.length - 4),
    top: names.slice(0, 4)
  };
}

function refreshReportsTable() {
  const reports = getStoredReports()
    .slice()
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

  const q = (reportSearchInput.value || "").trim().toLowerCase();
  const filtered = !q ? reports : reports.filter(r => {
    const prev = suppliersPreview(r);
    const blob = [
      r.date, r.dateISO, r.store, r.name, prev.names.join(" ")
    ].join(" ").toLowerCase();
    return blob.includes(q);
  });

  savedReportsCount.innerText = `${filtered.length} report(s)`;
  reportsTableBody.innerHTML = "";
  if (reportsEmptyState) reportsEmptyState.style.display = filtered.length ? "none" : "block";
  filtered.forEach(r => {
    const tr = document.createElement("tr");
    const created = r.createdAt ? new Date(r.createdAt).toLocaleString() : "—";
    const prev = suppliersPreview(r);
    const pills = (prev.top || []).map(n => `<span class="pill">${escapeHtml(n)}</span>`).join("") +
      (prev.extra ? `<span class="pill secondary">+${prev.extra}</span>` : "");
    tr.innerHTML = `
      <td>${escapeHtml(r.date || formatHumanDateFromISO(r.dateISO) || "—")}</td>
      <td>${escapeHtml(r.store || "—")}</td>
      <td>${escapeHtml(r.name || "—")}</td>
      <td>${pills || "—"}</td>
      <td>${created}</td>
      <td>
        <button class="btn btn-sm btn-primary me-1" onclick="loadReport(${jsArg(r.id)})">Load</button>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteReport(${jsArg(r.id)})">Delete</button>
      </td>
    `;
    reportsTableBody.appendChild(tr);
  });
  updateStats();
}

reportSearchInput.addEventListener("input", refreshReportsTable);

/* -------------------- 3D pointer tilt for glass cards (screen only) -------------------- */
(function initCardTilt() {
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!canHover || reduceMotion) return;

  const MAX_TILT = 2.5; // degrees

  document.querySelectorAll(".glass-card").forEach(card => {
    card.addEventListener("pointermove", e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--ry", (x * MAX_TILT * 2).toFixed(2) + "deg");
      card.style.setProperty("--rx", (-y * MAX_TILT * 2).toFixed(2) + "deg");
      card.style.setProperty("--mx", (e.clientX - r.left) + "px");
      card.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  });
})();

/* -------------------- Summary tiles (screen only) -------------------- */
function setCount(el, to) {
  if (!el) return;
  const from = parseInt(el.dataset.value || "0", 10);
  el.dataset.value = String(to);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || from === to) { el.textContent = to; return; }
  const start = performance.now();
  const duration = 600;
  (function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(from + (to - from) * eased);
    if (t < 1 && el.dataset.value === String(to)) requestAnimationFrame(tick);
  })(start);
}

function updateStats() {
  let reports = 0;
  try { reports = getStoredReports().length; } catch { /* database not ready yet */ }
  setCount(document.getElementById("statReports"), reports);
  setCount(document.getElementById("statSuppliers"), Object.keys(suppliers).length);
  setCount(document.getElementById("statPage"), currentSet + 1);
  const dateEl = document.getElementById("statDate");
  if (dateEl) {
    const iso = reportDateInput.value;
    const [y, m, d] = iso ? iso.split("-").map(Number) : [];
    dateEl.textContent = iso
      ? `${d} ${new Date(y, m - 1, d).toLocaleString("default", { month: "short" })} ${y}`
      : "—";
  }
}

/* -------------------- Light / dark theme -------------------- */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-bs-theme", theme);
  const btn = document.getElementById("themeToggle");
  if (btn) {
    btn.setAttribute("aria-pressed", String(theme === "dark"));
    btn.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
  }
}

function toggleTheme() {
  const next = document.documentElement.getAttribute("data-bs-theme") === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", next); } catch { /* storage unavailable */ }
  applyTheme(next);
}

applyTheme(document.documentElement.getAttribute("data-bs-theme") === "dark" ? "dark" : "light");

/* -------------------- Database status chip -------------------- */
let dbStatusTimer = null;

function setDbStatus(state) {
  const chip = document.getElementById("dbChip");
  const label = document.getElementById("dbChipLabel");
  if (!chip || !label) return;
  clearTimeout(dbStatusTimer);
  chip.dataset.state = state;
  if (state === "saving") label.textContent = "Saving…";
  else if (state === "error") label.textContent = "Save failed";
  else if (state === "saved") {
    label.textContent = "Saved";
    dbStatusTimer = setTimeout(() => setDbStatus("ready"), 1800);
  } else {
    label.textContent = DB.mode === "indexeddb" ? "Database" : "Browser storage";
  }
}

async function describeDatabase() {
  const chip = document.getElementById("dbChip");
  if (!chip) return;
  const c = DB.counts();
  const info = await DB.storageInfo();
  const mb = info.usage != null ? (info.usage / 1048576).toFixed(2) + " MB used" : "";
  chip.title = [
    DB.mode === "indexeddb" ? "IndexedDB database (stored in this browser)" : "localStorage fallback (IndexedDB unavailable)",
    `${c.reports} report(s), ${c.suppliers} supplier(s)`,
    mb,
    info.persistent ? "Protected from automatic clean-up" : ""
  ].filter(Boolean).join(" · ");
}

DB.onstatus = state => { setDbStatus(state); if (state === "saved") describeDatabase(); };
DB.onerror = message => showToast(message);

/* -------------------- Start-up: wait for the database, then render -------------------- */
async function initApp() {
  await DB.ready;
  suppliers = DB.getSuppliers();
  setDbStatus("ready");
  refreshAdminPanel();
  refreshReportsTable();
  updateStats();
  describeDatabase();
  if (DB.migrated.reports || DB.migrated.suppliers) {
    showToast(`Moved ${DB.migrated.reports} report(s) and ${DB.migrated.suppliers} supplier(s) into the database.`);
  }
  await seedSuppliersFromFile();
}

initApp();
