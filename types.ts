
export enum VoiceCategory {
  POWERFUL_MALE = 'POWERFUL_MALE',
  CALM_MALE = 'CALM_MALE',
  ENERGETIC_FEMALE = 'ENERGETIC_FEMALE',
  SOFT_FEMALE = 'SOFT_FEMALE',
  AGGRESSIVE_COACH = 'AGGRESSIVE_COACH',
  CINEMATIC_NARRATOR = 'CINEMATIC_NARRATOR',
  DOC_DOOM_HINGLISH = 'DOC_DOOM_HINGLISH',
  NARRATIVE_FEMALE = 'NARRATIVE_FEMALE',
  CLONED = 'CLONED'
}

export type AppLanguage = 'english' | 'hindi' | 'hinglish';

export interface VoiceConfig {
  pitch: number;
  rate: number;
  volume: number;
  bassBoost: number;
  reverbAmount: number;
  pauseMs: number;
  filterType: BiquadFilterType;
  filterFrequency: number;
  highShelfBoost?: number;
  midBoost?: number;
  chorus?: boolean;
  crackle?: boolean;
}

export interface VoiceProfile {
  id: VoiceCategory;
  name: string;
  description: string;
  baseVoice: string; // The Gemini TTS voice name (Kore, Puck, etc.)
  icon: string;
  tags: string[];
  isCloned?: boolean;
  clonedAudioBlob?: Blob;
  settings?: GenerationSettings;
  config: VoiceConfig;
}

export interface GenerationSettings {
  speed: number;
  pitch: number;
  intensity: number; // 0 to 100
  emphasis: boolean;
  lowLatency?: boolean;
  socialMode?: boolean;
}
