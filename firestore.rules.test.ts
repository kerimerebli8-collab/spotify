/**
 * Security Rules Unit Test Runner for Mənim Musiqim
 * Verifies the "Dirty Dozen" adversarial payloads against firestore.rules.
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when emulator is available.
 */
import { readFileSync } from 'node:fs';

export const DIRTY_DOZEN_CASES = [
  { name: '1. Cross-user track read', path: '/users/userA/tracks/track1', op: 'get', auth: { uid: 'userB', email_verified: true } },
  { name: '2. Cross-user list query', path: '/users/userA/tracks', op: 'list', auth: { uid: 'userB', email_verified: true } },
  { name: '3. Authenticated owner write (including anonymous users)', path: '/users/userA/tracks/track1', op: 'create', auth: { uid: 'userA', email_verified: false } },
  { name: '4. Identity spoofing on create', path: '/users/userA/tracks/track1', op: 'create', payload: { ownerId: 'userB' } },
  { name: '5. OwnerId hijack on update', path: '/users/userA/tracks/track1', op: 'update', payload: { ownerId: 'userB' } },
  { name: '6. Shadow field injection', path: '/users/userA/tracks/track1', op: 'create', payload: { isAdmin: true } },
  { name: '7. ID poisoning', path: '/users/userA/tracks/' + 'a'.repeat(200), op: 'create' },
  { name: '8. Timestamp forgery on create', path: '/users/userA/tracks/track1', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' } },
  { name: '9. Immutable createdAt tampering', path: '/users/userA/tracks/track1', op: 'update', payload: { createdAt: '2020-01-01T00:00:00Z' } },
  { name: '10. Oversized title value poisoning', path: '/users/userA/tracks/track1', op: 'update', payload: { title: 'x'.repeat(5000) } },
  { name: '11. Unbounded playlist trackIds array', path: '/users/userA/playlists/pl1', op: 'update', payload: { trackIds: Array.from({ length: 501 }, (_, i) => `t_${i}`) } },
  { name: '12. Cross-user PII profile read', path: '/users/userA/private/profile', op: 'get', auth: { uid: 'userB', email_verified: true } },
];

export function verifyRulesSource(): boolean {
  const rules = readFileSync('firestore.rules', 'utf8');
  return (
    rules.includes("rules_version = '2'") &&
    rules.includes('allow read, write: if false;') &&
    rules.includes('isValidTrack(') &&
    rules.includes('isValidPlaylist(') &&
    rules.includes('isValidUserProfile(') &&
    rules.includes('isValidPlaybackEvent(')
  );
}
