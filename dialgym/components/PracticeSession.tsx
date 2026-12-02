"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/SignedInTheme";
import { roleGoals, roleLabel } from "@/lib/practice-roles";

type Cadence = { speakingWpm: number | null; averagePauseSeconds: number | null; pauseCount: number; measuredWords: number };
type Turn = { type: "prospect" | "trainee" | "coaching"; round?: number; text: string; mood?: string; scores?: Record<string, number>; transferChecks?: Record<string, boolean>; speakingWpm?: number | null; averagePauseSeconds?: number | null; pauseCount?: number };
type SessionData = { id: string; difficulty: string; practice_role: string; custom_role: string | null; generated_script: boolean; transcript: Turn[]; rounds_completed: number; status: string; outcome: string | null; score_summary: Record<string, number>; transfer_checks: Record<string, boolean> };
type RecognitionEvent = Event & { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: RecognitionEvent) => void) | null; onerror: (() => void) | null; start(): void; stop(): void };
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const scoreLabels: Record<string, string> = { script_fidelity: "Script fidelity", concise_delivery: "Concise delivery", objection_handling: "Objection handling", attention_recovery: "Attention recovery", tone_adaptation: "Tone adaptation" };
const transferLabels: Record<string, string> = { scriptPointCovered: "Relevant script point or approach", concernResolved: "Need or concern addressed", transferRequested: "Appropriate outcome agreed" };

export default function PracticeSession({ sessionId }: { sessionId: string }) {
  const [session, setSession] = useState<SessionData | null>(null), [scriptName, setScriptName] = useState(""), [answer, setAnswer] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [voiceSupported, setVoiceSupported] = useState(false), [listening, setListening] = useState(false), [transcribing, setTranscribing] = useState(false), [voiceError, setVoiceError] = useState(""), [voiceSeconds, setVoiceSeconds] = useState<number>(), [cadence, setCadence] = useState<Cadence | null>(null), [playingRound, setPlayingRound] = useState<number | null>(null), [speechError, setSpeechError] = useState("");
  const [coachRound, setCoachRound] = useState<number | null>(null), [coachQuestion, setCoachQuestion] = useState(""), [coachReply, setCoachReply] = useState(""), [coachBusy, setCoachBusy] = useState(false);
  const recognitionRef = useRef<Recognition | null>(null), recorderRef = useRef<MediaRecorder | null>(null), streamRef = useRef<MediaStream | null>(null), chunksRef = useRef<Blob[]>([]), startedAtRef = useRef<number | null>(null), audioRef = useRef<HTMLAudioElement | null>(null), audioUrlRef = useRef<string | null>(null), audioContextRef = useRef<AudioContext | null>(null), audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const loadSession = useCallback(async () => { const response = await fetch(`/api/session/${sessionId}`, { cache: "no-store" }); const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Could not load session."); setSession(result.session); setScriptName(result.scriptName); }, [sessionId]);
  useEffect(() => { loadSession().catch(e => setError(e instanceof Error ? e.message : "Could not load session.")); const w = window as SpeechWindow; setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition)); }, [loadSession]);

  const stopVoice = useCallback(() => { recognitionRef.current?.stop(); recognitionRef.current = null; const recorder = recorderRef.current; if (recorder?.state === "recording") recorder.stop(); else { streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; setListening(false); } }, []);
  useEffect(() => () => { recognitionRef.current?.stop(); streamRef.current?.getTracks().forEach(t => t.stop()); audioRef.current?.pause(); audioSourceRef.current?.stop(); audioContextRef.current?.close(); window.speechSynthesis?.cancel(); if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current); }, []);
  useEffect(() => {
    if (coachRound === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [coachRound]);

  async function startVoice() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setVoiceError("Voice recording is unavailable in this browser. You can type your reply."); return; }
    setVoiceError(""); setVoiceSeconds(undefined); setCadence(null);
    try {
      // This user click triggers the browser's microphone permission prompt.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); streamRef.current = stream;
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(x => MediaRecorder.isTypeSupported(x));
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); recorderRef.current = recorder; chunksRef.current = [];
      recorder.ondataavailable = e => { if (e.data.size) chunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        const duration = startedAtRef.current ? Math.max(1, (Date.now() - startedAtRef.current) / 1000) : undefined; if (duration) setVoiceSeconds(duration);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" }); stream.getTracks().forEach(t => t.stop()); streamRef.current = null; setListening(false); setTranscribing(true);
        try { if (blob.size > 25 * 1024 * 1024) throw new Error("Recording exceeds the 25 MB limit. Record a shorter reply."); const data = new FormData(); data.set("sessionId", sessionId); data.set("audio", blob, recorder.mimeType.includes("mp4") ? "reply.mp4" : recorder.mimeType.includes("ogg") ? "reply.ogg" : "reply.webm"); const response = await fetch("/api/transcribe", { method: "POST", body: data }); const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Transcription failed."); if (result.transcript) setAnswer(result.transcript); setCadence(result.cadence ?? null); }
        catch (e) { setVoiceError(e instanceof Error ? e.message : "Transcription failed. You can edit the live captions or type instead."); } finally { setTranscribing(false); }
      };
      recorder.start(); startedAtRef.current = Date.now(); setListening(true);
      const w = window as SpeechWindow, SR = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (SR) { const recognition = new SR(); recognition.lang = "en-US"; recognition.continuous = true; recognition.interimResults = true; recognitionRef.current = recognition; recognition.onresult = e => { const text: string[] = []; for (let i = 0; i < e.results.length; i++) text.push(e.results[i][0].transcript); setAnswer(text.join(" ").trim()); }; recognition.onerror = () => setVoiceError("Live captions stopped; the final recording transcription can still complete."); try { recognition.start(); } catch { /* Whisper transcription remains available. */ } }
    } catch (e) { const err = e as DOMException; setVoiceError(err.name === "NotAllowedError" ? "Microphone access was denied. Allow it in your browser's site settings, then try again." : "Could not access the microphone. Check your browser permission and microphone connection."); }
  }
  async function sendAnswer() {
    if (!session || !answer.trim() || busy || session.status !== "in_progress") return;
    const duration = listening && startedAtRef.current ? Math.max(1, (Date.now() - startedAtRef.current) / 1000) : voiceSeconds; stopVoice(); setBusy(true); setError("");
    try { const response = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionId, answer, ...(duration ? { speakingDurationSeconds: duration } : {}), ...(cadence ? { cadence } : {}) }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Could not send answer."); setAnswer(""); setVoiceSeconds(undefined); setCadence(null); await loadSession(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not send answer."); } finally { setBusy(false); }
  }
  async function endPractice() { stopVoice(); await fetch("/api/session/finish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionId }) }); await loadSession().catch(() => undefined); }
  async function playProspect(round: number, text: string) {
    setSpeechError(""); setPlayingRound(round); audioRef.current?.pause(); audioSourceRef.current?.stop();
    const speakInBrowser = (notice?: string) => {
      if (!("speechSynthesis" in window)) return false;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onend = () => setPlayingRound(null);
      utterance.onerror = () => { setSpeechError("Browser speech playback failed. Try another browser."); setPlayingRound(null); };
      window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance);
      setSpeechError(notice ?? "Using your browser's built-in voice; ElevenLabs playback was unavailable.");
      return true;
    };
    try {
      // Resume audio while the click still grants browser audio permission.
      if (window.AudioContext) {
        audioContextRef.current ??= new AudioContext();
        await audioContextRef.current.resume();
      }
      const response = await fetch("/api/speech", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionId, round }) });
      if (!response.ok) { const result = await response.json(); if (speakInBrowser(result.error)) return; throw new Error(result.error ?? "Could not play the prospect's voice."); }
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const audioBytes = await response.arrayBuffer();
      const context = audioContextRef.current;
      if (context) {
        const buffer = await context.decodeAudioData(audioBytes);
        const source = context.createBufferSource(); source.buffer = buffer; source.connect(context.destination); source.onended = () => setPlayingRound(null); audioSourceRef.current = source; source.start();
      } else {
        const url = URL.createObjectURL(new Blob([audioBytes], { type: "audio/mpeg" })); audioUrlRef.current = url;
        const audio = new Audio(url); audioRef.current = audio; audio.onended = () => setPlayingRound(null); await audio.play();
      }
    } catch (e) { if (speakInBrowser(e instanceof Error ? `${e.message} Using your browser's built-in voice.` : undefined)) return; setSpeechError(e instanceof Error ? e.message : "Could not play the prospect's voice."); setPlayingRound(null); }
  }
  async function askCoach() { if (coachRound === null || !coachQuestion.trim() || coachBusy) return; setCoachBusy(true); setCoachReply(""); try { const response = await fetch("/api/coach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionId, round: coachRound, question: coachQuestion }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Coach unavailable."); setCoachReply(result.answer); } catch (e) { setCoachReply(e instanceof Error ? e.message : "Coach unavailable."); } finally { setCoachBusy(false); } }

  if (!session) return <main className="practice-shell"><p>{error || "Loading your practice session…"}</p></main>;
  const finished = session.status !== "in_progress"; const currentProspect = [...session.transcript].reverse().find(t => t.type === "prospect");
  const roleName = roleLabel(session.practice_role, session.custom_role);
  const scoreLabel = (key: string) => session.generated_script && key === "script_fidelity" ? "Practice approach" : scoreLabels[key] ?? key;
  const roleCheckLabels = session.practice_role === "cold_caller"
    ? { scriptPointCovered: session.generated_script ? "Relevant practice approach" : "Relevant approved script point", concernResolved: "Prospect's concern addressed", transferRequested: "Clear transfer or next step agreed" }
    : { scriptPointCovered: session.generated_script ? "Relevant practice approach" : "Relevant script point", concernResolved: "Need or concern addressed", transferRequested: "Appropriate role outcome agreed" };
  return <main className="practice-shell">
    <header className="practice-header"><a className="practice-brand" href="/">DialGym</a><div><span className="practice-difficulty">{session.difficulty}</span><a href="/practice/progress" className="progress-link">Learning curve</a><ThemeToggle /></div></header>
    <div className="practice-topline"><div><p className="practice-eyebrow">{roleName.toUpperCase()} PRACTICE SESSION</p><h1>{scriptName}</h1></div><span className="round-pill">Round {Math.min(session.rounds_completed + (finished ? 0 : 1), 10)} of 10</span></div>
    <section className="practice-conversation" aria-live="polite">{session.transcript.map((turn, i) => turn.type === "coaching" ? <article className="coach-card" key={i}><div className="coach-heading"><span>COACHING</span><span>After answer {turn.round}</span></div><p>{turn.text}</p><div className="score-grid">{Object.entries(turn.scores ?? {}).map(([key, score]) => <span key={key}>{scoreLabel(key)}<strong>{score}/5</strong></span>)}</div><ul className="transfer-checklist">{Object.entries(transferLabels).map(([key]) => <li key={key}><span>{turn.transferChecks?.[key] ? "✓" : "○"}</span>{roleCheckLabels[key as keyof typeof roleCheckLabels]}</li>)}</ul><button type="button" className="coach-ask-button" onClick={() => { setCoachRound(turn.round ?? 1); setCoachReply(""); setCoachQuestion(""); }}>Ask the coach about this turn</button></article> : <div className={turn.type === "trainee" ? "trainee-bubble" : "prospect-bubble"} key={i}><span>{turn.type === "trainee" ? "YOU" : roleName.toUpperCase()}</span>{turn.type === "prospect" && turn.mood && session.rounds_completed >= (turn.round ?? 1) && <small className="block">Conversation style: {turn.mood}</small>}<p>{turn.text}</p>{turn.type === "prospect" && <button type="button" className="coach-ask-button" onClick={() => playProspect(turn.round ?? 1, turn.text)} disabled={playingRound === turn.round}>{playingRound === turn.round ? "Playing prospect…" : "Play voice"}</button>}{turn.type === "trainee" && typeof turn.speakingWpm === "number" && <small>Estimated speaking pace: {turn.speakingWpm} words/minute{typeof turn.averagePauseSeconds === "number" ? ` · average pause ${turn.averagePauseSeconds}s` : ""}{turn.pauseCount ? ` · ${turn.pauseCount} pauses` : ""}</small>}</div>)}{speechError && <p className="practice-error">{speechError}</p>}{!finished && currentProspect && <div className="conversation-hint">Your turn. Focus on the person's needs and a suitable outcome for your role.</div>}</section>
    {finished ? <section className={`session-result ${session.status === "passed" ? "passed" : "not-passed"}`}><p className="practice-eyebrow">SESSION SAVED</p><h2>{session.status === "passed" ? "Practice goal reached" : session.status === "failed" ? "10 rounds completed" : "Practice saved"}</h2><p>{session.status === "passed" ? `The conversation reached a suitable outcome for ${roleName.toLowerCase()}: ${roleGoals(session.practice_role, session.custom_role)}.` : session.status === "failed" ? `The conversation did not reach its goal within 10 answers. Use the coaching notes to focus your next ${roleName.toLowerCase()} practice.` : "This session was saved as ended early. Your completed answers remain in your learning history."}</p><div className="score-grid summary-scores">{Object.entries(session.score_summary ?? {}).map(([key, score]) => <span key={key}>{scoreLabel(key)}<strong>{score}/5</strong></span>)}</div><a className="practice-action" href="/practice/progress">View learning curve</a></section> : <section className="answer-panel"><div className="answer-top"><label htmlFor="trainee-answer">Your response</label><span>{answer.trim() ? answer.trim().split(/\s+/).length : 0} words</span></div>
      <div className="voice-panel"><div className="voice-tools"><button type="button" className={listening ? "voice-button recording" : "voice-button"} disabled={transcribing} onClick={listening ? stopVoice : startVoice}>{listening ? "Stop recording" : transcribing ? "Transcribing…" : "Record voice reply"}</button><span>{listening ? "Microphone on" : voiceSupported ? "Live captions available" : "Live captions unsupported; final transcription is available"}</span></div></div>
      {listening && <p className="listening-state"><span className="recording-dot"/> Recording; live captions appear below…</p>}{transcribing && <p className="listening-state">Getting the final transcript from Whisper…</p>}{voiceError && <p className="practice-error">{voiceError}</p>}
      <textarea id="trainee-answer" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Live captions appear here. You can edit them or type your reply." rows={5} maxLength={6000}/><div className="answer-actions"><button className="practice-action" onClick={sendAnswer} disabled={!answer.trim() || busy || transcribing || listening}>{busy ? "Getting feedback…" : listening ? "Stop recording to send" : "Send answer"}</button><button className="end-session-button" onClick={endPractice}>End session</button></div>{error && <p className="practice-error">{error}</p>}<p className="pace-note">After you send, the AI responds to that turn. Voice pace uses word timestamps to estimate speaking speed and pauses. Results can vary with transcription accuracy and recording quality.</p></section>}
    {coachRound !== null && <aside className="coach-drawer" aria-label="Ask the coach"><div className="coach-drawer-head"><strong>Coach · answer {coachRound}</strong><button type="button" onClick={() => setCoachRound(null)} aria-label="Close coach">×</button></div><p>Ask privately about this moment. Your question will not change the prospect or session score.</p>{coachReply && <div className="coach-drawer-reply">{coachReply}</div>}<textarea aria-label="Question for the coach" value={coachQuestion} onChange={e => setCoachQuestion(e.target.value)} maxLength={2000} placeholder="How could I regain their attention while keeping to the script?"/><button className="practice-action" disabled={!coachQuestion.trim() || coachBusy} onClick={askCoach}>{coachBusy ? "Thinking…" : "Ask coach"}</button></aside>}
    <a className="back-link" href="/practice/new">← Choose another script</a>
  </main>;
}
