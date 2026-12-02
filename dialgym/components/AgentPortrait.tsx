"use client";

import { useEffect, useState } from "react";

const agents = [
  { name: "Alex, your prospect", gender: "male", tone: "#b86e4d", hair: "#30231e" },
  { name: "Jordan, your prospect", gender: "female", tone: "#8c513e", hair: "#211916" },
  { name: "Chris, your prospect", gender: "male", tone: "#e0ad83", hair: "#30271f" },
  { name: "Taylor, your prospect", gender: "female", tone: "#d2936b", hair: "#442a24" },
];

function PortraitFallback({ agent }: { agent: typeof agents[number] }) {
  return <svg className="portrait-fallback" viewBox="0 0 320 320" role="img" aria-label={`${agent.name} wearing a call-center headset`}>
    <circle cx="160" cy="160" r="154" fill="#14243a" />
    <path d="M47 308c8-67 50-102 113-102s105 35 113 102" fill="#83a994" />
    <path d="M99 138c0-58 23-91 62-91 44 0 64 37 64 91v34c0 43-28 73-65 73-34 0-61-31-61-73z" fill={agent.tone} />
    <path d={agent.gender === "female" ? "M92 146C82 72 117 39 164 39c51 0 76 37 72 101l-11 4c-7-37-24-58-56-59-25 26-46 39-74 43zM98 146c-12 45-5 82 9 103-29-15-42-56-29-94zM221 149c15 45 7 80-8 101 31-18 41-56 26-96z" : "M96 114c7-50 34-73 70-73 40 0 61 25 64 68-28 4-57-7-81-26-12 14-29 25-53 31z"} fill={agent.hair} />
    <path d="M132 151h12m33 0h12" stroke="#322521" strokeWidth="6" strokeLinecap="round" />
    <path d="M148 183c9 8 18 8 27 0" fill="none" stroke="#714337" strokeWidth="5" strokeLinecap="round" />
    <path d="M83 159c-4-49 21-91 77-91s84 40 78 91" fill="none" stroke="#dbeafe" strokeWidth="9" />
    <rect x="71" y="143" width="20" height="51" rx="10" fill="#cbd5e1" />
    <rect x="229" y="143" width="20" height="51" rx="10" fill="#cbd5e1" />
    <path d="M236 182c-4 22-22 33-43 33h-18" fill="none" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
    <circle cx="169" cy="215" r="7" fill="#83a994" />
  </svg>;
}

export default function AgentPortrait() {
  const [active, setActive] = useState(0);
  const agent = agents[active];

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setActive(current => (current + 1) % agents.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, []);

  return <div className="agent-visual" aria-label="Meet your AI prospect">
    <div className="portrait-orbit portrait-orbit-one" />
    <div className="portrait-orbit portrait-orbit-two" />
    <div className="portrait-frame">
      <PortraitFallback agent={agent} />
    </div>
    <div className="agent-caption"><span className="status-dot" />{agent.name}</div>
    <div className="portrait-dots" aria-label="Choose prospect portrait">
      {agents.map((item, index) => <button key={item.name} type="button" aria-label={`Show ${item.name}`} aria-pressed={active === index} className={active === index ? "active" : ""} onClick={() => setActive(index)} />)}
    </div>
  </div>;
}
