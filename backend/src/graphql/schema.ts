/**
 * `userId` arguments come from the first version of the API. They are still accepted so an older
 * site keeps working, but the server always uses the logged-in user.
 */
export const typeDefs = `#graphql
  type User {
    id: Int
    username: String
    email: String
    createdAt: String
  }

  input Auth {
    username: String
    email: String
    password: String
  }

  type AuthResponse {
    user: User!
    notifications: [NotificationResult!]!
  }

  type AuthLogoutResponse {
    message: String
  }

  type CurrentUserResponse {
    user: User
    notifications: [NotificationResult]
  }

  input Notification {
    userId: Int!
    groupName: String!
    "JSON list of addresses."
    emails: String!
    "JSON list of { name, webhookUrl, memberIds }."
    slack: String
  }

  type NotificationResult {
    id: ID!
    userId: Int!
    groupName: String!
    emails: String!
    slack: String
  }

  type NotificationResponse {
    id: ID
    userId: Int
    groupName: String
    emails: String
    notifications: [NotificationResult!]
  }

  type DeleteNotificationResponse {
    id: ID!
  }

  type TestNotificationResult {
    sent: Int!
    failed: Int!
  }

  input Monitor {
    id: Int
    name: String!
    userId: Int!
    active: Boolean
    status: Int!
    frequency: Int!
    url: String!
    method: String
    type: String!
    alertThreshold: Int!
    body: String
    headers: String
    httpAuthMethod: String
    basicAuthUser: String
    basicAuthPass: String
    bearerToken: String
    timeout: Int
    redirects: Int
    responseTime: String
    statusCode: String
    contentType: String
    connection: String
    port: Int
    notificationId: Int!
  }

  type HeartBeat {
    id: ID
    monitorId: Int
    "0 is up, 1 is down."
    status: Int
    "HTTP status, or 0 when the target never answered."
    code: Int
    message: String
    timestamp: String
    reqHeaders: String
    resHeaders: String
    reqBody: String
    resBody: String
    responseTime: Int
    connection: String
  }

  type HeartBeatResponse {
    id: ID
    monitorId: Int
    status: Int
    code: Int
    message: String
    timestamp: String
    reqHeaders: String
    resHeaders: String
    reqBody: String
    resBody: String
    responseTime: Int
    connection: String
  }

  type HeartBeatResult {
    heartbeats: [HeartBeat!]!
    total: Int
  }

  type MonitorResult {
    id: Int
    name: String!
    userId: Int!
    active: Boolean!
    "0 is up, 1 is down."
    status: Int!
    frequency: Int!
    url: String!
    method: String
    type: String!
    alertThreshold: Int!
    body: String
    headers: String
    httpAuthMethod: String
    basicAuthUser: String
    basicAuthPass: String
    bearerToken: String
    timeout: Int
    redirects: Int
    responseTime: Int
    statusCode: String
    contentType: String
    connection: String
    lastChanged: String
    port: Int
    "Percent over the last 24 hours. Null before the first check."
    uptime: Int
    "The latest checks, newest first."
    heartbeats: [HeartBeatResponse!]!
    notifications: NotificationResponse
  }

  input ToggleMonitor {
    monitorId: Int!
    userId: Int!
    name: String!
    active: Boolean!
  }

  type MonitorResponse {
    userId: Int
    monitors: [MonitorResult!]!
  }

  type DeleteMonitorResponse {
    id: ID!
  }

  type AutoRefresh {
    refresh: Boolean
  }

  type MonitorStats {
    uptime: Float
    averageResponseTime: Int
    latestResponseTime: Int
    checks: Int!
    failures: Int!
    "Oldest first, at most 60."
    points: [StatPoint!]!
  }

  type StatPoint {
    time: String!
    responseTime: Int
    failures: Int!
  }

  type Incident {
    startedAt: String!
    endedAt: String
    checks: Int!
    message: String
  }

  input SSLMonitor {
    id: Int
    name: String!
    userId: Int!
    active: Boolean
    status: Int
    frequency: Int!
    url: String!
    info: String
    alertThreshold: Int!
    notificationId: Int!
  }

  type SSLMonitorResult {
    id: Int
    name: String!
    userId: Int!
    active: Boolean
    status: Int
    frequency: Int!
    url: String!
    info: String
    reason: String
    alertThreshold: Int!
    notificationId: Int!
    notifications: NotificationResult
  }

  input ToggleSSLMonitor {
    monitorId: Int!
    userId: Int!
    name: String!
    active: Boolean!
  }

  type SSLMonitorResponse {
    userId: Int
    sslMonitors: [SSLMonitorResult!]
  }

  type DeleteSSLMonitorResponse {
    id: Int!
  }

  type StatusPage {
    slug: String!
    title: String!
    enabled: Boolean!
    monitorIds: [Int!]!
  }

  input StatusPageInput {
    slug: String!
    title: String!
    enabled: Boolean!
    monitorIds: [Int!]!
  }

  type PublicStatusPage {
    title: String!
    updatedAt: String!
    monitors: [PublicMonitor!]!
  }

  type PublicMonitor {
    name: String!
    type: String!
    active: Boolean!
    status: Int!
    uptime: Float
    days: [PublicDay!]!
  }

  type PublicDay {
    date: String!
    uptime: Float
  }

  type Query {
    checkCurrentUser: CurrentUserResponse
    subscriptionToken: String!
    getUserNotificationGroups(userId: String!): NotificationResponse!
    getSingleMonitor(monitorId: String!): MonitorResponse
    getUserMonitors(userId: String!): MonitorResponse
    autoRefresh(userId: String!, refresh: Boolean!): AutoRefresh
      @deprecated(reason: "Subscribe to monitorsUpdated instead.")
    getHeartbeats(type: String!, monitorId: String!, duration: String!, limit: Int, offset: Int): HeartBeatResult
    getMonitorStats(monitorId: Int!, hours: Int!): MonitorStats!
    getIncidents(monitorId: Int!, hours: Int!): [Incident!]!
    getSingleSSLMonitor(monitorId: String!): SSLMonitorResponse
    getUserSSLMonitors(userId: String!): SSLMonitorResponse
    getStatusPage: StatusPage
    getPublicStatusPage(slug: String!): PublicStatusPage
  }

  type Mutation {
    loginUser(username: String!, password: String!): AuthResponse!
    registerUser(user: Auth!): AuthResponse!
    logout: AuthLogoutResponse
    createNotificationGroup(group: Notification!): NotificationResponse!
    updateNotificationGroup(notificationId: ID!, group: Notification!): NotificationResponse!
    deleteNotificationGroup(notificationId: ID!): DeleteNotificationResponse!
    sendTestNotification(notificationId: Int!): TestNotificationResult!
    createMonitor(monitor: Monitor!): MonitorResponse
    toggleMonitor(monitor: ToggleMonitor!): MonitorResponse
    updateMonitor(monitorId: ID!, userId: ID!, monitor: Monitor!): MonitorResponse
    deleteMonitor(monitorId: ID!, userId: ID!, type: String!): DeleteMonitorResponse
    createSSLMonitor(monitor: SSLMonitor!): SSLMonitorResponse
    toggleSSLMonitor(monitor: ToggleSSLMonitor!): SSLMonitorResponse
    updateSSLMonitor(monitorId: Int!, userId: Int!, monitor: SSLMonitor!): SSLMonitorResponse
    deleteSSLMonitor(monitorId: Int!, userId: Int!): DeleteSSLMonitorResponse
    saveStatusPage(page: StatusPageInput!): StatusPage!
  }

  type Subscription {
    monitorsUpdated: MonitorResponse
  }
`;
