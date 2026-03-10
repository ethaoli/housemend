"use client";

import { useRef, useState } from "react";

interface Props {
  onFileSelect: (file: File | null) => void;
  file: File | null;
}

export default function PhotoUpload({ onFileSelect, file }: Props) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  function handleFile(selected: File) {
    onFileSelect(selected);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(selected);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
    // Reset so same file can be re-selected
    e.target.value = "";
  }

  function handleRemove() {
    onFileSelect(null);
    setPreview(null);
  }

  // Hidden inputs — one opens camera, one opens library
  const inputs = (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleChange}
        className="hidden"
      />
      <input
        ref={libraryRef}
        type="file"
        accept="image/*"
        onChange={handleChange}
        className="hidden"
      />
    </>
  );

  if (preview) {
    return (
      <div className="flex flex-col gap-3 px-4">
        {/* Full-width preview */}
        <div className="relative w-full rounded-2xl overflow-hidden bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Your photo"
            className="w-full object-cover"
            style={{ maxHeight: "280px" }}
          />
          <button
            type="button"
            onClick={handleRemove}
            aria-label="Remove photo"
            className="absolute top-3 right-3 bg-black/60 backdrop-blur-sm rounded-full
                       w-10 h-10 flex items-center justify-center text-white text-lg font-bold
                       border border-white/20"
          >
            ✕
          </button>
          <div className="absolute bottom-3 left-3 bg-black/50 backdrop-blur-sm rounded-full
                          px-3 py-1 flex items-center gap-1">
            <span className="text-green-400 text-sm">✓</span>
            <span className="text-white text-sm font-medium">Photo added</span>
          </div>
        </div>

        {/* Retake / Change row */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="bg-white border border-stone-200 rounded-2xl py-3 text-base
                       font-semibold text-stone-700 flex items-center justify-center gap-2"
          >
            <span>📷</span> Retake
          </button>
          <button
            type="button"
            onClick={() => libraryRef.current?.click()}
            className="bg-white border border-stone-200 rounded-2xl py-3 text-base
                       font-semibold text-stone-700 flex items-center justify-center gap-2"
          >
            <span>🖼️</span> Change
          </button>
        </div>
        {inputs}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-4">
      {/* Primary: Open Camera */}
      <button
        type="button"
        onClick={() => cameraRef.current?.click()}
        className="btn-primary shadow-lg"
        style={{ background: "linear-gradient(135deg, #EA580C 0%, #C2410C 100%)" }}
      >
        <span className="text-2xl">📷</span>
        <span>Open Camera</span>
      </button>

      {/* Secondary: Library */}
      <button
        type="button"
        onClick={() => libraryRef.current?.click()}
        className="w-full bg-white border-2 border-stone-200 rounded-2xl
                   flex items-center justify-center gap-3 font-semibold text-stone-600"
        style={{ fontSize: "1.1rem", padding: "16px 24px", minHeight: "56px" }}
      >
        <span className="text-xl">🖼️</span>
        <span>Choose from Library</span>
      </button>
      {inputs}
    </div>
  );
}
