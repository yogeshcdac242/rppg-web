import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

interface PulseGraphProps {
  data: number[];
}

export const PulseGraph: React.FC<PulseGraphProps> = ({ data }) => {
  const chartData = {
    labels: data.map((_, i) => i.toString()),
    datasets: [
      {
        label: 'Pulse Signal',
        data: data,
        borderColor: 'rgba(236, 72, 153, 0.8)', // Primary color
        backgroundColor: 'rgba(236, 72, 153, 0.2)',
        borderWidth: 2,
        pointRadius: 0, // Hide points for a smoother line
        tension: 0.4, // Smooth curve
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 0, // Disable animation for real-time performance
    },
    scales: {
      x: {
        display: false,
      },
      y: {
        display: false,
      },
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        enabled: false,
      },
    },
  };

  return (
    <div className="chart-container">
      <Line data={chartData} options={options} />
    </div>
  );
};
