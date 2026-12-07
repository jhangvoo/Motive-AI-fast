import { useState, useCallback, useRef } from 'react';
import { VoiceProfile, VoiceConfig } from '../types';
import { applyVoiceEffects } from '../lib/audioEffects';
import { generateMotivationalVoice } from '../services/geminiService';

/**
 * Hook for advanced cinematic voice synthesis.
 * Handles sentence splitting, voice-specific pauses, and Web Audio effects.
 */
export function useVoiceSynthesis() {
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  /**
   * Splits text into sentences by . ? !
   */
  const splitIntoSentences = (text: string): string[] => {
    return text.split(/([.?!])\s*/).reduce((acc: string[], curr, i, arr) => {
      if (i % 2 === 0) {
        if (curr.trim()) {
          const punctuation = arr[i + 1] || '';
          acc.push(curr.trim() + punctuation);
        }
      }
      return acc;
    }, []);
  };

  /**
   * Finds the best available system voice based on character priority.
   */
  const findBestSystemVoice = (profile: VoiceProfile): SpeechSynthesisVoice | null => {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) return null;

    const isMale = profile.tags.includes('Male');
    const isFemale = profile.tags.includes('Female');

    // Filter by gender and language
    const candidates = voices.filter(v => {
      const name = v.name.toLowerCase();
      if (isMale && (name.includes('male') || name.includes('david') || name.includes('mark') || name.includes('puck') || name.includes('fenrir'))) return true;
      if (isFemale && (name.includes('female') || name.includes('zira') || name.includes('susan') || name.includes('zephyr') || name.includes('kore'))) return true;
      return false;
    });

    // Sort by "depth" or "pitch" (estimated by name or order)
    candidates.sort((a, b) => {
      if (profile.name.includes('Doc Doom')) return a.name.length - b.name.length; // Just a heuristic
      return b.name.length - a.name.length;
    });

    return candidates[0] || voices[0];
  };

  /**
   * Synthesizes and plays text with character-specific effects and pauses.
   * Special logic for NARRATIVE content: chunks sentences to handle limits.
   */
  const speak = useCallback(async (text: string, profile: VoiceProfile, playbackSpeed: number = 1.0, volume: number = 1.0): Promise<Blob | null> => {
    if (isSynthesizing) return null;
    
    setIsSynthesizing(true);
    setError(null);
    abortControllerRef.current = new AbortController();

    const sentences = splitIntoSentences(text);
    const config = profile.config;
    const processedBlobs: Blob[] = [];
    
    // Chunk size for narrative: 2-3 sentences
    const isNarrative = profile.id === 'NARRATIVE_FEMALE';
    const chunkSize = isNarrative ? 2 : 1; 

    try {
      for (let i = 0; i < sentences.length; i += chunkSize) {
        if (abortControllerRef.current.signal.aborted) break;

        const chunk = sentences.slice(i, i + chunkSize).join(' ');
        
        // 1. Generate Base Audio
        let audioBlob: Blob | null = null;
        let retryCount = 0;
        const maxRetries = 2;

        while (retryCount <= maxRetries && !audioBlob) {
          try {
            audioBlob = await generateMotivationalVoice(chunk, profile, 'wav');
          } catch (e) {
            console.warn(`Chunk generation failed, attempt ${retryCount + 1}`, e);
            retryCount++;
            if (retryCount <= maxRetries) {
              await new Promise(resolve => setTimeout(resolve, 2000)); // Delay before retry
            }
          }
        }

        // 2. Fallback if still blocked
        if (!audioBlob) {
          console.warn("Switching to fallback voice for this chunk.");
          await new Promise<void>((resolve) => {
            const utterance = new SpeechSynthesisUtterance(chunk);
            utterance.voice = findBestSystemVoice(profile);
            utterance.pitch = config.pitch;
            utterance.rate = config.rate * playbackSpeed;
            utterance.volume = config.volume * volume;
            utterance.onend = () => resolve();
            window.speechSynthesis.speak(utterance);
          });
          continue;
        }

        // 3. Apply Web Audio Effects
        const processedBlob = await applyVoiceEffects(audioBlob, config);
        processedBlobs.push(processedBlob);
        const url = URL.createObjectURL(processedBlob);

        // 4. Play Chunk
        await new Promise<void>((resolve) => {
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.playbackRate = playbackSpeed;
          audio.volume = volume;
          audio.onplay = () => setIsPlaying(true);
          audio.onended = () => {
            setIsPlaying(false);
            URL.revokeObjectURL(url);
            resolve();
          };
          audio.play();
        });

        // 5. Flow/Narrative Pause
        const pauseTime = isNarrative ? 1200 : config.pauseMs;
        if (pauseTime > 0) {
          await new Promise(resolve => setTimeout(resolve, pauseTime / playbackSpeed));
        }
      }

      if (processedBlobs.length > 0) {
        return new Blob(processedBlobs, { type: 'audio/wav' });
      }
      return null;
    } catch (err) {
      console.error("Synthesis error:", err);
      setError("Narrative engine matrix failure.");
      return null;
    } finally {
      setIsSynthesizing(false);
      setIsPlaying(false);
    }
  }, [isSynthesizing]);

  const stop = useCallback(() => {
    abortControllerRef.current?.abort();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsSynthesizing(false);
  }, []);

  const [error, setError] = useState<string | null>(null);

  return { speak, stop, isSynthesizing, isPlaying, error };
}
