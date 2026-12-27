export type Quality = 'lowest' | 'low' | 'medium' | 'high';
export interface QualityPreset {
  /** Highest sharpness relative to CSS pixels, and the most pixels ever drawn, so large screens cost no more than small ones. */
  pixelRatio: number; maxPixels: number;
  /** Shadow map size, and how many frames pass between updates. */
  shadows: number; shadowEvery: number;
  /** Multisampling for the main image. Without it, the final pass smooths edges when `smooth` is on. */
  bloom: boolean; samples: number; smooth: boolean;
  grass: number; far: number; lights: number; ground: number; particles: number;
}
export const QUALITY: Record<Quality, QualityPreset> = {
  // Uses the light models in Lite.ts. Old graphics chips can be very slow with corners, however small the picture is.
  lowest: { pixelRatio: 1, maxPixels: 0.6e6, shadows: 0, shadowEvery: 1, bloom: false, samples: 0, smooth: false, grass: 0, far: 78, lights: 0, ground: 512, particles: 0.25 },
  low: { pixelRatio: 1, maxPixels: 0.95e6, shadows: 0, shadowEvery: 1, bloom: false, samples: 0, smooth: false, grass: 0.1, far: 125, lights: 5, ground: 512, particles: 0.4 },
  medium: { pixelRatio: 1, maxPixels: 1.6e6, shadows: 1024, shadowEvery: 2, bloom: true, samples: 0, smooth: true, grass: 0.4, far: 190, lights: 4, ground: 1024, particles: 0.8 },
  high: { pixelRatio: 1.5, maxPixels: 3.6e6, shadows: 2048, shadowEvery: 1, bloom: true, samples: 4, smooth: false, grass: 1, far: 290, lights: 6, ground: 1024, particles: 1 },
};
