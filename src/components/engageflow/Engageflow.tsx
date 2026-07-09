import { useEffect, useState } from "react";
import {
  Instagram, Youtube, Twitter, Facebook, Linkedin, Twitch,
  Send, MessageCircle, Camera, Music2, Hash,
  Check, Star, Menu, X, ChevronDown, ArrowRight, ArrowUp,
  Zap, ShieldCheck, Headphones, BarChart3, Layers, Smartphone,
  Mail, Phone, MapPin, Sparkles, TrendingUp, Lock, Award,
} from "lucide-react";

// ---------- Data ----------
const PLATFORMS = [
  { name: "Instagram", icon: Instagram, color: "#E4405F" },
  { name: "TikTok", icon: Music2, color: "#000000" },
  { name: "YouTube", icon: Youtube, color: "#FF0000" },
  { name: "Twitter / X", icon: Twitter, color: "#1DA1F2" },
  { name: "Facebook", icon: Facebook, color: "#1877F2" },
  { name: "LinkedIn", icon: Linkedin, color: "#0A66C2" },
  { name: "Telegram", icon: Send, color: "#26A5E4" },
  { name: "Twitch", icon: Twitch, color: "#9146FF" },
  { name: "Pinterest", icon: Hash, color: "#E60023" },
  { name: "Snapchat", icon: Camera, color: "#FFFC00" },
  { name: "Reddit", icon: MessageCircle, color: "#FF4500" },
];

const FEATURED_SERVICES = [
  { icon: Instagram, color: "#E4405F", platform: "Instagram", name: "Instagram Followers", desc: "Boost your Instagram credibility with real, authentic followers.", price: 500, features: ["High-quality accounts", "Gradual delivery", "No password needed", "Refill guarantee"] },
  { icon: Music2, color: "#000000", platform: "TikTok", name: "TikTok Likes", desc: "Go viral with authentic likes from active users worldwide.", price: 300, features: ["Instant start", "Real engagement", "Safe & secure", "Lifetime support"] },
  { icon: Youtube, color: "#FF0000", platform: "YouTube", name: "YouTube Subscribers", desc: "Build your channel faster with monetization-ready subscribers.", price: 600, features: ["Real subscribers", "Non-drop", "Monetization safe", "30-day refill"] },
  { icon: Twitter, color: "#1DA1F2", platform: "Twitter / X", name: "Twitter Followers", desc: "Grow your X presence with genuine, active followers.", price: 400, features: ["Active profiles", "Worldwide", "Gradual delivery", "Algorithm safe"] },
  { icon: Facebook, color: "#1877F2", platform: "Facebook", name: "Facebook Followers", desc: "Expand your reach with real Facebook page followers.", price: 350, features: ["Real users", "No drops", "Page boost", "Fast start"] },
  { icon: Linkedin, color: "#0A66C2", platform: "LinkedIn", name: "LinkedIn Followers", desc: "Professional growth with industry-relevant connections.", price: 500, features: ["Targeted profiles", "Industry-relevant", "Professional", "Discreet delivery"] },
  { icon: Instagram, color: "#E4405F", platform: "Instagram", name: "Instagram Likes", desc: "Increase engagement instantly on every post.", price: 300, features: ["Instant boost", "Real users", "Split available", "Post safe"] },
  { icon: Music2, color: "#000000", platform: "TikTok", name: "TikTok Followers", desc: "Viral TikTok growth with active follower accounts.", price: 400, features: ["Active users", "Stable count", "Fast delivery", "Refill guarantee"] },
  { icon: Youtube, color: "#FF0000", platform: "YouTube", name: "YouTube Views", desc: "Boost video visibility and ranking in search.", price: 200, features: ["High retention", "Worldwide views", "Ad-safe", "Monetization safe"] },
  { icon: Send, color: "#26A5E4", platform: "Telegram", name: "Telegram Members", desc: "Grow your channel community with active members.", price: 450, features: ["Real members", "Public groups", "Fast start", "Stable count"] },
  { icon: Twitch, color: "#9146FF", platform: "Twitch", name: "Twitch Followers", desc: "Stream audience growth for serious creators.", price: 550, features: ["Real followers", "Non-drop", "Partner-safe", "Instant start"] },
  { icon: Instagram, color: "#E4405F", platform: "Instagram", name: "Instagram Comments", desc: "Authentic interaction with custom or random comments.", price: 400, features: ["Custom text", "Real profiles", "Emoji support", "Multi-language"] },
];

const ALL_SERVICES_BY_PLATFORM: Record<string, { name: string; price: number }[]> = {
  Instagram: [
    { name: "Followers", price: 500 }, { name: "Likes", price: 300 }, { name: "Views", price: 250 },
    { name: "Comments", price: 400 }, { name: "Story Views", price: 200 }, { name: "Saves", price: 350 },
    { name: "Shares", price: 380 },
  ],
  TikTok: [
    { name: "Followers", price: 400 }, { name: "Likes", price: 300 }, { name: "Views", price: 150 },
    { name: "Comments", price: 350 }, { name: "Shares", price: 300 }, { name: "Video Plays", price: 200 },
    { name: "Live Viewers", price: 500 },
  ],
  YouTube: [
    { name: "Subscribers", price: 600 }, { name: "Views", price: 200 }, { name: "Likes", price: 250 },
    { name: "Comments", price: 400 }, { name: "Watch Time Hours", price: 800 }, { name: "Shares", price: 300 },
  ],
  "Twitter / X": [
    { name: "Followers", price: 400 }, { name: "Likes", price: 200 }, { name: "Retweets", price: 250 },
    { name: "Replies", price: 300 }, { name: "Impressions", price: 350 },
  ],
  Facebook: [
    { name: "Followers", price: 350 }, { name: "Likes", price: 250 }, { name: "Comments", price: 300 },
    { name: "Shares", price: 280 }, { name: "Page Likes", price: 400 }, { name: "Video Views", price: 200 },
  ],
  LinkedIn: [
    { name: "Followers", price: 500 }, { name: "Likes", price: 300 }, { name: "Comments", price: 400 },
    { name: "Connections", price: 450 },
  ],
  Telegram: [
    { name: "Members", price: 450 }, { name: "Views", price: 200 }, { name: "Reactions", price: 300 },
  ],
  Twitch: [
    { name: "Followers", price: 550 }, { name: "Viewers", price: 400 }, { name: "Subscriptions", price: 1000 },
  ],
  Pinterest: [
    { name: "Followers", price: 400 }, { name: "Saves", price: 300 }, { name: "Clicks", price: 250 },
  ],
  Snapchat: [
    { name: "Followers", price: 350 }, { name: "Views", price: 200 },
  ],
  Reddit: [
    { name: "Upvotes", price: 200 }, { name: "Followers", price: 400 },
  ],
};

const TRENDING = [
  { name: "Instagram Followers", price: 500, orders: 1248 },
  { name: "TikTok Likes", price: 300, orders: 982 },
  { name: "YouTube Subscribers", price: 600, orders: 712 },
  { name: "Twitter Followers", price: 400, orders: 605 },
  { name: "Facebook Page Likes", price: 400, orders: 488 },
  { name: "Telegram Members", price: 450, orders: 412 },
  { name: "TikTok Views", price: 150, orders: 1620 },
  { name: "LinkedIn Followers", price: 500, orders: 296 },
];

const FEATURES = [
  { icon: Zap, title: "On-Time Delivery", desc: "Right place and right time. Instant delivery for every service." },
  { icon: ShieldCheck, title: "Secure & Private Exchange", desc: "SSL encryption, 100% secure, no data leaks." },
  { icon: Headphones, title: "24/7 Customer Support", desc: "Support team available 24/7 for any questions." },
  { icon: BarChart3, title: "Advanced Analytics", desc: "Track real-time growth metrics and statistics." },
  { icon: Layers, title: "Bulk Operations", desc: "Manage multiple orders at once with Mass Order feature." },
  { icon: Smartphone, title: "Mobile Optimized", desc: "Full-featured and mobile responsive for on-the-go management." },
];

const STEPS = [
  { n: 1, title: "Create Your Account", desc: "Sign up with email in less than 2 minutes." },
  { n: 2, title: "Add Funds to Wallet", desc: "Fund your account with multiple payment methods." },
  { n: 3, title: "Select & Order Service", desc: "Browse services and submit an order instantly." },
  { n: 4, title: "Watch Your Growth", desc: "Real-time analytics and tracking dashboards." },
];

const TESTIMONIALS = [
  { name: "Sarah Johnson", role: "Content Creator", tag: "Instagram", color: "#E4405F", quote: "Went from 5K to 50K followers in 3 months using Instagram services!" },
  { name: "Marcus Chen", role: "TikTok Influencer", tag: "TikTok", color: "#000000", quote: "TikTok Likes service is amazing. Best SMM panel ever!" },
  { name: "Amara Okafor", role: "Business Owner", tag: "Instagram", color: "#E4405F", quote: "More followers = more customers. Highly recommended their follower packages!" },
  { name: "David Rodriguez", role: "Digital Marketer", tag: "Multiple", color: "#FF6B35", quote: "API integration with all services is seamless, saves me tons of time!" },
  { name: "Lisa Thompson", role: "Reseller", tag: "Reseller", color: "#9146FF", quote: "Great margins on every service. Main income source now!" },
  { name: "Kofi Mensah", role: "YouTuber", tag: "YouTube", color: "#FF0000", quote: "YouTube subscriber service got me 10K subs. Looks natural!" },
];

const initials = (n: string) => n.split(" ").map(s => s[0]).slice(0, 2).join("");

// ---------- Components ----------
function Logo() {
  return (
    <a href="#" className="flex items-center gap-2 shrink-0">
      <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white font-black text-lg shadow-lg shadow-[#ff6b35]/30">
        E
      </div>
      <span className="text-xl font-extrabold tracking-tight">Engageflow</span>
    </a>
  );
}

function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`fixed top-0 inset-x-0 z-50 transition-all ${scrolled ? "bg-background/85 backdrop-blur-xl border-b border-border shadow-sm" : "bg-transparent"}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Logo />
        <nav className="hidden lg:flex items-center gap-1 text-sm font-medium">
          <a href="#home" className="px-3 py-2 rounded-lg hover:bg-accent transition">Home</a>
          <div
            className="relative"
            onMouseEnter={() => setServicesOpen(true)}
            onMouseLeave={() => setServicesOpen(false)}
          >
            <button className="px-3 py-2 rounded-lg hover:bg-accent transition inline-flex items-center gap-1">
              Services <ChevronDown className="h-4 w-4" />
            </button>
            {servicesOpen && (
              <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2 w-[640px]">
                <div className="bg-popover border border-border rounded-2xl shadow-2xl p-4 grid grid-cols-3 gap-1 animate-float-up">
                  {PLATFORMS.map(p => {
                    const Icon = p.icon;
                    return (
                      <a key={p.name} href={`#platform-${p.name}`} className="flex items-center gap-3 p-3 rounded-xl hover:bg-accent transition">
                        <div className="grid h-9 w-9 place-items-center rounded-lg" style={{ background: `${p.color}15`, color: p.color }}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{p.name}</div>
                          <div className="text-xs text-muted-foreground">All services</div>
                        </div>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <a href="#blog" className="px-3 py-2 rounded-lg hover:bg-accent transition">Blog</a>
          <a href="#about" className="px-3 py-2 rounded-lg hover:bg-accent transition">About</a>
          <a href="#contact" className="px-3 py-2 rounded-lg hover:bg-accent transition">Contact</a>
        </nav>
        <div className="hidden lg:flex items-center gap-2">
          <a href="/auth" className="px-4 py-2 text-sm font-semibold rounded-lg hover:bg-accent transition">Sign In</a>
          <a href="/auth" className="btn-primary text-sm">Sign Up</a>
        </div>
        <button className="lg:hidden p-2 rounded-lg hover:bg-accent" onClick={() => setOpen(v => !v)} aria-label="Menu">
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {open && (
        <div className="lg:hidden border-t border-border bg-background">
          <div className="px-4 py-4 flex flex-col gap-1">
            {["Home", "Services", "Blog", "About", "Contact"].map(l => (
              <a key={l} href={`#${l.toLowerCase()}`} className="px-3 py-2 rounded-lg hover:bg-accent" onClick={() => setOpen(false)}>{l}</a>
            ))}
            <div className="flex gap-2 mt-2">
              <a href="/auth" className="flex-1 btn-secondary text-sm">Sign In</a>
              <a href="/auth" className="flex-1 btn-primary text-sm">Sign Up</a>
            </div>
          </div>
        </div>
      )}

    </header>
  );
}

function Hero() {
  return (
    <section id="home" className="relative pt-32 pb-20 lg:pt-40 lg:pb-28 overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-[#fff4ee] via-white to-[#eaf3ff]" />
      <div className="absolute -z-10 top-20 -left-20 h-72 w-72 rounded-full bg-[#ff6b35]/30 blur-3xl animate-blob" />
      <div className="absolute -z-10 top-40 right-0 h-96 w-96 rounded-full bg-blue-400/20 blur-3xl animate-blob" style={{ animationDelay: "3s" }} />
      <div className="absolute -z-10 bottom-0 left-1/3 h-72 w-72 rounded-full bg-pink-300/20 blur-3xl animate-blob" style={{ animationDelay: "6s" }} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-border shadow-sm text-xs font-semibold mb-6">
          <Sparkles className="h-4 w-4 text-[#ff6b35]" />
          Africa's #1 SMM Panel — Trusted by 264K+ creators
        </div>
        <h1 className="text-4xl sm:text-5xl lg:text-7xl font-black tracking-tight text-[#1A1A1A] leading-[1.05]">
          Want to boost your <span className="bg-gradient-to-r from-[#ff6b35] to-[#ff5722] bg-clip-text text-transparent">SOCIAL MEDIA</span> all around Africa with ease?
        </h1>
        <p className="mt-6 max-w-2xl mx-auto text-base sm:text-lg text-muted-foreground">
          You've found the best social media boosting site. Get authentic followers, likes, and engagement from a trusted, legit and cheapest SMM panel platform built for creators and businesses.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a href="#signup" className="btn-primary">Get Started <ArrowRight className="h-4 w-4" /></a>
          <a href="#services" className="btn-secondary">Learn More</a>
        </div>
        <div className="mt-6 inline-flex items-center gap-2 text-sm">
          <span className="font-bold">Excellent</span>
          <span className="font-bold text-[#ff6b35]">4.3</span>
          <span className="text-muted-foreground">out of 5</span>
          <div className="flex">{[...Array(5)].map((_, i) => <Star key={i} className="h-4 w-4 fill-[#ff6b35] text-[#ff6b35]" />)}</div>
          <span className="text-muted-foreground">on Trustpilot</span>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          {["Child Panel For Resellers", "Cheapest Panel in Africa", "Fully Integrated API"].map(t => (
            <div key={t} className="inline-flex items-center gap-2 text-sm font-medium">
              <div className="grid h-6 w-6 place-items-center rounded-full bg-[#ff6b35]/10 text-[#ff6b35]">
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
              </div>
              {t}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function TrendingBar() {
  const items = [...TRENDING, ...TRENDING];
  return (
    <section className="border-y border-border bg-card/50 py-4 overflow-hidden">
      <div className="flex items-center gap-3 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-3">
        <TrendingUp className="h-4 w-4 text-[#ff6b35]" />
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Trending right now</span>
      </div>
      <div className="overflow-hidden scrollbar-hide">
        <div className="flex gap-3 animate-marquee w-max">
          {items.map((t, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-2 rounded-full bg-background border border-border whitespace-nowrap text-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-semibold">{t.name}</span>
              <span className="text-[#ff6b35] font-bold">from ₦{t.price}</span>
              <span className="text-muted-foreground text-xs">• {t.orders.toLocaleString()} orders today</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Features() {
  return (
    <section className="py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">Why choose us</span>
          <h2 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">Powerful features for maximum growth</h2>
          <p className="mt-4 text-muted-foreground">Built for creators, businesses and resellers who demand reliability, speed and the lowest prices on the continent.</p>
        </div>
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(f => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="card-hover p-7 rounded-3xl bg-card border border-border">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white shadow-lg shadow-[#ff6b35]/30">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-5 text-lg font-bold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ServiceCard({ s }: { s: typeof FEATURED_SERVICES[number] }) {
  const Icon = s.icon;
  return (
    <div className="card-hover group p-6 rounded-3xl bg-card border border-border flex flex-col">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: `${s.color}15`, color: s.color }}>
          <Icon className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-muted-foreground">{s.platform}</div>
          <h3 className="text-base font-bold truncate">{s.name}</h3>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
      <ul className="mt-4 space-y-2">
        {s.features.map(f => (
          <li key={f} className="flex items-center gap-2 text-sm">
            <Check className="h-4 w-4 text-[#ff6b35] shrink-0" strokeWidth={3} />
            <span className="text-foreground/80">{f}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 pt-5 border-t border-border flex items-center justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-bold">Starting at</div>
          <div className="text-xl font-black text-[#ff6b35]">₦{s.price}</div>
        </div>
        <a href="#" className="text-sm font-semibold inline-flex items-center gap-1 text-foreground group-hover:text-[#ff6b35] transition">
          Explore <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
        </a>
      </div>
    </div>
  );
}

function Services() {
  return (
    <section id="services" className="py-20 lg:py-28 bg-gradient-to-b from-background to-[#fff7f2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">All services</span>
            <h2 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">Grow across every platform</h2>
            <p className="mt-4 text-muted-foreground">12 of our most popular services below — the full catalog covers 50+ services across 11 platforms.</p>
          </div>
          <a href="#all-services" className="btn-secondary self-start md:self-auto">View All Services <ArrowRight className="h-4 w-4" /></a>
        </div>

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {FEATURED_SERVICES.map(s => <ServiceCard key={s.name} s={s} />)}
        </div>
      </div>
    </section>
  );
}

function AllServicesCatalog() {
  const platforms = Object.keys(ALL_SERVICES_BY_PLATFORM);
  const [active, setActive] = useState(platforms[0]);
  const ActivePlatformIcon = PLATFORMS.find(p => p.name === active)?.icon || Instagram;
  const activeColor = PLATFORMS.find(p => p.name === active)?.color || "#ff6b35";

  return (
    <section id="all-services" className="py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">Full catalog</span>
          <h2 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">Browse every service</h2>
          <p className="mt-4 text-muted-foreground">Filter by platform — every service ships with starting prices in ₦.</p>
        </div>

        <div className="mt-10 flex gap-2 overflow-x-auto scrollbar-hide pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:justify-center">
          {platforms.map(p => {
            const Icon = PLATFORMS.find(x => x.name === p)?.icon || Instagram;
            const isActive = active === p;
            return (
              <button
                key={p}
                onClick={() => setActive(p)}
                className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition border ${isActive ? "bg-[#ff6b35] text-white border-[#ff6b35] shadow-md shadow-[#ff6b35]/30" : "bg-card border-border hover:border-[#ff6b35]"}`}
              >
                <Icon className="h-4 w-4" />
                {p}
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {ALL_SERVICES_BY_PLATFORM[active].map(s => (
            <div key={s.name} className="card-hover p-5 rounded-2xl bg-card border border-border flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${activeColor}15`, color: activeColor }}>
                  <ActivePlatformIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-muted-foreground">{active}</div>
                  <div className="font-bold truncate">{s.name}</div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">From</div>
                <div className="text-base font-black text-[#ff6b35]">₦{s.price}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="py-20 lg:py-28 bg-card/50 border-y border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">How it works</span>
          <h2 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">Getting started is easy</h2>
        </div>
        <div className="mt-12 grid grid-cols-1 md:grid-cols-4 gap-6 relative">
          {STEPS.map((s, i) => (
            <div key={s.n} className="relative">
              <div className="p-6 rounded-3xl bg-background border border-border h-full">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white font-black text-lg shadow-lg shadow-[#ff6b35]/30">
                  {s.n}
                </div>
                <h3 className="mt-4 font-bold text-lg">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
              </div>
              {i < STEPS.length - 1 && (
                <ArrowRight className="hidden md:block absolute top-1/2 -right-4 h-6 w-6 text-[#ff6b35] -translate-y-1/2 z-10" />
              )}
            </div>
          ))}
        </div>
        <div className="mt-10 text-center">
          <a href="#signup" className="btn-primary">Start Your Free Trial <ArrowRight className="h-4 w-4" /></a>
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  return (
    <section className="py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">Testimonials</span>
          <h2 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">Join thousands of happy customers</h2>
        </div>
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {TESTIMONIALS.map(t => (
            <div key={t.name} className="card-hover p-6 rounded-3xl bg-card border border-border">
              <div className="flex gap-0.5">
                {[...Array(5)].map((_, i) => <Star key={i} className="h-4 w-4 fill-[#ff6b35] text-[#ff6b35]" />)}
              </div>
              <p className="mt-4 italic text-foreground/90 leading-relaxed">"{t.quote}"</p>
              <div className="mt-5 flex items-center gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white font-bold" style={{ background: t.color }}>
                  {initials(t.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold truncate">{t.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{t.role}</div>
                </div>
                <span className="text-[10px] font-bold uppercase px-2 py-1 rounded-full" style={{ background: `${t.color}15`, color: t.color }}>{t.tag}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4 p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#ff6b35] to-[#ff5722] text-white shadow-xl shadow-[#ff6b35]/30">
          {[
            { v: "264K+", l: "Active Users" },
            { v: "7.2M+", l: "Orders Processed" },
            { v: "4.9★", l: "Average Rating" },
          ].map(s => (
            <div key={s.l} className="text-center">
              <div className="text-3xl sm:text-4xl font-black">{s.v}</div>
              <div className="text-sm font-medium opacity-90">{s.l}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section className="py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#ff6b35] via-[#ff5722] to-[#e64a19] p-10 sm:p-16 text-center text-white shadow-2xl shadow-[#ff6b35]/40">
          <div className="absolute -top-20 -left-20 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-20 -right-20 h-80 w-80 rounded-full bg-yellow-300/20 blur-3xl" />
          <div className="relative">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">Ready to grow your social media?</h2>
            <p className="mt-4 max-w-2xl mx-auto text-white/90">
              Join thousands of creators and businesses growing with Engageflow. Access all services for all platforms. Start your free trial today—no credit card required.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a href="#signup" className="px-6 py-3 rounded-xl bg-white text-[#ff5722] font-bold hover:bg-yellow-50 transition shadow-lg">Start Free Trial</a>
              <a href="#all-services" className="px-6 py-3 rounded-xl border-2 border-white/70 text-white font-bold hover:bg-white/10 transition">View All Services</a>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium">
              <span className="inline-flex items-center gap-2"><Lock className="h-4 w-4" /> 256-bit SSL Encrypted</span>
              <span className="inline-flex items-center gap-2"><Award className="h-4 w-4" /> Money-Back Guarantee</span>
              <span className="inline-flex items-center gap-2"><Headphones className="h-4 w-4" /> 24/7 Support</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer id="contact" className="bg-[#0F1419] text-white pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8">
          <div className="col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white font-black text-lg">E</div>
              <span className="text-xl font-extrabold">Engageflow</span>
            </div>
            <p className="mt-4 text-sm text-white/70">Africa's most trusted SMM panel — amplify your social presence.</p>
            <div className="mt-5 flex gap-2">
              {[Twitter, Instagram, Facebook, Linkedin].map((Icon, i) => (
                <a key={i} href="#" className="grid h-9 w-9 place-items-center rounded-lg bg-white/5 hover:bg-[#ff6b35] transition">
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
          {[
            { title: "Quick Links", links: ["Home", "Services", "Pricing", "Blog", "About"] },
            { title: "Popular Services", links: ["Instagram Followers", "TikTok Likes", "YouTube Subscribers", "Twitter Followers", "Facebook Likes", "LinkedIn Followers"] },
            { title: "Resources", links: ["API Docs", "Tutorials", "FAQ", "Support", "Status"] },
          ].map(col => (
            <div key={col.title}>
              <h4 className="font-bold text-sm uppercase tracking-wider mb-4">{col.title}</h4>
              <ul className="space-y-2.5">
                {col.links.map(l => (
                  <li key={l}><a href="#" className="text-sm text-white/70 hover:text-[#ff6b35] transition">{l}</a></li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <h4 className="font-bold text-sm uppercase tracking-wider mb-4">Contact</h4>
            <ul className="space-y-2.5 text-sm text-white/70">
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-[#ff6b35]" /> hello@engageflow.com</li>
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-[#ff6b35]" /> +234 800 000 0000</li>
              <li className="flex items-start gap-2"><MapPin className="h-4 w-4 text-[#ff6b35] mt-0.5" /> Lagos, Nigeria</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-white/60">
          <div>© 2024 Engageflow. All rights reserved.</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 justify-center">
            <a href="#" className="hover:text-[#ff6b35]">Terms of Service</a>
            <a href="#" className="hover:text-[#ff6b35]">Privacy Policy</a>
            <a href="#" className="hover:text-[#ff6b35]">Cookie Policy</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const f = () => setShow(window.scrollY > 600);
    window.addEventListener("scroll", f);
    return () => window.removeEventListener("scroll", f);
  }, []);
  if (!show) return null;
  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="fixed bottom-6 right-6 z-40 grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white shadow-xl shadow-[#ff6b35]/40 hover:scale-110 transition"
      aria-label="Back to top"
    >
      <ArrowUp className="h-5 w-5" />
    </button>
  );
}

export function Engageflow() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main>
        <Hero />
        <TrendingBar />
        <Features />
        <HowItWorks />
        <Testimonials />
        <FinalCTA />
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
}
