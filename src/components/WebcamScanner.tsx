import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FaceLandmarker, FilesetResolver, DrawingUtils } from '@mediapipe/tasks-vision';
import { RPPGProcessor, type Vitals } from '../utils/rppg';

interface WebcamScannerProps {
  onVitalsUpdate: (vitals: Vitals) => void;
  onSignalUpdate: (signal: number[]) => void;
}

export const WebcamScanner: React.FC<WebcamScannerProps> = ({ onVitalsUpdate, onSignalUpdate }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hiddenCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const rppgProcessorRef = useRef<RPPGProcessor>(new RPPGProcessor());
  const requestRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);

  // Initialize MediaPipe Face Landmarker
  useEffect(() => {
    const initModel = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );
        const faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
            delegate: "GPU"
          },
          outputFaceBlendshapes: false,
          runningMode: "VIDEO",
          numFaces: 1
        });
        landmarkerRef.current = faceLandmarker;
        setIsModelLoaded(true);
      } catch (error) {
        console.error("Error loading MediaPipe model:", error);
      }
    };
    initModel();
  }, []);

  const startWebcam = async () => {
    if (videoRef.current) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: 640, height: 480, frameRate: { ideal: 30 } } 
        });
        videoRef.current.srcObject = stream;
        videoRef.current.addEventListener('loadeddata', () => {
          setIsStreaming(true);
        });
      } catch (error) {
        console.error("Error accessing webcam:", error);
      }
    }
  };

  const stopWebcam = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      setIsStreaming(false);
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    }
  };

  const processFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !hiddenCanvasRef.current || !landmarkerRef.current) {
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const hiddenCanvas = hiddenCanvasRef.current;
    const ctx = canvas.getContext('2d');
    const hiddenCtx = hiddenCanvas.getContext('2d');

    if (!ctx || !hiddenCtx) return;

    if (video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime;

      // Make sure canvases match video dimensions
      if (canvas.width !== video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        hiddenCanvas.width = video.videoWidth;
        hiddenCanvas.height = video.videoHeight;
      }

      // Draw video to hidden canvas to extract pixel data
      hiddenCtx.drawImage(video, 0, 0, hiddenCanvas.width, hiddenCanvas.height);

      // Run Face Detection
      let results;
      const startTimeMs = performance.now();
      try {
        results = landmarkerRef.current.detectForVideo(video, startTimeMs);
      } catch (e) {
        console.error("Face detection error:", e);
        if (isStreaming) {
          requestRef.current = requestAnimationFrame(processFrame);
        }
        return;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (results.faceLandmarks && results.faceLandmarks.length > 0) {
        const landmarks = results.faceLandmarks[0];
        const drawingUtils = new DrawingUtils(ctx);

        // Draw simple face mesh outline for visual feedback
        ctx.strokeStyle = 'rgba(236, 72, 153, 0.4)';
        ctx.lineWidth = 1;
        drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL);

        // Forehead Region of Interest (ROI)
        const pt10 = landmarks[10];
        const pt9 = landmarks[9];
        const pt67 = landmarks[67];
        const pt297 = landmarks[297];

        const roiX = Math.floor(pt67.x * canvas.width);
        const roiY = Math.floor(pt10.y * canvas.height);
        const roiWidth = Math.floor((pt297.x - pt67.x) * canvas.width);
        const roiHeight = Math.floor((pt9.y - pt10.y) * canvas.height);

        // Ensure ROI is valid
        if (roiWidth > 0 && roiHeight > 0 && roiX >= 0 && roiY >= 0 && 
            roiX + roiWidth <= canvas.width && roiY + roiHeight <= canvas.height) {
          
          // Draw ROI box
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 2;
          ctx.strokeRect(roiX, roiY, roiWidth, roiHeight);

          // Extract pixel data
          const imageData = hiddenCtx.getImageData(roiX, roiY, roiWidth, roiHeight);
          const data = imageData.data;
          
          let redSum = 0;
          let greenSum = 0;
          let blueSum = 0;
          let count = 0;

          // Process every 4th pixel (RGBA)
          for (let i = 0; i < data.length; i += 4) {
            redSum += data[i];
            greenSum += data[i + 1];
            blueSum += data[i + 2];
            count++;
          }

          if (count > 0) {
            const redAverage = redSum / count;
            const greenAverage = greenSum / count;
            const blueAverage = blueSum / count;
            rppgProcessorRef.current.addSample(redAverage, greenAverage, blueAverage, startTimeMs);

            // Update Signal Graph
            const filteredSignal = rppgProcessorRef.current.getFilteredSignal();
            onSignalUpdate([...filteredSignal]); // clone array for React state

            // Compute all Vitals
            const vitals = rppgProcessorRef.current.computeVitals();
            onVitalsUpdate(vitals);
          }
        }
      }
    }

    if (isStreaming) {
      requestRef.current = requestAnimationFrame(processFrame);
    }
  }, [isStreaming, onVitalsUpdate, onSignalUpdate]);

  useEffect(() => {
    if (isStreaming) {
      requestRef.current = requestAnimationFrame(processFrame);
    }
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [isStreaming, processFrame]);

  return (
    <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="video-container">
        <video 
          ref={videoRef} 
          className="video-element" 
          autoPlay 
          playsInline 
          muted
        />
        <canvas ref={canvasRef} className="canvas-element" />
        <canvas ref={hiddenCanvasRef} style={{ display: 'none' }} />
      </div>
      
      <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
        {!isStreaming ? (
          <button 
            className="btn" 
            onClick={startWebcam} 
            disabled={!isModelLoaded}
          >
            {isModelLoaded ? 'Start Scanner' : 'Loading Model...'}
          </button>
        ) : (
          <button className="btn" onClick={stopWebcam}>
            Stop Scanner
          </button>
        )}
      </div>
      
      <div style={{ textAlign: 'center' }}>
        <span className={`status-indicator ${isStreaming ? 'active' : ''}`}>
          {isStreaming ? 'Detecting Pulse...' : 'Scanner Offline'}
        </span>
      </div>
    </div>
  );
};
