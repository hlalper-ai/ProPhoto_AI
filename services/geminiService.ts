import { GoogleGenAI } from "@google/genai";
import { ImageResolution, ProcessingMode, PortraitSettings, ProductSettings, ColorPreset, ClarityLevel, EnhancementLevel } from "../types";

export const processImage = async (
  base64Data: string,
  mode: ProcessingMode,
  options: {
    portraitSettings?: PortraitSettings;
    productSettings?: ProductSettings;
    resolution?: ImageResolution;
    ratio?: string;
    signal?: AbortSignal;
  }
): Promise<string> => {
  const resolution = options.resolution || "2K";
  const modelName = 'gemini-3.1-flash-image-preview';
  
  const ai = new GoogleGenAI({ 
    apiKey: process.env.API_KEY,
    httpOptions: { timeout: 300000 } // 5 minutes timeout for 4K generation
  });
  const cleanedBase64 = base64Data.split(',')[1] || base64Data;

  let taskDescription = "";

  if (mode === "PRODUCT") {
    const s = options.productSettings || { backdrop: "STUDIO_WHITE", angleMode: "ORIGINAL", addShadow: true, addReflection: false, enhanceDetails: true };
    
    const angleInstruction = s.angleMode === "ORIGINAL" 
      ? `[STRICT HORIZON LEVELING - ORIGINAL ANGLE MODE]: 
         1. [PRECİSE ROTATION ONLY]: Rotate the original photo slightly to align the product's base perfectly with the horizontal ground line. 
         2. [STRICT PROPORTION LOCK - DO NOT SQUASH]: You must NOT change the product's height-to-width ratio. Any vertical or horizontal distortion is FORBIDDEN.
         3. PERSPECTIVE PRESERVATION: Keep the exact 3D perspective of the original photo. Do not add hidden sides or warp the shape.
         4. BACKDROP: Place the product on a flat '${s.backdrop}' surface that matches the original camera height.`
      : `[CONTEXTUAL PERSPECTIVE SYNC - CONTEXTUAL ANGLE MODE]: 
         1. [ANGLE MATCH]: Generate the '${s.backdrop}' background to match the product's EXACT camera angle. If shot from above (top-down), the background must ONLY show the floor/surface. No distant horizons.
         2. [PRECİSE ROTATION]: Rotate the product slightly to level it with the generated surface plane.
         3. [STRICT PROPORTION LOCK]: Maintain 100% original aspect ratio. Do not make the product look shorter or flatter (No squashing).
         4. STAGING: Place the product naturally on the surface with realistic contact shadows at the base line.`;

    taskDescription = `TASK: HIGH-END PROFESSIONAL PRODUCT PHOTO ENHANCEMENT.
    
    [REALITY PRESERVATION]:
    - Maintain the exact physical shape, proportions, and identity of the product.
    - Preserve all original features, logos, colors, and textures.
    
    [SETTINGS TO APPLY]:
    - ENVIRONMENT: Set background to '${s.backdrop}'.
    ${angleInstruction}
    ${s.addShadow ? '- STAGING: Add high-quality ambient occlusion and contact shadows.' : '- STAGING: Do not add shadows.'} 
    ${s.addReflection ? '- REFLECTION: Add subtle, realistic reflections on the surface.' : '- REFLECTION: Do not add reflections.'}
    ${s.enhanceDetails ? '- QUALITY: Increase material definition, remove dust/noise, and sharpen edges.' : '- QUALITY: Keep original detail level.'}
    
    Match the background's perspective to the product's angle.`;
  } else {
    const s = options.portraitSettings || { 
      smoothing: 30, teethWhitening: 10, faceSlimming: 0, blemishRemoval: true, skinTone: true, 
      eyeBrightness: true, autoSmile: false, colorPreset: "ORIGINAL", clarity: "ULTRA NET", enhancementLevel: "DOĞAL"
    };

    const clarityInstruction = {
      "NET": "Enhance overall sharpness and clarity.",
      "SÜPER NET": "Significantly enhance sharpness, bringing out details in hair, eyes, and skin texture.",
      "ULTRA NET": "Maximize sharpness and resolution. Make the image ultra-crisp and highly detailed."
    }[s.clarity];

    let promptParts = [
      `Task: Enhance the provided photo's quality while strictly preserving ALL subjects' identities and original expressions. Ensure EVERY person in the photo (both men and women) receives equal enhancement and sharpness.`,
      ``,
      `MANDATORY CONSTRAINTS:`,
      `- DO NOT change any person's identity, facial structure, or age.`,
      `- DO NOT change the identity or style of the background or clothing. HOWEVER, YOU MUST ENHANCE AND SHARPEN THEM.`,
      `- STRICT POSITION & SIZE LOCK: DO NOT zoom in, crop, or change the position or size of any subject. The framing and composition MUST remain EXACTLY as in the original photo.`,
      `- NO HALLUCINATIONS: DO NOT add any new moles, freckles, spots, or marks to the skin. The skin must remain clean of new artifacts.`,
      (!s.autoSmile ? `- CRITICAL EXPRESSION LOCK: DO NOT ADD A SMILE. You MUST perfectly preserve the original mouth, lips, and expression. Do not alter the mood or facial expression in any way.` : `- Add a beautiful, natural smile to the subjects.`),
      (s.teethWhitening === 0 ? `- DO NOT alter teeth color. Keep the mouth exactly as it is in the original photo.` : `- TEETH WHITENING: Apply ${s.teethWhitening}% teeth whitening (only if already visible).`),
      (!s.eyeBrightness ? `- DO NOT change the eyes.` : `- Brighten the eyes slightly and ensure MAXIMUM SHARPNESS for the eyes of ALL subjects.`),
      (s.faceSlimming === 0 ? `- DO NOT alter the shape of any face or jawline.` : `- FACE SLIMMING: Apply ${s.faceSlimming}% face slimming and jawline refinement. Make the face look noticeably slimmer and more contoured.`),
      (s.eyeBagsReduction ? `- UNDER-EYE CORRECTION: Flawlessly REMOVE any dark circles, wrinkles, or bags under the eyes. Apply a ${s.eyeBagsReductionValue}% smoothing effect specifically to the under-eye area to make it look completely rested, bright, and youthful. ABSOLUTELY DO NOT add or emphasize eye bags.` : `- DO NOT alter the under-eye area.`),
      ``,
      `ENHANCEMENTS TO APPLY:`,
      `- SHARPNESS: ${clarityInstruction}`,
      `  CRITICAL INSTRUCTION FOR ALL FACES (MEN AND WOMEN): You MUST apply EXTREME MICRO-CONTRAST and HIGH-FREQUENCY SHARPENING to the eyes, irises, eyelashes, eyebrows, lips, and teeth of ALL people in the photo. Imagine applying a high-end 8K macro beauty retouch. The facial features MUST look incredibly crisp, detailed, and high-definition IN PLACE, without zooming in or altering the framing.`,
      `  CRITICAL INSTRUCTION FOR CLOTHING AND OBJECTS: You MUST enhance the textures, details, and sharpness of ALL clothing, accessories (like guitars, jewelry, glasses), and objects in the photo. They must look ultra-crisp and high-definition without changing their original design or shape.`,
      `- COLOR TONE: Apply a "${s.enhancementLevel}" color grading.`
    ];

    if (s.smoothing > 0) promptParts.push(`- SKIN: Apply ${s.smoothing}% skin smoothing. CRITICAL: Apply smoothing ONLY to the skin/cheeks/forehead. You MUST retain high-frequency natural skin texture and pores. DO NOT blur the eyes, eyebrows, eyelashes, or lips. ALL facial features must remain ULTRA-SHARP.`);
    if (s.blemishRemoval) promptParts.push(`- BLEMISHES: Remove skin blemishes, acne, and spots. Keep the skin clear.`);

    taskDescription = promptParts.join('\n');
  }

  const config: any = {
    imageConfig: {
      aspectRatio: options.ratio || "1:1"
    }
  };

  if (modelName === 'gemini-3.1-flash-image-preview' || modelName === 'gemini-3-pro-image-preview') {
    config.imageConfig.imageSize = resolution;
  }

  try {
    let abortHandler: (() => void) | undefined;
    const abortPromise = new Promise<never>((_, reject) => {
      if (options.signal?.aborted) {
        reject(new Error("İşlem kullanıcı tarafından iptal edildi."));
      }
      abortHandler = () => reject(new Error("İşlem kullanıcı tarafından iptal edildi."));
      options.signal?.addEventListener('abort', abortHandler);
    });

    let attempt = 0;
    const maxAttempts = 8;

    while (attempt < maxAttempts) {
      let timeoutId: NodeJS.Timeout | undefined;
      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => reject(new Error("Timeout")), 300000); // 300 saniye zaman aşımı (4K için)
        });

        const response = await Promise.race([
          ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [
                { inlineData: { data: cleanedBase64, mimeType: 'image/png' } },
                { text: taskDescription },
              ],
            },
            config
          }),
          abortPromise,
          timeoutPromise
        ]);

        if (timeoutId) clearTimeout(timeoutId);

        if (options.signal && abortHandler) {
          options.signal.removeEventListener('abort', abortHandler);
        }

        const part = response.candidates?.[0]?.content.parts.find(p => p.inlineData);
        if (part?.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
        
        // If we get here, the model returned text instead of an image (likely a refusal or safety filter)
        const textPart = response.candidates?.[0]?.content.parts.find(p => p.text);
        if (textPart?.text) {
          console.error("Model returned text instead of image:", textPart.text);
          throw new Error("Yapay zeka bu görseli işleyemedi. Lütfen farklı bir görsel veya ayar deneyin.");
        }
        
        throw new Error("Görsel oluşturulamadı.");
      } catch (error: any) {
        if (timeoutId) clearTimeout(timeoutId);

        const errorString = typeof error === 'object' ? JSON.stringify(error, Object.getOwnPropertyNames(error)) : String(error);
        const errorMessage = error.message || errorString;

        // Don't retry if the user aborted
        if (errorMessage.includes("iptal edildi")) {
          throw error;
        }

        // Check for timeout or server busy errors
        if (
          errorMessage.includes("503") || 
          errorMessage.includes("502") || 
          errorMessage.includes("Deadline expired") || 
          errorMessage.includes("UNAVAILABLE") ||
          errorMessage.includes("504") ||
          errorMessage.includes("500") ||
          errorMessage.includes("fetch failed") ||
          errorMessage.includes("Timeout") ||
          errorMessage.includes("429")
        ) {
          attempt++;
          if (attempt < maxAttempts) {
            console.warn(`[Gemini API] Sunucu yoğun veya zaman aşımı, ${attempt}. deneme yapılıyor... Hata:`, errorMessage);
            
            // Otomatik çözünürlük düşürme (Fallback)
            if (config.imageConfig?.imageSize === "4K" && attempt >= 3) {
              console.warn("[Gemini API] 4K üretimi başarısız oldu, çözünürlük 2K'ya düşürülüyor...");
              config.imageConfig.imageSize = "2K";
            } else if (config.imageConfig?.imageSize === "2K" && attempt >= 6) {
              console.warn("[Gemini API] 2K üretimi başarısız oldu, çözünürlük 1K'ya düşürülüyor...");
              config.imageConfig.imageSize = "1K";
            }

            // Exponential backoff: 5s, 10s, 15s...
            await new Promise(resolve => setTimeout(resolve, 5000 * attempt));
            continue;
          } else {
            throw new Error(`Sunucu şu anda çok yoğun ve işlemi zamanında tamamlayamadı (${attempt} deneme yapıldı). Lütfen daha sonra tekrar deneyin.`);
          }
        }

        // If it's another type of error, throw immediately
        throw error;
      }
    }
  } catch (error: any) {
    if (error.message === "İşlem kullanıcı tarafından iptal edildi.") {
      throw error;
    }

    console.error("Gemini API Error:", error);
    
    let cleanMessage = "Sunucu ile iletişim kurulamadı veya işlem zaman aşımına uğradı. Lütfen tekrar deneyin.";
    
    if (error.message) {
      if (error.message.includes('{"error"')) {
        try {
          // Try to parse the JSON error from Gemini
          const errorObj = JSON.parse(error.message.substring(error.message.indexOf('{')));
          if (errorObj.error && errorObj.error.message) {
            cleanMessage = `API Hatası: ${errorObj.error.message}`;
          }
        } catch (e) {
          cleanMessage = error.message;
        }
      } else if (error.message.includes('502 Bad Gateway')) {
        cleanMessage = "Sunucu geçici olarak yanıt veremiyor (502 Bad Gateway). Lütfen biraz bekleyip tekrar deneyin.";
      } else if (error.message.includes('503 Service Unavailable') || error.message.includes('504 Gateway Time-out')) {
        cleanMessage = "Sunucu şu anda çok yoğun. Lütfen biraz bekleyip tekrar deneyin.";
      } else {
        cleanMessage = error.message;
      }
    }
    
    throw new Error(cleanMessage);
  }
};
