/* ==========================================================================
   Daily Report - Checking Goods
   Database layer (IndexedDB)

   Tables (object stores)
     suppliers  { code, name }                    key: code
     reports    { id, dateISO, date, store, ... } key: id   (index: createdAt)
     meta       { key, value }                    key: key  (e.g. migration flag)

   The data is loaded into memory once at start-up (DB.ready), so the rest of
   the app can read synchronously. Every change is written through to
   IndexedDB in order, and the UI is told when a write starts / finishes / fails.

   If IndexedDB is unavailable (some private modes), the layer transparently
   falls back to localStorage with the same API.

   Public API:  DB.ready  DB.mode  DB.onstatus  DB.onerror
                DB.getSuppliers()  DB.saveSuppliers(obj)
                DB.getReports()    DB.saveReports(array)
                DB.counts()        DB.storageInfo()
   ========================================================================== */
(function (global) {
  "use strict";

  const DB_NAME = "goods-suppliers-report";
  const DB_VERSION = 1;
  const SUPPLIERS = "suppliers";
  const REPORTS = "reports";
  const META = "meta";

  /** Legacy localStorage keys (also used by the fallback mode). */
  const LS_SUPPLIERS = "suppliers";
  const LS_REPORTS = "specialistsData";

  let db = null;
  let queue = Promise.resolve();
  let pending = 0;

  const cache = { suppliers: {}, reports: [] };

  const DBApi = {
    mode: "indexeddb",      // "indexeddb" | "localstorage"
    migrated: { suppliers: 0, reports: 0 },
    onstatus: function () { },   // (state: "saving" | "saved" | "error")
    onerror: function () { },    // (message: string)
    ready: null
  };

  /* ---------- small promise helpers ---------- */
  function request(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function transactionDone(tx) {
    return new Promise(function (resolve, reject) {
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error || new Error("Transaction aborted")); };
    });
  }

  function openDatabase() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) { reject(new Error("IndexedDB is not available")); return; }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        const d = req.result;
        if (!d.objectStoreNames.contains(SUPPLIERS)) d.createObjectStore(SUPPLIERS, { keyPath: "code" });
        if (!d.objectStoreNames.contains(REPORTS)) {
          d.createObjectStore(REPORTS, { keyPath: "id" }).createIndex("createdAt", "createdAt");
        }
        if (!d.objectStoreNames.contains(META)) d.createObjectStore(META, { keyPath: "key" });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
      req.onblocked = function () { reject(new Error("Database is blocked by another tab")); };
    });
  }

  function newId() {
    return "R-" + Date.now() + "-" + Math.random().toString(16).slice(2, 10);
  }

  function readLegacy() {
    let suppliers = {};
    let reports = [];
    try { suppliers = JSON.parse(global.localStorage.getItem(LS_SUPPLIERS)) || {}; } catch (e) { /* ignore */ }
    try { reports = JSON.parse(global.localStorage.getItem(LS_REPORTS)) || []; } catch (e) { /* ignore */ }
    if (!suppliers || typeof suppliers !== "object" || Array.isArray(suppliers)) suppliers = {};
    if (!Array.isArray(reports)) reports = [];
    reports = reports
      .filter(function (r) { return r && typeof r === "object"; })
      .map(function (r) { return r.id ? r : Object.assign({}, r, { id: newId() }); });
    return { suppliers: suppliers, reports: reports };
  }

  /* ---------- load + one-time migration ---------- */
  async function loadFromIndexedDB() {
    // Migrate data saved by earlier versions (localStorage) exactly once.
    const flag = await request(db.transaction(META).objectStore(META).get("migratedFromLocalStorage"));
    if (!flag) {
      const legacy = readLegacy();
      const codes = Object.keys(legacy.suppliers);
      const tx = db.transaction([SUPPLIERS, REPORTS, META], "readwrite");
      codes.forEach(function (code) {
        tx.objectStore(SUPPLIERS).put({ code: String(code), name: String(legacy.suppliers[code]) });
      });
      legacy.reports.forEach(function (r) { tx.objectStore(REPORTS).put(r); });
      tx.objectStore(META).put({
        key: "migratedFromLocalStorage",
        value: { at: new Date().toISOString(), suppliers: codes.length, reports: legacy.reports.length }
      });
      await transactionDone(tx);
      DBApi.migrated = { suppliers: codes.length, reports: legacy.reports.length };
    }

    const tx = db.transaction([SUPPLIERS, REPORTS], "readonly");
    const rows = await Promise.all([
      request(tx.objectStore(SUPPLIERS).getAll()),
      request(tx.objectStore(REPORTS).getAll())
    ]);
    rows[0].forEach(function (s) { cache.suppliers[s.code] = s.name; });
    cache.reports = rows[1];
  }

  function loadFromLocalStorage() {
    const legacy = readLegacy();
    cache.suppliers = legacy.suppliers;
    cache.reports = legacy.reports;
  }

  /* ---------- write-through (ordered, with status events) ---------- */
  function enqueue(task) {
    pending += 1;
    DBApi.onstatus("saving");
    queue = queue.then(task).then(function () {
      pending -= 1;
      if (pending === 0) DBApi.onstatus("saved");
    }).catch(function (err) {
      pending -= 1;
      DBApi.onstatus("error");
      DBApi.onerror("Could not write to the database: " + (err && err.message ? err.message : err));
    });
    return queue;
  }

  function persistSuppliers(prev, next) {
    if (DBApi.mode === "localstorage") {
      return enqueue(function () { global.localStorage.setItem(LS_SUPPLIERS, JSON.stringify(next)); });
    }
    return enqueue(async function () {
      const tx = db.transaction(SUPPLIERS, "readwrite");
      const store = tx.objectStore(SUPPLIERS);
      Object.keys(prev).forEach(function (code) {
        if (!(code in next)) store.delete(code);
      });
      Object.keys(next).forEach(function (code) {
        if (prev[code] !== next[code]) store.put({ code: code, name: next[code] });
      });
      await transactionDone(tx);
    });
  }

  function persistReports(prev, next) {
    if (DBApi.mode === "localstorage") {
      return enqueue(function () { global.localStorage.setItem(LS_REPORTS, JSON.stringify(next)); });
    }
    return enqueue(async function () {
      const tx = db.transaction(REPORTS, "readwrite");
      const store = tx.objectStore(REPORTS);
      const before = new Map(prev.map(function (r) { return [r.id, r]; }));
      const after = new Map(next.map(function (r) { return [r.id, r]; }));
      before.forEach(function (_, id) { if (!after.has(id)) store.delete(id); });
      after.forEach(function (r, id) { if (before.get(id) !== r) store.put(r); });
      await transactionDone(tx);
    });
  }

  /* ---------- public API ---------- */
  DBApi.getSuppliers = function () {
    return Object.assign({}, cache.suppliers);
  };

  DBApi.saveSuppliers = function (obj) {
    const prev = cache.suppliers;
    const next = {};
    Object.keys(obj || {}).forEach(function (code) { next[String(code)] = String(obj[code]); });
    cache.suppliers = next;
    return persistSuppliers(prev, next);
  };

  DBApi.getReports = function () {
    return cache.reports.slice();
  };

  DBApi.saveReports = function (arr) {
    const prev = cache.reports;
    const next = (arr || []).map(function (r) { return r.id ? r : Object.assign({}, r, { id: newId() }); });
    cache.reports = next;
    return persistReports(prev, next);
  };

  DBApi.counts = function () {
    return { suppliers: Object.keys(cache.suppliers).length, reports: cache.reports.length };
  };

  DBApi.storageInfo = async function () {
    const info = { mode: DBApi.mode, persistent: false, usage: null, quota: null };
    try {
      if (global.navigator.storage && global.navigator.storage.persisted) {
        info.persistent = await global.navigator.storage.persisted();
      }
      if (global.navigator.storage && global.navigator.storage.estimate) {
        const e = await global.navigator.storage.estimate();
        info.usage = e.usage;
        info.quota = e.quota;
      }
    } catch (e) { /* not supported */ }
    return info;
  };

  /* ---------- start-up ---------- */
  DBApi.ready = (async function init() {
    try {
      db = await openDatabase();
      db.onversionchange = function () { db.close(); };
      await loadFromIndexedDB();
      // Ask the browser not to evict this data under storage pressure (best effort).
      if (global.navigator.storage && global.navigator.storage.persist) {
        global.navigator.storage.persist().catch(function () { /* ignore */ });
      }
    } catch (err) {
      DBApi.mode = "localstorage";
      loadFromLocalStorage();
      if (global.console) global.console.warn("IndexedDB unavailable, using localStorage:", err);
    }
    return DBApi;
  })();

  global.DB = DBApi;
})(window);
