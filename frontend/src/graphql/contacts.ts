import { gql, type TypedDocumentNode } from '@apollo/client';

export interface ContactGroup {
  id: string;
  groupName: string;
  /** JSON array of addresses. */
  emails: string;
  /** JSON array of SlackChannel. */
  slack: string | null;
}

export interface SlackChannel {
  name: string;
  webhookUrl: string;
  /** Slack member IDs, separated by commas. */
  memberIds?: string;
}

export interface ContactGroupInput {
  userId: number;
  groupName: string;
  emails: string;
  slack: string;
}

const CONTACT_FIELDS = gql`
  fragment ContactFields on NotificationResult {
    id
    groupName
    emails
    slack
  }
`;

export const CONTACT_GROUPS: TypedDocumentNode<
  { getUserNotificationGroups: { notifications: ContactGroup[] | null } },
  { userId: string }
> = gql`
  query GetUserNotificationGroups($userId: String!) {
    getUserNotificationGroups(userId: $userId) {
      notifications {
        ...ContactFields
      }
    }
  }
  ${CONTACT_FIELDS}
`;

export const CREATE_CONTACT_GROUP: TypedDocumentNode<
  { createNotificationGroup: { notifications: ContactGroup[] | null } },
  { group: ContactGroupInput }
> = gql`
  mutation CreateNotificationGroup($group: Notification!) {
    createNotificationGroup(group: $group) {
      notifications {
        ...ContactFields
      }
    }
  }
  ${CONTACT_FIELDS}
`;

export const UPDATE_CONTACT_GROUP: TypedDocumentNode<
  { updateNotificationGroup: { notifications: ContactGroup[] | null } },
  { notificationId: string; group: ContactGroupInput }
> = gql`
  mutation UpdateNotificationGroup($notificationId: ID!, $group: Notification!) {
    updateNotificationGroup(notificationId: $notificationId, group: $group) {
      notifications {
        ...ContactFields
      }
    }
  }
  ${CONTACT_FIELDS}
`;

export const DELETE_CONTACT_GROUP: TypedDocumentNode<
  { deleteNotificationGroup: { id: string } },
  { notificationId: string }
> = gql`
  mutation DeleteNotificationGroup($notificationId: ID!) {
    deleteNotificationGroup(notificationId: $notificationId) {
      id
    }
  }
`;

export const SEND_TEST_ALERT: TypedDocumentNode<
  { sendTestNotification: { sent: number; failed: number } },
  { notificationId: number }
> = gql`
  mutation SendTestNotification($notificationId: Int!) {
    sendTestNotification(notificationId: $notificationId) {
      sent
      failed
    }
  }
`;
