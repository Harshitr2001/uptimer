export const MONITOR_TYPES = ['http', 'tcp', 'mongodb', 'redis'] as const;
export type MonitorType = (typeof MONITOR_TYPES)[number];

export const UP = 0;
export const DOWN = 1;

/** What one check found. Saved as a heartbeat. */
export interface CheckResult {
  up: boolean;
  /** HTTP status, or 0 when the target never answered. */
  code: number;
  message: string;
  responseTime: number;
  connection?: 'established' | 'refused';
  reqHeaders?: string;
  resHeaders?: string;
  reqBody?: string;
  resBody?: string;
}

export interface SessionUser {
  id: number;
  username: string;
  email: string;
}

export interface SlackChannel {
  name: string;
  webhookUrl: string;
  memberIds?: string;
}
