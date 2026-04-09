
import JSZip from 'jszip';

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};

export const getImageInfo = (base64: string): Promise<{ dimensions: string, ratio: string, width: number, height: number }> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.width;
      const h = img.height;
      const ratio = w / h;
      
      let ratioStr = "1:1";
      if (ratio > 1.5) ratioStr = "16:9";
      else if (ratio > 1.1) ratioStr = "4:3";
      else if (ratio < 0.6) ratioStr = "9:16";
      else if (ratio < 0.8) ratioStr = "3:4";
      
      resolve({
        dimensions: `${w} x ${h} px`,
        ratio: ratioStr,
        width: w,
        height: h
      });
    };
    img.onerror = () => resolve({ dimensions: "---", ratio: "1:1", width: 0, height: 0 });
    img.src = base64;
  });
};

export const convertToBase64Format = (base64Data: string, format: 'image/png' | 'image/jpeg'): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(base64Data); return; }
      
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL(format, 0.95));
    };
    img.src = base64Data;
  });
};

export const downloadImage = async (base64Data: string, fileName: string, format: 'PNG' | 'JPG' = 'PNG') => {
  let finalData = base64Data;
  if (format === 'JPG') {
    finalData = await convertToBase64Format(base64Data, 'image/jpeg');
  }
  
  const link = document.createElement('a');
  link.href = finalData;
  link.download = fileName.replace(/\.[^/.]+$/, "") + `_pro.${format.toLowerCase()}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const downloadAsZip = async (images: { base64: string, name: string }[], format: 'PNG' | 'JPG' = 'PNG') => {
  const zip = new JSZip();
  
  for (const img of images) {
    let base64 = img.base64;
    if (format === 'JPG') {
      base64 = await convertToBase64Format(img.base64, 'image/jpeg');
    }
    const data = base64.split(',')[1];
    const ext = format.toLowerCase();
    zip.file(img.name.replace(/\.[^/.]+$/, "") + `_pro.${ext}`, data, { base64: true });
  }
  
  const content = await zip.generateAsync({ type: "blob" });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(content);
  link.download = "prophoto_export.zip";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
