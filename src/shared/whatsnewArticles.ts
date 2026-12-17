import type { LocaleCode } from './types';

export type WhatsNewArticleId =
  | 'server-architecture'
  | 'roles-and-permissions'
  | 'verified-dm-gate'
  | 'group-chats-and-shortcuts'
  | 'profiles-and-soundpacks'
  | 'realms-manifesto';

export type WhatsNewCategoryKey =
  | 'server'
  | 'roles'
  | 'messaging'
  | 'customization'
  | 'manifesto';

export interface ArticleSection {
  id: string;
  headingTr: string;
  headingEn: string;
  paragraphsTr: string[];
  paragraphsEn: string[];
  pullQuoteTr?: string;
  pullQuoteEn?: string;
  embedDemoAfter?: boolean;
  demoCaptionTr?: string;
  demoCaptionEn?: string;
}

export interface WhatsNewArticle {
  id: WhatsNewArticleId;
  order: number;
  categoryKey: WhatsNewCategoryKey;
  categoryTr: string;
  categoryEn: string;
  dateTr: string;
  dateEn: string;
  readTimeMin: number;
  authorTr: string;
  authorEn: string;
  authorRoleTr: string;
  authorRoleEn: string;
  titleTr: string;
  titleEn: string;
  shortTitleTr: string;
  shortTitleEn: string;
  deckTr: string;
  deckEn: string;
  cardSurface: string;
  cardInk: string;
  accentColor: string;
  sections: ArticleSection[];
}

export const WHATSNEW_ARTICLES: WhatsNewArticle[] = [
  {
    id: 'server-architecture',
    order: 1,
    categoryKey: 'server',
    categoryTr: 'Sunucu Mimarisi',
    categoryEn: 'Server Architecture',
    dateTr: '17 Aralık 2026',
    dateEn: 'December 17, 2026',
    readTimeMin: 6,
    authorTr: 'Realms Ürün Ekibi',
    authorEn: 'Realms Product Team',
    authorRoleTr: 'Çekirdek Deneyim & Topluluk',
    authorRoleEn: 'Core Experience & Community',
    titleTr: 'Sunucuları Baştan Sona Özgürce Düzenleyin: Yeni Kategori ve Kanal Sistemi',
    titleEn: 'Shape Every Server Without Friction: Introducing Full Category & Channel Control',
    shortTitleTr: 'Yeni Kategori ve Kanal Mimarisi',
    shortTitleEn: 'Full Category & Channel Control',
    deckTr:
      'Küçük bir arkadaş grubundan yüzlerce üyeli bir oyun topluluğuna büyürken kanalları taşımak, yeniden adlandırmak ve kategorileri güvenle temizlemek artık tek akışta.',
    deckEn:
      'Whether you run a five-friend hangout or a busy community hub, creating categories, relocating channels, and pruning old rooms now happens inside one clean workflow.',
    cardSurface: '#EBE5FF',
    cardInk: '#1A113C',
    accentColor: '#7C3AED',
    sections: [
      {
        id: 'neden-yeniledik',
        headingTr: 'Bir Sunucu Neden Zamanla Dağılır?',
        headingEn: 'Why Servers Slowly Lose Their Structure',
        paragraphsTr: [
          'Yeni bir topluluk kurduğunuz ilk akşam her şey tek bir #genel kanalıyla başlar. İlk sohbetler keyiflidir, kimse nereye yazacağını düşünmez. Ancak ikinci haftadan itibaren ekran görüntüleri, oyun eşleşmeleri, müzik önerileri ve duyurular aynı akışta üst üste binmeye başlar. İnsanlar eski bir mesajı aradığında bulamaz; yeni katılan biri ise sohbetin neresinden tutacağını kestiremez.',
          'Realms’in ilk sürümlerinde sunucu kurmak hızlıydı ama büyüyen bir alanı sonradan toplamak yeterli esnekliği vermiyordu. Kanal eklenebiliyordu fakat mevcut bir kanalı başka bir kategoriye taşımak, bir kategorinin adını değiştirmek ya da dağılan odaları tek hamlede sadeleştirmek eksikti. Sunucu sahipleri ya her şeyi en baştan kurmak zorunda kalıyor ya da karmakarışık bir kenar çubuğuyla idare ediyordu.',
          'Bu büyük güncellemeyle birlikte sunucu yapısını statik bir liste olmaktan çıkarıp yaşayan, gerektiğinde saniyeler içinde yeniden şekillenebilen bir omurgaya dönüştürdük. Amacımız ayar ekranlarında kaybolmadan, tam da kanallara baktığınız yerden düzenleme yapabilmenizi sağlamaktı.',
        ],
        paragraphsEn: [
          'On the first night of a new server, a single #general channel is all you need. Conversation flows easily and nobody thinks twice about organization. By week two, however, screenshots, match links, music recommendations, and announcements begin competing inside the exact same scrollback. Important context gets buried and newcomers hesitate to jump in.',
          'Early versions of Realms made spinning up a server effortless, yet left moderators with limited tools once a community matured. Adding a channel worked, but renaming an entire section, moving rooms between groups, or safely retiring outdated channels required workarounds that slowed down active teams.',
          'With this update, the server sidebar becomes a living blueprint you can reshape directly in place. Rather than burying structure behind nested forms, every essential action sits right where your eyes already are.',
        ],
        pullQuoteTr:
          'İyi bir sohbet alanı kendini unutturur; aradığınız kanalı düşünmeden bulduğunuzda sohbet gerçekten akmaya başlar.',
        pullQuoteEn:
          'A great server structure disappears into the background—when everyone instinctively knows where a topic belongs, conversation flows naturally.',
      },
      {
        id: 'kategori-yasam-dongusu',
        headingTr: 'Tek Menüden Kategori Oluşturma ve Hızlı Düzenleme',
        headingEn: 'Creating and Renaming Categories Right From the Sidebar',
        paragraphsTr: [
          'Yeni sistemde kenar çubuğunun en üstündeki sunucu başlığına tıkladığınızda açılan menü artık doğrudan "Kategori Oluştur" seçeneğini sunuyor. Bu seçeneği kullandığınızda kanal oluşturma penceresi yeni kategori kipinde açılır; böylece önce boş bir başlık yaratıp sonra içine kanal eklemekle uğraşmazsınız. "Turnuva" kategorisini yazıp hemen altında "eslesmeler" kanalını tanımladığınız anda ikisi birden kenar çubuğunda yerini alır.',
          'Var olan bir kategorinin adını değiştirmek istediğinizde ise imleci kategori başlığının üzerine getirmeniz yeterli. Sağ tarafta beliren ince düzenleme kalemi sizi doğrudan Kategori Düzenleme penceresine taşır. Burada yaptığınız isim değişikliği, o kategorinin altındaki tüm kanalları tek bir toplu veritabanı işlemiyle anında günceller; böylece hiçbir kullanıcı yarım kalmış bir geçiş ya da kaybolan kanal görmez.',
          'Özellikle çok kanallı sunucularda dikkat ettiğimiz bir başka ayrıntı da sıralama ve temizlikti. Yeni kanal oluştururken açılan kategori seçicisinden mevcut bir grubu seçebileceğiniz gibi, o anda "+ Yeni Kategori" diyerek anlık yeni bir bölüm de başlatabilirsiniz.',
        ],
        paragraphsEn: [
          'Opening the server header menu now reveals a direct "Create Category" entry. Selecting it launches the channel composer directly in new-category mode, removing the awkward two-step ritual of creating an empty header and then hunting for a way to populate it. Type a category name like "Tournament", name its first room right underneath, and both appear in one atomic update.',
          'When an existing section needs a clearer label, hovering its category header surfaces a subtle edit pencil. Clicking it opens the Category Modal, where renaming updates every child channel in a single batched write so members never see half-migrated rooms or flickering lists.',
          'Even inside the standard Create Channel dialog, the category dropdown includes a "+ New Category" option—meaning inspiration never gets stalled by having to back out and switch screens.',
        ],
      },
      {
        id: 'guvenli-silme-ve-tasima',
        headingTr: 'Kanalları Kaybetmeden Kategori Silme ve Son Kanal Koruması',
        headingEn: 'Safe Channel Migration and Last-Room Protection',
        paragraphsTr: [
          'Bir sunucuda düzenleme yaparken en sinir bozucu senaryo, yanlışlıkla içinde önemli geçmiş bulunan kanalları silmek ya da son kanalı kaldırıp sunucuyu kullanılamaz hale getirmektir. Realms bu noktada yöneticinin niyetini soran iki kademeli bir güvenlik ağı kuruyor.',
          'Bir kategoriyi silmeye karar verdiğinizde karşınıza iki net seçenek çıkar: İsterseniz "Sadece kategoriyi sil (kanalları taşı)" seçeneğini işaretleyip hedef kategoriyi seçerek tüm odaları tek tıkla başka bir bölümün altına aktarabilirsiniz. İsterseniz "Kategoriyi ve içindeki kanalları sil" seçeneğiyle o bölümü tamamen temizleyebilirsiniz. Üstelik sunucudaki tüm odaları tek seferde yok etmeyi engellemek için sistem her zaman en az bir kanalın ayakta kalmasını garanti eder.',
          'Aynı özen tekil kanal ayarlarında da geçerli. Her kanalın yanındaki dişli simgesinden kanal adını küçük harf ve tire kurallarına uygun biçimde güncelleyebilir, 180 karaktere kadar kısa bir kanal konusu yazabilir veya kanalı bir kategoriden diğerine taşıyabilirsiniz. Silme düğmesi ise açık onay isteyerek kazara dokunuşların önüne geçer.',
        ],
        paragraphsEn: [
          'Reorganizing a busy server should never feel risky. Deleting an entire section in legacy tools often forces you to manually drag dozens of rooms out first, or worse, wipes out important message history by accident.',
          'In Realms, deleting a category presents two clear paths: you can delete the container alone while seamlessly migrating every channel inside it to a chosen destination category, or delete the category along with its channels when retiring an entire event. On top of that, Realms enforces a last-channel safeguard so a community can never accidentally lock itself out of having at least one active text room.',
          'Individual channels follow the exact same calm precision. Clicking the channel gear opens inline editing for its slug, a 180-character topic header, its parent category, and an explicit confirmation guard before deletion.',
        ],
        embedDemoAfter: true,
        demoCaptionTr:
          'Uygulamalı Döngü: Sunucu menüsünden "Turnuva" kategorisi ve ilk kanalı adım adım nasıl oluşturulur.',
        demoCaptionEn:
          'Interactive Walkthrough: Opening the server menu, creating the "Tournament" category, and launching its first channel.',
      },
      {
        id: 'duzenli-kenar-cubugu-ipuclari',
        headingTr: 'Büyük Topluluklar İçin Küçük Düzen İpuçları',
        headingEn: 'Practical Habits for Keeping Large Realms Effortless',
        paragraphsTr: [
          'Kategorilerin katlanabilir olması kalabalık sunucularda nefes aldırır. Sadece duyurulara veya belirli bir oyuna bakmak isteyen üyeler ilgilenmedikleri kategori başlıklarına tıklayarak o bölümü daraltabilir; böylece sol kenar çubuğu yalnızca gerçekten kullandıkları kanallara odaklanır.',
          'Kanal konularını kısa ama net tutmak da yeni üyelerin adaptasyonunu hızlandırır. "#eslesmeler" kanalının üst satırında yazan "Saat 21:00 sonrası lobi kodları burada paylaşılır" gibi tek cümlelik bir rehber, yöneticilerin aynı soruyu günde on kez yanıtlamasını engeller.',
          'Kısacası sunucu özelleştirmesi artık kurulum gününe sıkışmış tek seferlik bir iş değil. Topluluğunuzun ritmi değiştikçe Realms de sizinle birlikte sadeleşip genişleyebiliyor.',
        ],
        paragraphsEn: [
          'Collapsible categories keep larger servers calm at a glance. Members who only care about match nights or announcements can fold away off-topic sections with a single click, keeping their sidebar focused.',
          'Pairing categories with concise channel topics also cuts down on repetitive questions. A one-line note right in the header explains what belongs in a room before anyone has to ask a moderator.',
          'Server customization in Realms is designed to evolve alongside your community rather than locking you into decisions made on day one.',
        ],
      },
    ],
  },
  {
    id: 'roles-and-permissions',
    order: 2,
    categoryKey: 'roles',
    categoryTr: 'Roller & Yetkiler',
    categoryEn: 'Roles & Permissions',
    dateTr: '17 Aralık 2026',
    dateEn: 'December 17, 2026',
    readTimeMin: 7,
    authorTr: 'Realms Güvenlik & Altyapı',
    authorEn: 'Realms Security & Systems',
    authorRoleTr: 'Yetkilendirme Mimarisi',
    authorRoleEn: 'Permissions Architecture',
    titleTr: 'Karmaşa Olmadan Yetki Paylaşımı: Roller, İzinler ve Sade Üye Listesi',
    titleEn: 'Clean Authority Without Visual Clutter: Roles, Permissions & Member Clarity',
    shortTitleTr: 'Roller, İzinler ve İsim Renkleri',
    shortTitleEn: 'Roles, Permissions & Member Clarity',
    deckTr:
      'Sunucu yönetimini güvenle paylaşın, üyelere özel renkli roller tanımlayın ve sohbet satırlarını rozet kalabalığına boğmadan kimin yetkili olduğunu ilk bakışta görün.',
    deckEn:
      'Delegate moderation safely with five granular permissions, custom role colors, and a restrained identity system that keeps chat threads readable.',
    cardSurface: '#E2E8FF',
    cardInk: '#131A44',
    accentColor: '#5865F2',
    sections: [
      {
        id: 'rozet-kirliligi-olmadan',
        headingTr: 'Sohbet Akışını Boğmayan Rol Tasarımı',
        headingEn: 'Why We Left Noisy Role Pills Out of the Chat Stream',
        paragraphsTr: [
          'Birçok sohbet uygulamasında iki kelimelik bir mesajın yanında üç farklı parlak etiket, dönen simge ve ekstra çerçeve görürsünüz. İlk başta havalı görünse de elli mesaj aktıktan sonra göz yorucu bir gürültüye dönüşür ve asıl okunması gereken mesajın kendisi geri planda kalır.',
          'Realms rol sistemini tasarlarken çok net bir karar verdik: Sohbetin başrolü hâlâ insanların yazdıkları cümleler olmalı. Bu yüzden bir üyeye "Moderatör", "Tasarımcı" veya "Kaptan" rolü verdiğinizde isminin arkasına kocaman hap şeklinde kutucuklar yığmıyoruz. Bunun yerine kullanıcının en yüksek pozisyondaki rolünün rengi doğrudan görünen adına zarifçe işleniyor.',
          'Üye listesinde de aynı sade yaklaşım geçerli. Sağ taraftaki panelde ismin üzerine geldiğinizde rolün adını ipucu olarak görebilir, isme tıkladığınızda açılan profil kartında ise o kişinin kimliğini tüm ayrıntılarıyla inceleyebilirsiniz. Hem kimin kim olduğu bellidir hem de ekran tertemiz kalır.',
        ],
        paragraphsEn: [
          'In many chat platforms, a two-word reply comes surrounded by stacked neon pills, icons, and badges. While flashy at first glance, fifty messages of visual noise quickly turn a lively discussion into a cluttered spreadsheet.',
          'When designing Realms roles, we chose restraint: conversation should always be the hero. Assigning someone a "Moderator" or "Lead" role does not stamp loud capsules next to every line they send. Instead, their highest-ranked role cleanly tints their display name in both chat and the member roster.',
          'Need to check which title belongs to that color? Hovering in the member list quietly reveals the role title, keeping the live chat canvas airy, legible, and calm.',
        ],
        pullQuoteTr:
          'Yetki görünürlüğü bağıran etiketlerle değil, tutarlı renk hiyerarşisi ve net kurallarla sağlanır.',
        pullQuoteEn:
          'Clarity comes from thoughtful color hierarchy and clear boundaries—never from shouting labels beside every message.',
      },
      {
        id: 'bes-odakli-izin',
        headingTr: 'Karmaşık Listeler Yerine Beş Net Yetki Anahtarı',
        headingEn: 'Five Purposeful Permissions Instead of Forty Confusing Toggles',
        paragraphsTr: [
          'Sunucu ayarlarını açtığınızda elli tane teknik onay kutusuyla karşılaşmak çoğu topluluk yöneticisini yıldırır. Gerçekte bir moderasyon ekibinin günlük hayatta ihtiyaç duyduğu yetkiler çok nettir ve birbirinden kesin sınırlarla ayrılır.',
          'Realms bu ihtiyacı beş odaklanmış izin anahtarına indirgedi: Kanalları ve Kategorileri Yönet, Rolleri Yönet, Sunucuyu Yönet, Mesajları Yönet ve Üyeleri Çıkar. Her bir izin kendi görev alanını kapsar ve açıklamasıyla birlikte Sunucu Ayarları > Roller sekmesinde yer alır.',
          'Örneğin sadece sohbet düzeninden sorumlu bir arkadaşınıza yalnızca "Mesajları Yönet" ve "Üyeleri Çıkar" izinlerini verebilirsiniz; böylece sunucu adını değiştiremez veya diğer rollere müdahale edemez. Öte yandan kanal düzenini kuran yardımcılarınıza sadece "Kanalları ve Kategorileri Yönet" iznini açmak yeterlidir.',
        ],
        paragraphsEn: [
          'Few things intimidate new community organizers faster than a forty-toggle permission matrix filled with overlapping jargon. In real life, running a healthy server comes down to a handful of clear responsibilities.',
          'Realms distills role authority into five crystal-clear switches: Manage Channels & Categories, Manage Roles, Manage Server, Manage Messages, and Kick Members. Each permission lives inside Server Settings with a plain-language description of what it unlocks.',
          'If you want a trusted helper to keep #general friendly, toggling Manage Messages and Kick Members lets them delete spam and remove bad actors without touching server branding or role hierarchies.',
        ],
      },
      {
        id: 'sunucu-ve-veritabani-uyumu',
        headingTr: 'İstemci Arayüzünden Güvenlik Kurallarına Kadar Tek Bütünlük',
        headingEn: 'Real Database Enforcement Behind Every Toggle',
        paragraphsTr: [
          'Yetkiler yalnızca ekranda düğme gizlemekten ibaret kalırsa gerçek bir güvenlik sağlamaz. Realms’te bir role izin eklediğinizde veya bir üyeden rolü geri aldığınızda, ilgili izin listesi doğrudan o üyenin Firestore belgesine işlenir ve sunucu tarafı güvenlik kuralları tarafından her yazma işleminde denetlenir.',
          'Sunucu sahibi her zaman en üst yetkilidir; kurucu çıkarılamaz ve tüm yönetim alanlarına tam erişimi vardır. Bir rolü sildiğinizde ya da bir rolün izinlerini sonradan güncellediğinizde, o rolü taşıyan tüm üyelerin etkin izinleri toplu işlemle anında yeniden hesaplanır. Hiçbir eski yetki artığı geride kalmaz.',
        ],
        paragraphsEn: [
          'Permissions only matter if they are enforced below the surface. In Realms, every role update recalculates member permission sets atomically and validates operations directly inside Firestore Security Rules—not merely by hiding UI buttons.',
          'Server owners remain protected at the root level: an owner cannot be kicked or stripped of control, and deleting or editing any role automatically synchronizes the computed permissions across every member holding that role.',
        ],
        embedDemoAfter: true,
        demoCaptionTr:
          'Uygulamalı Döngü: Yeni "Moderatör" rolünün oluşturulması, renk ve izin seçimi, ardından üyeye atanıp sohbette görünmesi.',
        demoCaptionEn:
          'Interactive Walkthrough: Creating a "Moderator" role, configuring color and permissions, assigning it to a member, and seeing it live in chat.',
      },
      {
        id: 'uyeler-sekmesi-ve-arama',
        headingTr: 'Üyeler Sekmesiyle Anlık Arama ve Moderasyon',
        headingEn: 'Searching Members and Delegating on the Fly',
        paragraphsTr: [
          'Sunucu Ayarları altındaki "Üyeler" sekmesi büyüyen topluluklar için tek merkezli bir yönetim alanı sunar. Üstteki arama kutusuna isim veya @kullanıcıadı yazarak yüzlerce kişi arasından aradığınız üyeyi saniyeler içinde süzebilir, satır üzerindeki rol düğmelerine tek tıkla rol verip geri alabilirsiniz.',
          'Aynı satırda yetkiniz varsa "Çıkar" eylemi de yer alır. Yanlışlıkla tıklamaları önlemek için çıkarma adımı net bir onay ister ve onaylandığında kullanıcının sunucu erişimi anında sonlandırılır.',
        ],
        paragraphsEn: [
          'The Members tab inside Server Settings pairs fast search by display name or @username with one-click role toggles right beside every roster entry.',
          'When kick permission is present, the same row provides a guarded removal action with clear confirmation, keeping moderation calm, auditable, and mistake-proof.',
        ],
      },
    ],
  },
  {
    id: 'verified-dm-gate',
    order: 3,
    categoryKey: 'messaging',
    categoryTr: 'Güvenli İletişim',
    categoryEn: 'Safe Messaging',
    dateTr: '17 Aralık 2026',
    dateEn: 'December 17, 2026',
    readTimeMin: 6,
    authorTr: 'Realms Güven & İletişim',
    authorEn: 'Realms Trust & Messaging',
    authorRoleTr: 'Arkadaşlık & Direkt Mesajlar',
    authorRoleEn: 'Friendships & Direct Messages',
    titleTr: 'İstenmeyen Mesajlara Son: Arkadaşlık Onaylı DM Kapısı ve Tanışma Notu',
    titleEn: 'Consent-First Direct Messages: Verified Friend Gates & Intro Notes',
    shortTitleTr: 'Onaylı DM Kapısı ve Tanışma Notu',
    shortTitleEn: 'Verified DM Gate & Intro Notes',
    deckTr:
      'Ortak bir sunucuda gördüğünüz biriyle tanışırken önce samimi bir arkadaşlık notu gönderin; gerçek zamanlı direkt mesajlaşma yalnızca iki taraf da kabul ettiğinde açılsın.',
    deckEn:
      'Attach a personal greeting note to friend requests, review incoming requests calmly, and unlock private DM threads only after mutual acceptance.',
    cardSurface: '#EFE8FF',
    cardInk: '#241242',
    accentColor: '#9333EA',
    sections: [
      {
        id: 'neden-onay-kapisi',
        headingTr: 'Açık DM Kutuları Neden Rahatsız Edici Olur?',
        headingEn: 'Why Unsolicited Direct Messages Break Community Comfort',
        paragraphsTr: [
          'Büyük bir oyun ya da sohbet sunucusuna girdiğinizde tanımadığınız hesaplardan gelen alakasız reklamlar veya istenmeyen mesajlar deneyimi hızla bozabilir. Diğer yandan biriyle gerçekten tanışmak istediğinizde ise sadece soğuk bir "Arkadaşlık İsteği" göndermek, karşı tarafın sizi nereden tanıdığını anlamasını zorlaştırır.',
          'Realms bu ikilemi iki aşamalı ama son derece doğal bir akışla çözüyor: Karşılıklı onay kapısı ve tanışma notu. Artık henüz arkadaş olmadığınız birinin direkt mesaj penceresini açtığınızda alt kısımdaki yazı alanı kilitli görünür ve net bir durum açıklaması sunar.',
          'Eğer karşı taraf size istek göndermişse, başka bir ekrana dönmenize gerek kalmadan doğrudan sohbet kutusunun altındaki yeşil "İsteği Kabul Et" tuşuna dokunabilirsiniz. Kabul ettiğiniz milisaniyede kilit kalkar ve mesaj kutusu aktif hale gelir.',
        ],
        paragraphsEn: [
          'Joining a public community often brings a familiar annoyance: random DMs from strangers before you have ever shared a conversation. Yet simply blocking all new connections makes meeting teammates unnecessarily cold.',
          'Realms bridges both worlds with mutual consent. Opening a DM thread with someone who is not yet on your accepted friends list keeps the message composer locked behind a clear status banner.',
          'If they have already reached out, you do not have to hunt through separate tabs—a crisp green "Accept Request" button sits right inside the DM composer area, unlocking real-time messaging the instant you tap it.',
        ],
        pullQuoteTr:
          'Özel mesaj kutunuz herkesin kapısını çalabildiği bir koridor değil, yalnızca davet ettiğiniz kişilerin girebildiği bir alandır.',
        pullQuoteEn:
          'Your inbox shouldn’t feel like an open hallway for strangers—private chat begins when both sides say hello.',
      },
      {
        id: 'tanisma-notu-ozelligi',
        headingTr: 'Arkadaşlık İsteğine Kısa Bir Tanışma Notu Ekleyin',
        headingEn: 'Personalize Every Request With an Intro Note',
        paragraphsTr: [
          'Arkadaşlar ekranındaki "Arkadaş Ekle" sekmesini açtığınızda, artık sadece @kullanıcıadı girilen kuru bir kutucuk görmezsiniz. Alt satırda yer alan isteğe bağlı "İsteğini kişiselleştir" alanı, 120 karaktere kadar kısa bir not yazmanıza olanak tanır.',
          'Örneğin "Dün akşamki turnuva lobisindeydim, bu gece de giriyor musunuz?" gibi bir not yazdığınızda, bu mesaj hem Bekleyen İstekler sekmesinde görünür hem de arkadaşlığınız onaylandığında ilişkinizin başlangıcı olarak hatırlanır. Böylece karşı taraf rastgele bir kullanıcı adı yerine gerçek bir bağlam görerek güvenle kabul eder.',
        ],
        paragraphsEn: [
          'Inside the Add Friend view, Realms now pairs the @username field with an optional 120-character personalization note.',
          'Writing something quick—such as "Played together in last night’s lobby, want to squad up tonight?"—gives the recipient instant context in their Pending tab and carries forward once you connect.',
        ],
      },
      {
        id: 'veritabani-ve-anlik-senkron',
        headingTr: 'Hem Ekranda Hem Veritabanında Çift Katmanlı Koruma',
        headingEn: 'Locked on Screen and Enforced on the Server',
        paragraphsTr: [
          'DM kilidinin yalnızca görsel bir uyarı olmaması için kuralları Firestore seviyesinde de pekiştirdik. İki kullanıcı arasında oluşturulmuş bir 1-1 DM odasında, arkadaşlık durumu "accepted" olmadığı sürece ne mesaj gönderme ne de yazıyor bilgisi iletme işlemine izin verilmez.',
          'Ayrıca bir kullanıcıyı engellediğinizde ilişki kaydı anında engellenmiş duruma geçer ve karşı taraf ne yeni mesaj atabilir ne de sizin çevrimiçi durumunuzu takip edebilir. Bekleyen istekler ise Firestore dinleyicisi üzerinden iki tarafta da anlık güncellenir; sayfayı yenilemeye gerek kalmadan DM açılır.',
        ],
        paragraphsEn: [
          'DM locking is more than a UI hint. Firestore Security Rules verify accepted friendship state between both participants before permitting any 1-to-1 DM creation, message write, or typing indicator update.',
          'Blocking immediately severs messaging access as well, while live snapshot listeners unlock the composer simultaneously on both devices the moment a pending request is accepted.',
        ],
        embedDemoAfter: true,
        demoCaptionTr:
          'Uygulamalı Döngü: Not ekleyerek arkadaşlık isteği gönderme, kilitli DM ekranı ve tek tıkla kilidi açıp ilk mesajı yazma.',
        demoCaptionEn:
          'Interactive Walkthrough: Sending a personalized friend request, viewing the locked DM gate, and accepting to start chatting.',
      },
      {
        id: 'profil-kartindan-baglanti',
        headingTr: 'Sunucu Üye Listesinden Tek Tıkla Arkadaş Olun',
        headingEn: 'Connect Directly From Any Server Profile Card',
        paragraphsTr: [
          'Kullanıcı adını ezberlemek zorunda değilsiniz. Bir sunucu kanalında veya sağdaki üye listesinde birinin adına tıklayıp Profil Kartını açtığınızda, arkadaşlık durumunuzu kartın sağ üstünde hemen görürsünüz.',
          'Henüz arkadaş değilseniz "Arkadaş Ekle" düğmesine basabilir, size daha önce istek gönderilmişse doğrudan profil kartından "İsteği Kabul Et" diyebilir ve ardından "Mesaj" tuşuyla sohbet penceresine geçebilirsiniz.',
        ],
        paragraphsEn: [
          'You never have to ask for someone’s exact handle out loud. Clicking any display name or member row in a server pops open their Profile Card with real-time friendship status.',
          'Send a request, accept an incoming invitation, or jump straight into your DM thread—all without leaving the channel you were reading.',
        ],
      },
    ],
  },
  {
    id: 'group-chats-and-shortcuts',
    order: 4,
    categoryKey: 'messaging',
    categoryTr: 'Sohbet Deneyimi',
    categoryEn: 'Messaging Experience',
    dateTr: '17 Aralık 2026',
    dateEn: 'December 17, 2026',
    readTimeMin: 6,
    authorTr: 'Realms İletişim Ekibi',
    authorEn: 'Realms Messaging Team',
    authorRoleTr: 'Gerçek Zamanlı Sohbet & Kısayollar',
    authorRoleEn: 'Real-Time Chat & Navigation',
    titleTr: 'Grup DM Odaları, Hareketli Emojiler ve Ctrl+K ile Işık Hızında Geçiş',
    titleEn: 'Lively Group DMs, Animated Noto Emojis & Instant Ctrl+K Navigation',
    shortTitleTr: 'Grup Sohbetleri ve Ctrl+K Geçişi',
    shortTitleEn: 'Group DMs & Instant Ctrl+K Switcher',
    deckTr:
      'Yakın ekibiniz için ayrı bir sunucu kurmadan Grup DM açın; hareketli emojiler, fotoğraf paylaşımı ve klavye merkezli Hızlı Geçiş ile sohbetin temposunu koruyun.',
    deckEn:
      'Gather your crew inside named Group DMs with animated Noto emojis, inline replies, pinned messages, and keyboard-first Ctrl+K switching.',
    cardSurface: '#E5EDFF',
    cardInk: '#10204A',
    accentColor: '#6366F1',
    sections: [
      {
        id: 'sunucusuz-grup-odasi',
        headingTr: 'Her Ekip İçin Sunucu Açmaya Gerek Yok: Grup DM',
        headingEn: 'When a Crew Needs a Room Without Full Server Overhead',
        paragraphsTr: [
          'Üç veya beş arkadaşınızla hafta sonu planı yaparken, bir proje ödevini konuşurken ya da akşam oyun lobisini toplarken koca bir sunucu ve kanal ağacı kurmak çoğu zaman gereksizdir. Sol üstteki Direkt Mesajlar başlığının yanındaki artı düğmesiyle artık kabul edilmiş arkadaşlarınız arasından birden fazla kişiyi seçip saniyeler içinde Grup DM oluşturabilirsiniz.',
          'Gruba dilerseniz "Gece Ekibi" veya "Proje Grubu" gibi özel bir isim verebilir, isim girmezseniz katılımcıların adlarından oluşan akıllı başlığı kullanabilirsiniz. Sohbet penceresine sürükle-bırakla veya yapıştırarak fotoğraf eklemek, önemli bir mesajı sabitlemek ve belirli bir mesaja yanıt vermek aynı hızda çalışır.',
        ],
        paragraphsEn: [
          'Not every squad needs categories, roles, and ten channels. When you just want four friends in one place for weekend plans or evening matches, click the plus icon next to Direct Messages, pick your accepted friends, and open a Group DM in seconds.',
          'Give the group a memorable name or let Realms build one from its members. Drag-and-drop photos, paste screenshots straight from clipboard, reply inline to earlier thoughts, and pin key details right from the message hover bar.',
        ],
      },
      {
        id: 'noto-hareketli-emojiler',
        headingTr: 'Ücretsiz Hareketli Noto Emojiler ve Canlı Tepkiler',
        headingEn: 'Expressive Animated Emojis Available to Everyone',
        paragraphsTr: [
          'Birçok platformda hareketli emojiler ve özel tepkiler aylık aboneliklerin arkasına kilitlenir. Realms’te ise ifade özgürlüğünün sohbetin doğasında olduğuna inanıyoruz. Hem mesaj kutusundaki emoji seçicide hem de mesajların altındaki tepki satırında hareketli Noto emojiler herkes için ücretsiz olarak çalışır.',
          'Seçicide imleci bir emojinin üzerine getirdiğinizde önizleme canlanır; sohbet içinde de mesajın üzerine geldiğinizde emojiler yeniden oynatılır. Tek satırlık hızlı tepkilerle onay vermek ya da büyük bir kutlama tepkisi bırakmak sohbete doğal bir sıcaklık katar.',
        ],
        paragraphsEn: [
          'Instead of locking expressive motion behind monthly subscriptions, Realms includes animated Noto emojis across both the composer picker and message reactions for every member.',
          'Hovering an emoji in the picker previews its animation cleanly, and hovering a message in the feed replays its animated reactions—adding warmth without sacrificing readability.',
        ],
        pullQuoteTr:
          'İyi klavye kısayolları ve akıcı mesajlaşma araçları, uygulamanın sizin düşünme hızınıza yetişmesini sağlar.',
        pullQuoteEn:
          'Great shortcuts and expressive tools remove the distance between thinking of a reply and getting it to your friends.',
      },
      {
        id: 'hizli-gecis-ctrl-k',
        headingTr: 'Elinizi Klavyeden Kaldırmadan Oda Değiştirin: Ctrl+K',
        headingEn: 'Jump Anywhere in Milliseconds With Ctrl+K',
        paragraphsTr: [
          'Üye olduğunuz sunucu ve direkt mesaj sayısı arttıkça fareyle kanallar arasında gidip gelmek zaman kaybettirmeye başlar. Realms’in neresinde olursanız olun Windows ve Linux’ta Ctrl+K, Mac’te ise Cmd+K tuşlarına bastığınızda Hızlı Geçiş penceresi açılır.',
          'Açılan arama kutusuna gitmek istediğiniz kişinin adını, grup sohbetini veya sunucu kanalının ilk birkaç harfini yazıp Enter tuşuna basmanız yeterlidir. Ayrıca sohbet alanındaki kaydırma iyileştirmeleri sayesinde yeni mesaj geldiğinde ekran otomatik olarak en alta inerken, eski mesajları okumak için yukarı çıktığınızda yeriniz korunur ve sağ alttaki "En Aşağı İn" tuşuyla tek tıkla bugüne dönersiniz.',
        ],
        paragraphsEn: [
          'As your list of DMs and servers grows, hunting through sidebars breaks flow. Press Ctrl+K (or Cmd+K on Mac) from anywhere inside Realms to summon the Quick Switcher.',
          'Type a friend’s name, a group chat title, or two letters of any channel and hit Enter to jump immediately. Meanwhile, our upgraded chat scroller keeps live messages anchored to the bottom while preserving your exact scroll position whenever you browse older history.',
        ],
        embedDemoAfter: true,
        demoCaptionTr:
          'Uygulamalı Döngü: Grup DM’de hareketli emoji gönderip tepki ekleme ve Ctrl+K Hızlı Geçiş ile #genel kanalına atlama.',
        demoCaptionEn:
          'Interactive Walkthrough: Sending an animated emoji in Group DM, adding a reaction, and using Ctrl+K to jump straight to #general.',
      },
      {
        id: 'sabitleme-ve-arama',
        headingTr: 'Sabitlenen Mesajlar ve Kanal İçi Arama',
        headingEn: 'Pinned Notes and Instant Message Search',
        paragraphsTr: [
          'Önemli bir toplantı saati, sunucu adresi veya turnuva kuralı sohbet aktıkça yukarıda kalabilir. Üst başlıktaki raptiye simgesi o odada sabitlenmiş tüm mesajları temiz bir açılır pencerede toplar; sağ üstteki arama kutusu ise hem mesaj içeriğine hem de yazar adına göre anlık filtreleme yapar.',
        ],
        paragraphsEn: [
          'Important links, lobby passwords, or meeting times never get buried: tap the header pin button to review every pinned item in that room, or type into the header search bar to filter messages by keyword or author instantaneously.',
        ],
      },
    ],
  },
  {
    id: 'profiles-and-soundpacks',
    order: 5,
    categoryKey: 'customization',
    categoryTr: 'Kişiselleştirme & Ses',
    categoryEn: 'Personalization & Audio',
    dateTr: '17 Aralık 2026',
    dateEn: 'December 17, 2026',
    readTimeMin: 6,
    authorTr: 'Realms Tasarım & Ses',
    authorEn: 'Realms Design & Audio',
    authorRoleTr: 'Buzlu Cam Arayüz & Web Audio',
    authorRoleEn: 'Frosted Glass UI & Web Audio',
    titleTr: 'Renk Uyumlu Buzlu Cam Profil Kartları ve Özgün Ses Paketleri',
    titleEn: 'Color-Adaptive Frosted Profile Cards & Custom Web Audio Sound Packs',
    shortTitleTr: 'Buzlu Profil Kartları ve Ses Paketleri',
    shortTitleEn: 'Frosted Profile Cards & Sound Packs',
    deckTr:
      'Özel bannerınızı yükleyin, bannerınızın baskın rengine uyum sağlayan buzlu cam profil kartınızı canlı önizleyin ve kulaklığınıza en iyi uyan bildirim ses paketini seçin.',
    deckEn:
      'Upload your own avatar and banner, watch your Profile Card adapt its frosted-glass backdrop automatically, and pick from four synthesized Web Audio sound packs.',
    cardSurface: '#ECE6FF',
    cardInk: '#1D123D',
    accentColor: '#A855F7',
    sections: [
      {
        id: 'buzlu-cam-profil-karti',
        headingTr: 'Bannerınızın Rengini Ödünç Alan Buzlu Cam Tasarımı',
        headingEn: 'A Profile Card That Adapts to Your Chosen Colors',
        paragraphsTr: [
          'Birinin profil kartını açtığınızda karşınıza sıradan düz gri bir kutu yerine, seçtiği bannerın veya profil renginin atmosferini gövdeye yayan yarı saydam bir cam yüzeyi çıkar. Kullanıcı Ayarları içindeki "Profili Düzenle" bölümünden profil fotoğrafı, yüksek çözünürlüklü banner görseli ya da doğrudan özel renk paleti seçebilirsiniz.',
          'Yaptığınız her değişiklik sağ taraftaki Canlı Profil Kartı Önizleme alanında anında görünür. Kısa bir "Hakkımda" yazısı ekleyebilir, durumunuzu Çevrimiçi, Boşta, Rahatsız Etme veya Görünmez olarak sol alt dock üzerinden tek tıkla değiştirebilirsiniz.',
        ],
        paragraphsEn: [
          'Opening someone’s profile in Realms reveals more than a flat gray rectangle. Beneath your banner sits a color-adaptive frosted-glass body that samples your banner color or uploaded artwork, creating a cohesive personal card.',
          'Inside User Settings, uploading a photo, choosing a banner image or color, and writing an About Me bio updates the live Profile Card Preview in real time so you see exactly what friends see before saving.',
        ],
      },
      {
        id: 'dort-farkli-ses-paketi',
        headingTr: 'Her Kulağa Göre Dört Web Audio Bildirim Paketi',
        headingEn: 'Four Distinct Synthesized Sound Packs Without Audio Bloat',
        paragraphsTr: [
          'Uygulamaların çoğu yıllardır aynı tekdüze bildirim sesini çalar. Oysa gece geç saatte sakin bir tını duymak isteyenlerle mekanik tıklama hissi sevenlerin tercihi tamamen farklıdır. Realms, harici büyük ses dosyaları indirmenize gerek kalmadan doğrudan tarayıcının Web Audio motoruyla üretilen dört özel ses paketi sunar:',
          'Obsidian derin ve tok bir stüdyo tınısı verir; Aether havadar ve kristal armoniler kullanır; Tactile net, mekanik ve hızlı geri bildirim üretir; Sessiz modu ise odaklanma anlarında tüm uygulama içi sesleri kapatır. Ayarlar penceresindeki "Sesleri Önizle" tuşuna basarak kaydetmeden önce tonları karşılaştırabilir, ana ses seviyesi sürgüsünden yüksekliği hassasça ayarlayabilirsiniz.',
        ],
        paragraphsEn: [
          'Most messaging tools force everyone onto one generic chime. Realms instead ships four procedural Web Audio sound packs synthesized directly in the browser with zero heavy MP3 downloads.',
          'Choose Obsidian for warm studio depth, Aether for airy harmonic chimes, Tactile for crisp mechanical feedback, or Silent when you need pure quiet. Use the Preview Sounds button and Master Volume slider in User Settings to dial in your exact preference.',
        ],
        pullQuoteTr:
          'İyi bir arayüz yalnızca göze değil, her tıklamada ve gelen her mesajda kulağa da özen gösterir.',
        pullQuoteEn:
          'Thoughtful craftsmanship is felt as much in quiet audio cues and subtle dock controls as it is on screen.',
      },
      {
        id: 'alt-dock-kontrolleri',
        headingTr: 'Sol Alt Dock Üzerinden Anlık Kontrol',
        headingEn: 'Instant Status, Mute & Deafen Controls Right on the Dock',
        paragraphsTr: [
          'Sol alt köşede sabit duran yuvarlatılmış kullanıcı kartı, nerede olursanız olun size eşlik eder. Buradan tek tıkla mikrofonu susturabilir, gelen tüm bildirim seslerini sağırlaştırabilir, avatarınıza dokunarak durum menüsünü açabilir ve ayar dişlisine ulaşabilirsiniz.',
          'Üstelik uygulama genelinde desteklenen Türkçe ve İngilizce dil seçeneği de ayarlar penceresinden tek dokunuşla değişir. İster arkadaş çevrenizle ister uluslararası bir toplulukla takılın, Realms sizin ritminize ve tarzınıza uyum sağlar.',
        ],
        paragraphsEn: [
          'Anchored neatly at the bottom-left of the workspace, your User Dock gives you immediate one-click toggles for Mute, Deafen, Presence Status, and Settings without interrupting your active channel.',
          'Full Turkish and English localization switches seamlessly from Settings as well—so whether you are hanging out locally or building a global group, Realms feels right at home.',
        ],
        embedDemoAfter: true,
        demoCaptionTr:
          'Uygulamalı Döngü: Alt dock üzerinden durum seçimi, ses paketi önizleme ve renk uyumlu profil kartı incelemesi.',
        demoCaptionEn:
          'Interactive Walkthrough: Switching presence status from the dock, testing a sound pack, and previewing the frosted Profile Card.',
      },
    ],
  },
  {
    id: 'realms-manifesto',
    order: 6,
    categoryKey: 'manifesto',
    categoryTr: 'Realms Manifestosu',
    categoryEn: 'Realms Manifesto',
    dateTr: '17 Aralık 2026',
    dateEn: 'December 17, 2026',
    readTimeMin: 7,
    authorTr: 'Realms Kurucu Ekibi',
    authorEn: 'Realms Founding Team',
    authorRoleTr: 'Ürün Felsefesi & Topluluk İlkeleri',
    authorRoleEn: 'Product Philosophy & Craft',
    titleTr: 'Realms Manifestosu: Neden Ödeme Duvarı (Paywall) ve Rozet Kalabalığı Yok?',
    titleEn: 'The Realms Manifesto: Why We Refuse Paywalls and Badge Clutter',
    shortTitleTr: 'Realms Manifestosu: Ödeme Duvarına Hayır',
    shortTitleEn: 'Realms Manifesto: No Paywalls, No Clutter',
    deckTr:
      'Diğer sohbet platformları profil bannerını, hareketli avatarı, sunucu kapağını ve temel ses paketlerini aylık aboneliklerin arkasına kilitlerken biz tam tersini seçtik: kendini ifade etmek bir lüks değil, sohbetin doğal parçasıdır.',
    deckEn:
      'While legacy chat apps lock profile banners, animated assets, server covers, and clean personalization behind monthly subscriptions and shop popups, Realms makes expression free and clutter-free by default.',
    cardSurface: '#E5DCFF',
    cardInk: '#170B38',
    accentColor: '#8B5CF6',
    sections: [
      {
        id: 'odeme-duvari-tuzagi',
        headingTr: 'Bir Profil Bannerı İçin Neden Abonelik İsteniyor?',
        headingEn: 'Why Did Chat Apps Put Basic Self-Expression Behind a Paywall?',
        paragraphsTr: [
          'Son birkaç yılda sıradan sohbet uygulamalarını açtığınızda hissettiğiniz ilk şey artık arkadaşlarınızın yazdıkları değil; köşeden fırlayan hediye bildirimleri, "kilidi açmak için yükselt" afişleri, profil çerçevesi mağazaları ve sunucu takviyesi isteyen kilit simgeleri oldu. Profilinize geniş bir banner koymak, sunucunuza güzel bir kapak eklemek ya da bir fotoğrafı sıkıştırmadan göndermek bile katmanlı bir abonelik paketinin parçası haline getirildi.',
          'Bu yaklaşım toplulukları sessizce iki sınıfa ayırıyor: ödeme yapanlar ve soluk, kısıtlı varsayılan kutulara mahkum edilenler. Sunucu sahibi topluluğuna özen göstermek istediğinde karşısına "önce şu kadar boost topla" engeli çıkıyor. Oyuncular veya arkadaş grupları ise kendi küçük alanlarını bile özgürce süsleyemiyor.',
          'Realms tam bu noktada çizgiyi çekiyor. Bir kullanıcının profil bannerı, özel renk paleti, sunucu ikonu, sunucu kapak görseli ve ses paketi bizim gözümüzde ekstra satılacak bir "premium özellik" değil; sağlıklı bir dijital mekanın temel hakkıdır.',
        ],
        paragraphsEn: [
          'Open most modern chat platforms today and the first thing competing for your attention is rarely your friends—it is a maze of shop banners, Nitro upsell modals, boost progress bars, and locked customization buttons. Something as simple as adding a profile banner, giving your server a cover image, or customizing audio cues became gated behind recurring monthly tiers.',
          'That business model quietly splits every community into two tiers: paying subscribers and everyone else stuck with muted, restricted defaults. Even small friend groups cannot personalize their own hangout without running into artificial locks.',
          'Realms draws a clean line. Your profile banner, adaptive frosted card theme, server artwork, and sound studio belong to everyone by default—not behind a checkout screen.',
        ],
        pullQuoteTr:
          'İnsanların kendini ifade etme araçlarını kilitleyip sonra anahtarını kiraya vermek topluluk değil, vitrin satışıdır.',
        pullQuoteEn:
          'Locking away everyday expression only to rent back the keys turns a hangout into a storefront.',
      },
      {
        id: 'rozet-ve-magaza-yorgunlugu',
        headingTr: 'Rozet Enflasyonu Yerine Okunabilir Sohbet',
        headingEn: 'Readable Conversation Over Badge Inflation',
        paragraphsTr: [
          'Diğer platformlardaki bir başka sessiz hastalık da "görsel gürültü"dür. Tek bir kullanıcı adının yanında beş farklı simge, yanıp sönen klan etiketleri, abonelik rozetleri, görev nişanları ve animasyonlu isim plakaları üst üste bindiğinde asıl okumanız gereken mesaj satırı ekranda kayboluyor. Sohbet penceresi sakin bir buluşma noktası olmaktan çıkıp neon tabela panosuna dönüyor.',
          'Realms’te bilinçli olarak bunun tam tersini inşa ettik. Sohbet akışında ve üye listesinde bir kişinin rolünü ya da yetkisini anlamak için üç tane kutucuk veya parlak madalya saymanıza gerek yok: kullanıcının adı doğrudan rolünün rengini alır. Fazladan ikon çöplüğü yok, kullanıcı adı satırını şişiren reklam etiketi yok.',
          'Profil kartları da aynı dinginliği korur. Kartı açtığınızda karşınıza "Hediye Gönder" ya da "Görev Tamamla" butonları değil; sadece o kişinin seçtiği görsel atmosfer, banner renginden süzülen buzlu cam derinliği ve kendi yazdığı birkaç cümle çıkar.',
        ],
        paragraphsEn: [
          'A second epidemic across competing platforms is relentless visual noise. When every username carries four icons, animated nameplates, clan tags, boost crystals, and quest badges, the actual conversation disappears underneath decorative clutter.',
          'Realms rejects badge inflation completely. In chat feeds and member lists alike, authority and identity show cleanly through the color of a member’s display name—never through stacked icon pills or noisy flair.',
          'Profile cards keep that exact restraint. Opening someone’s card never ambushes you with "Gift Subscription" banners or limited-time shop drops—just their artwork, a frosted-glass backdrop derived from their chosen palette, and their bio.',
        ],
      },
      {
        id: 'ucretsiz-kalmaya-devam-edecekler',
        headingTr: 'Realms’te Kutudan Çıktığı Gibi Ücretsiz Olanlar',
        headingEn: 'What Stays Free Out of the Box on Realms',
        paragraphsTr: [
          'Başka yerlerde tek tek ödeme duvarına dönüştürülen birçok detayı Realms’in çekirdeğine ilk günden ücretsiz olarak yerleştirdik. Her kullanıcı kendi profil görselini ve geniş bannerını yükleyebilir, kartın renk uyumunu canlı önizleyebilir ve dört farklı Web Audio ses paketinden dilediğini seçebilir.',
          'Aynı özgürlük sunucu sahipleri için de geçerlidir. İstediğiniz kadar kategori ve kanal düzenleyin, sunucunuza özel banner ve ikon yükleyin, sınırsız rol ve renk tanımlayın, grup DM odaları kurun. Hiçbir yerde "Sunucu Seviyesi 2 gerekiyor" uyarısıyla karşılaşmazsınız.',
        ],
        paragraphsEn: [
          'Features that competitors lock behind boost levels and monthly tiers ship straight inside Realms for every member. Upload custom avatars and wide banners, preview your color-matched frosted profile card live, and switch freely between all four synthesized Web Audio sound packs.',
          'Server owners enjoy the exact same freedom: organize categories cleanly, upload custom server icons and cover banners, craft unlimited colored roles, and spin up group DMs without ever seeing a "Level 2 Boost Required" prompt.',
        ],
      },
      {
        id: 'sohbetin-gelecegi-icin-soz',
        headingTr: 'Gürültüsüz, Özgür ve Gerçekçi Bir Söz',
        headingEn: 'A Quieter, More Honest Promise for Digital Hangouts',
        paragraphsTr: [
          'Bizim hedefimiz ekranınıza daha fazla açılır pencere koymak değil, uygulamayı açtığınızda doğrudan sevdiklerinizin yanındaymış gibi hissetmenizi sağlamak. Tasarım kararlarımızı her zaman tek bir soruya göre veriyoruz: Bu eklenti sohbeti gerçekten güzelleştiriyor mu, yoksa sadece arayüzü mü kalabalıklaştırıyor?',
          'Cevap kalabalıklaştırmaksa, o özelliği Realms’e almıyoruz. Aşağıdaki canlı önizlemede hiçbir ödeme duvarı, mağaza pop-up’ı veya rozet yığını olmadan sade rol rengi ve renk uyumlu profil deneyiminin bir arada nasıl nefes aldığını görebilirsiniz.',
        ],
        paragraphsEn: [
          'Our goal is never to cram more popups or microtransactions onto your screen; it is to make every click feel calm, fast, and personal. Every design decision passes one simple filter: does this make conversation better, or does it just crowd the room?',
          'Below, you can see how Realms pairs clean role-tinted names, custom banners, and frosted profile cards into one breathable space—zero upsells, zero clutter.',
        ],
        embedDemoAfter: true,
        demoCaptionTr:
          'Uygulamalı Döngü: Ödeme duvarı veya rozet kalabalığı olmadan sunucu bannerı, rol rengi ve buzlu cam profil kartının bir arada çalışması.',
        demoCaptionEn:
          'Interactive Walkthrough: Server artwork, clean role-colored names, and adaptive frosted profile cards working together without paywalls or badge spam.',
      },
    ],
  },
];

export function getWhatsNewArticleById(id: string | null | undefined): WhatsNewArticle | undefined {
  if (!id) return undefined;
  return WHATSNEW_ARTICLES.find((a) => a.id === id);
}

export function getLocalizedText(locale: LocaleCode, tr: string, en: string): string {
  return locale === 'tr' ? tr : en;
}
