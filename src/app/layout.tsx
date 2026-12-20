import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { VisionGymProvider } from '@/context/VisionGymContext';
import { CalibrationModal } from '@/components/CalibrationModal';
import { CooldownOverlay } from '@/components/CooldownOverlay';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'VisionGym — Ultrawide Visual Conditioning',
  description:
    'A local-first, playful visual conditioning and oculomotor workout studio calibrated for 49-inch 32:9 super-ultrawide displays.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--ambient-bg)] text-zinc-100">
        <VisionGymProvider>
          {children}
          <CalibrationModal />
          <CooldownOverlay />
        </VisionGymProvider>
      </body>
    </html>
  );
}
