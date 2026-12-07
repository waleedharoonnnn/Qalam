// Pronunciation with the browser's own voices (speechSynthesis). No audio leaves the device.

const VOICE_WAIT_MS = 1500;

/** An installed Arabic voice, or null. Voices can load late, so wait briefly for them. */
export function findArabicVoice(): Promise<SpeechSynthesisVoice | null> {
  const pick = () => speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("ar")) ?? null;
  const now = pick();
  if (now || speechSynthesis.getVoices().length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      speechSynthesis.removeEventListener("voiceschanged", done);
      resolve(pick());
    };
    speechSynthesis.addEventListener("voiceschanged", done);
    setTimeout(done, VOICE_WAIT_MS);
  });
}

/** Speaks the vocalized form, which gives the voice the right vowels. */
export function speak(vocalized: string, voice: SpeechSynthesisVoice): void {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(vocalized);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.85;
  speechSynthesis.speak(u);
}
