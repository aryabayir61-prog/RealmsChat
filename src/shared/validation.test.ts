import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatMessageTimestamp,
  getInitials,
  isValidHexColor,
  isValidUploadUrl,
  parseFriendHandle,
  sanitizeChannelSlug,
  shouldGroupMessage,
  validateMessageContent,
  validateRealmName,
  validateRegistrationInput,
} from './validation';
import type { ChatMessage, UserProfile } from './types';

const mockAuthor: UserProfile = {
  id: 'u1',
  username: 'arya',
  tag: '4821',
  displayName: 'Arya',
  avatarColor: '#5865F2',
  avatarUrl: null,
  bannerUrl: null,
  bannerColor: null,
  bio: '',
  status: 'online',
  effectiveStatus: 'online',
  muted: false,
  deafened: false,
  soundPack: 'obsidian',
  createdAt: 1700000000000,
};

test('validateRegistrationInput normalizes valid usernames and rejects invalid ones', () => {
  const valid = validateRegistrationInput({
    username: '  Arya_01 ',
    displayName: 'Arya Bayir',
    password: 'secretpassword',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.username, 'arya_01');
    assert.equal(valid.displayName, 'Arya Bayir');
  }

  const badUser = validateRegistrationInput({
    username: 'a!',
    password: 'secretpassword',
  });
  assert.equal(badUser.ok, false);

  const shortPass = validateRegistrationInput({
    username: 'arya_01',
    password: '123',
  });
  assert.equal(shortPass.ok, false);
});

test('parseFriendHandle supports username, @username, and username#tag', () => {
  assert.deepEqual(parseFriendHandle('Kaan#1234'), { username: 'kaan', tag: '1234' });
  assert.deepEqual(parseFriendHandle('@arya_01'), { username: 'arya_01', tag: null });
  assert.equal(parseFriendHandle('invalid handle!!'), null);
});

test('sanitizeChannelSlug normalizes channel names into Discord-style slugs', () => {
  assert.equal(sanitizeChannelSlug('General Chat!'), 'general-chat');
  assert.equal(sanitizeChannelSlug('  tech_room 01 '), 'tech-room-01');
});

test('validateMessageContent supports text and attachment-only messages within length bounds', () => {
  assert.equal(validateMessageContent('   ').ok, false);
  assert.deepEqual(validateMessageContent('   ', true), { ok: true, content: '' });
  assert.equal(validateMessageContent('a'.repeat(2001)).ok, false);
  assert.deepEqual(validateMessageContent('  hello realms  '), { ok: true, content: 'hello realms' });

  assert.equal(validateRealmName('A').ok, false);
  assert.deepEqual(validateRealmName('  ASMobbin  '), { ok: true, name: 'ASMobbin' });
});

test('isValidHexColor and isValidUploadUrl enforce safe formats', () => {
  assert.equal(isValidHexColor('#5865F2'), true);
  assert.equal(isValidHexColor('red'), false);
  assert.equal(
    isValidUploadUrl('/api/uploads/550e8400-e29b-41d4-a716-446655440000.png'),
    true
  );
  assert.equal(
    isValidUploadUrl('https://firebasestorage.googleapis.com/v0/b/app.appspot.com/o/a.webp?alt=media'),
    true
  );
  assert.equal(isValidUploadUrl('/api/uploads/../secret.png'), false);
  assert.equal(isValidUploadUrl('https://evil.example/a.png'), false);
});

test('shouldGroupMessage groups consecutive messages within 5 minutes unless replying or system', () => {
  const baseMsg: ChatMessage = {
    id: 'm1',
    scopeType: 'dm',
    scopeId: 'd1',
    authorId: 'u1',
    author: mockAuthor,
    content: 'first',
    attachmentUrl: null,
    isSystem: false,
    replyToId: null,
    replyPreview: null,
    pinned: false,
    editedAt: null,
    createdAt: 1000000,
    reactions: [],
  };

  const quickFollowup: ChatMessage = { ...baseMsg, id: 'm2', createdAt: 1000000 + 60_000 };
  const replyFollowup: ChatMessage = { ...baseMsg, id: 'm3', replyToId: 'm0', createdAt: 1000000 + 60_000 };
  const lateFollowup: ChatMessage = { ...baseMsg, id: 'm4', createdAt: 1000000 + 6 * 60_000 };
  const systemFollowup: ChatMessage = { ...baseMsg, id: 'm5', isSystem: true, createdAt: 1000000 + 60_000 };

  assert.equal(shouldGroupMessage(baseMsg, quickFollowup), true);
  assert.equal(shouldGroupMessage(baseMsg, replyFollowup), false);
  assert.equal(shouldGroupMessage(baseMsg, lateFollowup), false);
  assert.equal(shouldGroupMessage(baseMsg, systemFollowup), false);
});

test('getInitials and formatMessageTimestamp format reliably', () => {
  assert.equal(getInitials('Realms Studio'), 'RS');
  assert.equal(getInitials('Arya'), 'AR');
  const now = new Date(2026, 11, 13, 14, 30).getTime();
  const sameDay = new Date(2026, 11, 13, 9, 15).getTime();
  assert.match(formatMessageTimestamp(sameDay, now), /^Today at /);
});
