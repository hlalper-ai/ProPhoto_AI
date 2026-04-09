
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ProductImage, ImageResolution, ProcessingMode, PortraitSettings, ProductSettings, ProductBackdrop, ClarityLevel, EnhancementLevel, AppTab, ExportFormat, AngleMode } from './types';
import { processImage } from './services/geminiService';
import { fileToBase64, downloadImage, getImageInfo, downloadAsZip } from './utils/imageUtils';

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

const enhancementStyles: { id: EnhancementLevel; label: string; img: string }[] = [
  { id: "YOK", label: "YOK", img: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&h=100&fit=crop" },
  { id: "FILM", label: "FILM", img: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=100&h=100&fit=crop" },
  { id: "IŞILTI", label: "IŞILTI", img: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=100&h=100&fit=crop" },
  { id: "TATLI", label: "TATLI", img: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop" },
  { id: "DOĞAL", label: "DOĞAL", img: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop" },
  { id: "İPEK", label: "İPEK", img: "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=100&h=100&fit=crop" },
  { id: "CAZIBE", label: "CAZIBE", img: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop" }
];

interface BackdropConfig {
  id: ProductBackdrop;
  label: string;
  icon: string;
  isContextual?: boolean;
  requiresContextualAngle?: boolean;
}

const backdrops: BackdropConfig[] = [
  { id: "STUDIO_WHITE", label: "STÜDYO BEYAZ", icon: "⬜" },
  { id: "STUDIO_SOFT_GRAY", label: "YUMUŞAK GRİ", icon: "🌫️" },
  { id: "STUDIO_BLACK", label: "STÜDYO SİYAH", icon: "⬛" },
  { id: "MARBLE_WHITE", label: "MERMER", icon: "🏛️", isContextual: true },
  { id: "WOOD_OAK", label: "MEŞE AHŞAP", icon: "🪵", isContextual: true },
  { id: "MODERN_OFFICE", label: "MODERN OFİS", icon: "🏢", isContextual: true, requiresContextualAngle: true },
  { id: "LUXURY_SILK", label: "LÜKS İPEK", icon: "💎", isContextual: true },
  { id: "CAFE_BOKEH", label: "KAFE BOKEH", icon: "☕", isContextual: true, requiresContextualAngle: true },
  { id: "GARDEN_SOFT", label: "BAHÇE", icon: "🌿", isContextual: true, requiresContextualAngle: true },
  { id: "CONCRETE_INDUSTRIAL", label: "ENDÜSTRİYEL", icon: "🧱", isContextual: true },
  { id: "TRANSPARENT", label: "ŞEFFAF", icon: "🏁" },
  { id: "GRADIENT_SOFT", label: "GEÇİŞLİ", icon: "🌈" },
];

const ProcessingTimer = ({ onCancel }: { onCancel: () => void }) => {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setElapsed(p => p + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  let stage = "Bağlantı kuruluyor...";
  if (elapsed >= 2) stage = "Görsel analiz ediliyor...";
  if (elapsed >= 5) stage = "Yapay zeka işliyor...";
  if (elapsed >= 15) stage = "Yüksek çözünürlükte işleniyor...";
  if (elapsed >= 30) stage = "Detaylar iyileştiriliyor...";
  if (elapsed >= 45) stage = "Neredeyse bitti...";
  if (elapsed >= 60) stage = "2K/4K çözünürlük veya sunucu yoğunluğu nedeniyle işlem uzuyor, lütfen bekleyin...";
  if (elapsed >= 90) stage = "Hala işleniyor... Yüksek çözünürlüklü işlemler 2 dakikayı bulabilir.";

  return (
    <div className="flex flex-col items-center mt-6">
      <div className="text-zinc-300 text-sm mb-2 font-medium animate-pulse text-center px-4">{stage}</div>
      <div className="text-zinc-500 text-xs font-mono bg-zinc-900 px-3 py-1 rounded-full border border-zinc-800 mb-6">
        Geçen Süre: {elapsed} sn
      </div>
      <button 
        onClick={onCancel}
        className="px-6 py-2 bg-red-500/20 text-red-500 hover:bg-red-500/30 hover:text-red-400 border border-red-500/30 rounded-full text-xs font-black tracking-widest uppercase transition-all active:scale-95"
      >
        İşlemi İptal Et
      </button>
    </div>
  );
};

export default function App() {
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const dragCounter = useRef(0);
  const [activeTab, setActiveTab] = useState<AppTab>("preview");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("PNG");
  
  const [sliderPos, setSliderPos] = useState(0);
  const [mode, setMode] = useState<ProcessingMode>("PORTRAIT");
  const [resolution, setResolution] = useState<ImageResolution>("2K");
  const [expandedSetting, setExpandedSetting] = useState<string | null>(null);
  const [isEnhancementOpen, setIsEnhancementOpen] = useState(false);
  
  const [zoomScale, setZoomScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  
  const lastMousePos = useRef({ x: 0, y: 0 });
  const initialPinchDistance = useRef<number | null>(null);
  const initialZoomScale = useRef<number>(1);
  const imageWrapperRef = useRef<HTMLDivElement>(null); 
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeImage = images.find(img => img.id === activeId);
  const isAnyProcessing = images.some(img => img.status === 'processing');
  const selectedCount = selectedIds.size;

  const [portraitSettings, setPortraitSettings] = useState<PortraitSettings>({
    smoothing: 40, teethWhitening: 20, faceSlimming: 15, eyeBagsReduction: true, eyeBagsReductionValue: 25, blemishRemoval: true, skinTone: true, 
    eyeBrightness: true, autoSmile: false, colorPreset: "ORIGINAL", clarity: "ULTRA NET", enhancementLevel: "DOĞAL"
  });

  const [productSettings, setProductSettings] = useState<ProductSettings>({
    backdrop: "STUDIO_WHITE", angleMode: "ORIGINAL", addShadow: true, addReflection: false, enhanceDetails: true
  });

  const targetDimensions = useMemo(() => {
    if (!activeImage) return "";
    const base = resolution === "1K" ? 1024 : resolution === "2K" ? 2048 : 4096;
    const w = activeImage.width || 0;
    const h = activeImage.height || 0;
    if (w === 0 || h === 0) return "";
    let ratio = w / h;
    let nw, nh;
    if (w >= h) { nw = base; nh = Math.round(base / ratio); }
    else { nh = base; nw = Math.round(base * ratio); }
    return `${nw} x ${nh} PX`;
  }, [activeImage, resolution]);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio?.hasSelectedApiKey) {
        const has = await window.aistudio.hasSelectedApiKey();
        setHasKey(has);
      } else {
        setHasKey(true); // Fallback if not in AI Studio
      }
    };
    checkKey();
  }, []);

  useEffect(() => {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
    setSliderPos(0);
  }, [activeId]);

  const handleSelectKey = async () => {
    if (window.aistudio?.openSelectKey) {
      await window.aistudio.openSelectKey();
      setHasKey(true); // Assume success due to race condition
    }
  };

  const clearError = (id: string) => {
    setImages(prev => prev.map(img => img.id === id ? { ...img, status: 'idle', error: undefined } : img));
  };

  const toggleSelect = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedCount === images.length && images.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(images.map(img => img.id)));
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;
    const newImages: ProductImage[] = [];
    for (let i = 0; i < files.length; i++) {
      if (!files[i].type.startsWith('image/')) continue;
      const base64 = await fileToBase64(files[i]);
      const info = await getImageInfo(base64);
      const id = Math.random().toString(36).substr(2, 9);
      newImages.push({
        id, originalName: files[i].name, originalBase64: base64, dimensions: info.dimensions, ratio: info.ratio, width: info.width, height: info.height, status: 'pending'
      });
    }
    setImages(prev => [...prev, ...newImages]);
    if (!activeId && newImages.length > 0) setActiveId(newImages[0].id);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDraggingFile(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current === 0) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setIsDraggingFile(false);
    
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    
    const newImages: ProductImage[] = [];
    for (let i = 0; i < files.length; i++) {
      if (!files[i].type.startsWith('image/')) continue;
      const base64 = await fileToBase64(files[i]);
      const info = await getImageInfo(base64);
      const id = Math.random().toString(36).substr(2, 9);
      newImages.push({
        id, originalName: files[i].name, originalBase64: base64, dimensions: info.dimensions, ratio: info.ratio, width: info.width, height: info.height, status: 'pending'
      });
    }
    
    if (newImages.length > 0) {
      setImages(prev => [...prev, ...newImages]);
      if (!activeId) setActiveId(newImages[0].id);
    }
  };

  const processSingle = async (id: string, controller?: AbortController) => {
    const target = images.find(img => img.id === id);
    if (!target || target.status === 'processing') return;
    setImages(prev => prev.map(img => img.id === id ? { ...img, status: 'processing' } : img));
    try {
      const result = await processImage(target.originalBase64, mode, {
        portraitSettings: mode === "PORTRAIT" ? portraitSettings : undefined,
        productSettings: mode === "PRODUCT" ? productSettings : undefined,
        resolution,
        ratio: target.ratio,
        signal: controller?.signal,
        onAttempt: (attempt, maxAttempts) => {
          setImages(prev => prev.map(img => img.id === id ? { ...img, attempt, maxAttempts } : img));
        }
      });
      setImages(prev => prev.map(img => img.id === id ? { ...img, status: 'completed', processedBase64: result } : img));
    } catch (err: any) {
      if (err.message === "İşlem kullanıcı tarafından iptal edildi." || err.name === "AbortError") {
        setImages(prev => prev.map(img => img.id === id ? { ...img, status: 'pending', error: undefined } : img));
        return;
      }
      if (err.message?.includes("Requested entity was not found")) {
        setHasKey(false);
      }
      setImages(prev => prev.map(img => img.id === id ? { ...img, status: 'error', error: err.message } : img));
    }
  };

  const processSelected = async () => {
    const targets = images.filter(img => selectedIds.has(img.id) && img.status !== 'processing');
    if (targets.length === 0) return;
    
    abortControllerRef.current = new AbortController();
    for (const img of targets) {
      if (abortControllerRef.current?.signal.aborted) break;
      await processSingle(img.id, abortControllerRef.current);
    }
    abortControllerRef.current = null;
  };

  const deleteSingle = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setImages(prev => prev.filter(img => img.id !== id));
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (activeId === id) {
      const remaining = images.filter(img => img.id !== id);
      setActiveId(remaining.length > 0 ? remaining[0].id : null);
    }
  };

  const deleteSelected = () => {
    setImages(prev => prev.filter(img => !selectedIds.has(img.id)));
    if (activeId && selectedIds.has(activeId)) {
      const remaining = images.filter(img => !selectedIds.has(img.id));
      setActiveId(remaining.length > 0 ? remaining[0].id : null);
    }
    setSelectedIds(new Set());
  };

  const handleApply = () => {
    if (selectedCount > 0) {
      processSelected();
    } else if (activeId) {
      abortControllerRef.current = new AbortController();
      processSingle(activeId, abortControllerRef.current).finally(() => {
        abortControllerRef.current = null;
      });
    }
    setActiveTab("preview");
  };

  const handleCancelProcess = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const handleZoomToggle = () => {
    if (zoomScale > 1) {
      setZoomScale(1);
      setPanOffset({ x: 0, y: 0 });
    } else {
      setZoomScale(2.5);
    }
  };

  const downloadSelected = async () => {
    const completed = images.filter(img => selectedIds.has(img.id) && img.processedBase64);
    if (completed.length === 0) return;
    if (completed.length === 1) downloadImage(completed[0].processedBase64!, completed[0].originalName, exportFormat);
    else downloadAsZip(completed.map(img => ({ base64: img.processedBase64!, name: img.originalName })), exportFormat);
  };

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (!imageWrapperRef.current) return;
    
    if ('touches' in e && e.touches.length === 2) {
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const dist = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
      initialPinchDistance.current = dist;
      initialZoomScale.current = zoomScale;
      return;
    }

    const rect = imageWrapperRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    const currentSliderX = rect.left + (rect.width * (sliderPos / 100));
    const isOverHandle = Math.abs(clientX - currentSliderX) < 60; 
    
    if (isOverHandle && !isDraggingSlider) {
      setIsDraggingSlider(true);
    } else if (zoomScale > 1) {
      setIsPanning(true);
      lastMousePos.current = { x: clientX, y: clientY };
    }
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!imageWrapperRef.current) return;

    if ('touches' in e && e.touches.length === 2) {
      if (initialPinchDistance.current !== null) {
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        const dist = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
        const scale = dist / initialPinchDistance.current;
        const newZoom = Math.min(Math.max(1, initialZoomScale.current * scale), 5);
        setZoomScale(newZoom);
        if (newZoom === 1) {
            setPanOffset({ x: 0, y: 0 });
        }
      }
      return;
    }

    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;

    if (isDraggingSlider) {
      const rect = imageWrapperRef.current.getBoundingClientRect();
      const pos = ((clientX - rect.left) / rect.width) * 100;
      setSliderPos(Math.min(Math.max(pos, 0), 100));
    } else if (isPanning && zoomScale > 1) {
      const dx = clientX - lastMousePos.current.x;
      const dy = clientY - lastMousePos.current.y;
      setPanOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      lastMousePos.current = { x: clientX, y: clientY };
    }
  };

  const handleEnd = () => {
    setIsDraggingSlider(false);
    setIsPanning(false);
    initialPinchDistance.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!activeImage) return;
    const zoomSensitivity = 0.005;
    const delta = -e.deltaY * zoomSensitivity;
    const newZoom = Math.min(Math.max(1, zoomScale + delta), 5);
    
    setZoomScale(newZoom);
    if (newZoom === 1) {
      setPanOffset({ x: 0, y: 0 });
    }
  };

  const handleBackdropSelect = (b: BackdropConfig) => {
    const isGreenZone = b.requiresContextualAngle;
    const isRedZone = !b.requiresContextualAngle;
    
    // ORİJİNAL AÇI modunda Yeşil bölge (Ofis, Kafe, Bahçe) seçilemez
    if (productSettings.angleMode === "ORIGINAL" && isGreenZone) return;
    // BAĞLAMSAL AÇI modunda Kırmızı bölge (Stüdyo, Mermer vb) seçilemez
    if (productSettings.angleMode === "CONTEXTUAL" && isRedZone) return;
    
    setProductSettings(prev => ({ ...prev, backdrop: b.id }));
  };

  const activeColor = mode === 'PORTRAIT' ? 'rose' : 'blue';
  const activeHex = mode === 'PORTRAIT' ? '#f43f5e' : '#2563eb';

  if (hasKey === false) {
    return (
      <div className="flex flex-col items-center justify-center h-[100dvh] bg-black text-white p-6">
        <div className="max-w-md text-center space-y-6 bg-zinc-900 p-8 rounded-3xl border border-zinc-800">
          <div className="w-16 h-16 bg-blue-500/20 text-blue-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
          </div>
          <h2 className="text-xl font-black uppercase tracking-widest">API Anahtarı Gerekli</h2>
          <p className="text-sm text-zinc-400">
            Yüksek çözünürlüklü (1K, 2K, 4K) profesyonel fotoğraf işleme özellikleri için ücretli bir Google Cloud projesine ait Gemini API anahtarı gereklidir.
          </p>
          <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="text-blue-400 text-xs hover:underline block">
            Faturalandırma hakkında daha fazla bilgi edinin
          </a>
          <button 
            onClick={handleSelectKey}
            className="w-full py-4 bg-blue-600 text-white font-black rounded-xl uppercase tracking-widest hover:bg-blue-500 transition-all"
          >
            API Anahtarı Seç
          </button>
        </div>
      </div>
    );
  }

  if (hasKey === null) {
    return <div className="h-[100dvh] bg-black flex items-center justify-center"><div className="w-8 h-8 border-4 border-zinc-800 border-t-blue-500 rounded-full animate-spin"></div></div>;
  }

  return (
    <div 
      className="flex h-[100dvh] bg-black text-white overflow-hidden flex-col select-none relative pt-safe"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDraggingFile && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center border-4 border-dashed border-rose-500/50 m-4 rounded-3xl pointer-events-none">
          <div className="flex flex-col items-center animate-bounce">
            <div className="w-24 h-24 bg-rose-500/20 rounded-full flex items-center justify-center mb-6">
              <svg className="w-12 h-12 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            </div>
            <h2 className="text-3xl font-black tracking-widest uppercase text-white">FOTOĞRAFLARI BURAYA BIRAKIN</h2>
            <p className="text-zinc-400 mt-4 font-medium">Birden fazla fotoğraf yükleyebilirsiniz</p>
          </div>
        </div>
      )}
      <header className="h-16 shrink-0 border-b border-zinc-900 flex items-center justify-between px-6 bg-zinc-950 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-all duration-500" style={{ backgroundColor: activeHex, shadowColor: `${activeHex}33` }}>
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /></svg>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <h1 className="text-sm font-black text-white uppercase tracking-tighter">PROPHOTO AI</h1>
            <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10px] font-bold text-zinc-400">v1.5.0</span>
          </div>
        </div>

        {activeTab === 'preview' && activeImage && (
          <div className="flex flex-col items-center">
            <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest truncate max-w-[150px]">{activeImage.originalName}</span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[8px] font-bold text-zinc-500 uppercase">ORİJİNAL: {activeImage.dimensions}</span>
              <span className="text-[8px] font-black uppercase" style={{ color: activeHex }}>YENİ: {targetDimensions}</span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button onClick={handleZoomToggle} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase border transition-all ${zoomScale > 1 ? `bg-${activeColor}-500 border-${activeColor}-500 text-white shadow-lg` : 'border-zinc-800 text-zinc-500'}`} style={zoomScale > 1 ? {backgroundColor: activeHex, borderColor: activeHex} : {}}>ZOOM</button>
          <div className="flex bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
            {(['PNG', 'JPG'] as ExportFormat[]).map(f => (
              <button key={f} onClick={() => setExportFormat(f)} className={`px-3 py-1 text-[9px] font-black rounded-md transition-all ${exportFormat === f ? 'bg-zinc-700 text-white' : 'text-zinc-600'}`}>{f}</button>
            ))}
          </div>
        </div>
      </header>

      <div className="flex-1 relative flex flex-col lg:flex-row overflow-hidden">
        {/* SOL AYARLAR PANELİ */}
        <aside className={`${activeTab === 'settings' ? 'flex' : 'hidden lg:flex'} w-full lg:w-[420px] shrink-0 border-r border-zinc-900 flex-col bg-zinc-950 overflow-hidden z-40 absolute lg:relative inset-0`}>
          <div className="flex-1 overflow-y-auto p-5 space-y-7 pb-32 custom-scrollbar">
            <div className="flex bg-zinc-900 p-1.5 rounded-2xl">
              <button onClick={() => setMode("PORTRAIT")} className={`flex-1 py-3 text-[11px] font-black rounded-xl transition-all ${mode === "PORTRAIT" ? 'bg-zinc-700 text-white shadow-xl' : 'text-zinc-500'}`}>PORTRE</button>
              <button onClick={() => setMode("PRODUCT")} className={`flex-1 py-3 text-[11px] font-black rounded-xl transition-all ${mode === "PRODUCT" ? 'bg-zinc-700 text-white shadow-xl' : 'text-zinc-500'}`}>ÜRÜN</button>
            </div>

            <section>
              <label className="text-[10px] font-black text-zinc-600 uppercase mb-3 block px-1 tracking-widest">ÇÖZÜNÜRLÜK</label>
              <div className="flex bg-zinc-900 p-1 rounded-xl gap-1">
                {["1K", "2K", "4K"].map(r => (
                  <button key={r} onClick={() => setResolution(r as ImageResolution)} className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${resolution === r ? 'text-white shadow-md' : 'text-zinc-600'}`} style={resolution === r ? {backgroundColor: activeHex} : {}}>{r}</button>
                ))}
              </div>
            </section>

            {mode === "PORTRAIT" ? (
              <div className="space-y-6 animate-in fade-in duration-500">
                 <section>
                  <label className="text-[10px] font-black text-zinc-600 uppercase mb-3 block px-1 tracking-widest">NETLİK SEÇENEKLERİ</label>
                  <div className="flex bg-zinc-900 p-1 rounded-xl gap-1">
                    {(["NET", "SÜPER NET", "ULTRA NET"] as ClarityLevel[]).map(c => (
                      <button key={c} onClick={() => setPortraitSettings({...portraitSettings, clarity: c})} className={`flex-1 py-3 text-[9px] font-black rounded-lg transition-all ${portraitSettings.clarity === c ? 'bg-rose-500 text-white shadow-lg' : 'text-zinc-600'}`}>{c}</button>
                    ))}
                  </div>
                </section>

                <section className="bg-zinc-900/40 p-1 rounded-[2rem] border border-zinc-800">
                  <button onClick={() => setIsEnhancementOpen(!isEnhancementOpen)} className="w-full p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-rose-500/10 rounded-2xl flex items-center justify-center text-rose-500"><MagicIcon /></div>
                      <div className="text-left">
                        <p className="text-[11px] font-black uppercase">GÜZELLEŞTİRME</p>
                        <p className="text-[9px] font-bold text-rose-500 uppercase tracking-widest">{portraitSettings.enhancementLevel}</p>
                      </div>
                    </div>
                    <svg className={`w-5 h-5 text-zinc-600 transition-transform ${isEnhancementOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                  </button>
                  {isEnhancementOpen && (
                    <div className="p-4 pt-0 grid grid-cols-2 gap-4 animate-in fade-in zoom-in-95 duration-300">
                      {enhancementStyles.map((style) => (
                        <button key={style.id} onClick={() => { setPortraitSettings({...portraitSettings, enhancementLevel: style.id}); setIsEnhancementOpen(false); }} className="flex flex-col items-center gap-2">
                          <div className={`relative w-full aspect-square rounded-2xl overflow-hidden border-2 transition-all ${portraitSettings.enhancementLevel === style.id ? 'border-rose-500 scale-95 shadow-lg' : 'border-zinc-800 grayscale'}`}><img src={style.img} className="w-full h-full object-cover" alt={style.label} /></div>
                          <span className={`text-[9px] font-black tracking-widest uppercase ${portraitSettings.enhancementLevel === style.id ? 'text-rose-500' : 'text-zinc-600'}`}>{style.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <div className="space-y-3">
                  <Toggle color="rose" label="Cilt Kusurlarını Yok Et" checked={portraitSettings.blemishRemoval} onChange={v => setPortraitSettings({...portraitSettings, blemishRemoval: v})} description="Sivilce ve lekeleri temizler" icon={<FaceIcon/>} />
                  <Toggle color="rose" label="Gözaltı Torbasını Azalt" checked={portraitSettings.eyeBagsReduction} onChange={v => setPortraitSettings({...portraitSettings, eyeBagsReduction: v})} description={`Oran: %${portraitSettings.eyeBagsReductionValue}`} isExpandable={true} isExpanded={expandedSetting === 'eyebags'} onToggleExpand={() => setExpandedSetting(expandedSetting === 'eyebags' ? null : 'eyebags')} icon={<FaceIcon/>}>
                    <input type="range" min="0" max="100" value={portraitSettings.eyeBagsReductionValue} onChange={e => setPortraitSettings({...portraitSettings, eyeBagsReductionValue: parseInt(e.target.value)})} className="w-full accent-rose-500 mt-2 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer" />
                  </Toggle>
                  <Toggle color="rose" label="Pürüzsüzleştirme" checked={portraitSettings.smoothing > 0} onChange={v => setPortraitSettings({...portraitSettings, smoothing: v ? 40 : 0})} description={`Yoğunluk: %${portraitSettings.smoothing}`} isExpandable={true} isExpanded={expandedSetting === 'smoothing'} onToggleExpand={() => setExpandedSetting(expandedSetting === 'smoothing' ? null : 'smoothing')} icon={<SmileIcon/>}>
                    <input type="range" min="0" max="100" value={portraitSettings.smoothing} onChange={e => setPortraitSettings({...portraitSettings, smoothing: parseInt(e.target.value)})} className="w-full accent-rose-500 mt-2 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer" />
                  </Toggle>
                  <Toggle color="rose" label="Göz ve Cilt Işıltısı" checked={portraitSettings.eyeBrightness} onChange={v => setPortraitSettings({...portraitSettings, eyeBrightness: v})} description="Canlılık katar" icon={<MagicIcon/>} />
                  <Toggle color="rose" label="Diş Beyazlatma" checked={portraitSettings.teethWhitening > 0} onChange={v => setPortraitSettings({...portraitSettings, teethWhitening: v ? 20 : 0})} description={`Beyazlık: %${portraitSettings.teethWhitening}`} isExpandable={true} isExpanded={expandedSetting === 'teeth'} onToggleExpand={() => setExpandedSetting(expandedSetting === 'teeth' ? null : 'teeth')} icon={<FaceIcon/>}>
                    <input type="range" min="0" max="100" value={portraitSettings.teethWhitening} onChange={e => setPortraitSettings({...portraitSettings, teethWhitening: parseInt(e.target.value)})} className="w-full accent-rose-500 mt-2 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer" />
                  </Toggle>
                  <Toggle color="rose" label="Yüz İncelitme" checked={portraitSettings.faceSlimming > 0} onChange={v => setPortraitSettings({...portraitSettings, faceSlimming: v ? 15 : 0})} description={`İncelik: %${portraitSettings.faceSlimming}`} isExpandable={true} isExpanded={expandedSetting === 'slimming'} onToggleExpand={() => setExpandedSetting(expandedSetting === 'slimming' ? null : 'slimming')} icon={<FaceIcon/>}>
                    <input type="range" min="0" max="50" value={portraitSettings.faceSlimming} onChange={e => setPortraitSettings({...portraitSettings, faceSlimming: parseInt(e.target.value)})} className="w-full accent-rose-500 mt-2 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer" />
                  </Toggle>
                  <Toggle color="rose" label="Gülümseme (AI)" checked={portraitSettings.autoSmile} onChange={v => setPortraitSettings({...portraitSettings, autoSmile: v})} description="Doğal bir tebessüm ekler" icon={<SmileIcon/>} />
                </div>
              </div>
            ) : (
              <div className="space-y-6 animate-in fade-in duration-500">
                <section>
                  <label className="text-[10px] font-black text-zinc-600 uppercase mb-3 block px-1 tracking-widest">AÇI SEÇENEKLERİ</label>
                  <div className="flex bg-zinc-900 p-1 rounded-xl gap-1">
                    {(["ORIGINAL", "CONTEXTUAL"] as AngleMode[]).map(m => (
                      <button key={m} 
                        onClick={() => {
                          const nextMode = m;
                          const currentBackdrop = backdrops.find(b => b.id === productSettings.backdrop);
                          let nextBackdrop = productSettings.backdrop;
                          
                          // Mod değiştiğinde geçersiz bir arkaplan seçiliyse otomatik düzelt
                          if (nextMode === "ORIGINAL" && currentBackdrop?.requiresContextualAngle) {
                            nextBackdrop = "STUDIO_WHITE";
                          } else if (nextMode === "CONTEXTUAL" && !currentBackdrop?.requiresContextualAngle) {
                            nextBackdrop = "MODERN_OFFICE";
                          }
                          
                          setProductSettings({...productSettings, angleMode: nextMode, backdrop: nextBackdrop});
                        }} 
                        className={`flex-1 py-3 text-[9px] font-black rounded-lg transition-all ${productSettings.angleMode === m ? 'bg-blue-600 text-white shadow-lg' : 'text-zinc-600'}`}>
                        {m === "ORIGINAL" ? "ORİJİNAL AÇI" : "BAĞLAMSAL AÇI"}
                      </button>
                    ))}
                  </div>
                  <p className="text-[8px] font-bold text-zinc-500 mt-2 px-2 uppercase leading-relaxed">
                    {productSettings.angleMode === "ORIGINAL" 
                      ? "Çekim hatasını düzeltir, zemine paralel hizalar." 
                      : "Ürün açısına göre arka planı otomatik düzenler."}
                  </p>
                </section>

                <section>
                   <label className="text-[10px] font-black text-zinc-600 uppercase mb-4 block px-1 tracking-widest">ARKAPLAN SEÇİMİ</label>
                   <div className="grid grid-cols-3 gap-3">
                     {backdrops.map(b => {
                       const isGreenZone = b.requiresContextualAngle;
                       const isRedZone = !b.requiresContextualAngle;
                       
                       const isDisabled = 
                        (productSettings.angleMode === "ORIGINAL" && isGreenZone) ||
                        (productSettings.angleMode === "CONTEXTUAL" && isRedZone);

                       return (
                         <button 
                           key={b.id} 
                           onClick={() => handleBackdropSelect(b)} 
                           disabled={isDisabled}
                           className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all ${productSettings.backdrop === b.id ? 'border-blue-500 bg-blue-500/10 scale-95 shadow-lg' : 'border-zinc-800 hover:border-zinc-600 bg-zinc-900/40 opacity-70'} ${isDisabled ? 'opacity-10 cursor-not-allowed grayscale pointer-events-none' : ''}`}
                         >
                           <span className="text-xl mb-2">{b.icon}</span>
                           <span className="text-[8px] font-black uppercase tracking-tight text-center">{b.label}</span>
                         </button>
                       );
                     })}
                   </div>
                   <div className="mt-3 px-2 flex flex-col gap-1.5">
                     <p className={`text-[7px] font-bold uppercase transition-opacity ${productSettings.angleMode === "ORIGINAL" ? 'opacity-100 text-rose-500' : 'opacity-30'}`}>• KIRMIZI: ORİJİNAL AÇI İÇİN UYGUNDUR.</p>
                     <p className={`text-[7px] font-bold uppercase transition-opacity ${productSettings.angleMode === "CONTEXTUAL" ? 'opacity-100 text-emerald-500' : 'opacity-30'}`}>• YEŞİL: BAĞLAMSAL AÇI İÇİN UYGUNDUR.</p>
                   </div>
                 </section>
                 
                 <div className="space-y-3">
                    <Toggle color="blue" label="Gölge ve Işık Uyumu" checked={productSettings.addShadow} onChange={v => setProductSettings({...productSettings, addShadow: v})} description="Zemin uyumu sağlar" icon={<MagicIcon/>} />
                    <Toggle color="blue" label="Yüksek Keskinlik" checked={productSettings.enhanceDetails} onChange={v => setProductSettings({...productSettings, enhanceDetails: v})} description="Ürün dokusu artırılır" icon={<MagicIcon/>} />
                 </div>
              </div>
            )}
          </div>
          <div className="shrink-0 p-6 bg-zinc-950 border-t border-zinc-900">
            <button onClick={handleApply} disabled={isAnyProcessing || (!activeId && selectedCount === 0)} className={`w-full py-5 font-black rounded-2xl transition-all shadow-xl text-white uppercase active:scale-95`} style={{backgroundColor: activeHex}}>
              {isAnyProcessing ? 'İŞLENİYOR...' : (selectedCount > 1 ? `${selectedCount} GÖRSELİ UYGULA` : 'UYGULA')}
            </button>
          </div>
        </aside>

        {/* ANA ÖNİZLEME ALANI */}
        <main className={`${activeTab === 'preview' ? 'flex' : 'hidden lg:flex'} flex-1 relative flex-col bg-black overflow-hidden`}>
          <div className="flex-1 relative overflow-hidden flex items-center justify-center p-4 lg:p-12 touch-none" 
               onMouseDown={handleStart} onMouseMove={handleMove} onMouseUp={handleEnd} onMouseLeave={handleEnd}
               onTouchStart={handleStart} onTouchMove={handleMove} onTouchEnd={handleEnd} onTouchCancel={handleEnd}
               onWheel={handleWheel}>
            {activeImage && (
              <div ref={imageWrapperRef} className="relative rounded-3xl overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.6)] border border-zinc-900 bg-black touch-none" 
                   style={{ transform: `scale(${zoomScale}) translate(${panOffset.x / zoomScale}px, ${panOffset.y / zoomScale}px)`, transition: (isPanning || isDraggingSlider) ? 'none' : 'transform 0.4s cubic-bezier(0.2, 0, 0.2, 1)' }}>
                <div className="relative pointer-events-none">
                  <img src={activeImage.processedBase64 || activeImage.originalBase64} className="max-h-[70vh] w-auto block" alt="Result" />
                  <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}>
                    <img src={activeImage.originalBase64} className="h-full w-full object-contain" alt="Original" />
                  </div>
                  <div className="absolute top-0 bottom-0 w-[2px] bg-white/80 z-20" style={{ left: `${sliderPos}%` }}>
                    <div className="absolute top-1/2 left-1/2 w-10 h-10 bg-white rounded-full flex items-center justify-center text-black shadow-2xl border-2 border-black/10"
                         style={{ transform: `translate(-50%, -50%) scale(${1 / zoomScale})`, transition: isDraggingSlider ? 'none' : 'transform 0.2s' }}>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M8 9l-3 3 3 3m8-6l3 3-3 3" /></svg>
                    </div>
                  </div>
                </div>
                {activeImage.status === 'processing' && (
                  <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-50 backdrop-blur-md animate-in fade-in duration-300">
                    <div className="w-16 h-16 border-4 border-zinc-800 rounded-full animate-spin mb-4" style={{borderTopColor: activeHex}}></div>
                    <span className="text-lg font-black tracking-widest uppercase animate-pulse">İŞLENİYOR</span>
                    {activeImage.attempt && activeImage.maxAttempts && (
                      <span className="text-sm font-medium text-zinc-400 mt-2 tracking-widest">({activeImage.attempt} / {activeImage.maxAttempts})</span>
                    )}
                    <ProcessingTimer onCancel={handleCancelProcess} />
                  </div>
                )}
                {activeImage.status === 'error' && (
                  <div className="absolute inset-0 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center z-50 p-6 text-center">
                    <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mb-6">
                      <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    </div>
                    <div className="text-white font-black text-2xl mb-3 tracking-wide">İŞLEM BAŞARISIZ</div>
                    <div className="text-red-400 text-sm max-w-md bg-red-500/10 p-4 rounded-xl border border-red-500/20 leading-relaxed">
                      {activeImage.error}
                    </div>
                    <button onClick={() => clearError(activeImage.id)} className="mt-8 px-8 py-3 bg-zinc-800 text-white font-bold rounded-full text-sm hover:bg-zinc-700 transition-colors uppercase tracking-widest">
                      Kapat ve Tekrar Dene
                    </button>
                  </div>
                )}
              </div>
            )}
            {activeImage && activeImage.status === 'success' && (
              <button 
                className="absolute bottom-6 right-6 z-50 bg-zinc-900/80 hover:bg-zinc-800 backdrop-blur-md text-white px-4 py-3 rounded-2xl font-bold text-xs uppercase tracking-widest border border-zinc-700 shadow-2xl flex items-center gap-2 transition-all active:scale-95"
                onMouseDown={() => setSliderPos(100)}
                onMouseUp={() => setSliderPos(0)}
                onMouseLeave={() => setSliderPos(0)}
                onTouchStart={() => setSliderPos(100)}
                onTouchEnd={() => setSliderPos(0)}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                Basılı Tutarak Kıyasla
              </button>
            )}
            {!activeImage && (
              <div onClick={() => fileInputRef.current?.click()} className="w-full max-w-xs aspect-square border-4 border-dashed border-zinc-800 rounded-[3rem] flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-900/40 transition-all active:scale-95">
                 <div className="w-12 h-12 bg-zinc-900 rounded-xl flex items-center justify-center mb-4"><svg className="w-6 h-6 text-zinc-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 4v16m8-8H4" /></svg></div>
                 <span className="text-[10px] font-black text-zinc-600 tracking-widest uppercase">FOTOĞRAF SEÇİN</span>
              </div>
            )}
          </div>
          <div className="h-24 border-t border-zinc-900 flex items-center justify-center gap-6 px-10 bg-zinc-950 shrink-0 pb-safe">
             <button onClick={() => downloadImage(activeImage?.processedBase64 || '', activeImage?.originalName || 'image.png', exportFormat)} disabled={!activeImage?.processedBase64} className="flex-1 lg:flex-none lg:px-14 py-4 bg-zinc-900 text-[11px] font-black rounded-2xl border border-zinc-800 disabled:opacity-20 uppercase tracking-widest hover:bg-zinc-800 active:scale-95 transition-all">İNDİR</button>
             <button onClick={() => fileInputRef.current?.click()} className="flex-1 lg:flex-none lg:px-14 py-4 bg-white text-black text-[11px] font-black rounded-2xl uppercase tracking-widest shadow-xl active:scale-95 transition-all">YENİ FOTOĞRAF</button>
          </div>
        </main>

        {/* SAĞ GALERİ PANELİ */}
        <section className={`${activeTab === 'gallery' ? 'flex' : 'hidden lg:flex'} w-full lg:w-[260px] shrink-0 border-l border-zinc-900 flex flex-col bg-zinc-950 z-40 px-safe`}>
          <div className="p-4 border-b border-zinc-900 shrink-0">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[10px] font-black uppercase tracking-widest text-zinc-500">GALERİ</h2>
              <span className="text-[10px] font-black" style={{color: activeHex}}>{images.length} GÖRSEL</span>
            </div>
            <div className="flex flex-col gap-2">
              <button onClick={toggleSelectAll} className="w-full py-2 px-3 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-all flex items-center gap-3">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center border-2 transition-all ${selectedCount === images.length && images.length > 0 ? '' : 'border-zinc-700'}`} style={selectedCount === images.length && images.length > 0 ? {backgroundColor: activeHex, borderColor: activeHex} : {}}>
                  {selectedCount === images.length && images.length > 0 && <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7" /></svg>}
                </div>
                <span className="text-[9px] font-black uppercase tracking-widest truncate">{selectedCount === images.length && images.length > 0 ? 'TÜMÜNÜ BIRAK' : 'TÜMÜNÜ SEÇ'}</span>
              </button>
              <div className="flex gap-2">
                <button onClick={processSelected} disabled={selectedCount === 0 || isAnyProcessing} className={`flex-1 py-2 px-3 border rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-20`} style={selectedCount > 0 ? {backgroundColor: `${activeHex}1A`, borderColor: `${activeHex}4D`, color: activeHex} : {}}>
                  <div className={`w-4 h-4 rounded-lg flex items-center justify-center text-white`} style={{backgroundColor: activeHex}}><MagicIcon size={10} /></div>
                  <span className="text-[9px] font-black uppercase tracking-widest truncate">İŞLE</span>
                </button>
                <button onClick={deleteSelected} disabled={selectedCount === 0 || isAnyProcessing} className={`flex-1 py-2 px-3 border border-red-500/20 bg-red-500/10 text-red-500 hover:bg-red-500/20 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-20`}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  <span className="text-[9px] font-black uppercase tracking-widest truncate">SİL</span>
                </button>
              </div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
            <div className="grid grid-cols-2 gap-3">
              <div onClick={() => fileInputRef.current?.click()} className="aspect-square border-2 border-dashed border-zinc-800 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-900/40 transition-all opacity-50 active:scale-95">
                 <svg className="w-5 h-5 text-zinc-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" /></svg>
                 <span className="text-[8px] font-black text-zinc-700 uppercase mt-2">EKLE</span>
              </div>
              {images.map(img => (
                <div key={img.id} onClick={() => { setActiveId(img.id); if(window.innerWidth < 1024) setActiveTab("preview"); }} className={`group relative aspect-square rounded-2xl overflow-hidden cursor-pointer border-[3px] transition-all ${activeId === img.id ? '' : 'border-zinc-900 hover:border-zinc-700'}`} style={activeId === img.id ? {borderColor: activeHex} : {}}>
                  <img src={img.processedBase64 || img.originalBase64} className="w-full h-full object-cover" alt={img.originalName} />
                  <div onClick={(e) => toggleSelect(img.id, e)} className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center z-30 transition-all border-2 ${selectedIds.has(img.id) ? '' : 'bg-black/30 border-white/50 hover:bg-black/60'}`} style={selectedIds.has(img.id) ? {backgroundColor: activeHex, borderColor: activeHex} : {}}>
                    {selectedIds.has(img.id) && <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7" /></svg>}
                  </div>
                  <div onClick={(e) => deleteSingle(img.id, e)} className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/40 hover:bg-red-500/80 border border-white/20 flex items-center justify-center z-30 transition-all opacity-0 group-hover:opacity-100">
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                  </div>
                  {img.status === 'processing' && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10"><div className={`w-4 h-4 border-2 border-t-transparent rounded-full animate-spin`} style={{borderColor: activeHex}}></div></div>
                  )}
                  {img.status === 'completed' && (
                    <div className="absolute bottom-2 right-2 w-4 h-4 bg-green-500 rounded-full flex items-center justify-center shadow-lg z-20"><svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7" /></svg></div>
                  )}
                  {img.status === 'error' && (
                    <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-20 p-2 text-center">
                      <svg className="w-6 h-6 text-red-500 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      <span className="text-[8px] text-red-400 font-bold line-clamp-2">{img.error || 'Hata oluştu'}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="p-3 bg-zinc-950 border-t border-zinc-900 flex flex-col gap-2 pb-safe">
             <button onClick={downloadSelected} disabled={selectedCount === 0 || !images.some(img => selectedIds.has(img.id) && img.processedBase64)} className={`w-full py-3 text-[9px] font-black rounded-xl uppercase tracking-widest disabled:opacity-30 transition-all flex items-center justify-center gap-2 ${selectedCount > 0 ? 'bg-zinc-800 text-white shadow-xl shadow-white/5' : 'bg-zinc-900 text-zinc-600'} active:scale-95`}>
               <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
               {selectedCount > 1 ? `İNDİR (${selectedCount})` : 'İNDİR'}
             </button>
          </div>
        </section>
      </div>

      {/* MOBİL NAVİGASYON */}
      <nav className="lg:hidden h-20 bg-zinc-950 border-t border-zinc-900 flex items-center justify-around px-4 pb-safe z-50 shrink-0">
        <TabButton active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} label="AYARLAR" icon={<SettingsIcon/>} activeColor={activeHex} />
        <TabButton active={activeTab === 'preview'} onClick={() => setActiveTab('preview')} label="ÖNİZLEME" icon={<PreviewIcon/>} activeColor={activeHex} />
        <TabButton active={activeTab === 'gallery'} onClick={() => setActiveTab('gallery')} label="GALERİ" icon={<GalleryIcon/>} count={images.length} activeColor={activeHex} />
      </nav>

      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/png, image/jpeg, image/jpg, image/webp" multiple={true} className="hidden" />
    </div>
  );
}

function TabButton({ active, onClick, label, icon, count, activeColor }: any) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center justify-center gap-1.5 transition-all`} style={{color: active ? activeColor : '#52525b'}}>
      <div className="relative">
        {icon}
        {count !== undefined && count > 0 && (
          <span className="absolute -top-1 -right-2 bg-rose-500 text-white text-[8px] font-black px-1 rounded-full min-w-[14px]" style={{backgroundColor: activeColor}}>{count}</span>
        )}
      </div>
      <span className="text-[9px] font-black uppercase tracking-wider">{label}</span>
    </button>
  );
}

function Toggle({ label, checked, onChange, description, isExpandable, isExpanded, onToggleExpand, children, icon, color = 'rose' }: any) {
  const accentHex = color === 'rose' ? '#f43f5e' : '#2563eb';
  return (
    <div className={`bg-zinc-900/30 rounded-2xl border transition-all ${checked ? 'border-zinc-800' : 'border-transparent'}`}>
      <div className="p-4 flex items-center gap-4 cursor-pointer" onClick={() => onChange(!checked)}>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${checked ? `text-white shadow-lg` : 'bg-zinc-800 text-zinc-700'}`} style={checked ? {backgroundColor: accentHex} : {}}>{icon}</div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-tight truncate">{label}</p>
          <p className="text-[8px] font-bold text-zinc-600 uppercase mt-0.5 truncate">{description}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <div className={`w-8 h-4 rounded-full flex items-center px-0.5 transition-all ${checked ? '' : 'bg-zinc-800'}`} style={checked ? {backgroundColor: accentHex} : {}}>
            <div className={`w-3 h-3 bg-white rounded-full transition-all ${checked ? 'translate-x-4' : '0'}`}></div>
          </div>
          {isExpandable && checked && (
            <button onClick={(e) => { e.stopPropagation(); onToggleExpand(); }} className="text-[7px] font-black uppercase text-zinc-500 hover:text-rose-400">DÜZENLE</button>
          )}
        </div>
      </div>
      {isExpanded && checked && <div className="px-5 pb-5 border-t border-zinc-900/50 pt-4 animate-in slide-in-from-top-2 duration-200">{children}</div>}
    </div>
  );
}

const SettingsIcon = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>;
const PreviewIcon = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>;
const GalleryIcon = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>;
const FaceIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const SmileIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const MagicIcon = ({ size = 20 }: { size?: number }) => <svg style={{ width: size, height: size }} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>;
