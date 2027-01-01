import { gql, type TypedDocumentNode } from '@apollo/client';

export interface User {
  id: number;
  username: string;
  email: string;
}

const USER_FIELDS = gql`
  fragment UserFields on User {
    id
    username
    email
  }
`;

/** `__typename` is only needed where this is written to the cache by hand. */
interface CurrentUser {
  __typename?: 'CurrentUserResponse';
  user: User | null;
}

export const CURRENT_USER: TypedDocumentNode<{ checkCurrentUser: CurrentUser | null }, Record<string, never>> = gql`
  query CheckCurrentUser {
    checkCurrentUser {
      user {
        ...UserFields
      }
    }
  }
  ${USER_FIELDS}
`;

export const LOGIN: TypedDocumentNode<{ loginUser: { user: User } }, { username: string; password: string }> = gql`
  mutation LoginUser($username: String!, $password: String!) {
    loginUser(username: $username, password: $password) {
      user {
        ...UserFields
      }
    }
  }
  ${USER_FIELDS}
`;

export const REGISTER: TypedDocumentNode<
  { registerUser: { user: User } },
  { user: { username: string; email: string; password: string } }
> = gql`
  mutation RegisterUser($user: Auth!) {
    registerUser(user: $user) {
      user {
        ...UserFields
      }
    }
  }
  ${USER_FIELDS}
`;

export const LOGOUT: TypedDocumentNode<{ logout: { message: string | null } | null }, Record<string, never>> = gql`
  mutation Logout {
    logout {
      message
    }
  }
`;

export const SUBSCRIPTION_TOKEN: TypedDocumentNode<{ subscriptionToken: string }, Record<string, never>> = gql`
  query SubscriptionToken {
    subscriptionToken
  }
`;
