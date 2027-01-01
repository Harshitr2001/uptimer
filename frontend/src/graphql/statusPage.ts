import { gql, type TypedDocumentNode } from '@apollo/client';
import type { CheckStatus, MonitorType } from './monitors';

export interface StatusPage {
  slug: string;
  title: string;
  enabled: boolean;
  monitorIds: number[];
}

export interface PublicMonitor {
  name: string;
  type: MonitorType;
  active: boolean;
  status: CheckStatus;
  uptime: number | null;
  days: { date: string; uptime: number | null }[];
}

export interface PublicStatusPage {
  title: string;
  updatedAt: string;
  monitors: PublicMonitor[];
}

const STATUS_PAGE_FIELDS = gql`
  fragment StatusPageFields on StatusPage {
    slug
    title
    enabled
    monitorIds
  }
`;

export const STATUS_PAGE: TypedDocumentNode<{ getStatusPage: StatusPage | null }, Record<string, never>> = gql`
  query GetStatusPage {
    getStatusPage {
      ...StatusPageFields
    }
  }
  ${STATUS_PAGE_FIELDS}
`;

export const SAVE_STATUS_PAGE: TypedDocumentNode<{ saveStatusPage: StatusPage }, { page: StatusPage }> = gql`
  mutation SaveStatusPage($page: StatusPageInput!) {
    saveStatusPage(page: $page) {
      ...StatusPageFields
    }
  }
  ${STATUS_PAGE_FIELDS}
`;

export const PUBLIC_STATUS_PAGE: TypedDocumentNode<
  { getPublicStatusPage: PublicStatusPage | null },
  { slug: string }
> = gql`
  query GetPublicStatusPage($slug: String!) {
    getPublicStatusPage(slug: $slug) {
      title
      updatedAt
      monitors {
        name
        type
        active
        status
        uptime
        days {
          date
          uptime
        }
      }
    }
  }
`;
