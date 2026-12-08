"use client";

import { useEffect, useState } from "react";

const VOICE_WAIT_MS = 1500;

/** An installed Arabic voice, or null. Voices can load late, so wait briefly for them. */
function findArabicVoice(): Promise<SpeechSynthesisVoice | null> {
  if (typeof speechSynthesis === "undefined") return Promise.resolve(null);
  const pick = () => speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("ar")) ?? null;
  if (speechSynthesis.getVoices().length) return Promise.resolve(pick());
  return new Promise((resolve) => {
    const done = () => {
      speechSynthesis.removeEventListener("voiceschanged", done);
      resolve(pick());
    };
    speechSynthesis.addEventListener("voiceschanged", done);
    setTimeout(done, VOICE_WAIT_MS);
  });
}

/** 🔊 that speaks the vocalized form; renders nothing without an Arabic voice. */
export function AudioButton({ vocalized }: { vocalized: string }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    let live = true;
    void findArabicVoice().then((v) => live && setVoice(v));
    return () => {
      live = false;
    };
  }, []);
  if (!voice) return null;

  const speak = () => {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(vocalized);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.85;
    speechSynthesis.speak(u);
  };
  return (
    <button type="button" onClick={speak} title="Listen" aria-label="Listen" className="rounded-md px-2 py-1 hover:bg-accent-light">
      🔊
    </button>
  );
}
