"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { stages } from "@/lib/course";

const GUIDE_KEY = "oliskey-canva-academy-guide-v1";

export default function StudentOnboarding({ unlocked, onStart }: { unlocked: boolean[]; onStart: (taskId: number) => void }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [selectedStage, setSelectedStage] = useState(0);
  const dialogRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(GUIDE_KEY) !== "done") setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  const closeGuide = useCallback(() => {
    try { window.localStorage.setItem(GUIDE_KEY, "done"); } catch {}
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) {
      triggerRef.current?.focus();
      return;
    }
    const dialog = dialogRef.current;
    const first = dialog?.querySelector<HTMLElement>("button:not(:disabled)");
    first?.focus();
    function handleKeys(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeGuide();
      }
      if (event.key !== "Tab" || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'));
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }
    document.addEventListener("keydown", handleKeys);
    return () => document.removeEventListener("keydown", handleKeys);
  }, [open, closeGuide]);

  const firstAvailable = Math.max(0, unlocked.findIndex(Boolean));
  const activeStage = unlocked[selectedStage] ? selectedStage : firstAvailable;

  function finish() {
    try { window.localStorage.setItem(GUIDE_KEY, "done"); } catch {}
    setOpen(false);
    onStart(stages[activeStage].tasks[0].id);
  }

  return <>
    <button ref={triggerRef} className="guide-trigger" type="button" onClick={() => { setStep(0); setOpen(true); }}>
      <span aria-hidden="true">✦</span> How it works
    </button>
    {open && <div className="guide-backdrop">
      <section ref={dialogRef} className="guide-dialog" role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <div className="guide-topline"><span>OLISKEY CANVA ACADEMY</span><button type="button" className="guide-skip" onClick={closeGuide}>Skip guide</button></div>
        <div className="guide-progress" aria-label={`Step ${step + 1} of 3`}>
          {[0,1,2].map((item) => <span key={item} className={item <= step ? "active" : ""}/>)}
        </div>
        {step === 0 && <div className="guide-content">
          <div className="guide-art guide-art-start" aria-hidden="true"><span className="art-shape shape-one">✦</span><span className="art-shape shape-two">Aa</span><span className="art-shape shape-three">▧</span><span className="art-cursor">↗</span></div>
          <p className="guide-kicker">YOUR CREATIVE JOURNEY STARTS HERE</p>
          <h1 id="guide-title">Learn design by <span>creating.</span></h1>
          <p className="guide-copy">You do not need to know Canva already. We will guide you one small task at a time.</p>
          <div className="guide-steps">
            <div><b className="step-icon step-blue">1</b><span><strong>Learn</strong><small>See simple steps and examples.</small></span></div>
            <div><b className="step-icon step-orange">2</b><span><strong>Create</strong><small>Make your own design in Canva.</small></span></div>
            <div><b className="step-icon step-green">3</b><span><strong>Get feedback</strong><small>Send it to your teacher and improve.</small></span></div>
          </div>
        </div>}
        {step === 1 && <div className="guide-content">
          <div className="guide-art guide-art-work" aria-hidden="true"><div className="mini-page"><i/><i/><i/><b>YOUR IDEA</b><span>✦</span></div><div className="mini-check">✓</div></div>
          <p className="guide-kicker">EASY TO FOLLOW</p>
          <h1 id="guide-title">Every lesson has a <span>clear path.</span></h1>
          <div className="guide-how-list">
            <div><span>01</span><p><strong>Read the lesson</strong><small>Understand what you are learning and follow the steps.</small></p></div>
            <div><span>02</span><p><strong>Open Canva</strong><small>Make the design and download it as an image or PDF.</small></p></div>
            <div><span>03</span><p><strong>Submit your work</strong><small>Your teacher will mark it and tell you what to improve.</small></p></div>
          </div>
          <p className="guide-note">Your work is saved in your account, so you can come back to continue.</p>
        </div>}
        {step === 2 && <div className="guide-content">
          <div className="guide-art guide-art-levels" aria-hidden="true"><span>✎</span><span>▤</span><span>✧</span></div>
          <p className="guide-kicker">CHOOSE YOUR STARTING POINT</p>
          <h1 id="guide-title">Ready to make your <span>first design?</span></h1>
          <p className="guide-copy">Choose an available level. New learners start at Beginner. Complete each level to unlock the next one.</p>
          <div className="guide-level-list">
            {stages.map((stage, index) => {
              const available = Boolean(unlocked[index]);
              return <button type="button" key={stage.name} disabled={!available} aria-pressed={activeStage === index} className={`guide-level ${activeStage === index ? "chosen" : ""} ${!available ? "unavailable" : ""}`} onClick={() => setSelectedStage(index)}>
                <span className={`level-number level-${index}`}>{String(index + 1).padStart(2, "0")}</span>
                <span className="level-copy"><strong>{stage.name}</strong><small>{stage.tagline}</small></span>
                <span className="level-state">{available ? activeStage === index ? "Selected ✓" : "Choose" : "🔒 Locked"}</span>
              </button>;
            })}
          </div>
          <p className="guide-note">You can move forward as you complete lessons and get your work approved.</p>
        </div>}
        <footer className="guide-footer">
          <span className="guide-page-count">STEP {step + 1} OF 3</span>
          <div className="guide-actions">
            {step > 0 && <button type="button" className="guide-back" onClick={() => setStep(step - 1)}>Back</button>}
            {step < 2 ? <button type="button" className="guide-next" onClick={() => setStep(step + 1)}>Next <span aria-hidden="true">→</span></button> : <button type="button" className="guide-next" onClick={finish}>Start my first lesson <span aria-hidden="true">→</span></button>}
          </div>
        </footer>
      </section>
    </div>}
  </>;
}
