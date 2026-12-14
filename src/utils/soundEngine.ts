import type { SoundPack, UserStatus } from '../shared/types';

const STATUS_SOUND_URLS: Record<UserStatus, string> = {
  online: '/assets/aistudio/status_online_realmsstyle_ad428225.mp3',
  idle: '/assets/aistudio/status_idle_realmsstyle_ba80cf86.mp3',
  dnd: '/assets/aistudio/status_do_not_disturb_realmsstyle_57ee2ef7.mp3',
  offline: '/assets/aistudio/status_invisible_offline_realmsstyle_0299a895.mp3',
};

class RealmsSoundEngine {
  private pack: SoundPack = 'obsidian';
  private volume = 0.65;
  private audioCache = new Map<string, HTMLAudioElement>();
  private preloadedStatus = false;

  public setConfig(pack: SoundPack, volume?: number) {
    this.pack = pack;
    if (typeof volume === 'number' && !Number.isNaN(volume)) {
      this.volume = Math.max(0, Math.min(1, volume));
    }
  }

  public getConfig(): { pack: SoundPack; volume: number } {
    return { pack: this.pack, volume: this.volume };
  }

  public preloadStatusSounds() {
    if (this.preloadedStatus || typeof Audio === 'undefined') return;
    this.preloadedStatus = true;
    for (const src of Object.values(STATUS_SOUND_URLS)) {
      try {
        if (!this.audioCache.has(src)) {
          const audio = new Audio(src);
          audio.preload = 'auto';
          audio.load();
          this.audioCache.set(src, audio);
        }
      } catch {
        // Ignore preload error
      }
    }
  }

  private playSoundFile(src: string) {
    if (this.pack === 'silent' || this.volume <= 0.001) return;
    try {
      let audio = this.audioCache.get(src);
      if (!audio) {
        audio = new Audio(src);
        audio.preload = 'auto';
        this.audioCache.set(src, audio);
      }
      audio.currentTime = 0;
      audio.volume = this.volume;
      audio.play().catch(() => {
        // Handle autoplay policy restriction gracefully
      });
    } catch {
      // Ignore audio playback error
    }
  }

  public playMessageReceive(_overridePack?: SoundPack) {
    this.playSoundFile('/assets/aistudio/RealmsNotificationSound_7a520887.mp3');
  }

  public playMessageSend(_overridePack?: SoundPack) {}

  public playFriendRequest(_overridePack?: SoundPack) {
    this.playSoundFile('/assets/aistudio/friend_request_realmsstyle_138015a5.mp3');
  }

  public playVoiceJoin(_overridePack?: SoundPack) {
    this.playSoundFile('/assets/aistudio/user_join_voice_realmsstyle_c3f8a0a2.wav');
  }

  public playVoiceLeave(_overridePack?: SoundPack) {
    this.playSoundFile('/assets/aistudio/user_leave_voice_realmsstyle_e984c278.mp3');
  }

  public playStreamStart() {
    this.playSoundFile('/assets/aistudio/stream_start_realmsstyle_61d485d2.wav');
  }

  public playStreamEnd() {
    this.playSoundFile('/assets/aistudio/stream_end_realmsstyle_d8cb7b64.wav');
  }

  public playMute(muted: boolean, _overridePack?: SoundPack) {
    if (muted) {
      this.playSoundFile('/assets/aistudio/realms_mute_sound_v2_54f73a4a.mp3');
    } else {
      this.playSoundFile('/assets/aistudio/realms_unmute_sound_e644ab7a.mp3');
    }
  }

  public playDeafen(_deafened: boolean, _overridePack?: SoundPack) {
    this.playSoundFile('/assets/aistudio/realms_deafen_sound_87c63eda.mp3');
  }

  public playServerDrive() {
    this.playSoundFile('/assets/aistudio/realms_drive_sound_6c9057f9.wav');
  }

  public playStatus(status: UserStatus) {
    this.playSoundFile(STATUS_SOUND_URLS[status]);
  }

  public playStatusOnline() {
    this.playSoundFile(STATUS_SOUND_URLS.online);
  }

  public playStatusIdle() {
    this.playSoundFile(STATUS_SOUND_URLS.idle);
  }

  public playStatusDnd() {
    this.playSoundFile(STATUS_SOUND_URLS.dnd);
  }

  public playStatusOffline() {
    this.playSoundFile(STATUS_SOUND_URLS.offline);
  }

  public playUiTick() {}
}

export const soundEngine = new RealmsSoundEngine();
