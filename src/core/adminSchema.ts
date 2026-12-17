/**
 * 工程介面（?debug=admin）白名單 JSON 格式驗證：純函式，無副作用。
 * 每個驗證函式回傳錯誤訊息陣列；空陣列＝格式合法，才允許寫回 GitHub。
 */

export const WEBCAM_REGIONS = ['north', 'central', 'south', 'east', 'island'] as const;
export const WEBCAM_TAGS = ['coast', 'mountain', 'urban', 'traffic', 'reservoir', 'island'] as const;
export const STREAM_PROVIDERS = ['youtube', 'hls', 'mjpeg'] as const;
export const CALIBRATION_KEYS = ['radar', 'rainfall', 'sat1350', 'sat800', 'sfc'] as const;

/** 台灣本島＋離島（含東沙）合理座標範圍 */
export const TW_LAT_RANGE = { min: 20, max: 27 } as const;
export const TW_LNG_RANGE = { min: 116, max: 123 } as const;

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const WEBCAM_KEYS = new Set([
  'id', 'name', 'level', 'lat', 'lng', 'region', 'county', 'tags', 'stream', 'enabled'
]);
const STREAM_KEYS = new Set(['provider', 'videoId', 'backupVideoIds', 'url']);
const OVERRIDE_KEYS = new Set(['enabled', 'name', 'lat', 'lng', 'note']);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function inRange(v: number, r: { min: number; max: number }): boolean {
  return v >= r.min && v <= r.max;
}

function checkUnknownKeys(obj: Record<string, unknown>, allowed: Set<string>, where: string): string[] {
  return Object.keys(obj)
    .filter((k) => !allowed.has(k))
    .map((k) => `${where}: 不認得的欄位「${k}」`);
}

/** src/data/webcams.json：頂層陣列，沿用 Webcam 型別（另允許選配 enabled） */
export function validateWebcams(data: unknown): string[] {
  if (!Array.isArray(data)) return ['頂層必須是陣列 [ ... ]'];
  if (data.length === 0) return ['鏡頭清單不可為空'];

  const errors: string[] = [];
  const seen = new Set<string>();

  data.forEach((cam, i) => {
    const at = `第 ${i + 1} 筆`;
    if (!isRecord(cam)) {
      errors.push(`${at}: 必須是物件 { ... }`);
      return;
    }
    const where = isNonEmptyString(cam.id) ? `${at}（${cam.id}）` : at;
    errors.push(...checkUnknownKeys(cam, WEBCAM_KEYS, where));

    if (!isNonEmptyString(cam.id) || !ID_PATTERN.test(cam.id)) {
      errors.push(`${where}: id 須為小寫英數與連字號（如 xiangshan-taipei）`);
    } else if (seen.has(cam.id)) {
      errors.push(`${where}: id 重複`);
    } else {
      seen.add(cam.id);
    }

    if (!isNonEmptyString(cam.name)) errors.push(`${where}: name 不可空白`);
    if (!Number.isInteger(cam.level) || (cam.level as number) < 0 || (cam.level as number) > 4) {
      errors.push(`${where}: level 須為 0–4 整數`);
    }
    if (!isFiniteNumber(cam.lat) || !inRange(cam.lat, TW_LAT_RANGE)) {
      errors.push(`${where}: lat 須在 ${TW_LAT_RANGE.min}–${TW_LAT_RANGE.max}`);
    }
    if (!isFiniteNumber(cam.lng) || !inRange(cam.lng, TW_LNG_RANGE)) {
      errors.push(`${where}: lng 須在 ${TW_LNG_RANGE.min}–${TW_LNG_RANGE.max}`);
    }
    if (!(WEBCAM_REGIONS as readonly unknown[]).includes(cam.region)) {
      errors.push(`${where}: region 須為 ${WEBCAM_REGIONS.join(' / ')}`);
    }
    if (!isNonEmptyString(cam.county)) errors.push(`${where}: county 不可空白`);
    if (!Array.isArray(cam.tags) || cam.tags.some((t) => !(WEBCAM_TAGS as readonly unknown[]).includes(t))) {
      errors.push(`${where}: tags 須為陣列，值限 ${WEBCAM_TAGS.join(' / ')}`);
    }
    if (cam.enabled !== undefined && typeof cam.enabled !== 'boolean') {
      errors.push(`${where}: enabled 須為 true / false`);
    }

    const stream = cam.stream;
    if (!isRecord(stream)) {
      errors.push(`${where}: stream 必須是物件`);
      return;
    }
    errors.push(...checkUnknownKeys(stream, STREAM_KEYS, `${where}.stream`));
    if (!(STREAM_PROVIDERS as readonly unknown[]).includes(stream.provider)) {
      errors.push(`${where}: stream.provider 須為 ${STREAM_PROVIDERS.join(' / ')}`);
    }
    if (typeof stream.videoId !== 'string') {
      errors.push(`${where}: stream.videoId 須為字串（非 YouTube 可填 ""）`);
    }
    if (!Array.isArray(stream.backupVideoIds) || stream.backupVideoIds.some((v) => !isNonEmptyString(v))) {
      errors.push(`${where}: stream.backupVideoIds 須為字串陣列（可為 []）`);
    }
    if (stream.provider === 'youtube' && !(isNonEmptyString(stream.videoId) && stream.videoId.length >= 6)) {
      errors.push(`${where}: YouTube 鏡頭須填 stream.videoId`);
    }
    if (stream.provider === 'hls' || stream.provider === 'mjpeg') {
      if (!isNonEmptyString(stream.url) || !stream.url.startsWith('https://')) {
        errors.push(`${where}: ${stream.provider} 鏡頭須填 https:// 開頭的 stream.url（GitHub Pages 擋 http 混合內容）`);
      }
    } else if (stream.url !== undefined && !isNonEmptyString(stream.url)) {
      errors.push(`${where}: stream.url 若填寫不可空白`);
    }
  });

  return errors;
}

/** src/data/calibration.json：固定 5 組鍵，值 [[南, 西], [北, 東]] */
export function validateCalibration(data: unknown): string[] {
  if (!isRecord(data)) return ['頂層必須是物件 { ... }'];
  const errors: string[] = [];
  errors.push(...checkUnknownKeys(data, new Set(CALIBRATION_KEYS), '校正邊界'));

  for (const key of CALIBRATION_KEYS) {
    const b = data[key];
    const ok =
      Array.isArray(b) &&
      b.length === 2 &&
      b.every((p) => Array.isArray(p) && p.length === 2 && p.every(isFiniteNumber));
    if (!ok) {
      errors.push(`${key}: 須為 [[南, 西], [北, 東]] 數字陣列`);
      continue;
    }
    const [[s, w], [n, e]] = b as [[number, number], [number, number]];
    if (!(s < n)) errors.push(`${key}: 南 (${s}) 必須小於 北 (${n})`);
    if (!(w < e)) errors.push(`${key}: 西 (${w}) 必須小於 東 (${e})`);
    if (s < -90 || n > 90 || w < -180 || e > 180) errors.push(`${key}: 經緯度超出地球範圍`);
  }
  return errors;
}

/** public/cctv-overrides.json：{ "<CCTV 編號>": { enabled?, name?, lat?, lng?, note? } } */
export function validateCctvOverrides(data: unknown): string[] {
  if (!isRecord(data)) return ['頂層必須是物件 { ... }（沒有修正時填 {}）'];
  const errors: string[] = [];

  for (const [id, ov] of Object.entries(data)) {
    const where = `「${id}」`;
    if (!isNonEmptyString(id)) errors.push('CCTV 編號不可空白');
    if (!isRecord(ov)) {
      errors.push(`${where}: 必須是物件`);
      continue;
    }
    errors.push(...checkUnknownKeys(ov, OVERRIDE_KEYS, where));
    if (Object.keys(ov).length === 0) errors.push(`${where}: 至少要有一個修正欄位`);
    if (ov.enabled !== undefined && typeof ov.enabled !== 'boolean') errors.push(`${where}: enabled 須為 true / false`);
    if (ov.name !== undefined && !isNonEmptyString(ov.name)) errors.push(`${where}: name 不可空白`);
    if (ov.note !== undefined && typeof ov.note !== 'string') errors.push(`${where}: note 須為字串`);
    if (ov.lat !== undefined && !(isFiniteNumber(ov.lat) && inRange(ov.lat, TW_LAT_RANGE))) {
      errors.push(`${where}: lat 須在 ${TW_LAT_RANGE.min}–${TW_LAT_RANGE.max}`);
    }
    if (ov.lng !== undefined && !(isFiniteNumber(ov.lng) && inRange(ov.lng, TW_LNG_RANGE))) {
      errors.push(`${where}: lng 須在 ${TW_LNG_RANGE.min}–${TW_LNG_RANGE.max}`);
    }
    if ((ov.lat === undefined) !== (ov.lng === undefined)) errors.push(`${where}: lat 與 lng 須同時填寫`);
  }
  return errors;
}

export interface AdminFileSpec {
  /** repo 內路徑（GitHub Contents API path） */
  path: string;
  label: string;
  validate: (data: unknown) => string[];
}

/** 工程介面唯一可寫入白名單；新增資料檔須在此登錄並同步 COMPONENT_MAP.md */
export const ADMIN_FILES: readonly AdminFileSpec[] = [
  { path: 'src/data/webcams.json', label: '鏡頭清單（YouTube／精選 CCTV）', validate: validateWebcams },
  { path: 'src/data/calibration.json', label: '氣象疊圖校正邊界', validate: validateCalibration },
  { path: 'public/cctv-overrides.json', label: '道路 CCTV 修正檔', validate: validateCctvOverrides }
];

export function findAdminFile(path: string): AdminFileSpec | undefined {
  return ADMIN_FILES.find((f) => f.path === path);
}

/** 比對新舊鏡頭清單：回傳被移除的 id（id 為釘選／健康檢查 key，移除需使用者再確認） */
export function diffRemovedIds(before: unknown, after: unknown): string[] {
  const ids = (v: unknown) =>
    Array.isArray(v) ? v.filter(isRecord).map((c) => c.id).filter(isNonEmptyString) : [];
  const next = new Set(ids(after));
  return ids(before).filter((id) => !next.has(id));
}

function inlineJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(inlineJson).join(', ')}]`;
  if (isRecord(v)) {
    const entries = Object.entries(v);
    if (entries.length === 0) return '{}';
    return `{ ${entries.map(([k, x]) => `${JSON.stringify(k)}: ${inlineJson(x)}`).join(', ')} }`;
  }
  return JSON.stringify(v);
}

/**
 * JSON 標準輸出格式（比照既有 webcams.json 手排風格，維持 git diff 乾淨）：
 * 深度 < inlineDepth 的陣列／物件展開（2 空白縮排），更深層單行內聯；結尾換行。
 */
export function formatJson(data: unknown, inlineDepth = 2): string {
  const walk = (v: unknown, indent: string, depth: number): string => {
    if (typeof v !== 'object' || v === null || depth >= inlineDepth) return inlineJson(v);
    const next = `${indent}  `;
    if (Array.isArray(v)) {
      if (v.length === 0) return '[]';
      return `[\n${v.map((x) => next + walk(x, next, depth + 1)).join(',\n')}\n${indent}]`;
    }
    const entries = Object.entries(v);
    if (entries.length === 0) return '{}';
    return `{\n${entries
      .map(([k, x]) => `${next}${JSON.stringify(k)}: ${walk(x, next, depth + 1)}`)
      .join(',\n')}\n${indent}}`;
  };
  return `${walk(data, '', 0)}\n`;
}
