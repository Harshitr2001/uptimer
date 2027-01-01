import { gql, type TypedDocumentNode } from '@apollo/client';

export type MonitorType = 'http' | 'tcp' | 'mongodb' | 'redis';

/** 0 = up, 1 = down. */
export type CheckStatus = 0 | 1;

export interface RecentCheck {
  id: string;
  status: CheckStatus;
  message: string | null;
  timestamp: string;
  responseTime: number | null;
}

export interface Check extends RecentCheck {
  /** HTTP status, or 0 when the target never answered. */
  code: number | null;
}

export interface CheckDetails extends Check {
  reqHeaders: string | null;
  resHeaders: string | null;
  reqBody: string | null;
  resBody: string | null;
  connection: string | null;
}

export interface Monitor {
  id: number;
  name: string;
  active: boolean;
  status: CheckStatus;
  frequency: number;
  url: string;
  port: number | null;
  type: MonitorType;
  lastChanged: string | null;
  uptime: number | null;
  heartbeats: RecentCheck[];
}

/** Everything the edit form needs. Holds secrets, so it is never kept in the cache. */
export interface MonitorSettings {
  id: number;
  name: string;
  active: boolean;
  status: CheckStatus;
  frequency: number;
  url: string;
  type: MonitorType;
  alertThreshold: number;
  method: string | null;
  headers: string | null;
  body: string | null;
  httpAuthMethod: string | null;
  basicAuthUser: string | null;
  basicAuthPass: string | null;
  bearerToken: string | null;
  timeout: number | null;
  redirects: number | null;
  responseTime: number | null;
  statusCode: string | null;
  contentType: string | null;
  connection: string | null;
  port: number | null;
  notifications: { id: string } | null;
}

export interface MonitorInput {
  name: string;
  userId: number;
  active: boolean;
  status: CheckStatus;
  frequency: number;
  url: string;
  type: MonitorType;
  alertThreshold: number;
  notificationId: number;
  method?: string;
  headers?: string;
  body?: string;
  httpAuthMethod?: string;
  basicAuthUser?: string;
  basicAuthPass?: string;
  bearerToken?: string;
  timeout?: number;
  redirects?: number;
  responseTime?: string;
  statusCode?: string;
  contentType?: string;
  connection?: string;
  port?: number;
}

export interface StatPoint {
  time: string;
  responseTime: number | null;
  failures: number;
}

export interface MonitorStats {
  uptime: number | null;
  averageResponseTime: number | null;
  latestResponseTime: number | null;
  checks: number;
  failures: number;
  points: StatPoint[];
}

export interface Incident {
  startedAt: string;
  endedAt: string | null;
  checks: number;
  message: string | null;
}

const MONITOR_FIELDS = gql`
  fragment MonitorFields on MonitorResult {
    id
    name
    active
    status
    frequency
    url
    port
    type
    lastChanged
    uptime
    heartbeats {
      id
      status
      message
      timestamp
      responseTime
    }
  }
`;

/** `__typename` is only needed where this is written to the cache by hand. */
interface MonitorList {
  __typename?: 'MonitorResponse';
  monitors: Monitor[];
}

export const MONITORS: TypedDocumentNode<{ getUserMonitors: MonitorList | null }, { userId: string }> = gql`
  query GetUserMonitors($userId: String!) {
    getUserMonitors(userId: $userId) {
      monitors {
        ...MonitorFields
      }
    }
  }
  ${MONITOR_FIELDS}
`;

export const MONITORS_UPDATED: TypedDocumentNode<
  { monitorsUpdated: { userId: number | null; monitors: Monitor[] } | null },
  Record<string, never>
> = gql`
  subscription MonitorsUpdated {
    monitorsUpdated {
      userId
      monitors {
        ...MonitorFields
      }
    }
  }
  ${MONITOR_FIELDS}
`;

export const MONITOR: TypedDocumentNode<{ getSingleMonitor: { monitors: Monitor[] } | null }, { monitorId: string }> = gql`
  query GetSingleMonitor($monitorId: String!) {
    getSingleMonitor(monitorId: $monitorId) {
      monitors {
        ...MonitorFields
      }
    }
  }
  ${MONITOR_FIELDS}
`;

export const MONITOR_SETTINGS: TypedDocumentNode<
  { getSingleMonitor: { monitors: MonitorSettings[] } | null },
  { monitorId: string }
> = gql`
  query GetMonitorSettings($monitorId: String!) {
    getSingleMonitor(monitorId: $monitorId) {
      monitors {
        id
        name
        active
        status
        frequency
        url
        type
        alertThreshold
        method
        headers
        body
        httpAuthMethod
        basicAuthUser
        basicAuthPass
        bearerToken
        timeout
        redirects
        responseTime
        statusCode
        contentType
        connection
        port
        notifications {
          id
        }
      }
    }
  }
`;

export const CREATE_MONITOR: TypedDocumentNode<
  { createMonitor: { monitors: { id: number }[] } | null },
  { monitor: MonitorInput }
> = gql`
  mutation CreateMonitor($monitor: Monitor!) {
    createMonitor(monitor: $monitor) {
      monitors {
        id
      }
    }
  }
`;

export const UPDATE_MONITOR: TypedDocumentNode<
  { updateMonitor: { monitors: Monitor[] } | null },
  { monitorId: string; userId: string; monitor: MonitorInput }
> = gql`
  mutation UpdateMonitor($monitorId: ID!, $userId: ID!, $monitor: Monitor!) {
    updateMonitor(monitorId: $monitorId, userId: $userId, monitor: $monitor) {
      monitors {
        ...MonitorFields
      }
    }
  }
  ${MONITOR_FIELDS}
`;

export const TOGGLE_MONITOR: TypedDocumentNode<
  { toggleMonitor: { monitors: { id: number; active: boolean }[] } | null },
  { monitor: { monitorId: number; userId: number; name: string; active: boolean } }
> = gql`
  mutation ToggleMonitor($monitor: ToggleMonitor!) {
    toggleMonitor(monitor: $monitor) {
      monitors {
        id
        active
      }
    }
  }
`;

export const DELETE_MONITOR: TypedDocumentNode<
  { deleteMonitor: { id: string } | null },
  { monitorId: string; userId: string; type: string }
> = gql`
  mutation DeleteMonitor($monitorId: ID!, $userId: ID!, $type: String!) {
    deleteMonitor(monitorId: $monitorId, userId: $userId, type: $type) {
      id
    }
  }
`;

export const MONITOR_STATS: TypedDocumentNode<
  { getMonitorStats: MonitorStats; getIncidents: Incident[] },
  { monitorId: number; hours: number }
> = gql`
  query GetMonitorStats($monitorId: Int!, $hours: Int!) {
    getMonitorStats(monitorId: $monitorId, hours: $hours) {
      uptime
      averageResponseTime
      latestResponseTime
      checks
      failures
      points {
        time
        responseTime
        failures
      }
    }
    getIncidents(monitorId: $monitorId, hours: $hours) {
      startedAt
      endedAt
      checks
      message
    }
  }
`;

export const CHECKS: TypedDocumentNode<
  { getHeartbeats: { heartbeats: Check[]; total: number | null } | null },
  { type: string; monitorId: string; duration: string; limit: number; offset: number }
> = gql`
  query GetHeartbeats($type: String!, $monitorId: String!, $duration: String!, $limit: Int, $offset: Int) {
    getHeartbeats(type: $type, monitorId: $monitorId, duration: $duration, limit: $limit, offset: $offset) {
      total
      heartbeats {
        id
        status
        code
        message
        timestamp
        responseTime
      }
    }
  }
`;

/** Headers and bodies can be large, so they only load when somebody opens a check. */
export const CHECK_DETAILS: TypedDocumentNode<
  { getHeartbeats: { heartbeats: CheckDetails[] } | null },
  { type: string; monitorId: string; duration: string; limit: number; offset: number }
> = gql`
  query GetHeartbeatDetails($type: String!, $monitorId: String!, $duration: String!, $limit: Int, $offset: Int) {
    getHeartbeats(type: $type, monitorId: $monitorId, duration: $duration, limit: $limit, offset: $offset) {
      heartbeats {
        id
        status
        code
        message
        timestamp
        responseTime
        reqHeaders
        resHeaders
        reqBody
        resBody
        connection
      }
    }
  }
`;
