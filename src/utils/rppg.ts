export interface Vitals {
  bpm: number | null;
  hrv: number | null; // RMSSD in ms
  respirationRate: number | null; // breaths per minute
  stressLevel: 'Relaxed' | 'Normal' | 'Stressed' | 'Measuring...';
}

function stdDev(arr: number[]): number {
  if (arr.length === 0) return 0;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance = arr.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / arr.length;
  return Math.sqrt(variance);
}

export class RPPGProcessor {
  private rgbBuffer: { r: number; g: number; b: number; time: number }[] = [];
  private maxBufferSize: number = 450; // ~15 seconds at 30fps

  addSample(r: number, g: number, b: number, timeMs: number) {
    this.rgbBuffer.push({ r, g, b, time: timeMs });
    if (this.rgbBuffer.length > this.maxBufferSize) {
      this.rgbBuffer.shift();
    }
  }

  getBufferLength(): number {
    return this.rgbBuffer.length;
  }

  // Extracts both the pulse signal (high freq) and respiration signal (low freq)
  getSignals(): { heartSignal: number[]; respSignal: number[] } {
    const L = 45; // Window size (1.5 seconds at 30 fps)
    if (this.rgbBuffer.length < L) return { heartSignal: [], respSignal: [] };

    const posSignal: number[] = new Array(this.rgbBuffer.length).fill(0);

    for (let i = L - 1; i < this.rgbBuffer.length; i++) {
      const window = this.rgbBuffer.slice(i - L + 1, i + 1);
      
      let sumR = 0, sumG = 0, sumB = 0;
      for (const sample of window) {
        sumR += sample.r;
        sumG += sample.g;
        sumB += sample.b;
      }
      const meanR = sumR / L;
      const meanG = sumG / L;
      const meanB = sumB / L;

      if (meanR === 0 || meanG === 0 || meanB === 0) continue;

      const S1: number[] = [];
      const S2: number[] = [];
      for (const sample of window) {
        const Rn = sample.r / meanR;
        const Gn = sample.g / meanG;
        const Bn = sample.b / meanB;

        S1.push(3 * Rn - 2 * Gn);
        S2.push(1.5 * Rn + 1.5 * Gn - 3 * Bn);
      }

      const stdS1 = stdDev(S1);
      const stdS2 = stdDev(S2);

      if (stdS2 === 0) continue;

      const alpha = stdS1 / stdS2;
      const H = S1.map((s1_val, idx) => s1_val - alpha * S2[idx]);
      posSignal[i] = H[H.length - 1];
    }

    // High-pass detrending for Heart Rate (removes < 0.5Hz)
    const heartSignal = new Array(posSignal.length).fill(0);
    const windowLargeHR = 75; // 2.5s moving average
    for (let i = 0; i < posSignal.length; i++) {
      if (i < L - 1) continue;
      let sum = 0;
      let count = 0;
      for (let j = Math.max(L - 1, i - windowLargeHR); j <= i; j++) {
        sum += posSignal[j];
        count++;
      }
      const avg = sum / count;
      heartSignal[i] = posSignal[i] - avg;
    }

    // Small smoothing for Heart Rate
    const smoothedHeart = new Array(heartSignal.length).fill(0);
    const windowSmallHR = 2; 
    for (let i = 0; i < heartSignal.length; i++) {
      if (i < L - 1) continue;
      let sum = 0;
      let count = 0;
      for (let j = Math.max(L - 1, i - windowSmallHR); j <= Math.min(heartSignal.length - 1, i + windowSmallHR); j++) {
        sum += heartSignal[j];
        count++;
      }
      smoothedHeart[i] = sum / count;
    }

    // Low-pass filtering for Respiration (removes > 0.5Hz)
    // We smooth the original POS signal heavily to extract the baseline wander
    const respSignal = new Array(posSignal.length).fill(0);
    const windowResp = 30; // 1 second smoothing
    for (let i = 0; i < posSignal.length; i++) {
      if (i < L - 1) continue;
      let sum = 0;
      let count = 0;
      for (let j = Math.max(L - 1, i - windowResp); j <= Math.min(posSignal.length - 1, i + windowResp); j++) {
        sum += posSignal[j];
        count++;
      }
      respSignal[i] = sum / count;
    }

    return { heartSignal: smoothedHeart, respSignal };
  }

  getFilteredSignal(): number[] {
    return this.getSignals().heartSignal;
  }

  computeVitals(): Vitals {
    const { heartSignal, respSignal } = this.getSignals();
    
    let bpm: number | null = null;
    let hrv: number | null = null;
    let respirationRate: number | null = null;
    let stressLevel: Vitals['stressLevel'] = 'Measuring...';

    // --- HEART RATE & HRV ---
    const minSamplesHR = 60; // 2 seconds
    if (this.rgbBuffer.length >= minSamplesHR) {
      const peaks: { index: number; time: number }[] = [];
      const windowSize = 6; 
      for (let i = 45; i < heartSignal.length - 1; i++) {
        if (heartSignal[i] > heartSignal[i - 1] && heartSignal[i] > heartSignal[i + 1]) {
          let isLocalMax = true;
          for (let j = Math.max(45, i - windowSize); j <= Math.min(heartSignal.length - 1, i + windowSize); j++) {
            if (heartSignal[j] > heartSignal[i]) {
              isLocalMax = false;
              break;
            }
          }
          if (isLocalMax) { 
            peaks.push({ index: i, time: this.rgbBuffer[i].time });
          }
        }
      }

      if (peaks.length >= 2) {
        let totalIntervalMs = 0;
        let totalIntervalFrames = 0;
        for (let i = 1; i < peaks.length; i++) {
          totalIntervalMs += (peaks[i].time - peaks[i - 1].time);
          totalIntervalFrames += (peaks[i].index - peaks[i - 1].index);
        }
        
        const avgIntervalMs = totalIntervalMs / (peaks.length - 1);
        const avgIntervalFrames = totalIntervalFrames / (peaks.length - 1);
        const frameTimeMs = avgIntervalFrames * (1000 / 30);
        const finalIntervalMs = (avgIntervalMs > 100 && avgIntervalMs < 2000) ? avgIntervalMs : frameTimeMs;
        
        const calculatedBpm = 60000 / finalIntervalMs;
        if (calculatedBpm >= 40 && calculatedBpm <= 200) {
          bpm = Math.round(calculatedBpm);
        }

        // HRV (RMSSD) calculation - requires more peaks for stability
        if (peaks.length >= 4) {
          let sumSquaredDiffs = 0;
          for (let i = 2; i < peaks.length; i++) {
            const diff1 = peaks[i].time - peaks[i - 1].time;
            const diff2 = peaks[i - 1].time - peaks[i - 2].time;
            const successiveDiff = diff1 - diff2;
            sumSquaredDiffs += successiveDiff * successiveDiff;
          }
          hrv = Math.round(Math.sqrt(sumSquaredDiffs / (peaks.length - 2)));
        }
      }
    }

    // --- RESPIRATION RATE ---
    const minSamplesResp = 200; // ~6.5 seconds needed for respiration
    if (this.rgbBuffer.length >= minSamplesResp) {
      const respPeaks: number[] = [];
      const respWindow = 20; // ~0.6s
      for (let i = 45; i < respSignal.length - 1; i++) {
        if (respSignal[i] > respSignal[i - 1] && respSignal[i] > respSignal[i + 1]) {
          let isLocalMax = true;
          for (let j = Math.max(45, i - respWindow); j <= Math.min(respSignal.length - 1, i + respWindow); j++) {
            if (respSignal[j] > respSignal[i]) {
              isLocalMax = false;
              break;
            }
          }
          if (isLocalMax) {
            respPeaks.push(this.rgbBuffer[i].time);
          }
        }
      }

      if (respPeaks.length >= 2) {
        let totalIntervalMs = 0;
        for (let i = 1; i < respPeaks.length; i++) {
          totalIntervalMs += (respPeaks[i] - respPeaks[i - 1]);
        }
        const avgRespIntervalMs = totalIntervalMs / (respPeaks.length - 1);
        const calculatedRR = 60000 / avgRespIntervalMs;
        
        // Typical breathing rate is 10-30 breaths per minute
        if (calculatedRR >= 6 && calculatedRR <= 40) {
          respirationRate = Math.round(calculatedRR);
        }
      }
    }

    // --- STRESS LEVEL ---
    if (hrv !== null && bpm !== null) {
      // Heuristic: Higher HRV is generally associated with lower stress. 
      // This is highly simplified for educational purposes.
      if (hrv > 50) {
        stressLevel = 'Relaxed';
      } else if (hrv > 20) {
        stressLevel = 'Normal';
      } else {
        stressLevel = 'Stressed';
      }
    } else if (this.rgbBuffer.length >= minSamplesHR) {
      stressLevel = 'Measuring...';
    }

    return { bpm, hrv, respirationRate, stressLevel };
  }
}
