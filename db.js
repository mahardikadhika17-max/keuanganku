(function (global) {
  const ns = (global.KeuanganKu = global.KeuanganKu || {});

  const DB_NAME = 'keuanganku_db';
  const DB_VERSION = 1;
  const FALLBACK_KEY = 'keuanganku_fallback_store_v1';
  let dbInstancePromise = null;
  let useLocalStorageFallback = false;

  function loadFallbackStore() {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          nextId: Number(parsed.nextId) || 1,
          expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
          wishlists: Array.isArray(parsed.wishlists) ? parsed.wishlists : [],
          wishlistDeposits: Array.isArray(parsed.wishlistDeposits) ? parsed.wishlistDeposits : []
        };
      }
    } catch {
      // ignore storage parse error
    }
    return { nextId: 1, expenses: [], wishlists: [], wishlistDeposits: [] };
  }

  function saveFallbackStore(store) {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(store));
  }

  function openDatabase() {
    if (useLocalStorageFallback) return Promise.resolve(null);
    if (dbInstancePromise) return dbInstancePromise;

    if (global.location.protocol === 'file:' || typeof indexedDB === 'undefined') {
      useLocalStorageFallback = true;
      return Promise.resolve(null);
    }

    dbInstancePromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          const db = event.target.result;

          if (!db.objectStoreNames.contains('expenses')) {
            const expStore = db.createObjectStore('expenses', {
              keyPath: 'id',
              autoIncrement: true
            });
            expStore.createIndex('date', 'date', { unique: false });
            expStore.createIndex('category', 'category', { unique: false });
            expStore.createIndex('isImpulsive', 'isImpulsive', { unique: false });
          }

          if (!db.objectStoreNames.contains('wishlists')) {
            const wishStore = db.createObjectStore('wishlists', {
              keyPath: 'id',
              autoIncrement: true
            });
            wishStore.createIndex('createdAt', 'createdAt', { unique: false });
          }

          if (!db.objectStoreNames.contains('wishlist_deposits')) {
            const depStore = db.createObjectStore('wishlist_deposits', {
              keyPath: 'id',
              autoIncrement: true
            });
            depStore.createIndex('wishlistId', 'wishlistId', { unique: false });
          }
        };

        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => {
            db.close();
            dbInstancePromise = null;
          };
          db.onclose = () => {
            dbInstancePromise = null;
          };
          resolve(db);
        };

        request.onerror = () => {
          useLocalStorageFallback = true;
          dbInstancePromise = null;
          resolve(null);
        };
      } catch {
        useLocalStorageFallback = true;
        dbInstancePromise = null;
        resolve(null);
      }
    });

    return dbInstancePromise;
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function txDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  function sortExpenses(items) {
    return items.sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  async function getAllExpenses() {
    const db = await openDatabase();
    if (!db) {
      return sortExpenses(loadFallbackStore().expenses.slice());
    }
    const tx = db.transaction('expenses', 'readonly');
    const done = txDone(tx);
    const items = await reqToPromise(tx.objectStore('expenses').getAll());
    await done;
    return sortExpenses(items);
  }

  async function addExpense({ amount, category, date, note = '', isImpulsive }) {
    const record = {
      amount: Math.round(Number(amount)),
      category,
      date,
      note: String(note || '').trim(),
      isImpulsive: Boolean(isImpulsive),
      createdAt: Date.now()
    };

    const db = await openDatabase();
    if (!db) {
      const store = loadFallbackStore();
      const created = { ...record, id: store.nextId++ };
      store.expenses.push(created);
      saveFallbackStore(store);
      return created;
    }

    const tx = db.transaction('expenses', 'readwrite');
    const done = txDone(tx);
    const id = await reqToPromise(tx.objectStore('expenses').add(record));
    await done;
    return { ...record, id };
  }

  async function updateExpense(id, { amount, category, date, note = '', isImpulsive }) {
    const db = await openDatabase();
    if (!db) {
      const store = loadFallbackStore();
      const idx = store.expenses.findIndex((e) => e.id === id);
      if (idx === -1) throw new Error('Transaksi tidak ditemukan');
      const updated = {
        ...store.expenses[idx],
        amount: Math.round(Number(amount)),
        category,
        date,
        note: String(note || '').trim(),
        isImpulsive: Boolean(isImpulsive)
      };
      store.expenses[idx] = updated;
      saveFallbackStore(store);
      return updated;
    }

    const tx = db.transaction('expenses', 'readwrite');
    const done = txDone(tx);
    const store = tx.objectStore('expenses');
    const existing = await reqToPromise(store.get(id));
    if (!existing) throw new Error('Transaksi tidak ditemukan');
    const updated = {
      ...existing,
      amount: Math.round(Number(amount)),
      category,
      date,
      note: String(note || '').trim(),
      isImpulsive: Boolean(isImpulsive)
    };
    await reqToPromise(store.put(updated));
    await done;
    return updated;
  }

  async function deleteExpense(id) {
    const db = await openDatabase();
    if (!db) {
      const store = loadFallbackStore();
      store.expenses = store.expenses.filter((e) => e.id !== id);
      saveFallbackStore(store);
      return;
    }

    const tx = db.transaction('expenses', 'readwrite');
    const done = txDone(tx);
    await reqToPromise(tx.objectStore('expenses').delete(id));
    await done;
  }

  async function getAllWishlists() {
    const db = await openDatabase();
    if (!db) {
      return loadFallbackStore().wishlists.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    const tx = db.transaction('wishlists', 'readonly');
    const done = txDone(tx);
    const items = await reqToPromise(tx.objectStore('wishlists').getAll());
    await done;
    return items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  async function addWishlist({ name, targetAmount, imageData = null, iconKey = 'star' }) {
    const record = {
      name: String(name).trim(),
      targetAmount: Math.round(Number(targetAmount)),
      savedAmount: 0,
      imageData,
      iconKey,
      createdAt: Date.now()
    };

    const db = await openDatabase();
    if (!db) {
      const store = loadFallbackStore();
      const created = { ...record, id: store.nextId++ };
      store.wishlists.push(created);
      saveFallbackStore(store);
      return created;
    }

    const tx = db.transaction('wishlists', 'readwrite');
    const done = txDone(tx);
    const id = await reqToPromise(tx.objectStore('wishlists').add(record));
    await done;
    return { ...record, id };
  }

  async function updateWishlist(id, { name, targetAmount, imageData, iconKey }) {
    const db = await openDatabase();
    if (!db) {
      const store = loadFallbackStore();
      const idx = store.wishlists.findIndex((w) => w.id === id);
      if (idx === -1) throw new Error('Wishlist tidak ditemukan');
      const existing = store.wishlists[idx];
      const updated = {
        ...existing,
        name: String(name).trim(),
        targetAmount: Math.round(Number(targetAmount)),
        imageData: imageData !== undefined ? imageData : existing.imageData,
        iconKey: iconKey || existing.iconKey
      };
      store.wishlists[idx] = updated;
      saveFallbackStore(store);
      return updated;
    }

    const tx = db.transaction('wishlists', 'readwrite');
    const done = txDone(tx);
    const store = tx.objectStore('wishlists');
    const existing = await reqToPromise(store.get(id));
    if (!existing) throw new Error('Wishlist tidak ditemukan');
    const updated = {
      ...existing,
      name: String(name).trim(),
      targetAmount: Math.round(Number(targetAmount)),
      imageData: imageData !== undefined ? imageData : existing.imageData,
      iconKey: iconKey || existing.iconKey
    };
    await reqToPromise(store.put(updated));
    await done;
    return updated;
  }

  async function deleteWishlist(id) {
    const db = await openDatabase();
    if (!db) {
      const store = loadFallbackStore();
      store.wishlists = store.wishlists.filter((w) => w.id !== id);
      store.wishlistDeposits = store.wishlistDeposits.filter((d) => d.wishlistId !== id);
      saveFallbackStore(store);
      return;
    }

    const tx = db.transaction(['wishlists', 'wishlist_deposits'], 'readwrite');
    const done = txDone(tx);
    const wishStore = tx.objectStore('wishlists');
    const depStore = tx.objectStore('wishlist_deposits');

    await reqToPromise(wishStore.delete(id));
    const index = depStore.index('wishlistId');
    const deposits = await reqToPromise(index.getAll(id));
    for (const dep of deposits) {
      await reqToPromise(depStore.delete(dep.id));
    }
    await done;
  }

  async function getDepositsByWishlist(wishlistId) {
    const db = await openDatabase();
    if (!db) {
      return loadFallbackStore()
        .wishlistDeposits
        .filter((d) => d.wishlistId === wishlistId)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    const tx = db.transaction('wishlist_deposits', 'readonly');
    const done = txDone(tx);
    const index = tx.objectStore('wishlist_deposits').index('wishlistId');
    const deposits = await reqToPromise(index.getAll(wishlistId));
    await done;
    return deposits.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  async function addWishlistDeposit({ wishlistId, amount, note = '', date }) {
    const depositAmount = Math.round(Number(amount));
    if (depositAmount <= 0) throw new Error('Nominal setoran harus lebih dari 0');

    const db = await openDatabase();
    if (!db) {
      const store = loadFallbackStore();
      const idx = store.wishlists.findIndex((w) => w.id === wishlistId);
      if (idx === -1) throw new Error('Barang wishlist tidak ditemukan');
      const deposit = {
        id: store.nextId++,
        wishlistId,
        amount: depositAmount,
        note: String(note || '').trim(),
        date,
        createdAt: Date.now()
      };
      store.wishlistDeposits.push(deposit);
      store.wishlists[idx] = {
        ...store.wishlists[idx],
        savedAmount: (Number(store.wishlists[idx].savedAmount) || 0) + depositAmount
      };
      saveFallbackStore(store);
      return { deposit, wishlist: store.wishlists[idx] };
    }

    const tx = db.transaction(['wishlists', 'wishlist_deposits'], 'readwrite');
    const done = txDone(tx);
    const wishStore = tx.objectStore('wishlists');
    const depStore = tx.objectStore('wishlist_deposits');

    const wishlist = await reqToPromise(wishStore.get(wishlistId));
    if (!wishlist) throw new Error('Barang wishlist tidak ditemukan');

    const deposit = {
      wishlistId,
      amount: depositAmount,
      note: String(note || '').trim(),
      date,
      createdAt: Date.now()
    };

    const depId = await reqToPromise(depStore.add(deposit));
    const updatedWishlist = {
      ...wishlist,
      savedAmount: (Number(wishlist.savedAmount) || 0) + depositAmount
    };
    await reqToPromise(wishStore.put(updatedWishlist));
    await done;

    return { deposit: { ...deposit, id: depId }, wishlist: updatedWishlist };
  }

  async function deleteWishlistDeposit(depositId) {
    const db = await openDatabase();
    if (!db) {
      const store = loadFallbackStore();
      const dep = store.wishlistDeposits.find((d) => d.id === depositId);
      if (!dep) return;
      store.wishlistDeposits = store.wishlistDeposits.filter((d) => d.id !== depositId);
      const wIdx = store.wishlists.findIndex((w) => w.id === dep.wishlistId);
      if (wIdx !== -1) {
        const nextSaved = Math.max(0, (Number(store.wishlists[wIdx].savedAmount) || 0) - Number(dep.amount || 0));
        store.wishlists[wIdx] = { ...store.wishlists[wIdx], savedAmount: nextSaved };
      }
      saveFallbackStore(store);
      return;
    }

    const tx = db.transaction(['wishlists', 'wishlist_deposits'], 'readwrite');
    const done = txDone(tx);
    const wishStore = tx.objectStore('wishlists');
    const depStore = tx.objectStore('wishlist_deposits');

    const deposit = await reqToPromise(depStore.get(depositId));
    if (!deposit) {
      await done;
      return;
    }

    const wishlist = await reqToPromise(wishStore.get(deposit.wishlistId));
    await reqToPromise(depStore.delete(depositId));

    if (wishlist) {
      const nextSaved = Math.max(0, (Number(wishlist.savedAmount) || 0) - Number(deposit.amount || 0));
      await reqToPromise(wishStore.put({ ...wishlist, savedAmount: nextSaved }));
    }
    await done;
  }

  async function exportAllData() {
    const db = await openDatabase();
    if (!db) {
      const store = loadFallbackStore();
      return {
        app: 'KeuanganKu',
        version: 1,
        exportedAt: new Date().toISOString(),
        expenses: store.expenses,
        wishlists: store.wishlists,
        wishlistDeposits: store.wishlistDeposits
      };
    }

    const tx = db.transaction(['expenses', 'wishlists', 'wishlist_deposits'], 'readonly');
    const done = txDone(tx);
    const [expenses, wishlists, wishlistDeposits] = await Promise.all([
      reqToPromise(tx.objectStore('expenses').getAll()),
      reqToPromise(tx.objectStore('wishlists').getAll()),
      reqToPromise(tx.objectStore('wishlist_deposits').getAll())
    ]);
    await done;
    return {
      app: 'KeuanganKu',
      version: 1,
      exportedAt: new Date().toISOString(),
      expenses,
      wishlists,
      wishlistDeposits
    };
  }

  async function importAllData(payload) {
    if (!payload || !Array.isArray(payload.expenses) || !Array.isArray(payload.wishlists)) {
      throw new Error('Format file backup tidak valid.');
    }
    const deposits = Array.isArray(payload.wishlistDeposits) ? payload.wishlistDeposits : [];

    const db = await openDatabase();
    if (!db) {
      let maxId = 0;
      for (const x of [...payload.expenses, ...payload.wishlists, ...deposits]) {
        if (Number(x.id) > maxId) maxId = Number(x.id);
      }
      saveFallbackStore({
        nextId: maxId + 1,
        expenses: payload.expenses,
        wishlists: payload.wishlists,
        wishlistDeposits: deposits
      });
      return;
    }

    const tx = db.transaction(['expenses', 'wishlists', 'wishlist_deposits'], 'readwrite');
    const done = txDone(tx);
    const expStore = tx.objectStore('expenses');
    const wishStore = tx.objectStore('wishlists');
    const depStore = tx.objectStore('wishlist_deposits');

    await Promise.all([
      reqToPromise(expStore.clear()),
      reqToPromise(wishStore.clear()),
      reqToPromise(depStore.clear())
    ]);

    for (const item of payload.expenses) {
      await reqToPromise(expStore.put(item));
    }
    for (const wish of payload.wishlists) {
      await reqToPromise(wishStore.put(wish));
    }
    for (const dep of deposits) {
      await reqToPromise(depStore.put(dep));
    }
    await done;
  }

  ns.db = {
    getAllExpenses,
    addExpense,
    updateExpense,
    deleteExpense,
    getAllWishlists,
    addWishlist,
    updateWishlist,
    deleteWishlist,
    getDepositsByWishlist,
    addWishlistDeposit,
    deleteWishlistDeposit,
    exportAllData,
    importAllData
  };
})(window);
