export type WebcamRegion = 'north' | 'central' | 'south' | 'east' | 'island';

export type WebcamTag =
  | 'coast'
  | 'mountain'
  | 'urban'
  | 'traffic'
  | 'reservoir'
  | 'island';

export type PresetFilter = 'all' | WebcamTag | 'pinned';

export interface WebcamStream {
  provider: 'youtube' | 'hls' | 'mjpeg';
  videoId: string;
  backupVideoIds: string[];
  url?: string;
}

export interface Webcam {
  id: string;
  name: string;
  level: 0 | 1 | 2 | 3 | 4;
  lat: number;
  lng: number;
  region: WebcamRegion;
  county: string;
  tags: WebcamTag[];
  stream: WebcamStream;
  /** 選配：false＝軟停用（工程頁可切換，不必刪除；id 保留） */
  enabled?: boolean;
}

export interface CameraWeatherTelemetry {
  temperature: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  precipitation: number;
  weatherCode: number;
  updatedAt: number;
}

export interface HealthEntry {
  ok: boolean;
  statusCode?: number;
  title?: string;
  checkedAt?: string;
}

export interface HealthManifest {
  checkedAt: string | null;
  summary: {
    total: number;
    online: number;
    offline: number;
  };
  statusById: Record<string, HealthEntry>;
}

/** public/cctv-overrides.json 單筆修正（道路 CCTV 主表由腳本重建，人工修正另存此檔於載入時合併） */
export interface CctvOverride {
  enabled?: boolean;
  name?: string;
  lat?: number;
  lng?: number;
  note?: string;
}

export type CctvOverrideMap = Record<string, CctvOverride>;
