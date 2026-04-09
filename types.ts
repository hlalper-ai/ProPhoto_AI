
export interface ProductImage {
  id: string;
  originalName: string;
  originalBase64: string;
  processedBase64?: string;
  dimensions?: string;
  ratio?: string;
  width?: number;
  height?: number;
  status: 'pending' | 'processing' | 'completed' | 'error';
  error?: string;
  isPortrait?: boolean;
  attempt?: number;
  maxAttempts?: number;
}

export type ImageResolution = "1K" | "2K" | "4K";

export type ProcessingMode = "PRODUCT" | "PORTRAIT";

export type ColorPreset = "NONE" | "ORIGINAL" | "WARM" | "COOL" | "VIBRANT" | "SOFT_GLOW" | "CLASSIC_BW";

export type ClarityLevel = "NET" | "SÜPER NET" | "ULTRA NET";

export type EnhancementLevel = "YOK" | "FILM" | "IŞILTI" | "TATLI" | "DOĞAL" | "İPEK" | "CAZIBE";

export type AngleMode = "ORIGINAL" | "CONTEXTUAL";

export type AppTab = "settings" | "preview" | "gallery";

export type ExportFormat = "PNG" | "JPG";

export type ProductBackdrop = 
  | "TRANSPARENT" 
  | "STUDIO_WHITE" 
  | "STUDIO_SOFT_GRAY"
  | "STUDIO_BLACK"
  | "MARBLE_WHITE" 
  | "WOOD_OAK" 
  | "MODERN_OFFICE" 
  | "LUXURY_SILK"
  | "CAFE_BOKEH"
  | "GARDEN_SOFT"
  | "CONCRETE_INDUSTRIAL"
  | "GRADIENT_SOFT";

export interface PortraitSettings {
  smoothing: number;
  teethWhitening: number;
  faceSlimming: number;
  eyeBagsReduction: boolean;
  eyeBagsReductionValue: number;
  blemishRemoval: boolean;
  skinTone: boolean;
  eyeBrightness: boolean;
  autoSmile: boolean;
  colorPreset: ColorPreset;
  clarity: ClarityLevel;
  enhancementLevel: EnhancementLevel;
}

export interface ProductSettings {
  backdrop: ProductBackdrop;
  angleMode: AngleMode;
  addShadow: boolean;
  addReflection: boolean;
  enhanceDetails: boolean;
}
