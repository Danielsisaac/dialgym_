"use client";

import { ChangeEvent, useState } from "react";
import { useRouter } from "next/navigation";
import SuggestionCombobox from "@/components/SuggestionCombobox";

type UploadedScript = { original_filename: string; extracted_text: string };
type Props = { practiceRole: string; customRole: string; defaultDifficulty: string; defaultConversationStyle: string };
type SuggestionSet = { products: string[]; audiences: string[]; goals: string[] };

const roleSuggestions: Record<string, SuggestionSet> = {
  interview: { products: ["A software engineering role", "A customer service role", "A sales role", "A leadership position"], audiences: ["A recruiter", "A hiring manager", "A panel of interviewers"], goals: ["Practice a first-round interview", "Explain my relevant experience", "Answer behavioral questions", "Negotiate an offer"] },
  recruitment: { products: ["A full-time position", "A contract role", "A graduate program", "A specialist role"], audiences: ["An experienced professional", "A recent graduate", "A passive candidate", "A career changer"], goals: ["Qualify the candidate", "Schedule an interview", "Discuss the role and expectations", "Follow up on an application"] },
  fundraising: { products: ["A community fundraising campaign", "A monthly giving program", "A local charity initiative"], audiences: ["A previous donor", "A prospective supporter", "A local business", "A community member"], goals: ["Explain the cause", "Invite a donation", "Arrange a follow-up", "Thank a supporter"] },
  customer_support: { products: ["An online account", "A delivery or order", "A service plan", "A billing question"], audiences: ["A customer with a billing question", "A customer reporting a problem", "A new customer", "A customer considering their options"], goals: ["Understand and resolve the issue", "Explain the available options", "Agree on the next step", "Confirm the customer is satisfied"] },
  advisor: { products: ["A financial service", "An online account", "A service plan", "A billing question"], audiences: ["A customer with a financial question", "A new customer", "An existing customer", "A customer comparing options"], goals: ["Understand the customer's situation", "Explain suitable options", "Resolve a concern", "Agree on a follow-up"] },
  real_estate: { products: ["A home for sale", "A rental property", "A property management service", "A real estate consultation"], audiences: ["A first-time buyer", "A homeowner", "A renter", "A property investor"], goals: ["Understand property needs", "Schedule a viewing", "Discuss a listing", "Agree on a next step"] },
  account_management: { products: ["A software subscription", "A service renewal", "An account expansion", "A customer success plan"], audiences: ["A new account owner", "An existing customer", "A decision maker", "A customer considering renewal"], goals: ["Review account priorities", "Resolve a concern", "Discuss renewal options", "Agree on an account plan"] },
  collections: { products: ["A past-due account", "A payment plan", "A billing balance", "A payment reminder"], audiences: ["A customer with a past-due balance", "A customer disputing a charge", "A customer facing hardship", "A customer requesting payment options"], goals: ["Understand the customer's situation", "Confirm the balance details", "Discuss affordable payment options", "Agree on a policy-compliant next step"] },
  cold_caller: { products: ["A financial service", "A subscription software service", "A home service", "A training program"], audiences: ["A busy professional", "A small business owner", "A homeowner", "A decision maker"], goals: ["Earn permission to continue", "Understand their needs", "Book a discovery call", "Agree on a follow-up"] },
  sales: { products: ["A financial service", "A subscription software service", "A home service", "A training program", "A business product"], audiences: ["A small business owner", "A prospective customer", "An existing customer", "A decision maker", "A busy professional"], goals: ["Understand their needs", "Explain the value", "Handle a concern", "Agree on a follow-up", "Complete a sale"] },
  other: { products: ["A financial service", "A software service", "A home service", "A training program", "A business product"], audiences: ["A prospective customer", "An existing customer", "A professional", "A decision maker"], goals: ["Understand their needs", "Explain the available options", "Address a concern", "Agree on an appropriate next step"] },
};

function audienceSuggestionsFor(role: string, product: string, fallback: string[]) {
  const value = product.toLocaleLowerCase();
  if (role === "interview") {
    if (value.includes("software")) return ["A technical recruiter", "An engineering manager", "A peer interviewer", "A hiring panel"];
    if (value.includes("customer service")) return ["A recruiter", "A customer service manager", "A team lead", "A hiring panel"];
    if (value.includes("leadership")) return ["An executive recruiter", "A department head", "A board panel", "A senior leadership team"];
    if (value.includes("sales")) return ["A sales recruiter", "A sales manager", "A regional director", "A hiring panel"];
  }
  if (role === "recruitment") {
    if (value.includes("full-time")) return ["An experienced professional", "A recent graduate", "A passive candidate", "A career changer"];
    if (value.includes("graduate")) return ["A recent graduate", "A university candidate", "An early-career applicant"];
    if (value.includes("specialist")) return ["An experienced specialist", "A passive candidate", "A technical professional"];
    if (value.includes("contract")) return ["An independent contractor", "A consultant", "A candidate seeking flexible work"];
  }
  if (role === "fundraising") {
    if (value.includes("monthly")) return ["A previous monthly donor", "A prospective recurring donor", "A lapsed supporter"];
    if (value.includes("local business")) return ["A local business owner", "A corporate giving lead", "A community sponsor"];
    if (value.includes("community")) return ["A community member", "A local volunteer", "A neighborhood group leader"];
    if (value.includes("charity")) return ["A prospective donor", "A previous supporter", "A community volunteer", "A local business sponsor"];
  }
  if (["customer_support", "advisor"].includes(role)) {
    if (value.includes("billing")) return ["A customer with a billing question", "A customer disputing a charge", "A customer asking about payment options"];
    if (value.includes("delivery") || value.includes("order")) return ["A customer waiting for an order", "A customer reporting a delivery issue", "A customer requesting a return"];
    if (value.includes("financial")) return ["A customer planning for retirement", "A customer reviewing cash flow", "A customer comparing financial options"];
    if (value.includes("account")) return ["A customer locked out of an account", "A new account holder", "A customer updating account details"];
    if (value.includes("service plan")) return ["A customer comparing plans", "A customer requesting a change", "A customer asking about coverage"];
  }
  if (role === "real_estate") {
    if (value.includes("rental")) return ["A prospective renter", "A current tenant", "A landlord"];
    if (value.includes("management")) return ["A property owner", "A rental investor", "A landlord seeking management support"];
    if (value.includes("sale") || value.includes("home")) return ["A first-time buyer", "A growing family", "A homeowner considering a move"];
    if (value.includes("consultation")) return ["A first-time buyer", "A homeowner", "A property investor", "A renter exploring options"];
  }
  if (role === "account_management") {
    if (value.includes("renewal")) return ["A customer considering renewal", "A budget owner", "A customer comparing providers"];
    if (value.includes("expansion")) return ["A department head", "An existing account owner", "A decision maker exploring added services"];
    if (value.includes("success plan")) return ["A new account owner", "An existing customer", "A customer with adoption challenges"];
  }
  if (["sales", "cold_caller", "account_management"].includes(role)) {
    if (value.includes("financial")) return ["A busy professional", "A small business owner", "A person planning for retirement", "A finance decision maker"];
    if (value.includes("software") || value.includes("subscription")) return ["A small business owner", "An operations manager", "An IT decision maker", "A team evaluating software"];
    if (value.includes("home")) return ["A homeowner", "A property manager", "A landlord", "A facilities decision maker"];
    if (value.includes("training")) return ["A new employee", "A team manager", "A learning and development lead", "A business owner"];
  }
  if (role === "collections") {
    if (value.includes("payment plan")) return ["A customer seeking a payment arrangement", "A customer facing temporary hardship", "A customer requesting a due-date change"];
    if (value.includes("past-due") || value.includes("balance")) return ["A customer with a past-due balance", "A customer disputing a balance", "A customer seeking payment options"];
    if (value.includes("reminder")) return ["A customer who missed a payment", "A customer who needs a due-date reminder", "A customer requesting payment options"];
  }
  if (role === "sales" && value.includes("business product")) return ["A small business owner", "An operations manager", "A finance decision maker", "A team evaluating providers"];
  return fallback;
}

function goalSuggestionsFor(role: string, audience: string, fallback: string[]) {
  const value = audience.toLocaleLowerCase();
  if (["interview", "recruitment"].includes(role)) {
    if (value.includes("recruiter") || value.includes("hiring") || value.includes("panel") || value.includes("manager")) return ["Explain relevant experience", "Answer role-specific questions", "Demonstrate fit for the role", "Agree on the next interview step"];
    if (value.includes("candidate") || value.includes("professional") || value.includes("graduate") || value.includes("applicant") || value.includes("career changer")) return ["Understand the candidate's goals", "Explain the role and expectations", "Assess relevant experience", "Schedule an interview"];
  }
  if (role === "fundraising" && /donor|supporter|sponsor|business|community|volunteer/.test(value)) return ["Explain the cause", "Invite an appropriate contribution", "Discuss ways to get involved", "Arrange a respectful follow-up"];
  if (["customer_support", "advisor"].includes(role) && /customer|account holder/.test(value)) return ["Understand the customer's situation", "Explain suitable options", "Resolve the concern", "Confirm the next step"];
  if (role === "real_estate" && /buyer|renter|tenant|landlord|owner|investor|family/.test(value)) return ["Understand property needs", "Answer questions about the property", "Arrange a viewing or consultation", "Agree on a follow-up"];
  if (role === "collections" && /customer|balance/.test(value)) return ["Understand the customer's circumstances", "Clarify account details", "Discuss affordable options", "Agree on a compliant next step"];
  if (["sales", "cold_caller", "account_management", "other"].includes(role) && /business|decision maker|manager|professional|customer|team|operations|finance|it |homeowner/.test(value)) return ["Understand the audience's needs", "Connect a truthful benefit to those needs", "Address one likely concern", "Agree on a suitable next step"];
  return fallback;
}

export default function ScriptUploader({ practiceRole, customRole, defaultDifficulty, defaultConversationStyle }: Props) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [uploaded, setUploaded] = useState<UploadedScript | null>(null);
  const [difficulty, setDifficulty] = useState(defaultDifficulty);
  const [callerStyle, setCallerStyle] = useState(defaultConversationStyle);
  const [consent, setConsent] = useState(false);
  const [starting, setStarting] = useState(false);
  const [source, setSource] = useState<"upload" | "generate">("upload");
  const [product, setProduct] = useState("");
  const [audience, setAudience] = useState("");
  const [goal, setGoal] = useState("");
  const [isGenerated, setIsGenerated] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const suggestions = roleSuggestions[practiceRole] ?? roleSuggestions.other;
  const audienceOptions = audienceSuggestionsFor(practiceRole, product, suggestions.audiences);
  const goalOptions = goalSuggestionsFor(practiceRole, audience, suggestions.goals);

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
    setUploaded(null);
    setMessage("");
  }

  function updateContext(field: "product" | "audience" | "goal", value: string) {
    if (field === "product") { setProduct(value); setAudience(""); setGoal(""); setConsent(false); }
    if (field === "audience") { setAudience(value); setGoal(""); setConsent(false); }
    if (field === "goal") setGoal(value);
    if (isGenerated) { setUploaded(null); setIsGenerated(false); setMessage("Context changed. Generate a new sample to match these details."); }
  }

  async function upload() {
    if (!file) return;
    setBusy(true); setMessage("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Upload failed.");
      setUploaded(result.script);
      setIsGenerated(false);
      setFile(null);
      setMessage(`Ready for this visit: extracted ${result.characterCount.toLocaleString()} characters. Refreshing means you’ll need to upload again.`);
      const input = document.getElementById("script-file") as HTMLInputElement | null;
      if (input) input.value = "";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function generateScript() {
    setBusy(true); setMessage(""); setCopyMessage(""); setUploaded(null);
    try {
      const response = await fetch("/api/scripts/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product, audience, goal, consent }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not generate a practice script.");
      setUploaded(result.script); setIsGenerated(true); setMessage("Review your generated sample. Edit it if needed before starting.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not generate a practice script."); }
    finally { setBusy(false); }
  }

  async function copyGeneratedScript() {
    if (!uploaded) return;
    try {
      await navigator.clipboard.writeText(uploaded.extracted_text);
      setCopyMessage("Script copied to clipboard.");
    } catch {
      setCopyMessage("Could not copy automatically. Select the script text and copy it manually.");
    }
  }

  async function startSession() {
    setStarting(true); setMessage("");
    try {
      if (!uploaded) throw new Error("Upload or generate a script before starting practice.");
      const response = await fetch("/api/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scriptName: uploaded.original_filename, scriptText: uploaded.extracted_text, difficulty, callerStyle, consent, generatedScript: isGenerated, practiceContext: isGenerated ? { product, audience, goal } : undefined }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not start practice.");
      router.push(`/practice/${result.sessionId}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start practice.");
    } finally { setStarting(false); }
  }

  return <section className="uploader-card">
    <h2>Bring a script or generate a sample</h2>
    <div className="script-source-tabs"><button type="button" className={source === "upload" ? "active" : ""} onClick={() => { setSource("upload"); setUploaded(null); setMessage(""); }}>Upload my script</button><button type="button" className={source === "generate" ? "active" : ""} onClick={() => { setSource("generate"); setUploaded(null); setMessage(""); }}>Generate a sample</button></div>
    {source === "upload" ? <>
    <p className="uploader-help">PDF, DOCX, or UTF-8 TXT · up to 4 MiB · up to 100 PDF pages</p>
    <input id="script-file" className="script-file-input" type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={onFileChange} />
    <button className="practice-action upload-action" onClick={upload} disabled={!file || busy}>{busy ? "Extracting script..." : "Upload script"}</button>
    </> : <div className="script-generation-form">
      <p className="uploader-help">Create a sample for {customRole && practiceRole === "other" ? customRole : practiceRole.replaceAll("_", " ")}. Generated wording is for practice and should not be treated as approved company copy.</p>
      <SuggestionCombobox id="practice-product" label="Product or service" value={product} suggestions={suggestions.products} maxLength={160} placeholder="Type or choose a suggestion" onChange={value => updateContext("product", value)} />
      <SuggestionCombobox id="practice-audience" label="Who are you speaking with?" value={audience} suggestions={audienceOptions} maxLength={160} placeholder="Type or choose a suggestion" onChange={value => updateContext("audience", value)} />
      <SuggestionCombobox id="practice-goal" label="What would you like to achieve?" value={goal} suggestions={goalOptions} maxLength={240} placeholder="Type or choose a suggestion" onChange={value => updateContext("goal", value)} />
      <label className="uploader-consent"><input type="checkbox" checked={consent} disabled={!product.trim() || !audience.trim() || !goal.trim()} onChange={event => setConsent(event.target.checked)} />I understand this context will be a generic practice sample. The sample and my answers will be processed for practice, and the session transcript and result will be saved to my account.</label>
      <button className="practice-action upload-action" type="button" onClick={generateScript} disabled={busy || !consent || !product.trim() || !audience.trim() || !goal.trim()}>{busy ? "Generating sample…" : "Generate practice sample"}</button>
    </div>}
    <p aria-live="polite" className="uploader-message">{message}</p>
    {uploaded && <div className="uploader-options">
      <p>Ready for this visit: <strong>{uploaded.original_filename}</strong></p>
      {isGenerated && <section className="generated-script-card" aria-labelledby="generated-script-title">
        <div className="generated-script-toolbar">
          <div><p className="generated-script-kicker">GENERATED SCRIPT</p><h3 id="generated-script-title">Review and personalize your script</h3></div>
          <button className="generated-script-copy" type="button" onClick={copyGeneratedScript} aria-label="Copy the full generated script">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><rect x="7" y="6" width="9" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M13 6V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v9A1.5 1.5 0 0 0 4.5 15H7" stroke="currentColor" strokeWidth="1.5"/></svg>
            Copy
          </button>
        </div>
        <textarea aria-label="Edit generated practice script" className="generated-script-review" value={uploaded.extracted_text} onChange={event => { setUploaded({ ...uploaded, extracted_text: event.target.value }); setCopyMessage(""); }} maxLength={150000} rows={12} />
        <p className="generated-script-note">Edit the wording as needed. Your version will be used in the practice session.</p>
        <p className="generated-script-copy-status" role="status" aria-live="polite">{copyMessage}</p>
      </section>}
      <label>Prospect difficulty
        <select value={difficulty} onChange={event => setDifficulty(event.target.value)}>
          <option value="warmup">Warm-up</option><option value="standard">Standard</option><option value="tough">Tough prospect</option>
        </select>
      </label>
      <label>Starting conversation style
        <select value={callerStyle} onChange={event => setCallerStyle(event.target.value)}>
          <option value="mixed">Mixed (choose randomly)</option><option value="calm">Calm</option><option value="upbeat">Upbeat</option><option value="distracted">Distracted</option><option value="skeptical">Skeptical</option><option value="frustrated">Frustrated</option>
        </select>
        <span className="uploader-help">Mood shifts may happen naturally. Listen to the caller and choose how to respond.</span>
      </label>
      <label className="uploader-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />I understand this practice script and my answers will be processed for the session, and that the transcript and result will be saved to my account.</label>
      <button className="practice-action" onClick={startSession} disabled={!uploaded || !consent || starting}>{starting ? "Starting practice..." : "Start roleplay"}</button>
    </div>}
  </section>;
}
