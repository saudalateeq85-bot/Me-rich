"use client";

import { useEffect, useState } from "react";
import { Pause, Play, Check } from "lucide-react";
import { process } from "@/lib/data";
import { LogoMark } from "./Logo";

/** Hero visual: a browser mockup of a site taking shape, with a floating card that steps through our process. */
export function HeroVisual() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setStep((s) => (s + 1) % process.length), 3200);
    return () => clearInterval(id);
  }, [playing]);

  const current = process[step];

  return (
    <div className="relative">
      <div className="glow pointer-events-none absolute -inset-x-20 -top-10 bottom-0" aria-hidden="true" />

      {/* Browser mockup */}
      <div className="relative overflow-hidden rounded-[28px] border border-line bg-ink-2 shadow-[0_40px_120px_-40px_rgb(139_92_246/0.45)]">
        <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="ml-4 hidden rounded-full bg-white/[0.05] px-4 py-1 text-xs text-muted sm:block">
            yourbusiness.com
          </span>
        </div>
        <div className="relative aspect-[16/11] overflow-hidden sm:aspect-[16/9]">
          <div className="grid-bg absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="absolute inset-0 p-[6%]">
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 rounded-full bg-white/80" />
              <div className="hidden gap-3 sm:flex">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-2 w-12 rounded-full bg-white/15" />
                ))}
                <div className="h-2 w-16 rounded-full bg-violet" />
              </div>
            </div>
            <div className="mt-[7%] max-w-[62%] space-y-3">
              <div
                className="h-[clamp(14px,3.2vw,34px)] rounded-xl bg-white transition-all duration-700"
                style={{ width: step >= 2 ? "100%" : "70%" }}
              />
              <div
                className="h-[clamp(14px,3.2vw,34px)] rounded-xl bg-gradient-to-r from-violet to-indigo transition-all duration-700"
                style={{ width: step >= 2 ? "78%" : "45%" }}
              />
              <div className="pt-2">
                <div className="h-2 w-[85%] rounded-full bg-white/15" />
                <div className="mt-2 h-2 w-[60%] rounded-full bg-white/15" />
              </div>
              <div className="flex gap-3 pt-3">
                <div
                  className="h-[clamp(18px,2.6vw,30px)] w-[30%] rounded-full bg-violet transition-opacity duration-700"
                  style={{ opacity: step >= 3 ? 1 : 0.35 }}
                />
                <div className="h-[clamp(18px,2.6vw,30px)] w-[24%] rounded-full border border-white/20" />
              </div>
            </div>
            <div className="absolute bottom-[8%] right-[6%] grid w-[34%] grid-cols-2 gap-[6%]">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="aspect-square rounded-2xl border border-line transition-all duration-700"
                  style={{
                    background:
                      step >= 3
                        ? `linear-gradient(150deg, rgb(139 92 246 / ${0.5 - i * 0.1}), rgb(16 16 32))`
                        : "rgb(255 255 255 / 0.03)",
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Floating status card */}
      <div className="relative -mt-16 ml-3 w-[min(92%,400px)] animate-float rounded-3xl border border-line bg-ink/95 p-5 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.9)] backdrop-blur-xl sm:absolute sm:-left-6 sm:bottom-16 sm:mt-0 lg:-left-12">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full bg-violet/15 px-3 py-1.5 text-xs font-semibold tracking-[0.14em] text-violet">
            <span className="size-1.5 rounded-full bg-violet" /> STEP {current.number}
          </span>
          <span className="text-sm text-muted">Your project</span>
        </div>
        <p className="mt-4 text-2xl heading" aria-live="polite">
          {current.name}
        </p>
        <p className="mt-1.5 text-sm text-muted">{current.text}</p>
        <div className="mt-4 flex items-center justify-between border-t border-dashed border-line pt-4">
          <span className="flex items-center gap-2 text-sm">
            <LogoMark size={22} /> NEXORA
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-violet to-indigo px-3.5 py-1.5 text-sm font-medium">
            {step === process.length - 1 ? (
              <>
                <Check className="size-3.5" aria-hidden="true" /> Live
              </>
            ) : (
              "In progress"
            )}
          </span>
        </div>
      </div>

      {/* Step controls */}
      <div className="mt-6 flex items-center justify-between sm:mt-5">
        <p className="text-sm tabular-nums">
          {current.number} <span className="text-muted">/ 0{process.length}</span>
        </p>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2" role="tablist" aria-label="Process steps">
            {process.map((p, i) => (
              <button
                key={p.number}
                type="button"
                role="tab"
                aria-selected={i === step}
                aria-label={`Step ${p.number}: ${p.name}`}
                onClick={() => {
                  setStep(i);
                  setPlaying(false);
                }}
                className={`h-2 rounded-full transition-all duration-500 ${
                  i === step ? "w-7 bg-white" : "w-2 bg-white/25 hover:bg-white/50"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause animation" : "Play animation"}
            className="grid size-10 place-items-center rounded-xl border border-line bg-white/[0.03] transition hover:border-violet/60"
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
