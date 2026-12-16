import type { LocaleCode } from '../shared/types';

const ERROR_MESSAGES: Record<string, { tr: string; en: string }> = {
  DM_REQUIRES_FRIEND: {
    tr: 'DM göndermek için önce arkadaş olmalısınız.',
    en: 'You must be friends before sending direct messages.',
  },
  DM_REQUIRES_FRIEND_PENDING: {
    tr: 'Arkadaşlık isteğiniz kabul edildikten sonra yazışmaya başlayabilirsiniz.',
    en: 'You can start chatting once the friend request is accepted.',
  },
  DM_BLOCKED: {
    tr: 'Engellenmiş bir kullanıcıyla DM başlatılamaz.',
    en: 'Cannot message a blocked user.',
  },
  USER_NOT_FOUND: {
    tr: 'Bu kullanıcı adına sahip bir Realms kullanıcısı bulunamadı.',
    en: 'No Realms user found with that username.',
  },
  TAG_MISMATCH: {
    tr: 'Kullanıcı adı etiketi (#0000) eşleşmedi.',
    en: 'Username tag did not match.',
  },
  SELF_FRIEND: {
    tr: 'Kendini arkadaş olarak ekleyemezsin.',
    en: 'You cannot add yourself as a friend.',
  },
  ALREADY_FRIENDS: {
    tr: 'Bu kullanıcıyla zaten arkadaşsınız.',
    en: 'You are already friends with this user.',
  },
  REQUEST_ALREADY_SENT: {
    tr: 'Bu kullanıcıya zaten arkadaşlık isteği gönderdin.',
    en: 'Friend request already sent.',
  },
  USER_BLOCKED: {
    tr: 'Engellenmiş kullanıcıya arkadaşlık isteği gönderilemez.',
    en: 'Cannot send request to a blocked user.',
  },
  INVALID_HANDLE: {
    tr: 'Geçerli bir kullanıcı adı gir (ör. kullaniciadi veya @kullaniciadi).',
    en: 'Enter a valid username (e.g. alexsmith or @alexsmith).',
  },
  INVALID_CHANNEL_NAME: {
    tr: 'Kanal adı en az bir harf veya rakam içermelidir.',
    en: 'Channel name must contain letters or numbers.',
  },
  INVALID_CATEGORY_NAME: {
    tr: 'Kategori adı 1-40 karakter arasında olmalıdır.',
    en: 'Category name must be between 1 and 40 characters.',
  },
  LAST_CHANNEL_CANNOT_DELETE: {
    tr: 'Sunucudaki son kanal silinemez. En az bir kanal kalmalıdır.',
    en: 'Cannot delete the last channel in a server.',
  },
  CATEGORY_NO_TARGET: {
    tr: 'Kanalları taşımak için başka bir kategori seçin.',
    en: 'Choose another category to move channels into.',
  },
  INVALID_ROLE_NAME: {
    tr: 'Rol adı 1-32 karakter arasında olmalıdır.',
    en: 'Role name must be between 1 and 32 characters.',
  },
  CANNOT_KICK_OWNER: {
    tr: 'Sunucu sahibi sunucudan çıkarılamaz.',
    en: 'The server owner cannot be kicked.',
  },
};

export function formatAppError(err: unknown, locale: LocaleCode): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (!raw) {
    return locale === 'tr' ? 'Bir hata oluştu. Lütfen tekrar dene.' : 'Something went wrong. Please try again.';
  }

  if (ERROR_MESSAGES[raw]) {
    return ERROR_MESSAGES[raw][locale];
  }

  let extracted = raw;
  if (raw.startsWith('{') && raw.includes('"error"')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (typeof parsed.error === 'string' && parsed.error) {
        extracted = parsed.error;
      }
    } catch {
      // Keep original string if JSON parse fails
    }
  }

  const lower = extracted.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return locale === 'tr'
      ? 'Bu işlem için yetki yok veya arkadaşlık isteği henüz kabul edilmedi.'
      : 'Permission denied or friend request has not been accepted yet.';
  }
  if (lower.includes('client is offline') || lower.includes('unavailable') || lower.includes('network')) {
    return locale === 'tr'
      ? 'Bağlantı hatası. İnternet bağlantını kontrol edip tekrar dene.'
      : 'Connection error. Please check your internet and try again.';
  }

  return extracted;
}
