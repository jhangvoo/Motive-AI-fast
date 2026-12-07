
import { VoiceCategory, VoiceProfile } from './types';

export const VOICE_PROFILES: VoiceProfile[] = [
  // MALE VOICES
  {
    id: VoiceCategory.DOC_DOOM_HINGLISH,
    name: 'Doc Doom (Nuclear Warlord)',
    description: 'Deep, intense, commanding nuclear warlord tone. (Male)',
    baseVoice: 'Fenrir', 
    icon: '☢️',
    tags: ['Male', 'Intense', 'Commanding'],
    config: {
      pitch: 0,
      rate: 0.65,
      volume: 1,
      bassBoost: 15,
      reverbAmount: 0.8,
      pauseMs: 1000,
      filterType: 'lowshelf',
      filterFrequency: 80
    }
  },
  {
    id: VoiceCategory.POWERFUL_MALE,
    name: 'The Titan',
    description: 'Powerful, heroic male voice. (Male)',
    baseVoice: 'Puck', 
    icon: '⚡',
    tags: ['Male', 'Heroic', 'Powerful'],
    config: {
      pitch: 0.1,
      rate: 0.8,
      volume: 1,
      bassBoost: 12,
      reverbAmount: 0.4,
      pauseMs: 600,
      filterType: 'lowshelf',
      filterFrequency: 100,
      crackle: true
    }
  },
  {
    id: VoiceCategory.CALM_MALE,
    name: 'Sage Mentor',
    description: 'Calm, wise, mentor-style male voice. (Male)',
    baseVoice: 'Kore', 
    icon: '🧘',
    tags: ['Male', 'Calm', 'Wise'],
    config: {
      pitch: 0.4,
      rate: 0.75,
      volume: 0.9,
      bassBoost: 0,
      reverbAmount: 0.3,
      pauseMs: 900,
      filterType: 'lowpass',
      filterFrequency: 800
    }
  },
  {
    id: VoiceCategory.CINEMATIC_NARRATOR,
    name: 'Epoch',
    description: 'Cinematic, dramatic, movie-trailer style male voice. (Male)',
    baseVoice: 'Fenrir', 
    icon: '📽️',
    tags: ['Male', 'Cinematic', 'Dramatic'],
    config: {
      pitch: 0.3,
      rate: 0.85,
      volume: 1,
      bassBoost: 8,
      reverbAmount: 0.5,
      pauseMs: 700,
      filterType: 'peaking',
      filterFrequency: 200,
      midBoost: 6 // Boost around 3kHz
    }
  },
  // FEMALE VOICES
  {
    id: VoiceCategory.ENERGETIC_FEMALE,
    name: 'Sparkly Coach',
    description: 'Energetic, motivating, upbeat female voice. (Female)',
    baseVoice: 'Zephyr', 
    icon: '✨',
    tags: ['Female', 'Energetic', 'Upbeat'],
    config: {
      pitch: 1.4,
      rate: 1.1,
      volume: 1,
      bassBoost: 0,
      reverbAmount: 0.2,
      pauseMs: 300,
      filterType: 'highshelf',
      filterFrequency: 4000,
      highShelfBoost: 8,
      chorus: true
    }
  },
  {
    id: VoiceCategory.SOFT_FEMALE,
    name: 'Gentle Soul',
    description: 'Soft, warm, emotionally soothing female voice. (Female)',
    baseVoice: 'Kore', 
    icon: '🌸',
    tags: ['Female', 'Soft', 'Warm'],
    config: {
      pitch: 1.1,
      rate: 0.85,
      volume: 0.85,
      bassBoost: 0,
      reverbAmount: 0.4,
      pauseMs: 800,
      filterType: 'lowpass',
      filterFrequency: 2000
    }
  },
  {
    id: VoiceCategory.AGGRESSIVE_COACH,
    name: 'Sarge',
    description: 'Aggressive, sharp, commanding female voice. (Female)',
    baseVoice: 'Charon', 
    icon: '🎖️',
    tags: ['Female', 'Aggressive', 'Commanding'],
    config: {
      pitch: 0.7,
      rate: 1.0,
      volume: 1,
      bassBoost: 0,
      reverbAmount: 0,
      pauseMs: 400,
      filterType: 'peaking',
      filterFrequency: 1000,
      midBoost: 10
    }
  },
  {
    id: VoiceCategory.NARRATIVE_FEMALE,
    name: 'Seraphina (Narrative Master)',
    description: 'Soft but confident, cinematic storytelling female voice. (Female)',
    baseVoice: 'Kore', 
    icon: '🎭',
    tags: ['Female', 'Cinematic', 'Narrative', 'Confident'],
    config: {
      pitch: 1.0,
      rate: 0.85,
      volume: 1,
      bassBoost: 5,
      reverbAmount: 0.3,
      pauseMs: 800,
      filterType: 'peaking',
      filterFrequency: 400,
      midBoost: 3
    }
  }
];

export const SCRIPT_TEMPLATES = [
  {
    title: 'The Silent Evolution',
    text: "The street scavenger was once a shadow in the rain. But shadows grow. Today, the rain-slicked obsidian surfaces yield to a new master. Witness the evolution of a street cat into a digital overlord. The phosphor-green HUD eyes see everything. There is no wasted motion. Only calculation."
  },
  {
    title: 'Warlord Commands',
    text: "LISTEN UP! MotiveAI is here to revolutionize the frame. Stand up, conquer your script, and let the neural engine bleed pure cinema!"
  },
  {
    title: 'The Titan Breath',
    text: "Every frame is a battle. Every line is a weapon. Standing here, with MotiveAI, we rewrite the rules of the silver screen."
  },
  {
    title: 'Sage Wisdom',
    text: "The motive behind the art is what defines the artist. Use this tool with intention. Let the voice guide your vision into reality."
  },
  {
    title: 'The Eternal Echo',
    text: "In a world forged in silence, one voice rises to shatter the void. Witness the awakening of a new legend. Experience the power, feel the intensity, and embrace the future. MotiveAI: The story begins with you."
  }
];
