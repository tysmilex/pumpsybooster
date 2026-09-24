import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ArrowRight } from "lucide-react";

type InfoSection = {
  title: string;
  description: string;
  icon?: LucideIcon;
  items?: string[];
};

type PublicInfoPageProps = {
  eyebrow: string;
  title: string;
  intro: string;
  sections: InfoSection[];
  children?: ReactNode;
};

export function PublicInfoPage({ eyebrow, title, intro, sections, children }: PublicInfoPageProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-primary text-lg font-black text-primary-foreground">E</span>
            <span className="text-xl font-extrabold">Engageflow</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/" className="hidden items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-accent sm:inline-flex">
              <ArrowLeft className="h-4 w-4" /> Home
            </Link>
            <Link to="/auth" className="btn-primary px-4 py-2 text-sm">Sign In</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-border bg-primary-light py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <p className="text-xs font-bold uppercase tracking-wider text-primary-dark">{eyebrow}</p>
            <h1 className="mt-3 text-4xl font-black sm:text-5xl">{title}</h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-muted-foreground sm:text-lg">{intro}</p>
          </div>
        </section>

        <section className="py-14 sm:py-20">
          <div className="mx-auto grid max-w-4xl gap-5 px-4 sm:px-6">
            {sections.map((section) => {
              const Icon = section.icon;
              return (
                <article key={section.title} className="rounded-2xl border border-border bg-card p-6 sm:p-8">
                  <div className="flex items-start gap-4">
                    {Icon && <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-light text-primary-dark"><Icon className="h-5 w-5" /></span>}
                    <div>
                      <h2 className="text-xl font-bold">{section.title}</h2>
                      <p className="mt-2 leading-7 text-muted-foreground">{section.description}</p>
                    </div>
                  </div>
                  {section.items && (
                    <ul className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
                      {section.items.map((item) => <li key={item} className="flex gap-2 text-sm leading-6"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{item}</li>)}
                    </ul>
                  )}
                </article>
              );
            })}
            {children}
          </div>
        </section>

        <section className="border-t border-border bg-muted py-12">
          <div className="mx-auto flex max-w-4xl flex-col items-start justify-between gap-5 px-4 sm:flex-row sm:items-center sm:px-6">
            <div><h2 className="text-xl font-bold">Ready to manage your orders?</h2><p className="mt-1 text-sm text-muted-foreground">Sign in to access your Engageflow account.</p></div>
            <Link to="/auth" className="btn-primary">Open your account <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>
      </main>
    </div>
  );
}