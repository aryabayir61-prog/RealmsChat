import type { WhatsNewClip, WhatsNewRelease } from './types';

export const WHATSNEW_ADMIN_EMAIL = 'aryabayir61@gmail.com';
export const WHATSNEW_RELEASE_ID = 'latest';
export const WHATSNEW_DEFAULT_VOICE = 'Kore';

export const DEFAULT_WHATSNEW_CHAPTERS: WhatsNewClip[] = [
  {
    id: 'scene_1',
    order: 1,
    titleTr: 'Sunucu Özelleştirme, Kategoriler ve Kanallar',
    titleEn: 'Server Customization, Categories & Channels',
    summaryTr:
      'Sunucularınızı artık baştan sona düzenleyebilirsiniz. Sunucu menüsünden tek tıkla yeni kategoriler açın, mevcut kategorilerin adını değiştirin veya kanalları başka bir kategoriye taşıyın. Kanal ayarlarından kanal adını ve konusunu güncelleyebilir, son kanal kalmadıkça istediğiniz kanalı güvenle silebilirsiniz.',
    summaryEn:
      'Shape every server cleanly from top to bottom. Create new categories right from the server menu, rename existing sections, or move channels across categories when deleting a group. Edit any channel name or topic inline and clean up unused channels safely.',
    highlightsTr: [
      'Sunucu menüsü ve sağ tık ile hızlı kategori oluşturma ve düzenleme',
      'Kategoriyi silerken kanalları taşıma veya toplu temizleme seçeneği',
      'Kanal düzenleme penceresinden anlık isim, konu ve kategori değişikliği',
    ],
    highlightsEn: [
      'Create and rename categories directly from the server menu or context menu',
      'Move channels to another category or delete them together when removing a section',
      'Update channel names, topics, and categories without leaving the sidebar',
    ],
    narrationTr:
      'Artık sunucularınızı çok daha fazla özelleştirebilirsiniz. Sunucu menüsünden yeni bir kategori oluşturalım, kanalları kolayca düzenleyip taşıyalım.',
    narrationEn:
      'You can now customize your servers much further. Let us open the server menu, create a new category, and organize channels effortlessly.',
    voice: WHATSNEW_DEFAULT_VOICE,
    mimeType: 'audio/wav',
    fallbackAudioUrl: '/assets/whatsnew-audio/scene_1.wav',
    durationSec: 8.78,
  },
  {
    id: 'scene_2',
    order: 2,
    titleTr: 'Roller, İzinler ve Renkli Üye Listesi',
    titleEn: 'Roles, Permissions & Colored Member Lists',
    summaryTr:
      'Topluluğunuz büyüdükçe yetki paylaşımı da kolaylaşıyor. Sunucu Ayarları içindeki Roller sekmesinden özel renkli roller oluşturun; kanal, rol, mesaj ve üye yönetimi izinlerini ayrı ayrı seçin. Üyeler sekmesinden tek dokunuşla rol atadığınızda sohbet ve üye listesinde isimler karmaşa olmadan rol rengini alır.',
    summaryEn:
      'Delegate moderation cleanly as your community grows. Create custom colored roles inside Server Settings and toggle granular permissions for channels, roles, messages, and kicks. Assign roles from the Members tab so names pick up their role color across chat and rosters without badge clutter.',
    highlightsTr: [
      '5 ayrı yetki anahtarı: Kanallar, Roller, Sunucu, Mesajlar ve Üye Çıkarma',
      'Sohbet akışını bozmayan, yalnızca isim rengine yansıyan sade rol tasarımı',
      'Üyeler sekmesinden anlık rol atama ve topluluk moderasyonu',
    ],
    highlightsEn: [
      'Five focused permissions: Channels, Roles, Server, Messages, and Kick Members',
      'Subtle role styling applied cleanly to member display names without visual noise',
      'Instant role assignment and member management inside Server Settings',
    ],
    narrationTr:
      'Yeni rol sistemiyle renkleri ve yetkileri tek yerden yönetin. Yeni bir rol açıp izinleri seçin, ardından üyelere kolayca atayın.',
    narrationEn:
      'Manage colors and permissions in one clean view. Create a role, pick its permissions, and assign it to any member.',
    voice: WHATSNEW_DEFAULT_VOICE,
    mimeType: 'audio/wav',
    fallbackAudioUrl: '/assets/whatsnew-audio/scene_2.wav',
    durationSec: 8.51,
  },
  {
    id: 'scene_3',
    order: 3,
    titleTr: 'Arkadaşlık İstekleri ve Doğrulanmış DM Kapısı',
    titleEn: 'Friend Requests & Verified DM Gate',
    summaryTr:
      'Direkt mesajlar artık karşılıklı onay temelli çalışıyor. Arkadaşlar ekranından kullanıcı adıyla birlikte kısa bir tanışma notu gönderin; karşı taraf isteği kabul ettiği anda DM penceresindeki kilit otomatik olarak açılır. İstemeyen kişilerden gelen beklenmedik mesajlar önlenirken sohbet akışı gerçek zamanlı devam eder.',
    summaryEn:
      'Direct messages now follow mutual consent. Send a friend request by username with an optional intro note, and the DM composer unlocks automatically the moment your request is accepted—blocking unsolicited messages while keeping real-time chat seamless.',
    highlightsTr: [
      'Arkadaşlık isteğine özel not ekleme ve kabul sonrası DM’de görüntüleme',
      'Kabul edilmemiş isteklerde DM kilidi ve tek tıkla "İsteği Kabul Et" butonu',
      'Çevrimiçi, bekleyen ve engellenen listeleri için anlık Firestore senkronizasyonu',
    ],
    highlightsEn: [
      'Attach an optional greeting note to friend requests that carries into DM',
      'Clear DM lock state with one-click Accept Request right inside the chat view',
      'Real-time status sync across Online, Pending, and Blocked lists',
    ],
    narrationTr:
      'Direkt mesajlar artık çok daha güvenli. Kullanıcı adıyla not ekleyerek arkadaşlık isteği gönderin, istek kabul edildiği anda sohbet açılsın.',
    narrationEn:
      'Direct messages are now safer by default. Send a friend request with a note, and chatting unlocks as soon as they accept.',
    voice: WHATSNEW_DEFAULT_VOICE,
    mimeType: 'audio/wav',
    fallbackAudioUrl: '/assets/whatsnew-audio/scene_3.wav',
    durationSec: 8.12,
  },
  {
    id: 'scene_4',
    order: 4,
    titleTr: 'Grup DM, Hareketli Emojiler ve Hızlı Geçiş (Ctrl+K)',
    titleEn: 'Group DMs, Animated Emojis & Quick Switcher',
    summaryTr:
      'Arkadaşlarınızı tek bir grup DM odasında toplayın, gruba özel isim verin ve yüksek tempolu sohbetlerde hareketli Noto emojiler, mesaj yanıtlama, sabitleme ve sürükle-bırak fotoğraf paylaşımıyla iletişimi hızlandırın. Klavyeden Ctrl+K kısayoluna basarak tüm DM ve sunucu kanalları arasında anında geçiş yapabilirsiniz.',
    summaryEn:
      'Pull friends into named Group DMs with animated Noto emojis, inline replies, pinned messages, and drag-and-drop photo sharing. Press Ctrl+K from anywhere in Realms to jump straight to any DM, group chat, or server channel.',
    highlightsTr: [
      'Çoklu katılımcılı Grup DM oluşturma ve grup adını anlık güncelleme',
      'Hareketli Noto emojiler, tepkiler, mesaj sabitleme ve fotoğraf önizleme',
      'Ctrl+K / Cmd+K Hızlı Geçiş penceresiyle saniyeler içinde oda değiştirme',
    ],
    highlightsEn: [
      'Create multi-friend Group DMs and rename conversations on the fly',
      'Animated Noto emojis, reactions, pinned messages, and inline photo lightboxes',
      'Instant Quick Switcher modal via Ctrl+K or Cmd+K across every space',
    ],
    narrationTr:
      'Grup sohbetlerinde hareketli emojiler, yanıtlar ve fotoğraf paylaşımıyla tempo hiç düşmüyor. Kontrol K ile tüm odalara anında geçin.',
    narrationEn:
      'Keep group chats lively with animated emojis, replies, and instant photos, or press Control K to switch spaces in a flash.',
    voice: WHATSNEW_DEFAULT_VOICE,
    mimeType: 'audio/wav',
    fallbackAudioUrl: '/assets/whatsnew-audio/scene_4.wav',
    durationSec: 8.43,
  },
  {
    id: 'scene_5',
    order: 5,
    titleTr: 'Kişisel Profil Kartı, Banner ve Özel Ses Paketleri',
    titleEn: 'Custom Profile Cards, Banners & Sound Packs',
    summaryTr:
      'Kendinizi yansıtan avatar ve profil bannerı yükleyin, hakkımda alanını düzenleyin ve durumunuzu Çevrimiçi, Boşta, Rahatsız Etme veya Görünmez olarak değiştirin. Kullanıcı ayarlarından Obsidian, Aether, Tactile veya Sessiz ses paketlerini seçerek her bildirim tonunu zevkinize göre uyarlayabilirsiniz.',
    summaryEn:
      'Upload custom avatars and profile banners, craft an About Me bio, and switch between Online, Idle, Do Not Disturb, or Invisible right from the bottom dock. Choose between Obsidian, Aether, Tactile, or Silent sound packs to tailor every Realms audio cue.',
    highlightsTr: [
      'Profil ve sunucu bannerı yükleme, renk seçimi ve anlık kart önizleme',
      '4 farklı Web Audio bildirim paketi: Obsidian, Aether, Tactile ve Sessiz',
      'Alt dock üzerinden tek tıkla durum, susturma ve sağırlaştırma kontrolü',
    ],
    highlightsEn: [
      'Custom avatar and banner uploads with instant Profile Card previews',
      'Four crafted Web Audio sound packs: Obsidian, Aether, Tactile, and Silent',
      'One-click presence status, mute, and deafen controls on the dock',
    ],
    narrationTr:
      'Profil kartınızı banner ve hakkımda yazınızla kişiselleştirin, özel ses paketlerini seçin. Sohbet sarmıyorsa, Realms.',
    narrationEn:
      'Personalize your profile card with banners and sound packs. When chat feels quiet, Realms.',
    voice: WHATSNEW_DEFAULT_VOICE,
    mimeType: 'audio/wav',
    fallbackAudioUrl: '/assets/whatsnew-audio/scene_5.wav',
    durationSec: 8.37,
  },
];

export const DEFAULT_WHATSNEW_RELEASE: WhatsNewRelease = {
  id: WHATSNEW_RELEASE_ID,
  titleTr: "Realms'teki Tüm Yenilikler",
  titleEn: "What's New in Realms",
  subtitleTr:
    'Sunucu kategorilerinden rol izinlerine, arkadaşlık onaylı DM kapısından canlı sesli vitrine kadar son güncellemelerin tamamını gerçek Realms bileşenleriyle keşfedin.',
  subtitleEn:
    'Explore every recent upgrade—from server categories and role permissions to verified DM gates and interactive sound packs—rendered with live Realms components.',
  publishedLabelTr: 'Güncelleme Notları · 16 Aralık 2026',
  publishedLabelEn: 'Release Notes · December 16, 2026',
  voice: WHATSNEW_DEFAULT_VOICE,
  chapters: DEFAULT_WHATSNEW_CHAPTERS,
  updatedAt: Date.now(),
};
