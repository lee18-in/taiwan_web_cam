import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudUpload, Download, KeyRound, LogOut, RefreshCw, Wrench, X } from 'lucide-react';
import { ADMIN_FILES, diffRemovedIds, findAdminFile, formatJson } from '../../core/adminSchema';
import { DEFAULT_CALIBRATION_BOUNDS } from '../../data/mapLayers';
import {
  GitHubConflictError,
  GitHubContentsClient,
  type DeployRun,
  type RemoteFile
} from '../../services/githubContents';
import { useWarRoomStore } from '../../store/useWarRoomStore';

/** PAT 僅存本分頁 sessionStorage（關分頁即清除）；禁 localStorage 以降低長期外洩面 */
const TOKEN_KEY = 'twcam-admin-pat';
const DEPLOY_POLL_MS = 15_000;

type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; commitSha: string }
  | { kind: 'conflict' }
  | { kind: 'error'; message: string };

/**
 * 工程介面（Lazy-Load，僅 ?debug=admin 載入）：
 * user 以 Fine-grained PAT 經 GitHub Contents API 直寫白名單 JSON 至 main，觸發 static.yml 重建部署。
 * 此頁為 user 本人操作介面；AI agent 一律禁止操作（見 COMPONENT_MAP.md）。
 */
export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) ?? '');
  const [tokenInput, setTokenInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [path, setPath] = useState(ADMIN_FILES[0].path);
  const [remote, setRemote] = useState<RemoteFile | null>(null);
  const [draft, setDraft] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [save, setSave] = useState<SaveState>({ kind: 'idle' });
  const [deploy, setDeploy] = useState<DeployRun | null>(null);

  const customBounds = useWarRoomStore((s) => s.customBounds);
  const client = useMemo(() => (token ? new GitHubContentsClient(token) : null), [token]);
  const spec = findAdminFile(path) ?? ADMIN_FILES[0];

  const login = async () => {
    const candidate = tokenInput.trim();
    if (!candidate) return;
    setVerifying(true);
    setAuthError(null);
    try {
      await new GitHubContentsClient(candidate).verifyWriteAccess();
      sessionStorage.setItem(TOKEN_KEY, candidate);
      setToken(candidate);
      setTokenInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '驗證失敗');
    } finally {
      setVerifying(false);
    }
  };

  const logout = () => {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken('');
    setRemote(null);
    setDraft('');
  };

  const load = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    setLoadError(null);
    setSave({ kind: 'idle' });
    setConfirmRemoval(false);
    try {
      const file = await client.getFile(path);
      setRemote(file);
      setDraft(file.text);
    } catch (err) {
      setRemote(null);
      setLoadError(err instanceof Error ? err.message : '讀取失敗');
    } finally {
      setLoading(false);
    }
  }, [client, path]);

  useEffect(() => {
    void load();
  }, [load]);

  // 草稿即時驗證
  const check = useMemo(() => {
    if (!remote) return { parsed: undefined, errors: [] as string[], removed: [] as string[] };
    let parsed: unknown;
    try {
      parsed = JSON.parse(draft);
    } catch (err) {
      return { parsed: undefined, errors: [`JSON 語法錯誤：${(err as Error).message}`], removed: [] };
    }
    let removed: string[] = [];
    if (path === 'src/data/webcams.json') {
      try {
        removed = diffRemovedIds(JSON.parse(remote.text), parsed);
      } catch {
        removed = [];
      }
    }
    return { parsed, errors: spec.validate(parsed), removed };
  }, [draft, remote, spec, path]);

  const formatted = check.parsed !== undefined ? formatJson(check.parsed) : null;
  const unchanged = remote !== null && formatted === remote.text;
  const canSave =
    !!client &&
    !!remote &&
    formatted !== null &&
    check.errors.length === 0 &&
    !unchanged &&
    (check.removed.length === 0 || confirmRemoval) &&
    save.kind !== 'saving';

  const doSave = async (baseSha: string) => {
    if (!client || formatted === null) return;
    setSave({ kind: 'saving' });
    try {
      const res = await client.putFile(path, formatted, baseSha);
      setRemote({ path, sha: res.fileSha, text: formatted });
      setDraft(formatted);
      setConfirmRemoval(false);
      setSave({ kind: 'saved', commitSha: res.commitSha });
    } catch (err) {
      if (err instanceof GitHubConflictError) setSave({ kind: 'conflict' });
      else setSave({ kind: 'error', message: err instanceof Error ? err.message : '寫入失敗' });
    }
  };

  /** 衝突時：保留草稿，取遠端最新 sha 後由 user 明確選擇覆蓋 */
  const overwriteOnLatest = async () => {
    if (!client) return;
    try {
      const latest = await client.getFile(path);
      setRemote(latest);
      await doSave(latest.sha);
    } catch (err) {
      setSave({ kind: 'error', message: err instanceof Error ? err.message : '讀取最新版失敗' });
    }
  };

  // 存檔後輪詢部署狀態，直到該 commit 部署完成
  useEffect(() => {
    if (!client || save.kind !== 'saved') return;
    let stopped = false;
    const tick = async () => {
      const run = await client.getLatestDeployRun().catch(() => null);
      if (stopped) return;
      setDeploy(run);
      if (run && run.headSha === save.commitSha && run.status === 'completed') return;
      timer = window.setTimeout(() => void tick(), DEPLOY_POLL_MS);
    };
    let timer = window.setTimeout(() => void tick(), 3000);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [client, save]);

  /** 將校正工具（LocalStorage）目前邊界合併進草稿 */
  const importCalibration = () => {
    const merged = { ...DEFAULT_CALIBRATION_BOUNDS, ...customBounds };
    setDraft(formatJson(merged));
  };

  const deployForThisSave = save.kind === 'saved' && deploy?.headSha === save.commitSha ? deploy : null;

  return (
    <div className="fixed inset-0 z-[950] flex items-center justify-center bg-slate-950/80 p-3 text-xs">
      <div className="hud-glass-strong flex max-h-[92vh] w-[860px] max-w-full flex-col rounded-2xl border-cyan-400/40 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-cyan-300">
            <Wrench className="h-4 w-4" />
            <span>工程介面：資料寫回 GitHub</span>
          </div>
          <div className="flex items-center gap-1">
            {token && (
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                登出
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!token ? (
          <div className="space-y-2 text-slate-300">
            <p>
              貼上 Fine-grained Personal Access Token（只授權本 repo；Contents：Read and write，Actions：Read-only）。
              權杖只存在這個分頁，關閉即清除。
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={tokenInput}
                onChange={(ev) => setTokenInput(ev.target.value)}
                onKeyDown={(ev) => ev.key === 'Enter' && void login()}
                placeholder="github_pat_..."
                autoComplete="off"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono-tech text-cyan-200 outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={() => void login()}
                disabled={verifying}
                className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/25 px-3 py-1.5 font-semibold text-cyan-200 ring-1 ring-cyan-400/50 hover:bg-cyan-500/35 disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {verifying ? '驗證中…' : '登入'}
              </button>
            </div>
            {authError && <p className="text-red-300">{authError}</p>}
          </div>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap items-center gap-1">
              {ADMIN_FILES.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setPath(f.path)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    path === f.path
                      ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50'
                      : 'bg-slate-900/80 text-slate-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                重新讀取
              </button>
              {path === 'src/data/calibration.json' && (
                <button
                  type="button"
                  onClick={importCalibration}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/50 px-2 py-1 text-amber-200 hover:bg-amber-500/15 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  匯入校正工具目前值
                </button>
              )}
            </div>
            <div className="mb-1 font-mono-tech text-[10px] text-slate-500">{path}</div>

            {loadError ? (
              <p className="text-red-300">{loadError}</p>
            ) : (
              <textarea
                value={draft}
                onChange={(ev) => {
                  setDraft(ev.target.value);
                  if (save.kind !== 'saving') setSave({ kind: 'idle' });
                }}
                spellCheck={false}
                disabled={loading || !remote}
                className="min-h-[340px] flex-1 resize-none rounded-xl border border-slate-700 bg-slate-950/90 p-2 font-mono-tech text-[11px] leading-relaxed text-slate-200 outline-none focus:border-cyan-400"
              />
            )}

            <div className="mt-2 max-h-28 overflow-auto">
              {check.errors.length > 0 ? (
                <ul className="space-y-0.5 text-red-300">
                  {check.errors.slice(0, 20).map((e) => (
                    <li key={e} className="flex gap-1">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      {e}
                    </li>
                  ))}
                  {check.errors.length > 20 && <li>…另有 {check.errors.length - 20} 項錯誤</li>}
                </ul>
              ) : remote ? (
                <p className="flex items-center gap-1 text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {unchanged ? '格式正確，與線上版本相同' : '格式正確，可以存檔'}
                </p>
              ) : null}
              {check.removed.length > 0 && (
                <label className="mt-1 flex items-start gap-1 text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmRemoval}
                    onChange={(ev) => setConfirmRemoval(ev.target.checked)}
                    className="mt-0.5 accent-amber-400"
                  />
                  將刪除 {check.removed.length} 支鏡頭（{check.removed.join('、')}）；觀眾的釘選會失效。只想暫停請改設
                  "enabled": false。確認刪除請勾選。
                </label>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="text-slate-400">
                {save.kind === 'saved' && (
                  <span className="text-emerald-300">
                    已寫入 main（{save.commitSha.slice(0, 7)}）。
                    {deployForThisSave
                      ? deployForThisSave.status === 'completed'
                        ? deployForThisSave.conclusion === 'success'
                          ? ' 部署完成，重新整理網站即可看到。'
                          : ` 部署失敗（${deployForThisSave.conclusion}），請查看 Actions。`
                        : ' 部署中…'
                      : ' 等待部署開始（約數分鐘）…'}
                  </span>
                )}
                {save.kind === 'conflict' && (
                  <span className="text-amber-200">
                    線上檔案已被其他人更新（可能是另一個分頁）。你的編輯仍保留在上方。
                  </span>
                )}
                {save.kind === 'error' && <span className="text-red-300">{save.message}</span>}
              </div>
              <div className="flex gap-2">
                {save.kind === 'conflict' && (
                  <>
                    <button
                      type="button"
                      onClick={() => void load()}
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-slate-300 hover:text-white cursor-pointer"
                    >
                      放棄我的修改，載入最新版
                    </button>
                    <button
                      type="button"
                      onClick={() => void overwriteOnLatest()}
                      className="rounded-lg border border-amber-500/60 px-2.5 py-1.5 text-amber-200 hover:bg-amber-500/15 cursor-pointer"
                    >
                      用我的版本覆蓋
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => remote && void doSave(remote.sha)}
                  disabled={!canSave}
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/25 px-3 py-1.5 font-semibold text-cyan-200 ring-1 ring-cyan-400/50 hover:bg-cyan-500/35 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                  {save.kind === 'saving' ? '寫入中…' : '存檔並部署'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
