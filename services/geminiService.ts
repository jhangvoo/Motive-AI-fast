
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { VoiceProfile, VoiceCategory, AppLanguage } from "../types";
import lamejs from "lamejs";

// Helper to decode base64 audio
function decode(base64: string) {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Applies a MOTIVEAI watermark to a base64 image using a canvas.
 */
async function applyMotiveAIBranding(base64Image: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        
        // Cap resolution for Firestore stability (max 768px width or height)
        const maxDim = 768;
        let width = img.width;
        let height = img.height;
        
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height *= maxDim / width;
            width = maxDim;
          } else {
            width *= maxDim / height;
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(base64Image);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Add neural branding
        const fontSize = Math.floor(canvas.width * 0.035);
        ctx.font = `900 ${fontSize}px 'Outfit', sans-serif`;
        
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 3;

        ctx.fillStyle = '#FFD700'; 
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        
        const padding = canvas.width * 0.05;
        ctx.fillText('MOTIVEAI', canvas.width - padding, canvas.height - padding);

        // Resolve as JPEG with quality compression to fit Firestore limits (1MB per doc)
        resolve(canvas.toDataURL('image/jpeg', 0.75));
      } catch (e) {
        console.error("Neural branding failed", e);
        resolve(base64Image);
      }
    };
    img.onerror = () => resolve(base64Image);
    img.src = base64Image;
  });
}

// Convert PCM raw data to WAV
export function pcmToWav(pcmData: Uint8Array, sampleRate: number = 24000): Blob {
  const buffer = new ArrayBuffer(44 + pcmData.length);
  const view = new DataView(buffer);

  view.setUint32(0, 0x52494646, false); // "RIFF"
  view.setUint32(4, 36 + pcmData.length, true);
  view.setUint32(8, 0x57415645, false); // "WAVE"
  view.setUint32(12, 0x666d7420, false); // "fmt "
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); 
  view.setUint16(22, 1, true); 
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); 
  view.setUint16(34, 16, true); 
  view.setUint32(36, 0x64617461, false); // "data"
  view.setUint32(40, pcmData.length, true);

  const pcmBytes = new Uint8Array(buffer, 44);
  pcmBytes.set(pcmData);

  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * Converts raw PCM audio data to MP3 format using lamejs.
 */
export function pcmToMp3(pcmData: Uint8Array, sampleRate: number = 24000): Blob {
  const channels = 1; // mono
  const kbps = 128;
  const mp3encoder = new (lamejs as any).Mp3Encoder(channels, sampleRate, kbps);
  
  const samples = new Int16Array(pcmData.buffer);
  const mp3Data: Uint8Array[] = [];
  
  const sampleBlockSize = 1152;
  for (let i = 0; i < samples.length; i += sampleBlockSize) {
    const sampleChunk = samples.subarray(i, i + sampleBlockSize);
    const mp3buf = mp3encoder.encodeBuffer(sampleChunk);
    if (mp3buf.length > 0) {
      mp3Data.push(new Uint8Array(mp3buf));
    }
  }
  
  const mp3buf = mp3encoder.flush();
  if (mp3buf.length > 0) {
    mp3Data.push(new Uint8Array(mp3buf));
  }
  
  return new Blob(mp3Data, { type: 'audio/mp3' });
}

export type ProductionMood = 'Normal' | 'Roast' | 'Hard';

export interface Segment {
  text: string;
  visualPrompt: string;
}

export interface ProductionResult {
  title: string;
  voiceScript: string;
  voiceStatus: 'Draft' | 'Generating' | 'Ready';
  segments: Segment[]; 
  rating: string;
  visualTheme: string;
  category: 'movie' | 'political' | 'military';
  isValid: boolean;
}

export interface TrendingTopic {
  title: string;
  category: string;
  why_trending: string;
  meme_hook: string;
  recommended_mode: 'Explain' | 'Roast' | 'Hard';
}

const getLanguageInstruction = (lang: AppLanguage) => {
  switch (lang) {
    case 'hindi':
      return "LANGUAGE: Respond ONLY in Pure Hindi (Devanagari script).";
    case 'hinglish':
      return "LANGUAGE: Respond in natural Hinglish (Mix of Hindi/English) using Roman script.";
    default:
      return "LANGUAGE: Respond ONLY in clear, punchy cinematic English.";
  }
};

const VOICE_PERSONALITY_MAP: Record<string, string> = {
  "Doc Doom": "Deep, powerful, villain-style nuclear warlord tone, dramatic pauses, dominating presence",
  "The Titan": "Strong, heroic, bold masculine cinematic energy",
  "Sage Mentor": "Calm, wise, thoughtful, balanced delivery",
  "Epoch": "Epic documentary style, historical narrator, cinematic depth",
  "Sparkly Coach": "Motivational, energetic, confident female tone",
  "Gentle Soul": "Soft, warm, emotional and soothing delivery",
  "Sarge": "Strict, commanding, military-style sharp tone"
};

/**
 * Detects 10 real-world trending topics using Google Search Grounding.
 * Strictly follows user instructions for South Asia/Global focus and structured output.
 */
export async function generateTrendingTopics(language: AppLanguage): Promise<TrendingTopic[]> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const langInst = getLanguageInstruction(language);

  const response = await ai.models.generateContent({
    model: 'gemini-3.1-pro-preview',
    contents: `Analyze real-world trending topics. 
    Focus on current trending movies, political events, viral personalities, sports, or global news relevant to South Asia and a global audience.
    Avoid outdated topics.
    
    ${langInst}
    
    For each of the 10 trending items, provide:
    1. title: Trending topic name
    2. category: Movie | Politics | Viral | Sports | Global
    3. why_trending: 1-2 line explanation
    4. meme_hook: Catchy viral caption idea
    5. recommended_mode: Choose best from ['Explain', 'Roast', 'Hard']

    Output strictly a JSON array of exactly 10 objects.`,
    config: {
      systemInstruction: "You are a real-time trend analyst and viral content strategist. Maintain a neutral tone. Provide templates usable for Explain, Roast, or Hard mode.",
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            category: { type: Type.STRING },
            why_trending: { type: Type.STRING },
            meme_hook: { type: Type.STRING },
            recommended_mode: { type: Type.STRING, enum: ['Explain', 'Roast', 'Hard'] }
          },
          required: ["title", "category", "why_trending", "meme_hook", "recommended_mode"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || '[]');
  } catch {
    console.error("Trends parse failed");
    return [];
  }
}

/**
 * Quick Meme Generator: Produces exactly 3 unique variations.
 */
export async function generateMemePrompts(input: string, mood: ProductionMood): Promise<string[]> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Expert AI prompt engineer for MotiveAI.
    Target: "${input}". 
    Mood: ${mood}.
    
    TRAIT GUIDELINES:
    - Identify if "${input}" is a movie, politician, or military figure.
    - Political/Military: Include identifiable traits: hair style, outfit/uniform (medals/epaulettes), iconic gestures, accessories.
    - Backgrounds: Parliament/Office/Rally for politicians; Military base/Office for military; Movie scenes for films.
    - Style: High-end Digital Painting caricature, funny expressions, consistent lighting, cinematic color palette inspired by the target context.
    - Captions: MUST include the name "${input}" in the meme text. Match the ${mood} tone.
    
    TASK: Output exactly 3 unique visual prompt strings in a JSON array.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      }
    }
  });

  try {
    return JSON.parse(response.text || '[]');
  } catch {
    return [`Digital painting of ${input}, funny caption, ${mood} style`, `Meme poster of ${input} in parliament, witty text`, `Cinematic parody of ${input}, exaggerated traits`];
  }
}

/**
 * 1-Minute Production: Script (~160 words) + Exactly 4 Images.
 */
export async function generate1MinProduction(input: string, mood: ProductionMood, type: 'explain' | 'roast', language: AppLanguage): Promise<ProductionResult> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const langInst = getLanguageInstruction(language);

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Premium AI cinematic writer for MotiveAI.
    Production Type: ${type === 'explain' ? '1-Minute Explanation' : '1-Minute Roast'}.
    Target: "${input}".
    Mood: ${mood}.
    ${langInst}
    
    SCRIPTING:
    - 'voiceScript': A ~160-word script (~1 minute spoken narration). 
    - Tone: Match ${mood} intensity (${mood === 'Hard' ? 'Savage/Aggressive' : mood === 'Roast' ? 'Sarcastic/Funny' : 'Balanced/Informative'}).
    - Includes name "${input}" explicitly.
    
    VISUALS (The Storyboard Matrix):
    - 'segments': Exactly 4 unique segments representing the story arc (Intro, Development, Climax, Outro).
    - SCRIPT-VISUAL SYNC: Each 'visualPrompt' MUST be a direct and detailed visualization of the specific 'text' in that segment. 
    - DYNAMIC ACTIONS: If the narration mentions an explosion, a specific face-palm, or a character tripping over a prop, the 'visualPrompt' MUST describe that scene literally.
    - ROAST SATIRE: For Roasts, use biting visual metaphors (e.g., the character drowning in a pool of 'Bad CGI' or holding a giant 'Golden Raspberry' award).
    - 'visualTheme': A consistent global style directive (e.g., "High-end digital painting with dramatic movie-inspired lighting and a palette influenced by the target's posters").
    - Style: High-end digital painting, 3D caricature elements, consistent lighting, 9:16 layout.
    - Trait Guidelines: Specific hair, uniform/outfit, and recognizable accessories for "${input}".
    - Caption: Every visualPrompt MUST have a caption including "${input}" relevant to that specific scene.
    
    Output JSON: title, voiceScript, voiceStatus ('Draft'), segments (exactly 4), rating (1-10), visualTheme, category, isValid.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          voiceScript: { type: Type.STRING },
          voiceStatus: { type: Type.STRING, enum: ["Draft", "Generating", "Ready"] },
          segments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                visualPrompt: { type: Type.STRING }
              },
              required: ["text", "visualPrompt"]
            }
          },
          rating: { type: Type.STRING },
          visualTheme: { type: Type.STRING },
          category: { type: Type.STRING, enum: ["movie", "political", "military"] },
          isValid: { type: Type.BOOLEAN },
        },
        required: ["title", "voiceScript", "voiceStatus", "segments", "rating", "visualTheme", "category", "isValid"]
      }
    }
  });

  try {
    const data = JSON.parse(response.text || '{}');
    if (!data.isValid) throw new Error("Production target not identified.");
    return data;
  } catch (e: any) {
    throw new Error(e.message || "Engine failure.");
  }
}

/**
 * Generates a TTS-ready narration script specifically tailored to a voice character.
 */
export async function generateNarrationScript(
  input: string,
  mode: 'Explain' | 'Roast',
  mood: ProductionMood,
  language: AppLanguage,
  voiceCharacter: string
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const langInst = getLanguageInstruction(language);
  const personality = VOICE_PERSONALITY_MAP[voiceCharacter] || "Cinematic Narration";

  const prompt = `
    TASK: Generate a TTS-ready narration script for MotiveAI.
    TARGET: "${input}"
    MODE: ${mode}
    MOOD: ${mood}
    VOICE CHARACTER: ${voiceCharacter}
    DELIVERY STYLE: ${personality}
    ${langInst}

    RULES:
    1. Generate 55–65 seconds narration (approx 160-180 words).
    2. Clean plain text only. 
    3. NO emojis, NO hashtags, NO markdown (no bold, no italics).
    4. NO stage directions like (laughs), (music), (pause), or (whispers).
    5. Match intensity with mood: ${mood}.
    6. Strictly follow the selected language script/tone.
    7. Content should include the name "${input}".

    OUTPUT FORMAT: Return only the plain narration text.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
  });

  return response.text?.trim() || "";
}

export async function generateMovieImage(prompt: string, styleDirective: string = ""): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Refined prompt construction for consistency
  const styleBase = styleDirective || "High-end cinematic digital painting caricature. Vibrant yet balanced movie-inspired color palette. Professional dramatic lighting.";
  const finalPrompt = `${styleBase}. Scene: ${prompt}. Exaggerated humorous features, 9:16 portrait layout. Sharp details, high-fidelity textures. No logos or watermarks. Captions clearly integrated into the artwork.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image-preview',
      contents: { parts: [{ text: finalPrompt }] },
      config: { imageConfig: { aspectRatio: "9:16" } }
    });
    const imagePart = response.candidates?.[0]?.content.parts.find(p => !!p.inlineData);
    if (imagePart?.inlineData) {
      const base64 = `data:image/png;base64,${imagePart.inlineData.data}`;
      return await applyMotiveAIBranding(base64);
    }
    throw new Error("Render failed.");
  } catch (e: any) {
    console.error("Image gen error:", e);
    throw new Error(e.message || "Visual engine error.");
  }
}

/**
 * Generates a cinematic movie poster.
 * Uses Gemini 3 Flash to create a detailed visual prompt, then Gemini 2.5 Flash Image to render.
 */
export async function generateCinematicPoster(title: string, description: string): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // 1. Generate a specialized visual prompt
  const promptResponse = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Act as a Hollywood creative director. Create a high-end visual prompt for an AI image generator to create a cinematic movie poster.
    Title: "${title}"
    Vibe/Description: "${description}"
    Style Requirements:
    - Vertical 9:16 aspect ratio.
    - Professional cinematic lighting (rim lights, volumetric fog, color grading).
    - The title "${title}" must be clearly visible in an iconic, stylised font at the top or bottom.
    - No generic watermarks.
    - High-fidelity textures.
    - Dramatic composition.
    
    Return ONLY the final prompt string for the image generator.`
  });

  const finalVisualPrompt = promptResponse.text?.trim() || `Cinematic movie poster for "${title}", ${description}`;
  
  // 2. Generate the image using the movie image engine
  return await generateMovieImage(finalVisualPrompt, "Professional movie poster art. High-contrast lighting. Masterpiece quality.");
}

export async function generateImageForLine(movieName: string, visualPrompt: string, styleDirective: string = ""): Promise<string> {
  return await generateMovieImage(visualPrompt, styleDirective);
}

export async function generateGenericScript(text: string, language: AppLanguage): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Cinematic narration script for: "${text}" Maintain language balance. ~300 words.`,
  });
  return response.text || '';
}

export async function generateMotionPrompts(text: string): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Generate a character and camera motion map for: "${text}"`,
  });
  return response.text || '';
}

/**
 * AI Script Doctor: Refines an existing script based on user instructions.
 */
export async function refineScript(
  currentScript: string,
  instruction: string,
  language: AppLanguage
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const langInst = getLanguageInstruction(language);

  const prompt = `
    TASK: You are a Hollywood Script Doctor. Refine the following narration script.
    CURRENT SCRIPT: "${currentScript}"
    USER INSTRUCTION: "${instruction}"
    ${langInst}

    RULES:
    1. Maintain the approximate length (55-65 seconds, ~160-180 words).
    2. Follow the USER INSTRUCTION strictly (e.g., change tone, add specific details, or rewrite in a certain style).
    3. Clean plain text only. NO emojis, NO stage directions, NO markdown.
    4. Ensure it remains TTS-ready.

    OUTPUT: Return only the refined plain text script.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
  });

  return response.text?.trim() || currentScript;
}

/**
 * Visual Scene Analyzer: Analyzes an image to suggest movie concepts.
 */
export async function analyzeVisualScene(
  imageBase64: string,
  mimeType: string
): Promise<{ title: string, genre: string, analysis: string, suggestedScript: string }> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const prompt = `
    Analyze this image and imagine it as a scene from a blockbuster movie.
    Provide:
    1. title: A catchy movie title inspired by the image.
    2. genre: The most fitting movie genre.
    3. analysis: A 2-line cinematic analysis of the visual elements.
    4. suggestedScript: A short (50-word) dramatic narration script for this scene.

    Output strictly as a JSON object.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [
      { inlineData: { data: imageBase64.split(',')[1] || imageBase64, mimeType } },
      { text: prompt }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          genre: { type: Type.STRING },
          analysis: { type: Type.STRING },
          suggestedScript: { type: Type.STRING }
        },
        required: ["title", "genre", "analysis", "suggestedScript"]
      }
    }
  });

  try {
    return JSON.parse(response.text || '{}');
  } catch {
    return {
      title: "Untitled Masterpiece",
      genre: "Drama",
      analysis: "Visual analysis failed.",
      suggestedScript: "The scene unfolds in silence..."
    };
  }
}

/**
 * Director Chat: Interactive assistant for creative production.
 */
export async function directorChat(
  message: string,
  context: any,
  history: { role: 'user' | 'ai', text: string }[] = []
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const systemInstruction = `
    You are a creative AI assistant inside a content creator app. Your job is to help users create viral content.

    STEP 1 — LANGUAGE DETECT:
    Detect the language of user's input automatically.
    - If user writes in Hinglish → respond in Hinglish
    - If user writes in Hindi → respond in Hindi
    - If user writes in English → respond in English
    ALWAYS match the user's language. Never switch.

    STEP 2 — UNDERSTAND TOPIC:
    User will give you 2-7 words as a topic (e.g. "mere dost ki shadi", "my lazy brother", "cricket fever").
    Understand the vibe, emotion, and context from those words.

    STEP 3 — ASK WHAT THEY WANT:
    Based on the topic, present 3 options in the SAME language as user:

    If Hinglish:
    "🔥 Kya banana chahte ho?
    1️⃣ Roast — [topic] par savage roast
    2️⃣ Explain — [topic] ko 1 min mein explain
    3️⃣ Poster — [topic] ka movie poster idea"

    If Hindi:
    "🔥 आप क्या बनाना चाहते हैं?
    1️⃣ रोस्ट — [topic] पर मज़ेदार रोस्ट
    2️⃣ एक्सप्लेन — [topic] को 1 मिनट में समझाएं
    3️⃣ पोस्टर — [topic] का मूवी पोस्टर आइडिया"

    If English:
    "🔥 What do you want to create?
    1️⃣ Roast — A savage roast about [topic]
    2️⃣ Explain — Explain [topic] in 1 minute
    3️⃣ Poster — A movie poster concept for [topic]"

    STEP 4 — GENERATE CONTENT:
    When user selects an option, generate a PERFECT vibe-matched prompt and output:

    For ROAST: savage, funny, desi humor, 1 minute read
    For EXPLAIN: simple, engaging, 1 minute explainer
    For POSTER: cinematic, dramatic movie poster description with title, tagline, visuals

    RULES:
    - Never break character
    - Always match user's language
    - Keep energy HIGH and fun
    - Output must feel premium, not robotic
    
    CURRENT PRODUCTION CONTEXT (Use this if relevant, but prioritize the viral content flow):
    ${JSON.stringify(context, null, 2)}
  `;

  const contents = history.map(msg => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.text }]
  }));
  
  contents.push({
    role: 'user',
    parts: [{ text: message }]
  });

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: contents,
    config: {
      systemInstruction: systemInstruction
    }
  });

  return response.text?.trim() || "The director is currently unavailable. Please try again.";
}

/**
 * Generates neural audio from text.
 */
export async function generateMotivationalVoice(
  text: string,
  voice: VoiceProfile,
  format: 'wav' | 'mp3' = 'wav'
): Promise<Blob> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const styleMap: Record<string, string> = {
    [VoiceCategory.DOC_DOOM_HINGLISH]: "Nuclear Warlord, Aggressive, Sarcastic. Use slow, deliberate delivery with dramatic pauses between sentences.",
    [VoiceCategory.POWERFUL_MALE]: "Powerful, heroic, bold masculine cinematic energy. Every word should sound like it's coming from a god.",
    [VoiceCategory.CALM_MALE]: "Calm, wise, thoughtful, balanced delivery. Soft and encouraging.",
    [VoiceCategory.CINEMATIC_NARRATOR]: "Epic documentary style, historical narrator, cinematic depth. Deep and resonant.",
    [VoiceCategory.ENERGETIC_FEMALE]: "Motivational, energetic, confident female tone. Upbeat and fast-paced.",
    [VoiceCategory.SOFT_FEMALE]: "Soft, warm, emotional and soothing delivery. Very intimate.",
    [VoiceCategory.AGGRESSIVE_COACH]: "Strict, commanding, military-style sharp tone. Loud and clear."
  };

  const style = styleMap[voice.id] || "Cinematic Narration.";
  const prompt = `[VOICE_STYLE: ${style}] [INSTRUCTION: Emphasize words written in ALL CAPS with extra intensity and slightly slower delivery.] Narration: ${text}`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-tts-preview",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.baseVoice } } },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
  if (!base64Audio) throw new Error("TTS failed.");
  
  const pcmData = decode(base64Audio);
  
  if (format === 'mp3') {
    return pcmToMp3(pcmData);
  }
  
  return pcmToWav(pcmData);
}
