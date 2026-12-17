/**
 * 工程介面用 GitHub REST 用戶端（零後端：瀏覽器直呼 api.github.com，該端點支援 CORS）。
 * 認證：Fine-grained PAT（僅本 repo；Contents 讀寫＋Actions 唯讀）。
 * PAT 只存記憶體／sessionStorage，禁 localStorage。
 */

export const GH_OWNER = 'lee18-in';
export const GH_REPO = 'taiwan_web_cam';
export const GH_BRANCH = 'main';
export const DEPLOY_WORKFLOW_FILE = 'static.yml';
/** 接手 agent 以此前綴辨識「user 本人經工程頁改資料」之 commit */
export const ADMIN_COMMIT_PREFIX = '[maintain] 工程介面更新';

const API = 'https://api.github.com';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class GitHubApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'GitHubApiError';
  }
}

/** 檔案已被他人（如巡檢 bot 或另一分頁）更新，sha 過期 */
export class GitHubConflictError extends GitHubApiError {
  constructor(status: number) {
    super('檔案已被其他人更新，請重新讀取後再存檔', status);
    this.name = 'GitHubConflictError';
  }
}

export function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export function decodeBase64Utf8(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function buildCommitMessage(path: string): string {
  return `${ADMIN_COMMIT_PREFIX} ${path.split('/').pop() ?? path}`;
}

function describeStatus(status: number): string {
  if (status === 401) return '權杖無效或已過期（401）';
  if (status === 403) return '權杖權限不足或觸發限流（403）';
  if (status === 404) return '找不到 repo／檔案，或權杖未授權此 repo（404）';
  return `GitHub API 錯誤（${status}）`;
}

export interface RemoteFile {
  path: string;
  sha: string;
  text: string;
}

export interface DeployRun {
  status: string;
  conclusion: string | null;
  htmlUrl: string;
  headSha: string;
  createdAt: string;
}

export class GitHubContentsClient {
  constructor(
    private readonly token: string,
    private readonly fetchImpl: FetchLike = (input, init) => fetch(input, init)
  ) {}

  private async request(path: string, init: RequestInit = {}): Promise<Response> {
    const res = await this.fetchImpl(`${API}${path}`, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {})
      },
      cache: 'no-store'
    });
    return res;
  }

  /** 驗證權杖可寫入本 repo */
  async verifyWriteAccess(): Promise<void> {
    const res = await this.request(`/repos/${GH_OWNER}/${GH_REPO}`);
    if (!res.ok) throw new GitHubApiError(describeStatus(res.status), res.status);
    const body = (await res.json()) as { permissions?: { push?: boolean } };
    if (!body.permissions?.push) {
      throw new GitHubApiError('權杖可讀但不可寫：請開 Contents「Read and write」', 403);
    }
  }

  async getFile(path: string): Promise<RemoteFile> {
    const res = await this.request(
      `/repos/${GH_OWNER}/${GH_REPO}/contents/${encodeURI(path)}?ref=${GH_BRANCH}`
    );
    if (!res.ok) throw new GitHubApiError(describeStatus(res.status), res.status);
    const body = (await res.json()) as { sha: string; content?: string; encoding?: string };
    if (body.encoding !== 'base64' || typeof body.content !== 'string') {
      throw new GitHubApiError('檔案過大或格式非預期，無法經 Contents API 讀取', 0);
    }
    return { path, sha: body.sha, text: decodeBase64Utf8(body.content) };
  }

  /** 寫回單檔；sha 過期回 409（偶見 422）→ GitHubConflictError */
  async putFile(path: string, text: string, sha: string): Promise<{ fileSha: string; commitSha: string }> {
    const res = await this.request(`/repos/${GH_OWNER}/${GH_REPO}/contents/${encodeURI(path)}`, {
      method: 'PUT',
      body: JSON.stringify({
        message: buildCommitMessage(path),
        content: encodeBase64Utf8(text),
        sha,
        branch: GH_BRANCH
      })
    });
    if (res.status === 409) throw new GitHubConflictError(res.status);
    if (res.status === 422) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (/sha/i.test(body.message ?? '')) throw new GitHubConflictError(res.status);
      throw new GitHubApiError(`GitHub 拒絕寫入（422）：${body.message ?? '未知原因'}`, 422);
    }
    if (!res.ok) throw new GitHubApiError(describeStatus(res.status), res.status);
    const body = (await res.json()) as { content: { sha: string }; commit: { sha: string } };
    return { fileSha: body.content.sha, commitSha: body.commit.sha };
  }

  /** 最新一次 main 部署流程狀態（需 PAT 開 Actions 唯讀；無權限回 null 不擋存檔） */
  async getLatestDeployRun(): Promise<DeployRun | null> {
    const res = await this.request(
      `/repos/${GH_OWNER}/${GH_REPO}/actions/workflows/${DEPLOY_WORKFLOW_FILE}/runs?branch=${GH_BRANCH}&per_page=1`
    );
    if (!res.ok) return null;
    const body = (await res.json()) as {
      workflow_runs?: Array<{
        status: string;
        conclusion: string | null;
        html_url: string;
        head_sha: string;
        created_at: string;
      }>;
    };
    const run = body.workflow_runs?.[0];
    if (!run) return null;
    return {
      status: run.status,
      conclusion: run.conclusion,
      htmlUrl: run.html_url,
      headSha: run.head_sha,
      createdAt: run.created_at
    };
  }
}
