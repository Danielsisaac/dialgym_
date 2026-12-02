"use client";

import { useEffect, useState } from "react";

const steps = [
  { id: "prepare", number: "01", title: "Prepare", text: "Bring your real script into a focused practice space. DialGym keeps the words you need close while you work on how you deliver them." },
  { id: "practice", number: "02", title: "Practice", text: "Meet an AI caller with a changing personality. Listen for their cues, respond naturally, and work through objections one turn at a time." },
  { id: "improve", number: "03", title: "Improve", text: "Review specific coaching, skill scores, and your session history. Know what to practice next before the next real call." },
];

function WorkflowVisual({ kind }: { kind: string }) {
  return <div className={`workflow-visual workflow-${kind}`} aria-hidden="true">
    <div className="visual-window"><div className="visual-window-top"><span /><span /><span /><b>DialGym <i>Practice room</i></b></div>
      {kind === "prepare" ? <div className="script-preview"><div className="visual-sidebar"><b>DG</b><span>Script</span><span>Practice</span><span>Progress</span></div><div className="script-page"><small>YOUR SCRIPT · READY TO PRACTICE</small><h3>Opening the conversation</h3><p>Hi, this is Jordan calling from Northstar. Did I catch you at an okay time?</p><p className="script-highlight">I’m reaching out because we help teams simplify their customer conversations.</p><p>Keep the introduction clear and invite them to share what matters most.</p><div className="visual-tag">Approved wording</div></div></div> : kind === "practice" ? <div className="practice-preview"><div className="caller-avatar">M</div><small>LIVE PRACTICE · ROUND 03</small><h3>Listen for the person behind the words.</h3><p className="caller-line">“Honestly, I’m in the middle of something. What is this about?”</p><div className="audio-wave"><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/></div><div className="reply-line">Your response <b>Speak or type your reply&nbsp; ↗</b></div></div> : <div className="improve-preview"><small>SESSION REVIEW</small><h3>Strong progress, one next step.</h3><div className="visual-score"><b>4.2</b><span>Average skill score<br/>This session</span></div><div className="visual-bars"><span style={{height:"62%"}}/><span style={{height:"73%"}}/><span style={{height:"67%"}}/><span style={{height:"86%"}}/><span style={{height:"78%"}}/><span style={{height:"94%"}}/></div><div className="coach-note"><b>COACHING NOTE</b><p>You acknowledged their concern and kept your response concise. Next, ask one clear question.</p></div></div>}
    </div><div className="visual-float visual-float-top">{kind === "prepare" ? "Your words, ready" : kind === "practice" ? "Caller mood · distracted" : "Tone adaptation · 4/5"}</div><div className="visual-float visual-float-bottom">{kind === "prepare" ? "01 / SCRIPT" : kind === "practice" ? "02 / ROLEPLAY" : "03 / LEARNING CURVE"}</div>
  </div>;
}

export default function LandingStory() {
  const [active, setActive] = useState("prepare");
  useEffect(() => {
    const targets = steps.map(step => document.getElementById(`story-${step.id}`)).filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActive(visible.target.id.replace("story-", ""));
    }, { rootMargin: "-25% 0px -35% 0px", threshold: [0, .2, .45, .7] });
    targets.forEach(target => observer.observe(target));
    return () => observer.disconnect();
  }, []);
  return <section id="how-it-works" className="story-section"><div className="story-heading"><p className="eyebrow">A BETTER WAY TO GET YOUR REPS IN</p><h2>From your first draft<br/>to your next great call.</h2><p>Build confidence through practice that feels closer to the conversations you actually have.</p></div>
    <div className="story-layout"><div className="story-steps">{steps.map(step => <article id={`story-${step.id}`} className={`story-step ${active === step.id ? "is-active" : ""}`} key={step.id}><div className="story-step-copy"><span className="step-number">{step.number} / DIALGYM</span><h3>{step.title}</h3><p>{step.text}</p></div><div className="story-mobile-visual"><WorkflowVisual kind={step.id}/></div></article>)}</div><div className="story-sticky" aria-label="DialGym product workflow"><div className="story-visual-stack">{steps.map(step => <div className={`story-visual-layer ${active === step.id ? "is-active" : ""}`} key={step.id}><WorkflowVisual kind={step.id}/></div>)}</div><div className="story-progress" aria-label="Story progress">{steps.map(step => <span key={step.id} className={active === step.id ? "is-active" : ""}/>)}</div></div></div>
  </section>;
}
