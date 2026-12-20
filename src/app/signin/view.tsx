"use client";
import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { ArrowRight, Mail, Sparkles } from "lucide-react";
import { Logo } from "@/components/shell/shell";
import { ThemeToggle } from "@/components/shell/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { LineChart } from "@/components/charts/charts";
import { demoDataset } from "@/lib/demo/seed";
import { forecastNextMonth } from "@/lib/prediction";
import { money, monthLabel } from "@/lib/format";
import { t, ease } from "@/lib/motion";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}

/** Live, computed-from-sample-data forecast preview (labelled as sample, never fake stats). */
function ForecastPreview() {
  const reduce = useReducedMotion();
  const { labels, actual, forecast, low, high, f } = useMemo(() => {
    const d = demoDataset();
    const f = forecastNextMonth(d);
    const hist = f.history.slice(-8);
    const labels = [...hist.map((h) => monthLabel(h.key)), monthLabel(f.targetMonth)];
    const actual = [...hist.map((h) => h.total), null];
    const forecast = [...hist.map((_, i) => (i === hist.length - 1 ? hist[i].total : null)), f.total];
    const low = [...hist.map((_, i) => (i === hist.length - 1 ? hist[i].total : null)), f.low];
    const high = [...hist.map((_, i) => (i === hist.length - 1 ? hist[i].total : null)), f.high];
    return { labels, actual, forecast, low, high, f };
  }, []);
  const fmt = (n: number) => money(n, "INR", { compact: true });
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.15 }} className="relative w-full max-w-[560px] rounded-[20px] border border-line bg-surface/80 p-5 shadow-lg backdrop-blur">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Next month · sample data</span>
        <span className="flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11.5px] font-medium text-[color-mix(in_oklab,var(--accent)_55%,var(--ink))]">
          <Sparkles className="size-3" /> {f.methodLabel}
        </span>
      </div>
      <p className="display tnum text-[40px] leading-tight">{money(f.total, "INR")}</p>
      <p className="text-[13px] text-muted">
        Likely between <span className="tnum text-ink">{money(f.low, "INR")}</span> and <span className="tnum text-ink">{money(f.high, "INR")}</span>
      </p>
      <div className="mt-4">
        <LineChart
          labels={labels}
          height={190}
          format={fmt}
          series={[
            { key: "a", label: "Spent", color: "var(--primary)", values: actual, area: true },
            { key: "f", label: "Forecast", color: "var(--accent)", values: forecast, dashed: true },
          ]}
          band={{ low, high, color: "var(--accent)" }}
        />
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 1.2, ...t.slow }} className="mt-3 border-t border-line pt-3 text-[12.5px] leading-relaxed text-muted">
        {f.why[0]}
      </motion.p>
    </motion.div>
  );
}

export function SignInView({
  auth,
  checkEmail,
  error,
  googleAction,
  emailAction,
}: {
  auth: { configured: boolean; google: boolean; email: boolean };
  checkEmail: boolean;
  error: string | null;
  googleAction: () => Promise<void>;
  emailAction: (f: FormData) => Promise<void>;
}) {
  const [sending, setSending] = useState(false);
  return (
    <div className="grain relative grid min-h-dvh lg:grid-cols-[minmax(420px,1fr)_1.15fr]">
      <div className="relative z-[1] flex flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </div>
        <div className="my-auto w-full max-w-[380px] py-12">
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={t.slow} className="display text-[40px] leading-[1.02] sm:text-[46px]">
            Know next month <span className="italic text-primary">before</span> it happens.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...t.slow, delay: 0.05 }} className="mt-4 text-[15px] leading-relaxed text-muted">
            Every account, card and shared bill in one place, with a spending forecast that shows its working.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...t.slow, delay: 0.1 }} className="mt-9 flex flex-col gap-3">
            {checkEmail ? (
              <div className="rounded-[14px] border border-line bg-surface p-5">
                <Mail className="size-5 text-primary" />
                <p className="mt-2 font-medium">Check your inbox</p>
                <p className="mt-1 text-[13px] text-muted">We sent you a sign-in link. It works once and expires in 24 hours.</p>
              </div>
            ) : (
              <>
                {auth.google && (
                  <form action={googleAction}>
                    <Button type="submit" size="lg" className="w-full">
                      <GoogleMark /> Continue with Google
                    </Button>
                  </form>
                )}
                {auth.email && (
                  <form action={emailAction} onSubmit={() => setSending(true)} className="flex gap-2">
                    <Input name="email" type="email" required placeholder="you@example.com" aria-label="Email address" className="h-12" />
                    <Button type="submit" variant="secondary" size="lg" disabled={sending} aria-label="Email me a sign-in link">
                      {sending ? "Sending…" : <ArrowRight className="size-4" />}
                    </Button>
                  </form>
                )}
                {(auth.google || auth.email) && (
                  <div className="my-2 flex items-center gap-3 text-[12px] text-faint">
                    <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
                  </div>
                )}
                <form action="/api/demo/start" method="post">
                  <Button type="submit" variant={auth.google || auth.email ? "ghost" : "primary"} size="lg" className={`w-full ${auth.google || auth.email ? "hairline" : ""}`}>
                    Try the demo, no account needed <ArrowRight className="size-4" />
                  </Button>
                </form>
                <p className="text-[12px] leading-relaxed text-faint">
                  The demo loads 14 months of sample data that stays in this browser only.
                  {!auth.configured && " Sign-in switches on once the database and auth keys are set up (see the README)."}
                </p>
              </>
            )}
            {error && (
              <p className="rounded-[10px] bg-down-soft px-3 py-2 text-[13px] text-down" role="alert">
                Sign-in didn&apos;t work ({error}). Please try again.
              </p>
            )}
          </motion.div>
        </div>
        <p className="text-[12px] text-faint">Built by Khaleel · Next.js, Postgres and a forecast you can read.</p>
      </div>
      <div className="relative z-[1] hidden items-center justify-center overflow-hidden border-l border-line bg-bg-elev px-10 lg:flex">
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-60" aria-hidden>
          <defs>
            <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M32 0H0v32" fill="none" stroke="var(--line)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
        <ForecastPreview />
      </div>
    </div>
  );
}
