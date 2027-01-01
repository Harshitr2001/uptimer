import { Op, UniqueConstraintError } from 'sequelize';
import type { z } from 'zod';
import { hashPassword, passwordMatches } from '../auth/password.js';
import { sequelize } from '../db/connection.js';
import { ContactGroup, User } from '../db/models.js';
import { badInput } from '../errors.js';
import type { registration } from '../validation.js';

/** Usernames are saved with a capital first letter, so look-ups need the same. */
const savedUsername = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

const taken = () => badInput('That username or email is already taken.');

export async function registerUser(input: z.output<typeof registration>): Promise<User> {
  const { email } = input;
  const username = savedUsername(input.username);
  if (await User.findOne({ where: { [Op.or]: [{ username }, { email }] } })) {
    throw taken();
  }
  const password = await hashPassword(input.password);
  try {
    return await sequelize.transaction(async (transaction) => {
      const user = await User.create({ username, email, password }, { transaction });
      await ContactGroup.create(
        { userId: user.id, groupName: 'Default Contact Group', emails: JSON.stringify([email]) },
        { transaction }
      );
      return user;
    });
  } catch (error) {
    // Two sign-ups at the same moment.
    throw error instanceof UniqueConstraintError ? taken() : error;
  }
}

export async function findUserForLogin(name: string, password: string): Promise<User> {
  const where = name.includes('@') ? { email: name.toLowerCase() } : { username: savedUsername(name) };
  const user = await User.findOne({ where });
  if (!(await passwordMatches(password, user?.password)) || !user) {
    throw badInput('Invalid credentials');
  }
  return user;
}
