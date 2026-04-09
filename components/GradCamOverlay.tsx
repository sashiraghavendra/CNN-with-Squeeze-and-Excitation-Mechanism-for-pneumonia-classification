
import React, { useEffect, useRef } from 'react';

interface GradCamOverlayProps {
  imageSrc: string;
  regions?: { x: number; y: number; radius: number; intensity: number }[];
  canvasId?: string;
}

export const GradCamOverlay: React.FC<GradCamOverlayProps> = ({ imageSrc, regions, canvasId = "grad-cam-canvas" }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !regions || regions.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.src = imageSrc;
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      
      ctx.drawImage(img, 0, 0);

      regions.forEach(region => {
        const centerX = (region.x / 100) * canvas.width;
        const centerY = (region.y / 100) * canvas.height;
        const radius = (region.radius / 100) * canvas.width;

        const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
        gradient.addColorStop(0, `rgba(255, 0, 0, ${region.intensity * 0.7})`);
        gradient.addColorStop(0.5, `rgba(255, 165, 0, ${region.intensity * 0.4})`);
        gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.fill();
      });
    };
  }, [imageSrc, regions]);

  return (
    <div className="relative w-full h-full rounded-lg overflow-hidden border border-slate-200 shadow-lg">
      <canvas id={canvasId} ref={canvasRef} className="w-full h-auto block" />
      <div className="absolute top-2 right-2 bg-red-600 text-white text-xs font-bold px-2 py-1 rounded">
        HEATMAP ANALYSIS
      </div>
    </div>
  );
};
