# VitalFlow Advanced: Remote Photoplethysmography (rPPG) Web App

![VitalFlow Dashboard](https://img.shields.io/badge/Status-Active-success)
![React](https://img.shields.io/badge/React-18-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Face_Landmarker-orange)

VitalFlow is a cutting-edge, browser-based web application that extracts health vitals—such as **Heart Rate, Heart Rate Variability (HRV), Respiration Rate, and Stress Level**—directly from a standard webcam stream. It uses **Remote Photoplethysmography (rPPG)** and the **Plane-Orthogonal-to-Skin (POS)** algorithm to detect micro-variations in facial skin color caused by each heartbeat.

Everything runs locally in your browser. **No video data is ever sent to a server.**

## ✨ Features

*   **Real-Time Heart Rate (BPM)**: Extracted using the POS algorithm from the green and red color channels.
*   **Heart Rate Variability (HRV - RMSSD)**: Measures the tiny fluctuations between consecutive heartbeats (requires ~10s of data).
*   **Respiration Rate**: Isolates low-frequency baseline modulation (breathing motion) to estimate breaths per minute (requires ~15s of data).
*   **Stress Level Heuristics**: Qualitatively estimates stress (Relaxed, Normal, Stressed) based on the relationship between HRV and Heart Rate.
*   **Live Pulse Graph**: A dynamic, auto-scaling graph visualizing the filtered Blood Volume Pulse (BVP) signal.
*   **Glassmorphic UI**: A stunning, modern dark-mode dashboard.

## 🚀 How It Works

1.  **Face Tracking**: Uses Google's **MediaPipe Face Landmarker** to accurately isolate a Region of Interest (ROI) on the forehead.
2.  **Signal Extraction**: Averages the Red, Green, and Blue pixel values within the ROI for every frame.
3.  **POS Algorithm**: The Plane-Orthogonal-to-Skin algorithm projects the RGB signals into a custom color space to mathematically eliminate lighting artifacts and motion noise.
4.  **Signal Processing**: 
    *   Applies a moving-average bandpass filter to remove slow lighting drift and high-frequency camera noise.
    *   Performs Peak Detection to calculate the peak-to-peak intervals (heartbeats).

## 🛠️ Installation & Setup

You need [Node.js](https://nodejs.org/) installed on your machine.

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yogeshcdac242/rppg-web.git
   cd rppg-web
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Open your browser:**
   Navigate to `http://localhost:5173`. 

## 💡 Usage Tips for Best Accuracy

*   **Lighting is everything**: Ensure your face is evenly and brightly lit. Avoid strong backlighting or shadows.
*   **Stay still**: While the POS algorithm helps mitigate motion artifacts, rPPG is highly sensitive to movement. Try to keep your head steady.
*   **Wait for the data**:
    *   *Heart Rate*: Appears in ~3 seconds.
    *   *HRV*: Appears in ~10 seconds.
    *   *Respiration*: Appears in ~15 seconds.

## 🏗️ Technology Stack

*   **Framework**: React (Vite)
*   **Language**: TypeScript
*   **Computer Vision**: `@mediapipe/tasks-vision`
*   **Charting**: `chart.js` / `react-chartjs-2`
*   **Styling**: Pure CSS (Glassmorphism design system)

## ⚠️ Disclaimer

This application is for **educational and experimental purposes only**. It is **NOT** a medical device. Do not use this application for medical diagnosis, advice, or treatment. The vitals estimated by this software can be affected by environmental factors (lighting, camera quality) and physiological factors (skin tone, makeup) and should not be relied upon for critical health monitoring.

## 📄 License

MIT License
