'use client';

import React, { useEffect, useRef, useState } from 'react';
import { VideoOff, X } from 'lucide-react';
import { useVisionGym } from '@/context/VisionGymContext';

interface WebcamMirrorProps {
  onClose: () => void;
}

export function WebcamMirror({ onClose }: WebcamMirrorProps) {
  const { t } = useVisionGym();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [errorKey, setErrorKey] = useState<'unavailable' | 'denied' | null>(null);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;

    async function start() {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setErrorKey('unavailable');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 320 }, height: { ideal: 180 }, facingMode: 'user' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        if (!cancelled) {
          setErrorKey('denied');
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (stream) {
        stream.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  return (
    <div className="fixed bottom-4 left-4 z-30 w-52 overflow-hidden rounded-xl border border-white/15 bg-[#0e1015]/90 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-white/10 px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
        <span>{t.common.webcamTitle}</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Close webcam mirror"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
      {errorKey ? (
        <div className="flex flex-col items-center justify-center gap-1 px-3 py-5 text-center text-[11px] text-zinc-400">
          <VideoOff className="h-4 w-4 text-zinc-500" />
          <span>{errorKey === 'unavailable' ? t.common.webcamUnavailable : t.common.webcamDenied}</span>
        </div>
      ) : (
        <div className="relative aspect-video bg-black">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full -scale-x-100 object-cover opacity-85"
          />
          <div className="pointer-events-none absolute inset-y-2 left-1/2 w-px -translate-x-1/2 bg-sky-400/45" />
          <span className="pointer-events-none absolute bottom-1 right-1.5 rounded bg-black/60 px-1 text-[9px] text-zinc-400">
            {t.common.webcamLocalOnly}
          </span>
        </div>
      )}
    </div>
  );
}
