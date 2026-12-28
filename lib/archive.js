import {
  __privateAdd,
  __privateGet,
  __privateSet
} from "./chunk-77J4NURK.js";

// packages/lib/src/archive.ts
var ARCHIVE_FORMATS = ["zip", "tar", "tgz", "gz"];
var FORMAT_EXTENSIONS = {
  zip: ".zip",
  tar: ".tar",
  tgz: ".tar.gz",
  gz: ".gz"
};
var ArchiveError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "ArchiveError";
  }
};
var text_encoder = new TextEncoder();
var text_decoder = new TextDecoder();
var CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index++) {
    let value = index;
    for (let bit = 0; bit < 8; bit++) {
      value = value & 1 ? 3988292384 ^ value >>> 1 : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();
var crc32 = (data) => {
  let crc = 4294967295;
  for (const byte of data) {
    crc = CRC_TABLE[(crc ^ byte) & 255] ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
};
var pipe_through = async (data, stream) => {
  const writer = stream.writable.getWriter();
  writer.write(data).catch(() => void 0);
  writer.close().catch(() => void 0);
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
};
var deflate_raw = (data) => pipe_through(data, new CompressionStream("deflate-raw"));
var inflate_raw = async (data) => {
  try {
    return await pipe_through(data, new DecompressionStream("deflate-raw"));
  } catch (e) {
    throw new ArchiveError(`Corrupt deflate data: ${e.message}`);
  }
};
var gunzip_stream = async (data) => {
  try {
    return await pipe_through(data, new DecompressionStream("gzip"));
  } catch (e) {
    throw new ArchiveError(`Corrupt gzip data: ${e.message}`);
  }
};
var _chunks, _length;
var ByteWriter = class {
  constructor() {
    __privateAdd(this, _chunks, []);
    __privateAdd(this, _length, 0);
  }
  get length() {
    return __privateGet(this, _length);
  }
  bytes(data) {
    __privateGet(this, _chunks).push(data);
    __privateSet(this, _length, __privateGet(this, _length) + data.length);
  }
  u16(value) {
    const chunk = new Uint8Array(2);
    new DataView(chunk.buffer).setUint16(0, value, true);
    this.bytes(chunk);
  }
  u32(value) {
    const chunk = new Uint8Array(4);
    new DataView(chunk.buffer).setUint32(0, value >>> 0, true);
    this.bytes(chunk);
  }
  finish() {
    const result = new Uint8Array(__privateGet(this, _length));
    let offset = 0;
    for (const chunk of __privateGet(this, _chunks)) {
      result.set(chunk, offset);
      offset += chunk.length;
    }
    return result;
  }
};
_chunks = new WeakMap();
_length = new WeakMap();
var view_of = (data) => new DataView(data.buffer, data.byteOffset, data.byteLength);
var check_bounds = (data, offset, length, what) => {
  if (offset < 0 || offset + length > data.length) {
    throw new ArchiveError(`Archive is truncated (${what}).`);
  }
};
var TAR_BLOCK = 512;
var parse_octal = (field) => {
  const text = text_decoder.decode(field).replace(/\0.*$/s, "").trim();
  if (text.length === 0 || !/^[0-7]+$/.test(text)) {
    return null;
  }
  return parseInt(text, 8);
};
var tar_checksum = (header) => {
  let sum = 0;
  for (let index = 0; index < TAR_BLOCK; index++) {
    sum += index >= 148 && index < 156 ? 32 : header[index];
  }
  return sum;
};
var is_tar_header = (data, offset = 0) => {
  if (data.length < offset + 512) {
    return false;
  }
  if (text_decoder.decode(data.subarray(offset + 257, offset + 262)) === "ustar") {
    return true;
  }
  const stored = parse_octal(data.subarray(offset + 148, offset + 156));
  return stored !== null && stored === tar_checksum(data.subarray(offset, offset + 512));
};
var detect_format = async (data) => {
  if (data.length >= 4 && data[0] === 80 && data[1] === 75 && (data[2] === 3 || data[2] === 5) && (data[3] === 4 || data[3] === 6)) {
    return "zip";
  }
  if (data.length >= 2 && data[0] === 31 && data[1] === 139) {
    const inner = await gunzip_stream(data);
    return is_tar_header(inner) ? "tgz" : "gz";
  }
  if (is_tar_header(data)) {
    return "tar";
  }
  return null;
};
var format_from_name = (name) => {
  const lower = name.toLowerCase();
  if (lower.endsWith(".tar.gz") || lower.endsWith(".tgz")) {
    return "tgz";
  }
  if (lower.endsWith(".zip")) {
    return "zip";
  }
  if (lower.endsWith(".tar")) {
    return "tar";
  }
  if (lower.endsWith(".gz")) {
    return "gz";
  }
  return null;
};
var parse_format_name = (name) => {
  switch (name.toLowerCase().replace(/^\./, "")) {
    case "zip":
      return "zip";
    case "tar":
      return "tar";
    case "tgz":
    case "tar.gz":
    case "targz":
      return "tgz";
    case "gz":
    case "gzip":
      return "gz";
    default:
      return null;
  }
};
var ZIP_LOCAL_SIGNATURE = 67324752;
var ZIP_CENTRAL_SIGNATURE = 33639248;
var ZIP_END_SIGNATURE = 101010256;
var ZIP_FLAG_ENCRYPTED = 1;
var ZIP_FLAG_UTF8 = 2048;
var ZIP_METHOD_STORE = 0;
var ZIP_METHOD_DEFLATE = 8;
var ZIP_VERSION = 20;
var to_dos_time = (date) => {
  const year = Math.max(date.getFullYear(), 1980);
  return {
    time: date.getHours() << 11 | date.getMinutes() << 5 | Math.floor(date.getSeconds() / 2),
    date: year - 1980 << 9 | date.getMonth() + 1 << 5 | date.getDate()
  };
};
var from_dos_time = (time, date) => new Date(
  (date >> 9 & 127) + 1980,
  (date >> 5 & 15) - 1,
  date & 31,
  time >> 11 & 31,
  time >> 5 & 63,
  (time & 31) * 2
);
var ZIP_METHOD_NAMES = {
  [ZIP_METHOD_STORE]: "stored",
  [ZIP_METHOD_DEFLATE]: "deflated"
};
var write_zip = async (inputs, options) => {
  const body = new ByteWriter();
  const central = new ByteWriter();
  const written = [];
  for (const input of inputs) {
    const name = text_encoder.encode(input.path);
    const data = input.data ?? new Uint8Array(0);
    const checksum = crc32(data);
    const { time, date } = to_dos_time(input.modified ?? /* @__PURE__ */ new Date());
    let method = ZIP_METHOD_STORE;
    let stored = data;
    if (!options.store_only && input.data !== null && data.length > 0) {
      const deflated = await deflate_raw(data);
      if (deflated.length < data.length) {
        method = ZIP_METHOD_DEFLATE;
        stored = deflated;
      }
    }
    if (body.length > 4294967295 || stored.length > 4294967295) {
      throw new ArchiveError("Archive is too large for zip without zip64, which isn't supported.");
    }
    const local_offset = body.length;
    body.u32(ZIP_LOCAL_SIGNATURE);
    body.u16(ZIP_VERSION);
    body.u16(ZIP_FLAG_UTF8);
    body.u16(method);
    body.u16(time);
    body.u16(date);
    body.u32(checksum);
    body.u32(stored.length);
    body.u32(data.length);
    body.u16(name.length);
    body.u16(0);
    body.bytes(name);
    body.bytes(stored);
    central.u32(ZIP_CENTRAL_SIGNATURE);
    central.u16(ZIP_VERSION);
    central.u16(ZIP_VERSION);
    central.u16(ZIP_FLAG_UTF8);
    central.u16(method);
    central.u16(time);
    central.u16(date);
    central.u32(checksum);
    central.u32(stored.length);
    central.u32(data.length);
    central.u16(name.length);
    central.u16(0);
    central.u16(0);
    central.u16(0);
    central.u16(0);
    central.u32(input.data === null ? 16 : 0);
    central.u32(local_offset);
    central.bytes(name);
    written.push({ path: input.path, size: data.length, compressed_size: stored.length, method: ZIP_METHOD_NAMES[method] });
  }
  if (inputs.length > 65535) {
    throw new ArchiveError("Too many entries for zip without zip64, which isn't supported.");
  }
  const central_offset = body.length;
  const central_bytes = central.finish();
  body.bytes(central_bytes);
  body.u32(ZIP_END_SIGNATURE);
  body.u16(0);
  body.u16(0);
  body.u16(inputs.length);
  body.u16(inputs.length);
  body.u32(central_bytes.length);
  body.u32(central_offset);
  body.u16(0);
  return { archive: body.finish(), written };
};
var read_zip = (data) => {
  const view = view_of(data);
  let end_offset = -1;
  for (let offset2 = data.length - 22; offset2 >= Math.max(0, data.length - 22 - 65535); offset2--) {
    if (view.getUint32(offset2, true) === ZIP_END_SIGNATURE) {
      end_offset = offset2;
      break;
    }
  }
  if (end_offset === -1) {
    throw new ArchiveError("Not a valid zip file (no end of central directory record).");
  }
  const entry_count = view.getUint16(end_offset + 10, true);
  let offset = view.getUint32(end_offset + 16, true);
  if (entry_count === 65535 || offset === 4294967295) {
    throw new ArchiveError("Zip64 archives aren't supported.");
  }
  const entries = [];
  for (let index = 0; index < entry_count; index++) {
    check_bounds(data, offset, 46, "central directory");
    if (view.getUint32(offset, true) !== ZIP_CENTRAL_SIGNATURE) {
      throw new ArchiveError("Corrupt zip central directory.");
    }
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const time = view.getUint16(offset + 12, true);
    const date = view.getUint16(offset + 14, true);
    const expected_crc = view.getUint32(offset + 16, true);
    const compressed_size = view.getUint32(offset + 20, true);
    const size = view.getUint32(offset + 24, true);
    const name_length = view.getUint16(offset + 28, true);
    const extra_length = view.getUint16(offset + 30, true);
    const comment_length = view.getUint16(offset + 32, true);
    const local_offset = view.getUint32(offset + 42, true);
    check_bounds(data, offset + 46, name_length, "file name");
    const raw_name = data.subarray(offset + 46, offset + 46 + name_length);
    const path = text_decoder.decode(raw_name);
    offset += 46 + name_length + extra_length + comment_length;
    const is_dir = path.endsWith("/");
    const method_name = ZIP_METHOD_NAMES[method] ?? `method ${method}`;
    entries.push({
      path,
      is_dir,
      size,
      compressed_size,
      modified: from_dos_time(time, date),
      method: flags & ZIP_FLAG_ENCRYPTED ? "encrypted" : method_name,
      read: async () => {
        if (flags & ZIP_FLAG_ENCRYPTED) {
          throw new ArchiveError("Encrypted entries aren't supported.");
        }
        check_bounds(data, local_offset, 30, "local header");
        if (view.getUint32(local_offset, true) !== ZIP_LOCAL_SIGNATURE) {
          throw new ArchiveError("Corrupt zip local header.");
        }
        const data_start = local_offset + 30 + view.getUint16(local_offset + 26, true) + view.getUint16(local_offset + 28, true);
        check_bounds(data, data_start, compressed_size, "file data");
        const stored = data.subarray(data_start, data_start + compressed_size);
        let content;
        if (method === ZIP_METHOD_STORE) {
          content = stored.slice();
        } else if (method === ZIP_METHOD_DEFLATE) {
          content = await inflate_raw(stored);
        } else {
          throw new ArchiveError(`Unsupported compression method ${method}.`);
        }
        if (content.length !== size || crc32(content) !== expected_crc) {
          throw new ArchiveError("Checksum mismatch, the entry is corrupt.");
        }
        return content;
      }
    });
  }
  return entries;
};
var read_tar_string = (field) => {
  const end = field.indexOf(0);
  return text_decoder.decode(end === -1 ? field : field.subarray(0, end));
};
var write_tar_string = (header, offset, length, value) => {
  header.set(text_encoder.encode(value).subarray(0, length), offset);
};
var write_tar_octal = (header, offset, length, value) => {
  write_tar_string(header, offset, length, value.toString(8).padStart(length - 1, "0") + "\0");
};
var pad_to_block = (length) => (TAR_BLOCK - length % TAR_BLOCK) % TAR_BLOCK;
var make_tar_header = (name, prefix, size, type, modified, is_dir) => {
  const header = new Uint8Array(TAR_BLOCK);
  write_tar_string(header, 0, 100, name);
  write_tar_octal(header, 100, 8, is_dir ? 493 : 420);
  write_tar_octal(header, 108, 8, 0);
  write_tar_octal(header, 116, 8, 0);
  write_tar_octal(header, 124, 12, size);
  write_tar_octal(header, 136, 12, Math.max(0, Math.floor(modified.getTime() / 1e3)));
  write_tar_string(header, 156, 1, type);
  write_tar_string(header, 257, 6, "ustar\0");
  write_tar_string(header, 263, 2, "00");
  write_tar_string(header, 345, 155, prefix);
  const checksum = tar_checksum(header);
  write_tar_string(header, 148, 8, checksum.toString(8).padStart(6, "0") + "\0 ");
  return header;
};
var split_ustar_name = (path) => {
  if (text_encoder.encode(path).length <= 100) {
    return { name: path, prefix: "" };
  }
  for (let slash = path.indexOf("/"); slash !== -1; slash = path.indexOf("/", slash + 1)) {
    const prefix = path.slice(0, slash);
    const name = path.slice(slash + 1);
    if (text_encoder.encode(prefix).length <= 155 && text_encoder.encode(name).length <= 100 && name.length > 0) {
      return { name, prefix };
    }
  }
  return null;
};
var write_tar = (inputs) => {
  const out = new ByteWriter();
  const written = [];
  for (const input of inputs) {
    const data = input.data ?? new Uint8Array(0);
    const is_dir = input.data === null;
    const modified = input.modified ?? /* @__PURE__ */ new Date();
    const type = is_dir ? "5" : "0";
    let split = split_ustar_name(input.path);
    if (split === null) {
      const long_name = text_encoder.encode(input.path + "\0");
      out.bytes(make_tar_header("././@LongLink", "", long_name.length, "L", modified, false));
      out.bytes(long_name);
      out.bytes(new Uint8Array(pad_to_block(long_name.length)));
      split = { name: input.path.slice(0, 100), prefix: "" };
    }
    out.bytes(make_tar_header(split.name, split.prefix, data.length, type, modified, is_dir));
    out.bytes(data);
    out.bytes(new Uint8Array(pad_to_block(data.length)));
    written.push({ path: input.path, size: data.length, compressed_size: data.length, method: "stored" });
  }
  out.bytes(new Uint8Array(TAR_BLOCK * 2));
  return { archive: out.finish(), written };
};
var parse_pax = (data) => {
  const records = {};
  const text = text_decoder.decode(data);
  let offset = 0;
  while (offset < text.length) {
    const space = text.indexOf(" ", offset);
    if (space === -1) {
      break;
    }
    const length = parseInt(text.slice(offset, space), 10);
    if (!Number.isFinite(length) || length <= 0) {
      break;
    }
    const record = text.slice(space + 1, offset + length - 1);
    const equals = record.indexOf("=");
    if (equals !== -1) {
      records[record.slice(0, equals)] = record.slice(equals + 1);
    }
    offset += length;
  }
  return records;
};
var read_tar = (data) => {
  const entries = [];
  let offset = 0;
  let pending_name = null;
  while (offset + TAR_BLOCK <= data.length) {
    const header = data.subarray(offset, offset + TAR_BLOCK);
    if (header.every((byte) => byte === 0)) {
      break;
    }
    const expected = parse_octal(header.subarray(148, 156));
    if (expected === null || expected !== tar_checksum(header)) {
      throw new ArchiveError(`Corrupt tar header at offset ${offset}.`);
    }
    const size = parse_octal(header.subarray(124, 136)) ?? 0;
    const mtime = parse_octal(header.subarray(136, 148)) ?? 0;
    const type = String.fromCharCode(header[156] || 48);
    const data_start = offset + TAR_BLOCK;
    check_bounds(data, data_start, size, "file data");
    const content = data.subarray(data_start, data_start + size);
    offset = data_start + size + pad_to_block(size);
    if (type === "L") {
      pending_name = read_tar_string(content);
      continue;
    }
    if (type === "x") {
      const pax = parse_pax(content);
      if (pax.path) {
        pending_name = pax.path;
      }
      continue;
    }
    if (type === "g") {
      continue;
    }
    let path = pending_name;
    pending_name = null;
    if (path === null) {
      const name = read_tar_string(header.subarray(0, 100));
      const prefix = text_decoder.decode(header.subarray(257, 262)) === "ustar" ? read_tar_string(header.subarray(345, 500)) : "";
      path = prefix ? `${prefix}/${name}` : name;
    }
    const is_dir = type === "5" || path.endsWith("/");
    const is_file = type === "0" || type === "7";
    entries.push({
      path: is_dir && !path.endsWith("/") ? `${path}/` : path,
      is_dir,
      size: is_file ? size : 0,
      compressed_size: is_file ? size : 0,
      modified: new Date(mtime * 1e3),
      method: is_dir ? "stored" : is_file ? "stored" : `type ${type}`,
      read: async () => {
        if (!is_file && !is_dir) {
          throw new ArchiveError(`Unsupported tar entry type "${type}" (links and devices can't be extracted).`);
        }
        return content.slice();
      }
    });
  }
  return entries;
};
var GZIP_FLAG_EXTRA = 4;
var GZIP_FLAG_NAME = 8;
var write_gzip = async (data, name, modified = /* @__PURE__ */ new Date()) => {
  const out = new ByteWriter();
  out.bytes(new Uint8Array([31, 139, 8, name ? GZIP_FLAG_NAME : 0]));
  out.u32(Math.max(0, Math.floor(modified.getTime() / 1e3)));
  out.bytes(new Uint8Array([0, 255]));
  if (name) {
    out.bytes(Uint8Array.from([...name].filter((char) => char.charCodeAt(0) < 256 && char !== "\0").map((char) => char.charCodeAt(0))));
    out.bytes(new Uint8Array([0]));
  }
  out.bytes(await deflate_raw(data));
  out.u32(crc32(data));
  out.u32(data.length);
  return out.finish();
};
var read_gzip_header = (data) => {
  if (data.length < 10 || data[0] !== 31 || data[1] !== 139) {
    throw new ArchiveError("Not a gzip file.");
  }
  const flags = data[3];
  const mtime = view_of(data).getUint32(4, true);
  let offset = 10;
  if (flags & GZIP_FLAG_EXTRA) {
    check_bounds(data, offset, 2, "gzip header");
    offset += 2 + view_of(data).getUint16(offset, true);
  }
  let name = null;
  if (flags & GZIP_FLAG_NAME) {
    const end = data.indexOf(0, offset);
    if (end === -1) {
      throw new ArchiveError("Corrupt gzip header.");
    }
    name = String.fromCharCode(...data.subarray(offset, end));
  }
  return { name, modified: mtime > 0 ? new Date(mtime * 1e3) : null };
};
var read_gzip = async (data) => gunzip_stream(data);
var write_archive = async (format, inputs, options) => {
  switch (format) {
    case "zip":
      return write_zip(inputs, options);
    case "tar":
      return write_tar(inputs);
    case "tgz": {
      const { archive, written } = write_tar(inputs);
      return { archive: await write_gzip(archive, null), written };
    }
    case "gz": {
      const files = inputs.filter((input) => input.data !== null);
      if (files.length !== 1 || inputs.length !== 1) {
        throw new ArchiveError("Gzip holds exactly one file. Use tgz for more than one, or for directories.");
      }
      const [file] = files;
      const name = file.path.split("/").pop() ?? null;
      const archive = await write_gzip(file.data, name, file.modified);
      return { archive, written: [{ path: file.path, size: file.data.length, compressed_size: archive.length, method: "deflated" }] };
    }
  }
};
var read_archive = async (format, data, fallback_name) => {
  switch (format) {
    case "zip":
      return read_zip(data);
    case "tar":
      return read_tar(data);
    case "tgz":
      return read_tar(await read_gzip(data));
    case "gz": {
      const header = read_gzip_header(data);
      const content = await read_gzip(data);
      return [{
        path: header.name || fallback_name,
        is_dir: false,
        size: content.length,
        compressed_size: data.length,
        modified: header.modified ?? /* @__PURE__ */ new Date(),
        method: "deflated",
        read: async () => content
      }];
    }
  }
};
var glob_to_regex = (pattern) => {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${escaped}$`);
};
var matches_any = (path, patterns) => {
  const trimmed = path.replace(/\/$/, "");
  const base = trimmed.split("/").pop() ?? trimmed;
  return patterns.some((pattern) => pattern.test(trimmed) || pattern.test(base) || pattern.test(path));
};
var safe_path_parts = (path) => {
  const parts = path.split(/[/\\]+/).filter((part) => part.length > 0 && part !== ".");
  if (parts.some((part) => part === ".." || /^[a-zA-Z]:$/.test(part))) {
    return null;
  }
  return parts;
};
var format_size = (bytes) => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const units = ["KiB", "MiB", "GiB"];
  let value = bytes / 1024;
  let unit_index = 0;
  while (value >= 1024 && unit_index < units.length - 1) {
    value /= 1024;
    unit_index++;
  }
  return `${value.toFixed(1)} ${units[unit_index]}`;
};
var savings_percent = (size, compressed_size) => {
  if (size === 0) {
    return 0;
  }
  return Math.max(0, Math.round((1 - compressed_size / size) * 100));
};
export {
  ARCHIVE_FORMATS,
  ArchiveError,
  FORMAT_EXTENSIONS,
  crc32,
  detect_format,
  format_from_name,
  format_size,
  glob_to_regex,
  matches_any,
  parse_format_name,
  read_archive,
  read_gzip,
  read_gzip_header,
  read_tar,
  read_zip,
  safe_path_parts,
  savings_percent,
  write_archive,
  write_gzip,
  write_tar,
  write_zip
};
