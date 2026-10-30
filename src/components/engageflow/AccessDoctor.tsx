import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Lightbulb, LifeBuoy, ListOrdered, Loader2, MessageSquareWarning, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { diagnoseAccountIssue } from "@/lib/recovery.functions";
import type { AccountDiagnosis } from "@/lib/recovery.functions";

const MAX_CHARS = 2000;
const MIN_CHARS = 15;

const confidenceLabel: Record<AccountDiagnosis["confidence"], string> = {
  high: "Very likely",
  medium: "Likely",
  low: "Possible",
};

export function AccessDoctor() {
  const [problem, setProblem] = useState("");
  const [diagnosis, setDiagnosis] = useState<AccountDiagnosis | null>(null);

  const diagnose = useMutation({
    mutationFn: async () => {
      const result = await diagnoseAccountIssue({ data: { problem } });
      if (!result.ok) throw new Error(result.message);
      return result.diagnosis;
    },
    onSuccess: (result) => setDiagnosis(result),
    onError: () => setDiagnosis(null),
  });

  const canSubmit = problem.trim().length >= MIN_CHARS && !diagnose.isPending;

  return (
    <article className="rounded-2xl border border-primary/30 bg-card p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-light text-primary-dark">
          <Sparkles className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-xl font-bold">Account access troubleshooter</h2>
          <p className="mt-2 leading-7 text-muted-foreground">
            Describe what happens when you try to reach your account — a wrong-password message, a verification code that
            never arrives, a locked account — and the assistant will identify the likely cause with steps to fix it.
          </p>
        </div>
      </div>

      <form
        className="mt-6 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) diagnose.mutate();
        }}
      >
        <label htmlFor="access-problem" className="sr-only">Describe your account access problem</label>
        <textarea
          id="access-problem"
          value={problem}
          onChange={(event) => setProblem(event.target.value.slice(0, MAX_CHARS))}
          rows={5}
          maxLength={MAX_CHARS}
          placeholder="Example: I signed up yesterday, but the six-digit code email never arrives, so I cannot finish verifying my account."
          className="w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-sm leading-6 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">{problem.length}/{MAX_CHARS} characters · Never share passwords or one-time codes here.</p>
          <button type="submit" className="btn-primary inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-60" disabled={!canSubmit}>
            {diagnose.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {diagnose.isPending ? "Diagnosing…" : "Diagnose my issue"}
          </button>
        </div>
      </form>

      {diagnose.isError && (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
          <MessageSquareWarning className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <span>{diagnose.error instanceof Error ? diagnose.error.message : "Something went wrong. Please try again."}</span>
        </div>
      )}

      {diagnosis && (
        <div className="mt-6 rounded-xl border border-border bg-background p-5 sm:p-6" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-light text-primary-dark"><Lightbulb className="h-4 w-4" /></span>
            <h3 className="font-bold">Likely issue</h3>
            <span className="rounded-full bg-primary-light px-2.5 py-0.5 text-xs font-semibold text-primary-dark">{confidenceLabel[diagnosis.confidence]}</span>
          </div>
          <p className="mt-3 font-semibold">{diagnosis.likely_issue}</p>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">{diagnosis.explanation}</p>

          <div className="mt-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><ListOrdered className="h-4 w-4 text-primary" /> Try these steps</div>
            <ol className="mt-3 grid gap-2.5">
              {diagnosis.steps.map((step, index) => (
                <li key={index} className="flex gap-3 text-sm leading-6">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-lg bg-muted px-4 py-3 text-sm leading-6">
            <LifeBuoy className="mt-1 h-4 w-4 shrink-0 text-primary" />
            <span>
              {diagnosis.if_unresolved}{" "}
              <Link to="/tickets" className="font-semibold text-primary underline underline-offset-2">Open a support ticket</Link>
            </span>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            This guidance is generated automatically and is general, not account-specific. Engageflow support will never ask for your password or a one-time code.
          </p>
        </div>
      )}
    </article>
  );
}
