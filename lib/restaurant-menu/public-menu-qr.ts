type PublicMenuQrOptions = {
  filename?: string;
  size?: number;
  title?: string;
};

export type PublicMenuQrSvg = {
  svg: string;
  dataUrl: string;
  filename: string;
  moduleCount: number;
  value: string;
};

const MIN_VERSION = 1;
const MAX_VERSION = 10;
const QUIET_ZONE = 4;
const DEFAULT_SIZE = 240;
const ECC_FORMAT_BITS_MEDIUM = 0;

const RAW_CODEWORDS = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
const ECC_CODEWORDS_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const NUM_ERROR_CORRECTION_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ALIGNMENT_PATTERNS = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

export function buildPublicMenuQrSvg(value: string, options: PublicMenuQrOptions = {}): PublicMenuQrSvg {
  const cleanValue = String(value || "").trim();
  if (!cleanValue) {
    throw new Error("QR value is required.");
  }

  const qr = createQrModules(cleanValue);
  const moduleCount = qr.length;
  const viewBoxSize = moduleCount + QUIET_ZONE * 2;
  const darkPath = qrToSvgPath(qr, QUIET_ZONE);
  const size = Math.max(96, Math.round(options.size || DEFAULT_SIZE));
  const title = escapeXml(options.title || "QR menu");
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" role="img" aria-label="${title}" shape-rendering="crispEdges">`,
    `<title>${title}</title>`,
    `<rect width="${viewBoxSize}" height="${viewBoxSize}" fill="#ffffff"/>`,
    `<path d="${darkPath}" fill="#111111"/>`,
    `</svg>`,
  ].join("");

  return {
    svg,
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    filename: options.filename || "qr-menu.svg",
    moduleCount,
    value: cleanValue,
  };
}

function createQrModules(value: string) {
  const data = Array.from(new TextEncoder().encode(value));
  const version = pickVersion(data.length);
  const size = version * 4 + 17;
  const modules = createMatrix(size, false);
  const isFunction = createMatrix(size, false);

  drawFunctionPatterns(modules, isFunction, version);
  const dataCodewords = encodeDataCodewords(data, version);
  const allCodewords = addEccAndInterleave(dataCodewords, version);
  drawCodewords(modules, isFunction, allCodewords);

  let bestMask = 0;
  let bestPenalty = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = cloneMatrix(modules);
    applyMask(candidate, isFunction, mask);
    drawFormatBits(candidate, isFunction, mask);
    if (version >= 7) drawVersionBits(candidate, isFunction, version);
    const penalty = getPenaltyScore(candidate);
    if (penalty < bestPenalty) {
      bestMask = mask;
      bestPenalty = penalty;
    }
  }

  applyMask(modules, isFunction, bestMask);
  drawFormatBits(modules, isFunction, bestMask);
  if (version >= 7) drawVersionBits(modules, isFunction, version);
  return modules;
}

function pickVersion(byteLength: number) {
  for (let version = MIN_VERSION; version <= MAX_VERSION; version += 1) {
    const charCountBits = version < 10 ? 8 : 16;
    const neededBits = 4 + charCountBits + byteLength * 8;
    if (neededBits <= getDataCapacityBits(version)) return version;
  }

  throw new Error("QR value is too long for the supported public menu QR range.");
}

function getDataCapacityBits(version: number) {
  return getNumDataCodewords(version) * 8;
}

function getNumDataCodewords(version: number) {
  return RAW_CODEWORDS[version] - ECC_CODEWORDS_PER_BLOCK[version] * NUM_ERROR_CORRECTION_BLOCKS[version];
}

function encodeDataCodewords(data: number[], version: number) {
  const capacityBits = getDataCapacityBits(version);
  const bits: number[] = [];

  appendBits(bits, 0x4, 4);
  appendBits(bits, data.length, version < 10 ? 8 : 16);
  data.forEach((byte) => appendBits(bits, byte, 8));

  const terminatorLength = Math.min(4, capacityBits - bits.length);
  appendBits(bits, 0, terminatorLength);
  while (bits.length % 8 !== 0) bits.push(0);

  const result: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let j = 0; j < 8; j += 1) value = (value << 1) | bits[i + j];
    result.push(value);
  }

  for (let pad = 0xec; result.length < getNumDataCodewords(version); pad ^= 0xec ^ 0x11) {
    result.push(pad);
  }

  return result;
}

function addEccAndInterleave(data: number[], version: number) {
  const numBlocks = NUM_ERROR_CORRECTION_BLOCKS[version];
  const blockEccLen = ECC_CODEWORDS_PER_BLOCK[version];
  const rawCodewords = RAW_CODEWORDS[version];
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockDataLen = Math.floor(rawCodewords / numBlocks) - blockEccLen;
  const divisor = reedSolomonComputeDivisor(blockEccLen);
  const blocks: number[][] = [];
  let offset = 0;

  for (let i = 0; i < numBlocks; i += 1) {
    const blockDataLen = shortBlockDataLen + (i < numShortBlocks ? 0 : 1);
    const dataBlock = data.slice(offset, offset + blockDataLen);
    offset += blockDataLen;
    const ecc = reedSolomonComputeRemainder(dataBlock, divisor);
    if (i < numShortBlocks) dataBlock.push(0);
    blocks.push(dataBlock.concat(ecc));
  }

  const result: number[] = [];
  for (let i = 0; i < blocks[0].length; i += 1) {
    blocks.forEach((block, blockIndex) => {
      if (i !== shortBlockDataLen || blockIndex >= numShortBlocks) {
        result.push(block[i]);
      }
    });
  }

  return result;
}

function drawFunctionPatterns(modules: boolean[][], isFunction: boolean[][], version: number) {
  const size = modules.length;
  drawFinderPattern(modules, isFunction, 3, 3);
  drawFinderPattern(modules, isFunction, size - 4, 3);
  drawFinderPattern(modules, isFunction, 3, size - 4);

  for (let i = 8; i < size - 8; i += 1) {
    setFunctionModule(modules, isFunction, 6, i, i % 2 === 0);
    setFunctionModule(modules, isFunction, i, 6, i % 2 === 0);
  }

  const positions = ALIGNMENT_PATTERNS[version];
  positions.forEach((x) => {
    positions.forEach((y) => {
      const nearTop = y === 6 && (x === 6 || x === size - 7);
      const nearBottomLeft = x === 6 && y === size - 7;
      if (!nearTop && !nearBottomLeft) drawAlignmentPattern(modules, isFunction, x, y);
    });
  });

  drawFormatBits(modules, isFunction, 0);
  if (version >= 7) drawVersionBits(modules, isFunction, version);
}

function drawFinderPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerX: number,
  centerY: number,
) {
  const size = modules.length;
  for (let dy = -4; dy <= 4; dy += 1) {
    for (let dx = -4; dx <= 4; dx += 1) {
      const x = centerX + dx;
      const y = centerY + dy;
      if (x < 0 || x >= size || y < 0 || y >= size) continue;
      const distance = Math.max(Math.abs(dx), Math.abs(dy));
      setFunctionModule(modules, isFunction, x, y, distance !== 2 && distance !== 4);
    }
  }
}

function drawAlignmentPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerX: number,
  centerY: number,
) {
  for (let dy = -2; dy <= 2; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      const distance = Math.max(Math.abs(dx), Math.abs(dy));
      setFunctionModule(modules, isFunction, centerX + dx, centerY + dy, distance !== 1);
    }
  }
}

function drawFormatBits(modules: boolean[][], isFunction: boolean[][], mask: number) {
  const size = modules.length;
  const data = (ECC_FORMAT_BITS_MEDIUM << 3) | mask;
  let bits = data;
  for (let i = 0; i < 10; i += 1) {
    bits = (bits << 1) ^ (((bits >>> 9) & 1) * 0x537);
  }
  bits = ((data << 10) | bits) ^ 0x5412;

  for (let i = 0; i <= 5; i += 1) setFunctionModule(modules, isFunction, 8, i, getBit(bits, i));
  setFunctionModule(modules, isFunction, 8, 7, getBit(bits, 6));
  setFunctionModule(modules, isFunction, 8, 8, getBit(bits, 7));
  setFunctionModule(modules, isFunction, 7, 8, getBit(bits, 8));
  for (let i = 9; i < 15; i += 1) setFunctionModule(modules, isFunction, 14 - i, 8, getBit(bits, i));

  for (let i = 0; i < 8; i += 1) setFunctionModule(modules, isFunction, size - 1 - i, 8, getBit(bits, i));
  for (let i = 8; i < 15; i += 1) setFunctionModule(modules, isFunction, 8, size - 15 + i, getBit(bits, i));
  setFunctionModule(modules, isFunction, 8, size - 8, true);
}

function drawVersionBits(modules: boolean[][], isFunction: boolean[][], version: number) {
  if (version < 7) return;

  const size = modules.length;
  let bits = version;
  for (let i = 0; i < 12; i += 1) {
    bits = (bits << 1) ^ (((bits >>> 11) & 1) * 0x1f25);
  }
  bits = (version << 12) | bits;

  for (let i = 0; i < 18; i += 1) {
    const bit = getBit(bits, i);
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunctionModule(modules, isFunction, a, b, bit);
    setFunctionModule(modules, isFunction, b, a, bit);
  }
}

function drawCodewords(modules: boolean[][], isFunction: boolean[][], codewords: number[]) {
  const size = modules.length;
  let bitIndex = 0;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right -= 1;

    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const y = upward ? size - 1 - vert : vert;
        if (isFunction[y][x]) continue;
        const dark = bitIndex < codewords.length * 8 && getBit(codewords[Math.floor(bitIndex / 8)], 7 - (bitIndex % 8));
        modules[y][x] = dark;
        bitIndex += 1;
      }
    }

    upward = !upward;
  }
}

function applyMask(modules: boolean[][], isFunction: boolean[][], mask: number) {
  const size = modules.length;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!isFunction[y][x] && shouldApplyMask(mask, x, y)) modules[y][x] = !modules[y][x];
    }
  }
}

function shouldApplyMask(mask: number, x: number, y: number) {
  if (mask === 0) return (x + y) % 2 === 0;
  if (mask === 1) return y % 2 === 0;
  if (mask === 2) return x % 3 === 0;
  if (mask === 3) return (x + y) % 3 === 0;
  if (mask === 4) return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
  if (mask === 5) return ((x * y) % 2) + ((x * y) % 3) === 0;
  if (mask === 6) return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
  return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
}

function getPenaltyScore(modules: boolean[][]) {
  const size = modules.length;
  let result = 0;

  for (let y = 0; y < size; y += 1) {
    result += getLinePenalty(modules[y]);
  }
  for (let x = 0; x < size; x += 1) {
    const column = modules.map((row) => row[x]);
    result += getLinePenalty(column);
  }

  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const color = modules[y][x];
      if (color === modules[y][x + 1] && color === modules[y + 1][x] && color === modules[y + 1][x + 1]) {
        result += 3;
      }
    }
  }

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size - 10; x += 1) {
      if (hasFinderLikePattern(modules[y].slice(x, x + 11))) result += 40;
    }
  }
  for (let x = 0; x < size; x += 1) {
    for (let y = 0; y < size - 10; y += 1) {
      if (hasFinderLikePattern(modules.slice(y, y + 11).map((row) => row[x]))) result += 40;
    }
  }

  const dark = modules.flat().filter(Boolean).length;
  const total = size * size;
  result += Math.floor(Math.abs(dark * 20 - total * 10) / total) * 10;
  return result;
}

function getLinePenalty(line: boolean[]) {
  let result = 0;
  let runColor = line[0];
  let runLength = 1;

  for (let i = 1; i <= line.length; i += 1) {
    if (i < line.length && line[i] === runColor) {
      runLength += 1;
    } else {
      if (runLength >= 5) result += runLength - 2;
      runColor = line[i];
      runLength = 1;
    }
  }

  return result;
}

function hasFinderLikePattern(line: boolean[]) {
  const pattern = [true, false, true, true, true, false, true, false, false, false, false];
  const reverse = [false, false, false, false, true, false, true, true, true, false, true];
  return matchesPattern(line, pattern) || matchesPattern(line, reverse);
}

function matchesPattern(line: boolean[], pattern: boolean[]) {
  return pattern.every((value, index) => line[index] === value);
}

function reedSolomonComputeDivisor(degree: number) {
  const result = Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;

  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < result.length; j += 1) {
      result[j] = reedSolomonMultiply(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = reedSolomonMultiply(root, 0x02);
  }

  return result;
}

function reedSolomonComputeRemainder(data: number[], divisor: number[]) {
  const result = Array<number>(divisor.length).fill(0);

  data.forEach((byte) => {
    const factor = byte ^ result.shift()!;
    result.push(0);
    divisor.forEach((coefficient, index) => {
      result[index] ^= reedSolomonMultiply(coefficient, factor);
    });
  });

  return result;
}

function reedSolomonMultiply(x: number, y: number) {
  let z = 0;
  for (let i = 7; i >= 0; i -= 1) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function appendBits(bits: number[], value: number, length: number) {
  for (let i = length - 1; i >= 0; i -= 1) {
    bits.push((value >>> i) & 1);
  }
}

function setFunctionModule(
  modules: boolean[][],
  isFunction: boolean[][],
  x: number,
  y: number,
  isDark: boolean,
) {
  modules[y][x] = isDark;
  isFunction[y][x] = true;
}

function createMatrix(size: number, value: boolean) {
  return Array.from({ length: size }, () => Array<boolean>(size).fill(value));
}

function cloneMatrix(matrix: boolean[][]) {
  return matrix.map((row) => [...row]);
}

function getBit(value: number, index: number) {
  return ((value >>> index) & 1) !== 0;
}

function qrToSvgPath(modules: boolean[][], quietZone: number) {
  const commands: string[] = [];
  modules.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) commands.push(`M${x + quietZone},${y + quietZone}h1v1h-1z`);
    });
  });
  return commands.join("");
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
