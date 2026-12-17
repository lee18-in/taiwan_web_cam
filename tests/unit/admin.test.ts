import { describe, expect, it } from 'vitest';
import webcamsRaw from '../../src/data/webcams.json';
import calibrationRaw from '../../src/data/calibration.json';
import cctvOverridesRaw from '../../public/cctv-overrides.json';
import {
  ADMIN_FILES,
  diffRemovedIds,
  findAdminFile,
  formatJson,
  validateCalibration,
  validateCctvOverrides,
  validateWebcams
} from '../../src/core/adminSchema';
import {
  GitHubConflictError,
  GitHubContentsClient,
  buildCommitMessage,
  decodeBase64Utf8,
  encodeBase64Utf8,
  type FetchLike
} from '../../src/services/githubContents';

const baseCam = () => ({
  id: 'test-cam',
  name: '測試鏡頭',
  level: 1,
  lat: 24.08,
  lng: 120.54,
  region: 'central',
  county: '彰化縣',
  tags: ['traffic'],
  stream: { provider: 'youtube', videoId: 'abcdef12345', backupVideoIds: [] }
});

describe('adminSchema 白名單現存檔案', () => {
  it('三個白名單檔現況皆通過驗證', () => {
    expect(validateWebcams(webcamsRaw)).toEqual([]);
    expect(validateCalibration(calibrationRaw)).toEqual([]);
    expect(validateCctvOverrides(cctvOverridesRaw)).toEqual([]);
  });

  it('白名單僅含 3 個資料檔，且不含 code/config/workflow', () => {
    expect(ADMIN_FILES.map((f) => f.path)).toEqual([
      'src/data/webcams.json',
      'src/data/calibration.json',
      'public/cctv-overrides.json'
    ]);
    expect(findAdminFile('.github/workflows/static.yml')).toBeUndefined();
    expect(findAdminFile('public/health.json')).toBeUndefined();
  });
});

describe('validateWebcams', () => {
  it('擋重複 id、非法 id、座標越界與未知欄位', () => {
    const errs = validateWebcams([
      baseCam(),
      { ...baseCam() },
      { ...baseCam(), id: 'Bad_ID', lat: 30, extra: 1 }
    ]);
    expect(errs.some((e) => e.includes('id 重複'))).toBe(true);
    expect(errs.some((e) => e.includes('id 須為小寫'))).toBe(true);
    expect(errs.some((e) => e.includes('lat 須在'))).toBe(true);
    expect(errs.some((e) => e.includes('extra'))).toBe(true);
  });

  it('精選 CCTV（mjpeg）須 https url，http 混合內容被擋', () => {
    const cctv = {
      ...baseCam(),
      id: 'cctv-t19',
      stream: { provider: 'mjpeg', videoId: '', backupVideoIds: [], url: 'https://cctv.example/x' }
    };
    expect(validateWebcams([cctv])).toEqual([]);
    const insecure = { ...cctv, stream: { ...cctv.stream, url: 'http://cctv.example/x' } };
    expect(validateWebcams([insecure]).some((e) => e.includes('https://'))).toBe(true);
  });

  it('enabled 僅接受布林；空清單與非陣列被擋', () => {
    expect(validateWebcams([{ ...baseCam(), enabled: false }])).toEqual([]);
    expect(validateWebcams([{ ...baseCam(), enabled: 'no' }]).length).toBeGreaterThan(0);
    expect(validateWebcams([])).toHaveLength(1);
    expect(validateWebcams({})).toHaveLength(1);
  });

  it('diffRemovedIds 回報被移除的 id', () => {
    expect(diffRemovedIds([baseCam(), { ...baseCam(), id: 'b' }], [baseCam()])).toEqual(['b']);
  });
});

describe('validateCalibration / validateCctvOverrides', () => {
  it('校正邊界須南<北、西<東且 5 組齊全', () => {
    const bad = { ...calibrationRaw, radar: [[26, 118], [20, 124]] } as unknown;
    expect(validateCalibration(bad).some((e) => e.includes('radar'))).toBe(true);
    const missing = { radar: calibrationRaw.radar };
    expect(validateCalibration(missing).length).toBe(4);
  });

  it('CCTV 修正檔欄位白名單與 lat/lng 成對', () => {
    expect(validateCctvOverrides({ 'T19-2K+600': { enabled: false, note: '黑屏' } })).toEqual([]);
    expect(validateCctvOverrides({ x: { lat: 24 } }).some((e) => e.includes('同時填寫'))).toBe(true);
    expect(validateCctvOverrides({ x: { url: 'https://a' } }).some((e) => e.includes('url'))).toBe(true);
    expect(validateCctvOverrides({ x: {} }).length).toBeGreaterThan(0);
  });
});

describe('formatJson', () => {
  it('與既有手排格式一致：展開兩層、內層內聯、結尾換行', () => {
    expect(formatJson([baseCam()])).toBe(
      '[\n  {\n    "id": "test-cam",\n    "name": "測試鏡頭",\n    "level": 1,\n    "lat": 24.08,\n' +
        '    "lng": 120.54,\n    "region": "central",\n    "county": "彰化縣",\n' +
        '    "tags": ["traffic"],\n' +
        '    "stream": { "provider": "youtube", "videoId": "abcdef12345", "backupVideoIds": [] }\n  }\n]\n'
    );
    expect(formatJson({})).toBe('{}\n');
  });

  it('校正與修正檔重排後可逆', () => {
    expect(JSON.parse(formatJson(calibrationRaw))).toEqual(calibrationRaw);
  });
});

describe('githubContents 用戶端', () => {
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  it('Base64 UTF-8 中文往返無損', () => {
    const text = formatJson([baseCam()]);
    expect(decodeBase64Utf8(encodeBase64Utf8(text))).toBe(text);
  });

  it('commit message 帶固定前綴供 agent 辨識', () => {
    expect(buildCommitMessage('src/data/webcams.json')).toBe('[maintain] 工程介面更新 webcams.json');
  });

  it('getFile 解碼內容、putFile 帶 sha 與 main 分支', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fake: FetchLike = async (url, init) => {
      calls.push({ url, init });
      if (!init?.method) return json(200, { sha: 'old', encoding: 'base64', content: encodeBase64Utf8('{}\n') });
      return json(200, { content: { sha: 'new' }, commit: { sha: 'c1' } });
    };
    const client = new GitHubContentsClient('tok', fake);
    const file = await client.getFile('public/cctv-overrides.json');
    expect(file).toEqual({ path: 'public/cctv-overrides.json', sha: 'old', text: '{}\n' });
    const res = await client.putFile(file.path, '{ }\n', file.sha);
    expect(res).toEqual({ fileSha: 'new', commitSha: 'c1' });
    const body = JSON.parse(String(calls[1].init?.body));
    expect(body.sha).toBe('old');
    expect(body.branch).toBe('main');
    expect((calls[1].init?.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it('sha 過期（409）丟 GitHubConflictError', async () => {
    const client = new GitHubContentsClient('tok', async () => json(409, { message: 'conflict' }));
    await expect(client.putFile('a.json', '{}', 'x')).rejects.toBeInstanceOf(GitHubConflictError);
  });

  it('權杖不可寫時 verifyWriteAccess 擋下', async () => {
    const client = new GitHubContentsClient('tok', async () => json(200, { permissions: { push: false } }));
    await expect(client.verifyWriteAccess()).rejects.toThrow('不可寫');
  });
});
