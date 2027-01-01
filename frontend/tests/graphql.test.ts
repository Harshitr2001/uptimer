import { Kind, validate, type DocumentNode } from 'graphql';
import { expect, test } from 'vitest';
import * as auth from '@/graphql/auth';
import * as contacts from '@/graphql/contacts';
import * as monitors from '@/graphql/monitors';
import * as ssl from '@/graphql/ssl';
import * as statusPage from '@/graphql/statusPage';
import { schema } from './support/mockApi';

const operations = Object.entries({ ...auth, ...contacts, ...monitors, ...ssl, ...statusPage }) as [string, DocumentNode][];

test.each(operations)('%s fits the schema of the API', (_, document) => {
  expect(document.definitions.some((definition) => definition.kind === Kind.OPERATION_DEFINITION)).toBe(true);
  expect(validate(schema, document)).toEqual([]);
});
