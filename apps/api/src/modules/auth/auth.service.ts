import bcrypt from 'bcrypt';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import { Problem } from '../../shared/errors.js';
import { createUser, findAccount, findByEmail } from './user.repository.js';

const lifetime = 1800;
export function signingKey() {
  const key = Buffer.from(process.env.JWT_SECRET || '');
  if (key.length < 32) throw Error('Set JWT_SECRET to at least 32 random bytes');
  return key;
}
const issuer = () => process.env.JWT_ISSUER || 'eventverse-api';
const audience = () => process.env.JWT_AUDIENCE || 'eventverse-web';

export async function registerUser(email: string, password: string) {
  return createUser(email, await bcrypt.hash(password, 12));
}

export async function loginUser(email: string, password: string) {
  const account = await findByEmail(email);
  if (!account || !(await bcrypt.compare(password, account.passwordHash)))
    throw new Problem(401, 'INVALID_CREDENTIALS', 'Check your email and password.');
  const { id, role } = account;
  const accessToken = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setIssuedAt()
    .setIssuer(issuer())
    .setAudience(audience())
    .setExpirationTime('30m')
    .sign(signingKey());
  return { user: { id, email, role }, accessToken, tokenType: 'Bearer', expiresIn: lifetime };
}
export async function authenticate(header?: string) {
  const token = header?.match(/^Bearer (\S+)$/i)?.[1];
  const invalid = new Problem(401, 'UNAUTHENTICATED', 'Please sign in again.');
  if (!token) throw invalid;
  const verified = await jwtVerify(token, signingKey(), {
    issuer: issuer(),
    audience: audience(),
    algorithms: ['HS256'],
    requiredClaims: ['sub', 'exp'],
  }).catch(() => null);
  const id = z.uuid().safeParse(verified?.payload.sub);
  if (!id.success) throw invalid;
  const user = await findAccount(id.data);
  if (!user) throw invalid;
  return user;
}
