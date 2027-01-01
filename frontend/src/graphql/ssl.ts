import { gql, type TypedDocumentNode } from '@apollo/client';

export interface SslMonitor {
  id: number;
  name: string;
  active: boolean | null;
  status: number | null;
  frequency: number;
  url: string;
  /** JSON string, see parseCertificate in features/ssl/certificate.ts. */
  info: string | null;
  reason: string | null;
  alertThreshold: number;
  notifications: { id: string } | null;
}

export interface SslMonitorInput {
  name: string;
  userId: number;
  active: boolean;
  status: number;
  frequency: number;
  url: string;
  alertThreshold: number;
  notificationId: number;
}

const SSL_FIELDS = gql`
  fragment SslFields on SSLMonitorResult {
    id
    name
    active
    status
    frequency
    url
    info
    reason
    alertThreshold
    notifications {
      id
    }
  }
`;

export const SSL_MONITORS: TypedDocumentNode<
  { getUserSSLMonitors: { sslMonitors: SslMonitor[] | null } | null },
  { userId: string }
> = gql`
  query GetUserSSLMonitors($userId: String!) {
    getUserSSLMonitors(userId: $userId) {
      sslMonitors {
        ...SslFields
      }
    }
  }
  ${SSL_FIELDS}
`;

export const SSL_MONITOR: TypedDocumentNode<
  { getSingleSSLMonitor: { sslMonitors: SslMonitor[] | null } | null },
  { monitorId: string }
> = gql`
  query GetSingleSSLMonitor($monitorId: String!) {
    getSingleSSLMonitor(monitorId: $monitorId) {
      sslMonitors {
        ...SslFields
      }
    }
  }
  ${SSL_FIELDS}
`;

export const CREATE_SSL_MONITOR: TypedDocumentNode<
  { createSSLMonitor: { sslMonitors: { id: number }[] | null } | null },
  { monitor: SslMonitorInput }
> = gql`
  mutation CreateSSLMonitor($monitor: SSLMonitor!) {
    createSSLMonitor(monitor: $monitor) {
      sslMonitors {
        id
      }
    }
  }
`;

export const UPDATE_SSL_MONITOR: TypedDocumentNode<
  { updateSSLMonitor: { sslMonitors: SslMonitor[] | null } | null },
  { monitorId: number; userId: number; monitor: SslMonitorInput }
> = gql`
  mutation UpdateSSLMonitor($monitorId: Int!, $userId: Int!, $monitor: SSLMonitor!) {
    updateSSLMonitor(monitorId: $monitorId, userId: $userId, monitor: $monitor) {
      sslMonitors {
        ...SslFields
      }
    }
  }
  ${SSL_FIELDS}
`;

export const TOGGLE_SSL_MONITOR: TypedDocumentNode<
  { toggleSSLMonitor: { sslMonitors: { id: number; active: boolean | null }[] | null } | null },
  { monitor: { monitorId: number; userId: number; name: string; active: boolean } }
> = gql`
  mutation ToggleSSLMonitor($monitor: ToggleSSLMonitor!) {
    toggleSSLMonitor(monitor: $monitor) {
      sslMonitors {
        id
        active
      }
    }
  }
`;

export const DELETE_SSL_MONITOR: TypedDocumentNode<
  { deleteSSLMonitor: { id: number } | null },
  { monitorId: number; userId: number }
> = gql`
  mutation DeleteSSLMonitor($monitorId: Int!, $userId: Int!) {
    deleteSSLMonitor(monitorId: $monitorId, userId: $userId) {
      id
    }
  }
`;
