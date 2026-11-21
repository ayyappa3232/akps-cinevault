/**
 * zip.js — tiny ZIP writer (no compression) so "Export data pack" needs no library.
 * Zip.create([{ path: "data/index.json", text: "{…}" }]) → Blob you can download.
 */
const Zip = (() => {
  const crcTable = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (bytes) => {
    let c = 0xffffffff;
    for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const u16 = (v) => [v & 255, (v >> 8) & 255];
  const u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255];
  const UTF8_NAMES = 0x0800;
  const DOS_DATE_1980 = 0x21;

  function create(files) {
    const encoder = new TextEncoder();
    const body = [];
    const directory = [];
    let offset = 0;

    files.forEach(({ path, text }) => {
      const name = encoder.encode(path);
      const data = encoder.encode(text);
      const crc = crc32(data);
      const common = [
        ...u16(UTF8_NAMES),
        ...u16(0),
        ...u16(0),
        ...u16(DOS_DATE_1980),
        ...u32(crc),
        ...u32(data.length),
        ...u32(data.length),
        ...u16(name.length),
        ...u16(0),
      ];

      const local = Uint8Array.from([0x50, 0x4b, 3, 4, ...u16(20), ...common]);
      const entry = Uint8Array.from([
        0x50,
        0x4b,
        1,
        2,
        ...u16(20),
        ...u16(20),
        ...common,
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u32(0),
        ...u32(offset),
      ]);
      body.push(local, name, data);
      directory.push(entry, name);
      offset += local.length + name.length + data.length;
    });

    const directorySize = directory.reduce((sum, part) => sum + part.length, 0);
    const end = Uint8Array.from([
      0x50,
      0x4b,
      5,
      6,
      ...u16(0),
      ...u16(0),
      ...u16(files.length),
      ...u16(files.length),
      ...u32(directorySize),
      ...u32(offset),
      ...u16(0),
    ]);
    return new Blob([...body, ...directory, end], { type: "application/zip" });
  }
  return { create };
})();
