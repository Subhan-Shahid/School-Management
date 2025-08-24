import React from 'react';
import { Guidelines } from '@/components/Guidelines';

export default function GuidelinesPage({ isUrdu = false }: { isUrdu?: boolean }) {
  return (
    <div className="relative h-full overflow-y-auto bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Decorative Illustration */}
      <svg className="absolute top-0 right-0 w-64 opacity-20 pointer-events-none select-none" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <path fill="#d1d5db" d="M43.2,-75.3C54.2,-66.5,61.9,-54.2,71.2,-41.2C80.4,-28.3,91.1,-14.6,90.7,-0.4C90.3,13.8,78.7,27.5,67.9,39.2C57.1,51,47.1,60.8,35,68.4C22.9,76.1,8.6,81.6,-4.7,87.2C-18.1,92.8,-36.2,98.6,-51.8,94.8C-67.3,91,-80.3,77.6,-86.7,62.1C-93.1,46.6,-93,29.1,-96.2,11.3C-99.4,-6.6,-105.9,-24.5,-102.2,-40.6C-98.4,-56.8,-84.3,-71.3,-68,-79.5C-51.6,-87.7,-32.9,-89.7,-15.9,-87.5C1,-85.3,2,-78,43.2,-75.3Z" transform="translate(100 100)" />
      </svg>

      <div className="relative z-10 max-w-4xl mx-auto p-8">
        <h1 className="text-2xl font-bold mb-4">
          {isUrdu ? 'گائیڈ لائنز' : 'Guidelines'}
        </h1>
        <Guidelines isUrdu={isUrdu} />
      </div>
    </div>
  );
}
