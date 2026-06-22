import { useState } from 'react';
import { WebcamScanner } from './components/WebcamScanner';
import { PulseGraph } from './components/PulseGraph';
import type { Vitals } from './utils/rppg';
import './index.css';

function App() {
  const [vitals, setVitals] = useState<Vitals>({
    bpm: null,
    hrv: null,
    respirationRate: null,
    stressLevel: 'Measuring...'
  });
  const [signal, setSignal] = useState<number[]>([]);

  return (
    <div className="app-container">
      <div style={{ gridColumn: '1 / -1' }} className="header">
        <h1>VitalFlow Advanced</h1>
        <p>Real-time heart rate, HRV, respiration, and stress estimation using Remote Photoplethysmography (rPPG). Stay still and face the camera.</p>
      </div>

      <div className="left-column">
        <WebcamScanner 
          onVitalsUpdate={(newVitals) => {
            // Merge to avoid overriding with nulls if a measurement fails temporarily
            setVitals(prev => ({
              bpm: newVitals.bpm ?? prev.bpm,
              hrv: newVitals.hrv ?? prev.hrv,
              respirationRate: newVitals.respirationRate ?? prev.respirationRate,
              stressLevel: newVitals.stressLevel !== 'Measuring...' ? newVitals.stressLevel : prev.stressLevel
            }));
          }} 
          onSignalUpdate={setSignal} 
        />
        <div className="glass-panel" style={{ marginTop: '2rem' }}>
          <h2>Pulse Signal</h2>
          <p style={{ fontSize: '0.875rem', marginBottom: '1rem' }}>Filtered Blood Volume Pulse (BVP) extracted using the POS algorithm.</p>
          <PulseGraph data={signal} />
        </div>
      </div>

      <div className="right-column">
        <div className="stats-grid">
          {/* Heart Rate */}
          <div className="glass-panel stat-card">
            <div className="stat-label">Heart Rate</div>
            <div className="stat-value">
              {vitals.bpm !== null ? vitals.bpm : '--'}
              <span style={{ fontSize: '1.5rem', color: 'var(--color-text-muted)' }}> BPM</span>
            </div>
            {vitals.bpm === null && signal.length > 0 && (
              <p style={{ fontSize: '0.875rem' }}>Collecting data... (~2s)</p>
            )}
          </div>

          {/* HRV */}
          <div className="glass-panel stat-card">
            <div className="stat-label">Heart Rate Variability (RMSSD)</div>
            <div className="stat-value">
              {vitals.hrv !== null ? vitals.hrv : '--'}
              <span style={{ fontSize: '1.5rem', color: 'var(--color-text-muted)' }}> ms</span>
            </div>
            {vitals.hrv === null && signal.length > 0 && (
              <p style={{ fontSize: '0.875rem' }}>Collecting data... (~10s)</p>
            )}
          </div>

          {/* Respiration */}
          <div className="glass-panel stat-card">
            <div className="stat-label">Respiration Rate</div>
            <div className="stat-value">
              {vitals.respirationRate !== null ? vitals.respirationRate : '--'}
              <span style={{ fontSize: '1.5rem', color: 'var(--color-text-muted)' }}> breaths/min</span>
            </div>
            {vitals.respirationRate === null && signal.length > 0 && (
              <p style={{ fontSize: '0.875rem' }}>Collecting data... (~15s)</p>
            )}
          </div>

          {/* Stress Level */}
          <div className="glass-panel stat-card">
            <div className="stat-label">Stress Level (Heuristic)</div>
            <div className="stat-value" style={{ 
              fontSize: '2.5rem', 
              color: vitals.stressLevel === 'Relaxed' ? 'var(--color-success)' : 
                     vitals.stressLevel === 'Normal' ? 'var(--color-secondary)' : 
                     vitals.stressLevel === 'Stressed' ? 'var(--color-error)' : 'var(--color-primary)'
            }}>
              {vitals.stressLevel}
            </div>
            <p style={{ fontSize: '0.875rem', marginTop: '1rem' }}>Based on HRV & HR</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
