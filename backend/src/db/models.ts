import {
  type CreationOptional,
  DataTypes,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
  type ModelStatic
} from 'sequelize';
import { sequelize } from './connection.js';
import type { MonitorType } from '../types.js';

// Table and column names match the first version of the app, so existing data keeps working.

const required = { allowNull: false } as const;

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<number>;
  declare username: string;
  declare email: string;
  declare password: string;
  declare createdAt: CreationOptional<Date>;
}
User.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    username: { type: DataTypes.STRING, ...required },
    password: { type: DataTypes.STRING },
    email: { type: DataTypes.STRING, ...required },
    createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
  },
  {
    sequelize,
    tableName: 'users',
    indexes: [
      { unique: true, fields: ['email'] },
      { unique: true, fields: ['username'] }
    ]
  }
);

export class ContactGroup extends Model<InferAttributes<ContactGroup>, InferCreationAttributes<ContactGroup>> {
  declare id: CreationOptional<number>;
  declare userId: number;
  declare groupName: string;
  /** JSON list of addresses. */
  declare emails: string;
  /** JSON list of Slack channels. */
  declare slack: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
}
ContactGroup.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    userId: { type: DataTypes.INTEGER, references: { model: User, key: 'id' } },
    groupName: { type: DataTypes.STRING, ...required },
    emails: { type: DataTypes.STRING, ...required },
    slack: { type: DataTypes.TEXT, defaultValue: '[]' },
    createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
  },
  { sequelize, tableName: 'notifications', indexes: [{ fields: ['userId'] }] }
);

export class Monitor extends Model<InferAttributes<Monitor>, InferCreationAttributes<Monitor>> {
  declare id: CreationOptional<number>;
  declare notificationId: number;
  declare userId: number;
  declare name: string;
  declare active: boolean;
  declare status: number;
  declare frequency: number;
  declare alertThreshold: number;
  declare url: string;
  declare type: MonitorType;
  declare lastChanged: CreationOptional<Date | null>;
  declare timeout: CreationOptional<number>;
  declare redirects: CreationOptional<number>;
  declare method: CreationOptional<string | null>;
  declare headers: CreationOptional<string | null>;
  declare body: CreationOptional<string | null>;
  declare httpAuthMethod: CreationOptional<string | null>;
  declare basicAuthUser: CreationOptional<string | null>;
  declare basicAuthPass: CreationOptional<string | null>;
  declare bearerToken: CreationOptional<string | null>;
  /** JSON list of accepted content types. */
  declare contentType: CreationOptional<string | null>;
  /** JSON list of accepted status codes. */
  declare statusCode: CreationOptional<string | null>;
  /** Slowest accepted response in milliseconds. */
  declare responseTime: CreationOptional<string | null>;
  declare connection: CreationOptional<string | null>;
  declare port: CreationOptional<number | null>;
  declare createdAt: CreationOptional<Date>;
}
Monitor.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    notificationId: { type: DataTypes.INTEGER, ...required },
    userId: { type: DataTypes.INTEGER, ...required },
    name: { type: DataTypes.STRING, ...required },
    active: { type: DataTypes.BOOLEAN, ...required, defaultValue: true },
    status: { type: DataTypes.SMALLINT, ...required },
    frequency: { type: DataTypes.INTEGER, ...required, defaultValue: 30 },
    alertThreshold: { type: DataTypes.INTEGER, ...required, defaultValue: 1 },
    url: { type: DataTypes.STRING },
    type: { type: DataTypes.STRING, ...required },
    lastChanged: { type: DataTypes.DATE },
    timeout: { type: DataTypes.INTEGER, ...required, defaultValue: 10 },
    redirects: { type: DataTypes.INTEGER, ...required, defaultValue: 0 },
    method: { type: DataTypes.STRING },
    headers: { type: DataTypes.TEXT },
    body: { type: DataTypes.TEXT },
    httpAuthMethod: { type: DataTypes.TEXT },
    basicAuthUser: { type: DataTypes.TEXT },
    basicAuthPass: { type: DataTypes.TEXT },
    bearerToken: { type: DataTypes.TEXT },
    contentType: { type: DataTypes.TEXT },
    statusCode: { type: DataTypes.TEXT },
    responseTime: { type: DataTypes.TEXT },
    connection: { type: DataTypes.TEXT },
    port: { type: DataTypes.INTEGER },
    createdAt: DataTypes.DATE
  },
  { sequelize, tableName: 'monitors', indexes: [{ fields: ['userId'] }] }
);

export class SslMonitor extends Model<InferAttributes<SslMonitor>, InferCreationAttributes<SslMonitor>> {
  declare id: CreationOptional<number>;
  declare notificationId: number;
  declare userId: number;
  declare name: string;
  declare status: number;
  declare active: boolean;
  declare frequency: number;
  declare alertThreshold: number;
  declare url: string;
  /** JSON, see CertificateInfo. */
  declare info: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}
SslMonitor.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    notificationId: { type: DataTypes.INTEGER, ...required },
    userId: { type: DataTypes.INTEGER, ...required },
    name: { type: DataTypes.STRING, ...required },
    status: { type: DataTypes.SMALLINT, ...required },
    active: { type: DataTypes.BOOLEAN, ...required, defaultValue: true },
    frequency: { type: DataTypes.INTEGER, ...required, defaultValue: 30 },
    alertThreshold: { type: DataTypes.INTEGER, ...required, defaultValue: 1 },
    url: { type: DataTypes.STRING },
    info: { type: DataTypes.TEXT },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE
  },
  { sequelize, tableName: 'ssl_monitors', indexes: [{ fields: ['userId'] }] }
);

export class Heartbeat extends Model<InferAttributes<Heartbeat>, InferCreationAttributes<Heartbeat>> {
  declare id: CreationOptional<number>;
  declare monitorId: number;
  declare status: number;
  declare code: number;
  declare message: string;
  declare timestamp: Date;
  declare responseTime: number;
  // HTTP checks only.
  declare reqHeaders?: string | null;
  declare resHeaders?: string | null;
  declare reqBody?: string | null;
  declare resBody?: string | null;
  // TCP, MongoDB and Redis checks only.
  declare connection?: string | null;
}

function heartbeatTable(tableName: string, details: Record<string, typeof DataTypes.TEXT | typeof DataTypes.STRING>) {
  const model = class extends Heartbeat {};
  model.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      monitorId: { type: DataTypes.INTEGER, ...required },
      status: { type: DataTypes.SMALLINT, ...required },
      code: { type: DataTypes.INTEGER, ...required, defaultValue: 0 },
      message: { type: DataTypes.STRING },
      timestamp: { type: DataTypes.DATE, ...required },
      ...details,
      responseTime: { type: DataTypes.INTEGER, ...required, defaultValue: 0 }
    },
    {
      sequelize,
      modelName: tableName,
      tableName,
      indexes: [{ fields: ['monitorId'] }, { fields: ['monitorId', 'timestamp'] }]
    }
  );
  return model as ModelStatic<Heartbeat>;
}

const connection = { connection: DataTypes.STRING };

export const heartbeats: Record<MonitorType, ModelStatic<Heartbeat>> = {
  http: heartbeatTable('http_heartbeats', {
    reqHeaders: DataTypes.TEXT,
    resHeaders: DataTypes.TEXT,
    reqBody: DataTypes.TEXT,
    resBody: DataTypes.TEXT
  }),
  tcp: heartbeatTable('tcp_heartbeats', connection),
  mongodb: heartbeatTable('mongo_heartbeats', connection),
  redis: heartbeatTable('redis_heartbeats', connection)
};

/** Failure count per monitor, kept in the database so a restart neither loses nor repeats an alert. */
export class AlertStateRow extends Model<InferAttributes<AlertStateRow>, InferCreationAttributes<AlertStateRow>> {
  declare kind: 'uptime' | 'ssl';
  declare monitorId: number;
  declare failures: number;
  declare alerted: boolean;
}
AlertStateRow.init(
  {
    kind: { type: DataTypes.STRING, primaryKey: true },
    monitorId: { type: DataTypes.INTEGER, primaryKey: true },
    failures: { type: DataTypes.INTEGER, ...required, defaultValue: 0 },
    alerted: { type: DataTypes.BOOLEAN, ...required, defaultValue: false }
  },
  { sequelize, tableName: 'alert_states' }
);

export class StatusPage extends Model<InferAttributes<StatusPage>, InferCreationAttributes<StatusPage>> {
  declare id: CreationOptional<number>;
  declare userId: number;
  declare slug: string;
  declare title: string;
  declare enabled: boolean;
  declare monitorIds: number[];
}
StatusPage.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    userId: { type: DataTypes.INTEGER, ...required },
    slug: { type: DataTypes.STRING, ...required },
    title: { type: DataTypes.STRING, ...required },
    enabled: { type: DataTypes.BOOLEAN, ...required, defaultValue: false },
    monitorIds: { type: DataTypes.JSONB, ...required, defaultValue: [] }
  },
  {
    sequelize,
    tableName: 'status_pages',
    indexes: [
      { unique: true, fields: ['userId'] },
      { unique: true, fields: ['slug'] }
    ]
  }
);
