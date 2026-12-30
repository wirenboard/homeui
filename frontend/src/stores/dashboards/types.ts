export interface SvgEditableParam {
  enable: boolean;
  channel?: string | null;
  value?: any;
  check?: boolean;
  dashboard?: string | null;
  condition?: string;
}

export type ParamAction =
  | 'read'
  | 'write'
  | 'click'
  | 'style'
  | 'visible'
  | 'long-press'
  | 'long-press-write';

export type SvgParam = Record<ParamAction, SvgEditableParam>;

export type SvgDashboardConstructor = { id: string | null } & SvgParam;

export interface TextDashboard {
  id: string;
  name: string;
  isSvg: boolean;
  widgets: string[] | string[][];
  options?: {
    isHidden?: boolean;
    columns?: number;
    showHistory?: boolean;
  };
}

interface SvgDashboard {
  svg: {
    current: string;
    original: {};
    params: Partial<SvgDashboardConstructor>[];
  };
  svg_fullwidth: boolean;
  svg_url: string;
  swipe: {
    enable: boolean;
    left: string | null;
    right: string | null;
  };
}

export type DashboardBase = TextDashboard & Partial<SvgDashboard>;

export interface WidgetCell {
  id: string;
  name: string;
  type?: string;
  readOnly?: boolean;
  extra: {
    invert?: boolean;
  };
}

export interface WidgetBase {
  id: string;
  name: string;
  compact: boolean;
  description: string;
  cells: WidgetCell[];
}

export interface DashboardsConfig {
  dashboards: DashboardBase[];
  // Absent on a fresh config and null when explicitly cleared — both mean "no default dashboard".
  defaultDashboardId?: string | null;
  widgets: WidgetBase[];
  description?: string;
  isShowWidgetsPage?: boolean;
}

// Outcome of a single-dashboard write to /api/dashboards/<id>: 'ok' (local state updated),
// 'conflict' (id taken by another dashboard, HTTP 409, state untouched), 'error' (saveError set).
export type DashboardSaveResult = 'ok' | 'conflict' | 'error';
