import {
  __privateAdd,
  __privateGet,
  __privateSet
} from "./chunk-77J4NURK.js";

// packages/lib/src/web_storage.ts
import {
  IDBCursor as FakeIDBCursor,
  IDBCursorWithValue as FakeIDBCursorWithValue,
  IDBDatabase as FakeIDBDatabase,
  IDBFactory as FakeIDBFactory,
  IDBIndex as FakeIDBIndex,
  IDBKeyRange as FakeIDBKeyRange,
  IDBObjectStore as FakeIDBObjectStore,
  IDBOpenDBRequest as FakeIDBOpenDBRequest,
  IDBRequest as FakeIDBRequest,
  IDBTransaction as FakeIDBTransaction,
  IDBVersionChangeEvent as FakeIDBVersionChangeEvent
} from "fake-indexeddb";
var LOCAL_STORAGE_FILE = "local_storage.json";
var COOKIES_FILE = "cookies.json";
var STORAGE_QUOTA_BYTES = 1024 * 1024 * 1024;
var INDEXED_DB_DIR = "indexed_db";
var SAVE_DELAY_MS = 250;
var TYPED_ARRAYS = {
  Int8Array,
  Uint8Array,
  Uint8ClampedArray,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
  BigInt64Array,
  BigUint64Array
};
var bytes_to_base64 = (bytes) => {
  const chunk_size = 32768;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunk_size) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk_size));
  }
  return btoa(binary);
};
var base64_to_bytes = (base64) => Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
var encode = (value) => {
  if (value === null) {
    return null;
  }
  if (typeof value === "boolean" || typeof value === "string") {
    return value;
  }
  if (value === void 0) {
    return { $: "undefined" };
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : { $: "number", value: String(value) };
  }
  if (typeof value === "bigint") {
    return { $: "bigint", value: value.toString() };
  }
  if (Array.isArray(value)) {
    return value.map(encode);
  }
  if (value instanceof Date) {
    return { $: "date", value: value.getTime() };
  }
  if (value instanceof ArrayBuffer) {
    return { $: "buffer", value: bytes_to_base64(new Uint8Array(value)) };
  }
  if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    return { $: "typed", kind: value.constructor.name, value: bytes_to_base64(bytes) };
  }
  if (value instanceof Map) {
    return { $: "map", value: [...value].map(([map_key, map_value]) => [encode(map_key), encode(map_value)]) };
  }
  if (value instanceof Set) {
    return { $: "set", value: [...value].map(encode) };
  }
  if (typeof value === "object") {
    const encoded = {};
    for (const [property, property_value] of Object.entries(value)) {
      encoded[property] = encode(property_value);
    }
    return { $: "object", value: encoded };
  }
  throw new TypeError(`Can't store a value of type ${typeof value}`);
};
var decode = (encoded) => {
  if (encoded === null || typeof encoded !== "object") {
    return encoded;
  }
  if (Array.isArray(encoded)) {
    return encoded.map(decode);
  }
  switch (encoded.$) {
    case "object": {
      const decoded = {};
      for (const [property, property_value] of Object.entries(encoded.value)) {
        decoded[property] = decode(property_value);
      }
      return decoded;
    }
    case "undefined":
      return void 0;
    case "number":
      return Number(encoded.value);
    case "bigint":
      return BigInt(encoded.value);
    case "date":
      return new Date(encoded.value);
    case "buffer":
      return base64_to_bytes(encoded.value).buffer;
    case "typed": {
      const bytes = base64_to_bytes(encoded.value);
      const TypedArray = TYPED_ARRAYS[encoded.kind] ?? Uint8Array;
      return new TypedArray(bytes.buffer);
    }
    case "map":
      return new Map(encoded.value.map(([map_key, map_value]) => [decode(map_key), decode(map_value)]));
    case "set":
      return new Set(encoded.value.map(decode));
  }
};
var create_saver = (save) => {
  let timer = null;
  let running = Promise.resolve();
  return () => {
    if (timer !== null) {
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      running = running.then(save).catch((error) => console.error("Failed to save web storage:", error));
    }, SAVE_DELAY_MS);
  };
};
var _items, _on_change;
var FileBackedStorage = class {
  constructor(items, on_change) {
    __privateAdd(this, _items);
    __privateAdd(this, _on_change);
    __privateSet(this, _items, items);
    __privateSet(this, _on_change, on_change);
  }
  get length() {
    return __privateGet(this, _items).size;
  }
  key(index) {
    return [...__privateGet(this, _items).keys()][index] ?? null;
  }
  getItem(key) {
    return __privateGet(this, _items).get(String(key)) ?? null;
  }
  setItem(key, value) {
    __privateGet(this, _items).set(String(key), String(value));
    __privateGet(this, _on_change).call(this);
  }
  removeItem(key) {
    if (__privateGet(this, _items).delete(String(key))) {
      __privateGet(this, _on_change).call(this);
    }
  }
  clear() {
    if (__privateGet(this, _items).size > 0) {
      __privateGet(this, _items).clear();
      __privateGet(this, _on_change).call(this);
    }
  }
};
_items = new WeakMap();
_on_change = new WeakMap();
var as_storage = (storage) => new Proxy(storage, {
  get: (target, property) => {
    if (typeof property === "symbol" || property in target) {
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    }
    return target.getItem(property) ?? void 0;
  },
  set: (target, property, value) => {
    if (typeof property === "symbol" || property in target) {
      return Reflect.set(target, property, value);
    }
    target.setItem(property, value);
    return true;
  },
  deleteProperty: (target, property) => {
    if (typeof property !== "symbol") {
      target.removeItem(property);
    }
    return true;
  },
  has: (target, property) => typeof property === "symbol" || property in target ? property in target : target.getItem(property) !== null,
  ownKeys: () => [...Array(storage.length).keys()].map((index) => storage.key(index)),
  getOwnPropertyDescriptor: (target, property) => {
    if (typeof property === "symbol") {
      return void 0;
    }
    const value = target.getItem(property);
    return value === null ? void 0 : { value, writable: true, enumerable: true, configurable: true };
  }
});
var create_local_storage = async (fs, dir) => {
  const file_path = `${dir}/${LOCAL_STORAGE_FILE}`;
  const items = /* @__PURE__ */ new Map();
  if (await fs.exists(file_path)) {
    try {
      const stored = JSON.parse(await fs.read_file(file_path));
      for (const [key, value] of Object.entries(stored)) {
        items.set(key, String(value));
      }
    } catch (error) {
      console.error(`Failed to read ${file_path}, starting empty:`, error);
    }
  }
  const schedule_save = create_saver(() => fs.write_file(file_path, JSON.stringify(Object.fromEntries(items))));
  return as_storage(new FileBackedStorage(items, schedule_save));
};
var request_to_promise = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
var database_file_name = (name) => `${encodeURIComponent(name)}.json`;
var read_records = (store) => new Promise((resolve, reject) => {
  const records = [];
  const request = store.openCursor();
  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor) {
      resolve(records);
      return;
    }
    records.push([encode(cursor.primaryKey), encode(cursor.value)]);
    cursor.continue();
  };
  request.onerror = () => reject(request.error);
});
var dump_database = async (database) => {
  const store_names = [...database.objectStoreNames];
  const stores = [];
  if (store_names.length > 0) {
    const transaction = database.transaction(store_names, "readonly");
    for (const store_name of store_names) {
      const store = transaction.objectStore(store_name);
      const indexes = [...store.indexNames].map((index_name) => {
        const index = store.index(index_name);
        return { name: index.name, key_path: index.keyPath, unique: index.unique, multi_entry: index.multiEntry };
      });
      stores.push({
        name: store.name,
        key_path: store.keyPath,
        auto_increment: store.autoIncrement,
        indexes,
        records: await read_records(store)
      });
    }
  }
  return { name: database.name, version: database.version, stores };
};
var restore_database = async (factory, saved) => {
  const request = factory.open(saved.name, saved.version);
  request.onupgradeneeded = () => {
    const database2 = request.result;
    for (const saved_store of saved.stores) {
      const store = database2.createObjectStore(saved_store.name, { keyPath: saved_store.key_path, autoIncrement: saved_store.auto_increment });
      for (const saved_index of saved_store.indexes) {
        store.createIndex(saved_index.name, saved_index.key_path, { unique: saved_index.unique, multiEntry: saved_index.multi_entry });
      }
      for (const [encoded_key, encoded_value] of saved_store.records) {
        if (saved_store.key_path === null) {
          store.put(decode(encoded_value), decode(encoded_key));
        } else {
          store.put(decode(encoded_value));
        }
      }
    }
  };
  const database = await request_to_promise(request);
  database.close();
};
var create_indexed_db = async (fs, dir) => {
  const databases_dir = `${dir}/${INDEXED_DB_DIR}`;
  const factory = new FakeIDBFactory();
  if (await fs.dir_exists(databases_dir)) {
    for (const entry of await fs.list_dir(databases_dir)) {
      const file = entry.split("/").pop() ?? entry;
      if (!file.endsWith(".json")) {
        continue;
      }
      try {
        const saved = JSON.parse(await fs.read_file(`${databases_dir}/${file}`));
        await restore_database(factory, saved);
      } catch (error) {
        console.error(`Failed to load saved database ${file}, skipping it:`, error);
      }
    }
  }
  const savers = /* @__PURE__ */ new Map();
  const schedule_save = (database) => {
    let saver = savers.get(database.name);
    if (!saver) {
      const database_name = database.name;
      saver = create_saver(async () => {
        const connection = await request_to_promise(factory.open(database_name));
        try {
          const saved = await dump_database(connection);
          if (!await fs.dir_exists(databases_dir)) {
            await fs.make_dir(databases_dir);
          }
          await fs.write_file(`${databases_dir}/${database_file_name(database_name)}`, JSON.stringify(saved));
        } finally {
          connection.close();
        }
      });
      savers.set(database.name, saver);
    }
    saver();
  };
  const watch_database = (database) => {
    const original_transaction = database.transaction.bind(database);
    database.transaction = ((store_names, mode, options) => {
      const transaction = original_transaction(store_names, mode, options);
      if (mode === "readwrite") {
        transaction.addEventListener("complete", () => schedule_save(database));
      }
      return transaction;
    });
    return database;
  };
  const original_open = factory.open.bind(factory);
  factory.open = ((name, version) => {
    const request = original_open(name, version);
    request.addEventListener("upgradeneeded", () => {
      request.transaction?.addEventListener("complete", () => schedule_save(request.result));
    });
    request.addEventListener("success", () => watch_database(request.result));
    return request;
  });
  const original_delete = factory.deleteDatabase.bind(factory);
  factory.deleteDatabase = ((name) => {
    const request = original_delete(name);
    request.addEventListener("success", () => {
      const file_path = `${databases_dir}/${database_file_name(name)}`;
      fs.exists(file_path).then((exists) => exists ? fs.delete_file(file_path) : void 0).catch((error) => console.error(`Failed to delete saved database ${name}:`, error));
    });
    return request;
  });
  return factory;
};
var parse_cookie = (text) => {
  const [pair, ...attributes] = text.split(";");
  const separator = pair.indexOf("=");
  const name = separator === -1 ? "" : pair.slice(0, separator).trim();
  const value = separator === -1 ? pair.trim() : pair.slice(separator + 1).trim();
  let expires = null;
  for (const attribute of attributes) {
    const attribute_separator = attribute.indexOf("=");
    const attribute_name = (attribute_separator === -1 ? attribute : attribute.slice(0, attribute_separator)).trim().toLowerCase();
    const attribute_value = attribute_separator === -1 ? "" : attribute.slice(attribute_separator + 1).trim();
    if (attribute_name === "max-age") {
      const seconds = parseInt(attribute_value, 10);
      if (!isNaN(seconds)) {
        expires = Date.now() + seconds * 1e3;
        break;
      }
    } else if (attribute_name === "expires") {
      const date = Date.parse(attribute_value);
      if (!isNaN(date)) {
        expires = date;
      }
    }
  }
  if (name === "" && value === "") {
    return null;
  }
  return { name, cookie: { value, expires } };
};
var install_cookies = async (fs, dir) => {
  const file_path = `${dir}/${COOKIES_FILE}`;
  const cookies = /* @__PURE__ */ new Map();
  if (await fs.exists(file_path)) {
    try {
      const stored = JSON.parse(await fs.read_file(file_path));
      for (const [name, cookie] of Object.entries(stored)) {
        cookies.set(name, cookie);
      }
    } catch (error) {
      console.error(`Failed to read ${file_path}, starting empty:`, error);
    }
  }
  const is_live = (cookie) => cookie.expires === null || cookie.expires > Date.now();
  const schedule_save = create_saver(() => {
    const persistent = [...cookies].filter(([, cookie]) => cookie.expires !== null && is_live(cookie));
    return fs.write_file(file_path, JSON.stringify(Object.fromEntries(persistent)));
  });
  Object.defineProperty(document, "cookie", {
    get: () => [...cookies].filter(([, cookie]) => is_live(cookie)).map(([name, cookie]) => name === "" ? cookie.value : `${name}=${cookie.value}`).join("; "),
    set: (text) => {
      const parsed = parse_cookie(String(text));
      if (!parsed) {
        return;
      }
      if (is_live(parsed.cookie)) {
        cookies.set(parsed.name, parsed.cookie);
      } else {
        cookies.delete(parsed.name);
      }
      schedule_save();
    },
    configurable: true,
    enumerable: true
  });
};
var install_storage_manager = (usage_bytes) => {
  const storage_manager = {
    estimate: async () => ({ usage: usage_bytes(), quota: STORAGE_QUOTA_BYTES }),
    // it's all in the filesystem, which the browser doesn't clear on its own
    persist: async () => true,
    persisted: async () => true
  };
  Object.defineProperty(navigator, "storage", { value: storage_manager, writable: true, configurable: true, enumerable: true });
};
var define_global = (name, value) => {
  Object.defineProperty(globalThis, name, { value, writable: true, configurable: true, enumerable: true });
};
var install_web_storage = async (program_fs, dir, options = {}) => {
  const file_sizes = /* @__PURE__ */ new Map();
  const size_of = (data) => typeof data === "string" ? new TextEncoder().encode(data).length : data.length;
  const fs = {
    absolute: (path) => program_fs.absolute(path),
    exists: (path) => program_fs.exists(path),
    dir_exists: (path) => program_fs.dir_exists(path),
    make_dir: (path) => program_fs.make_dir(path),
    list_dir: (path) => program_fs.list_dir(path),
    read_file: async (path, as_uint) => {
      const data = await program_fs.read_file(path, as_uint);
      file_sizes.set(path, size_of(data));
      return data;
    },
    write_file: async (path, data) => {
      await program_fs.write_file(path, data);
      file_sizes.set(path, size_of(data));
    },
    delete_file: async (path) => {
      await program_fs.delete_file(path);
      file_sizes.delete(path);
    }
  };
  const absolute_dir = fs.absolute(dir);
  if (!await fs.dir_exists(absolute_dir)) {
    let current = "";
    for (const part of absolute_dir.split("/").filter((segment) => segment.length > 0)) {
      current += `/${part}`;
      if (!await fs.dir_exists(current)) {
        await fs.make_dir(current);
      }
    }
  }
  if (options.local_storage ?? true) {
    define_global("localStorage", await create_local_storage(fs, absolute_dir));
    define_global("sessionStorage", as_storage(new FileBackedStorage(/* @__PURE__ */ new Map(), () => void 0)));
  }
  if (options.indexed_db ?? true) {
    define_global("indexedDB", await create_indexed_db(fs, absolute_dir));
    define_global("IDBCursor", FakeIDBCursor);
    define_global("IDBCursorWithValue", FakeIDBCursorWithValue);
    define_global("IDBDatabase", FakeIDBDatabase);
    define_global("IDBFactory", FakeIDBFactory);
    define_global("IDBIndex", FakeIDBIndex);
    define_global("IDBKeyRange", FakeIDBKeyRange);
    define_global("IDBObjectStore", FakeIDBObjectStore);
    define_global("IDBOpenDBRequest", FakeIDBOpenDBRequest);
    define_global("IDBRequest", FakeIDBRequest);
    define_global("IDBTransaction", FakeIDBTransaction);
    define_global("IDBVersionChangeEvent", FakeIDBVersionChangeEvent);
  }
  if ((options.cookies ?? true) && typeof document !== "undefined") {
    await install_cookies(fs, absolute_dir);
  }
  if (options.storage_manager ?? true) {
    install_storage_manager(() => [...file_sizes.values()].reduce((total, size) => total + size, 0));
  }
};
export {
  install_web_storage
};
