// 将 public/ 打包为服务器部署包：条目位于 zip 根目录，正斜杠路径 + UTF-8 文件名标志（0x800）
// 产物：卫红电子网站-服务器部署包.zip，上传到服务器后 unzip 到网站根目录即可
import { deflateRawSync, crc32 } from 'node:zlib';
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const srcDir = join(process.cwd(), 'public');
const outZip = join(process.cwd(), '卫红电子网站-服务器部署包.zip');

function listAll(dir, base = '') {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    if (statSync(full).isDirectory()) {
      out.push({ rel: `${rel}/`, dir: true, full });
      out.push(...listAll(full, rel));
    } else {
      out.push({ rel, dir: false, full });
    }
  }
  return out;
}

const dosTime = (d) => ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff;
const dosDate = (d) => (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;

const entries = listAll(srcDir);
const locals = [];
const centrals = [];
let offset = 0;

for (const e of entries) {
  const nameBuf = Buffer.from(e.rel, 'utf8');
  const mtime = statSync(e.full).mtime;
  const time = dosTime(mtime);
  const date = dosDate(mtime);
  let crc = 0, csize = 0, usize = 0, method = 0, data = Buffer.alloc(0);
  if (!e.dir) {
    const raw = readFileSync(e.full);
    const deflated = deflateRawSync(raw, { level: 9 });
    if (deflated.length < raw.length) {
      data = deflated; method = 8;
    } else {
      data = raw; method = 0;
    }
    crc = crc32(raw);
    csize = data.length;
    usize = raw.length;
  }
  const flags = 0x800; // UTF-8 文件名
  const external = e.dir ? 0x10 : 0x20;

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);        // version needed
  local.writeUInt16LE(flags, 6);
  local.writeUInt16LE(method, 8);
  local.writeUInt16LE(time, 10);
  local.writeUInt16LE(date, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(csize, 18);
  local.writeUInt32LE(usize, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  local.writeUInt16LE(0, 28);        // extra len
  locals.push(local, nameBuf, data);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(0x031e, 4);  // made by unix, zip 3.0
  central.writeUInt16LE(20, 6);      // version needed
  central.writeUInt16LE(flags, 8);
  central.writeUInt16LE(method, 10);
  central.writeUInt16LE(time, 12);
  central.writeUInt16LE(date, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(csize, 20);
  central.writeUInt32LE(usize, 24);
  central.writeUInt16LE(nameBuf.length, 28);
  central.writeUInt16LE(0, 30);      // extra
  central.writeUInt16LE(0, 32);      // comment
  central.writeUInt16LE(0, 34);      // disk start
  central.writeUInt16LE(0, 36);      // internal attrs
  central.writeUInt32LE(external, 38);
  central.writeUInt32LE(offset, 42); // local header offset
  centrals.push(central, nameBuf);

  offset += 30 + nameBuf.length + data.length;
}

const centralBuf = Buffer.concat(centrals);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(entries.length, 8);
eocd.writeUInt16LE(entries.length, 10);
eocd.writeUInt32LE(centralBuf.length, 12);
eocd.writeUInt32LE(offset, 16);

writeFileSync(outZip, Buffer.concat([...locals, centralBuf, eocd]));
console.log(`已生成 ${entries.length} 个条目 -> ${outZip}`);
