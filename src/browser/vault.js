const DB_NAME = 'tools-password-generator';
const DB_VERSION = 1;
const STORE = 'entries';

let lastStamp = 0;

function timestamp() {
  const now = Date.now();
  lastStamp = now > lastStamp ? now : lastStamp + 1;
  return lastStamp;
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) {
        const store = database.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
        store.createIndex('categoryId', 'categoryId');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function finish(database, transaction, request, map) {
  return new Promise((resolve, reject) => {
    let value;
    request.onsuccess = () => {
      value = map(request.result);
    };
    const fail = () => reject(transaction.error ?? request.error ?? new Error('indexedDB failed'));
    request.onerror = fail;
    transaction.onerror = fail;
    transaction.onabort = fail;
    transaction.oncomplete = () => {
      database.close();
      resolve(value);
    };
  });
}

export async function listEntries() {
  const database = await openDatabase();
  const transaction = database.transaction(STORE, 'readonly');
  const request = transaction.objectStore(STORE).getAll();
  return finish(database, transaction, request, (rows) =>
    (rows ?? []).sort((left, right) => right.createdAt - left.createdAt),
  );
}

export async function addEntry(input) {
  const entry = {
    id: crypto.randomUUID(),
    createdAt: timestamp(),
    password: input.password,
    presetId: input.presetId,
    label: input.label,
    categoryId: input.categoryId,
    categoryName: input.categoryName,
    bits: input.bits,
  };
  const database = await openDatabase();
  const transaction = database.transaction(STORE, 'readwrite');
  const request = transaction.objectStore(STORE).put(entry);
  await finish(database, transaction, request, () => entry);
  return entry;
}

export async function deleteEntry(id) {
  const database = await openDatabase();
  const transaction = database.transaction(STORE, 'readwrite');
  const request = transaction.objectStore(STORE).delete(id);
  await finish(database, transaction, request, () => undefined);
}

export async function clearEntries() {
  const database = await openDatabase();
  const transaction = database.transaction(STORE, 'readwrite');
  const request = transaction.objectStore(STORE).clear();
  await finish(database, transaction, request, () => undefined);
}
