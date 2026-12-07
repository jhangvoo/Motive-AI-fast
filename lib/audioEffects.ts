
import { VoiceConfig } from '../types';

/**
 * Web Audio API utilities for advanced voice transformation.
 */

/**
 * Generates a simple impulse response for a reverb effect.
 */
function createImpulseResponse(audioContext: BaseAudioContext, duration: number, decay: number): AudioBuffer {
  const sampleRate = audioContext.sampleRate;
  const length = sampleRate * duration;
  const impulse = audioContext.createBuffer(2, length, sampleRate);
  
  for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
    const channelData = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const n = i / length;
      // White noise with exponential decay
      channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - n, decay);
    }
  }
  return impulse;
}

/**
 * Applies voice-specific effects to an audio Blob using Web Audio API.
 * Effects: BiquadFilter, Compressor, ConvolverNode, and custom modulations.
 */
export async function applyVoiceEffects(audioBlob: Blob, config: VoiceConfig): Promise<Blob> {
  const arrayBuffer = await audioBlob.arrayBuffer();
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
  
  // Use OfflineAudioContext for rendering to a new buffer
  const offlineCtx = new OfflineAudioContext(
    audioBuffer.numberOfChannels,
    audioBuffer.length,
    audioBuffer.sampleRate
  );
  
  const source = offlineCtx.createBufferSource();
  source.buffer = audioBuffer;
  
  // 1. BiquadFilter for primary EQ (Bass Boost, Lowpass, etc.)
  const primaryFilter = offlineCtx.createBiquadFilter();
  primaryFilter.type = config.filterType;
  primaryFilter.frequency.value = config.filterFrequency;
  primaryFilter.gain.value = config.bassBoost || config.highShelfBoost || config.midBoost || 0;
  
  // 2. Secondary Filter for specific boosts (e.g., Mid boost for Sarge/Epoch)
  const secondaryFilter = offlineCtx.createBiquadFilter();
  if (config.midBoost) {
    secondaryFilter.type = 'peaking';
    secondaryFilter.frequency.value = 3000;
    secondaryFilter.gain.value = config.midBoost;
  } else {
    secondaryFilter.type = 'allpass'; // No effect
  }

  // 3. DynamicsCompressorNode for power and consistency
  const compressor = offlineCtx.createDynamicsCompressor();
  compressor.threshold.value = -24;
  compressor.knee.value = 30;
  compressor.ratio.value = 12;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.25;
  
  // 4. ConvolverNode for reverb
  const reverb = offlineCtx.createConvolver();
  if (config.reverbAmount > 0) {
    reverb.buffer = createImpulseResponse(offlineCtx, 1.5 * config.reverbAmount, 2.0);
  } else {
    // If no reverb, we'll bypass it in the chain
  }
  
  // 5. Custom Effects (Crackle for Titan, Chorus for Sparkly)
  let lastNode: AudioNode = source;
  
  // Chain: source -> primaryFilter -> secondaryFilter -> compressor
  source.connect(primaryFilter);
  primaryFilter.connect(secondaryFilter);
  secondaryFilter.connect(compressor);
  lastNode = compressor;

  // Chorus Effect (Sparkly Coach)
  if (config.chorus) {
    const chorusDelay = offlineCtx.createDelay();
    chorusDelay.delayTime.value = 0.03; // 30ms delay
    
    const chorusLFO = offlineCtx.createOscillator();
    const chorusLFOGain = offlineCtx.createGain();
    chorusLFO.frequency.value = 1.5; // 1.5Hz modulation
    chorusLFOGain.gain.value = 0.002; // 2ms modulation depth
    
    chorusLFO.connect(chorusLFOGain);
    chorusLFOGain.connect(chorusDelay.delayTime);
    
    const chorusMix = offlineCtx.createGain();
    chorusMix.gain.value = 0.5;
    
    compressor.connect(chorusDelay);
    chorusDelay.connect(chorusMix);
    
    const finalMix = offlineCtx.createGain();
    compressor.connect(finalMix);
    chorusMix.connect(finalMix);
    
    lastNode = finalMix;
    chorusLFO.start(0);
  }

  // Add Reverb if needed
  if (config.reverbAmount > 0) {
    lastNode.connect(reverb);
    lastNode = reverb;
  }

  // 6. Output Gain
  const outputGain = offlineCtx.createGain();
  outputGain.gain.value = config.volume;
  
  lastNode.connect(outputGain);
  outputGain.connect(offlineCtx.destination);
  
  // 7. Oscillator for Crackle (Titan)
  if (config.crackle) {
    const osc = offlineCtx.createOscillator();
    const oscGain = offlineCtx.createGain();
    const oscFilter = offlineCtx.createBiquadFilter();
    
    osc.type = 'sawtooth';
    osc.frequency.value = 150; // Higher frequency for crackle
    oscGain.gain.value = 0.015;
    
    oscFilter.type = 'highpass';
    oscFilter.frequency.value = 2000; // Only high frequencies for crackle
    
    // Modulate frequency to create "unstable" crackle
    const lfo = offlineCtx.createOscillator();
    const lfoGain = offlineCtx.createGain();
    lfo.frequency.value = 30; // Fast modulation
    lfoGain.gain.value = 100;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    
    osc.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(offlineCtx.destination);
    
    osc.start(0);
    lfo.start(0);
  }

  source.start(0);
  const renderedBuffer = await offlineCtx.startRendering();
  
  return audioBufferToWav(renderedBuffer);
}

/**
 * Applies "Doc Doom" effects to an audio Blob using Web Audio API.
 * @deprecated Use applyVoiceEffects instead.
 */
export async function applyDocDoomEffects(audioBlob: Blob): Promise<Blob> {
  // Legacy support
  const docDoomConfig: VoiceConfig = {
    pitch: 0, rate: 0.65, volume: 1, bassBoost: 15, reverbAmount: 0.8,
    pauseMs: 1000, filterType: 'lowshelf', filterFrequency: 80
  };
  return applyVoiceEffects(audioBlob, docDoomConfig);
}

/**
 * Helper to convert AudioBuffer to WAV Blob.
 */
function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const outBuffer = new ArrayBuffer(length);
  const view = new DataView(outBuffer);
  const channels = [];
  let i;
  let sample;
  let offset = 0;
  let pos = 0;

  // write WAVE header
  setUint32(0x46464952);                         // "RIFF"
  setUint32(length - 8);                         // file length - 8
  setUint32(0x45564157);                         // "WAVE"

  setUint32(0x20746d66);                         // "fmt " chunk
  setUint32(16);                                 // length = 16
  setUint16(1);                                  // PCM (uncompressed)
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan);  // avg. bytes/sec
  setUint16(numOfChan * 2);                      // block-align
  setUint16(16);                                 // 16-bit (hardcoded)

  setUint32(0x61746164);                         // "data" - chunk
  setUint32(length - pos - 4);                   // chunk length

  // write interleaved data
  for(i = 0; i < buffer.numberOfChannels; i++)
    channels.push(buffer.getChannelData(i));

  while(pos < length) {
    for(i = 0; i < numOfChan; i++) {             // interleave channels
      sample = Math.max(-1, Math.min(1, channels[i][offset])); // clamp
      sample = (sample < 0 ? sample * 0x8000 : sample * 0x7FFF); // scale to 16-bit signed int
      view.setInt16(pos, sample, true);          // write 16-bit sample
      pos += 2;
    }
    offset++;                                     // next sample index
  }

  return new Blob([outBuffer], {type: "audio/wav"});

  function setUint16(data: number) {
    view.setUint16(pos, data, true);
    pos += 2;
  }

  function setUint32(data: number) {
    view.setUint32(pos, data, true);
    pos += 4;
  }
}

/**
 * Web Speech API implementation for Doc Doom.
 * This is a fallback or alternative as requested.
 */
export function speakDocDoom(text: string): void {
  if (!window.speechSynthesis) return;
  
  const utterance = new SpeechSynthesisUtterance(text);
  
  // Find deepest voice
  const voices = window.speechSynthesis.getVoices();
  const docDoomVoice = voices.find(v => 
    v.name.includes('Google UK English Male') || 
    v.name.includes('Microsoft David') || 
    v.name.includes('Male')
  ) || voices[0];
  
  utterance.voice = docDoomVoice;
  utterance.pitch = 0.1; // Lowest possible
  utterance.rate = 0.7;  // Slow and deliberate
  utterance.volume = 1.0;
  
  window.speechSynthesis.speak(utterance);
}
