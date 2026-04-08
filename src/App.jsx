import { useState, useEffect, useRef } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";

// ── Utility ──────────────────────────────────────────────────────────────────
const cn = (...classes) => classes.filter(Boolean).join(" ");
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

function buildApiBaseCandidates() {
  if (API_BASE_URL) {
    return [API_BASE_URL];
  }

  if (typeof window === "undefined") {
    return ["/api", "http://localhost:5000"];
  }

  const candidates = ["/api"];
  const { protocol, hostname } = window.location;
  const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(hostname);

  if (!isLocalHost && hostname) {
    candidates.push(`${protocol}//${hostname}:5000`);
    if (protocol === "https:") {
      candidates.push(`http://${hostname}:5000`);
    }
  }

  candidates.push("http://localhost:5000");

  if (hostname === "127.0.0.1") {
    candidates.push("http://127.0.0.1:5000");
  }

  return [...new Set(candidates.map((candidate) => candidate.replace(/\/$/, "")))];
}

function toApiUrl(base, path) {
  return base.startsWith("http") ? `${base}${path}` : `${base}${path}`;
}

async function fetchApi(path, options) {
  const candidates = buildApiBaseCandidates();
  let fallbackStatuses = [];
  let lastError = null;

  for (const base of candidates) {
    const url = toApiUrl(base, path);

    try {
      const response = await fetch(url, options);

      if (response.ok) {
        return response;
      }

      if (response.status !== 404 && response.status !== 502 && response.status !== 504) {
        return response;
      }

      fallbackStatuses.push(`${url} -> ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }

  const triedUrls = candidates.map((base) => toApiUrl(base, path));
  const reason = lastError?.message ? ` ${lastError.message}` : "";
  const statusHint = fallbackStatuses.length ? ` Responses: ${fallbackStatuses.join(" | ")}` : "";
  throw new Error(`Could not reach the backend.${reason} Tried: ${triedUrls.join(", ")}.${statusHint}`);
}

// ── Theme ─────────────────────────────────────────────────────────────────────
const useTheme = () => {
  const [dark, setDark] = useState(true);
  return { dark, toggle: () => setDark(d => !d) };
};

function AppBackdrop({ dark }) {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className={cn(
        "absolute inset-0 transition-all duration-700",
        dark
          ? "bg-[radial-gradient(circle_at_top,_rgba(43,182,115,0.18),_transparent_28%),radial-gradient(circle_at_82%_18%,_rgba(70,116,255,0.18),_transparent_24%),radial-gradient(circle_at_78%_82%,_rgba(244,114,182,0.14),_transparent_26%),linear-gradient(180deg,_#07110f_0%,_#091614_35%,_#07110f_100%)]"
          : "bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.12),_transparent_28%),radial-gradient(circle_at_82%_18%,_rgba(59,130,246,0.12),_transparent_24%),radial-gradient(circle_at_78%_82%,_rgba(236,72,153,0.10),_transparent_26%),linear-gradient(180deg,_#f8fffc_0%,_#edf7f2_35%,_#f9fafb_100%)]"
      )} />
      <div className={cn(
        "absolute inset-0 opacity-80",
        dark
          ? "bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)]"
          : "bg-[linear-gradient(rgba(15,23,42,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(15,23,42,0.04)_1px,transparent_1px)]"
      )} style={{ backgroundSize: "64px 64px" }} />
      <div className={cn(
        "absolute -top-24 left-[8%] h-[28rem] w-[28rem] rounded-full blur-3xl",
        dark ? "bg-emerald-400/14" : "bg-emerald-300/25"
      )} />
      <div className={cn(
        "absolute top-[20%] right-[6%] h-[24rem] w-[24rem] rounded-full blur-3xl",
        dark ? "bg-blue-400/14" : "bg-blue-300/22"
      )} />
      <div className={cn(
        "absolute bottom-[-8rem] left-1/2 h-[26rem] w-[34rem] -translate-x-1/2 rounded-full blur-3xl",
        dark ? "bg-fuchsia-500/10" : "bg-fuchsia-300/18"
      )} />
      <div className="absolute inset-0 opacity-[0.045] mix-blend-soft-light bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZGVmcz48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuOSIgbnVtT2N0YXZlcz0iNCIgc3RpdGNoVGlsZXM9InN0aXRjaCIvPjwvZmlsdGVyPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWx0ZXI9InVybCgjbm9pc2UpIi8+PC9zdmc+')]" />
    </div>
  );
}



// ── NAVBAR ────────────────────────────────────────────────────────────────────
function Navbar({ dark, toggleDark, page, setPage }) {
  return (
    <nav className={cn(
      "fixed top-0 left-0 right-0 z-50 h-20 flex items-center justify-between px-6 md:px-10 lg:px-14",
      "border-b backdrop-blur-xl",
      dark ? "border-white/10 bg-[#081310]/72 shadow-[0_20px_60px_rgba(0,0,0,0.28)]" : "border-black/5 bg-white/75 shadow-[0_20px_60px_rgba(148,163,184,0.18)]"
    )}>
      <button
        onClick={() => setPage("landing")}
        className="flex items-center gap-2 group"
      >
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#34D399] via-[#22C55E] to-[#15803D] flex items-center justify-center shadow-[0_12px_30px_rgba(34,197,94,0.35)]">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 1L13 7L7 13M1 7H13" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <span className={cn("font-bold text-xl tracking-tight", dark ? "text-white" : "text-gray-900")}>
          Clarity<span className="text-[#22C55E]">AI</span>
        </span>
      </button>

      <div className="flex items-center gap-3">
        <button
          onClick={toggleDark}
          className={cn(
            "w-10 h-10 rounded-2xl flex items-center justify-center transition-all",
            dark ? "bg-white/8 hover:bg-white/14 text-gray-200 border border-white/10" : "bg-black/5 hover:bg-black/10 text-gray-600 border border-black/5"
          )}
        >
          {dark ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
          )}
        </button>
        {page !== "landing" && (
          <button
            onClick={() => setPage("input")}
            className="px-5 py-2.5 rounded-2xl text-base font-semibold bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white hover:from-[#16A34A] hover:to-[#15803D] transition-all shadow-[0_14px_34px_rgba(34,197,94,0.28)]"
          >
            New Decision
          </button>
        )}
      </div>
    </nav>
  );
}

// ── STAT CARD ─────────────────────────────────────────────────────────────────
function StatCard({ dark, icon, value, label, color }) {
  return (
    <div className={cn(
      "rounded-[28px] p-7 border transition-all hover:scale-[1.02] cursor-default backdrop-blur-md",
      dark
        ? "bg-white/[0.05] border-white/10 hover:bg-white/[0.08] hover:border-emerald-300/25 shadow-[0_24px_60px_rgba(3,10,8,0.34)]"
        : "bg-white/88 border-white/80 hover:shadow-[0_24px_60px_rgba(148,163,184,0.24)]",
    )}>
      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-5 text-white shadow-lg")} style={{ background: color }}>
        {icon}
      </div>
      <div className={cn("text-4xl font-black mb-2", dark ? "text-white" : "text-gray-900")}>{value}</div>
      <div className={cn("text-base leading-relaxed", dark ? "text-gray-300" : "text-gray-600")}>{label}</div>
    </div>
  );
}

// ── LANDING PAGE ──────────────────────────────────────────────────────────────
function LandingPage({ dark, setPage }) {
  const [mounted, setMounted] = useState(false);
  const [titleVisible, setTitleVisible] = useState(false);
  const [subtitleVisible, setSubtitleVisible] = useState(false);
  const [ctaVisible, setCtaVisible] = useState(false);
  const [statsVisible, setStatsVisible] = useState(false);

  useEffect(() => {
    setTimeout(() => setMounted(true), 50);
    setTimeout(() => setTitleVisible(true), 200);
    setTimeout(() => setSubtitleVisible(true), 600);
    setTimeout(() => setCtaVisible(true), 1000);
    setTimeout(() => setStatsVisible(true), 1400);
  }, []);

  const stats = [
    {
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
      value: "2.4M+",
      label: "Decisions analyzed",
      color: "linear-gradient(135deg, #22C55E, #16A34A)"
    },
    {
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>,
      value: "91.3%",
      label: "Avg confidence score",
      color: "linear-gradient(135deg, #3B82F6, #1D4ED8)"
    },
    {
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>,
      value: "97.1%",
      label: "User-reported accuracy",
      color: "linear-gradient(135deg, #8B5CF6, #6D28D9)"
    },
  ];

  return (
   <div className={cn(
  "min-h-screen pt-20 relative overflow-hidden transition-all duration-1000",
  dark ? "bg-[#07110f]/78" : "bg-[#f8fcfa]/82"
)}>

  {/* 🌟 Animated Gradient Background */}
  <div className="absolute inset-0 opacity-55">
    <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-emerald-500/22 via-sky-500/10 to-fuchsia-500/18 animate-pulse" />
    <div className="absolute top-[16%] left-[18%] w-[28rem] h-[28rem] bg-gradient-to-r from-emerald-300/30 to-cyan-300/22 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '8s' }} />
    <div className="absolute bottom-[12%] right-[12%] w-[24rem] h-[24rem] bg-gradient-to-r from-violet-400/26 to-pink-300/22 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '10s', animationDelay: '2s' }} />
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[760px] h-[760px] bg-gradient-conic from-emerald-500/14 via-transparent to-blue-500/12 rounded-full blur-2xl animate-spin" style={{ animationDuration: '26s' }} />
  </div>

  {/* 🌟 Floating Particles */}
  <div className="absolute inset-0 pointer-events-none">
    {[...Array(20)].map((_, i) => (
      <div
        key={i}
        className="absolute w-1 h-1 bg-green-400/40 rounded-full animate-ping"
        style={{
          left: `${Math.random() * 100}%`,
          top: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 5}s`,
          animationDuration: `${2 + Math.random() * 3}s`
        }}
      />
    ))}
  </div>

  {/* 🧩 Enhanced Grid Overlay */}
  <div className="absolute inset-0 
    bg-[linear-gradient(rgba(0,0,0,0.03)_1px,transparent_1px),
        linear-gradient(90deg,rgba(0,0,0,0.03)_1px,transparent_1px)]
    dark:bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),
             linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)]
    bg-[size:50px_50px] animate-pulse" />

  {/* ✨ Subtle Noise Texture */}
  <div className="absolute inset-0 opacity-[0.02] bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZGVmcz48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuOSIgbnVtT2N0YXZlcz0iNCIgc3RpdGNoVGlsZXM9InN0aXRjaCIvPjwvZmlsdGVyPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWx0ZXI9InVybCgjbm9pc2UpIiBvcGFjaXR5PSIwLjQiLz48L3N2Zz4=')]" />

  {/* CONTENT */}
  <div className="max-w-6xl mx-auto px-6 pt-28 pb-24 text-center relative z-10">
      {/* Title with Staggered Animation */}
      <div className="relative mb-6">
        <h1 className={cn(
          "text-6xl md:text-7xl lg:text-[6.5rem] xl:text-[7.5rem] font-black tracking-tight leading-[0.9] transition-all duration-1000 ease-out",
          titleVisible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-8 scale-95",
          dark ? "text-white" : "text-gray-900"
        )}>
          Make Smarter <br />
          <span className="bg-gradient-to-r from-green-500 via-blue-500 to-purple-500 bg-clip-text text-transparent animate-gradient-x relative">
            Decisions
            <div className="absolute -inset-2 bg-gradient-to-r from-green-500/20 via-blue-500/20 to-purple-500/20 blur-xl opacity-0 animate-pulse" style={{ animationDuration: '4s' }} />
          </span>
        </h1>

        {/* Animated Glow Behind Title */}
        <div className={cn(
          "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-gradient-to-r from-green-500/20 via-blue-500/20 to-purple-500/20 blur-3xl transition-all duration-1000",
          titleVisible ? "opacity-100 scale-100" : "opacity-0 scale-75"
        )} />

        {/* Floating Accent Elements */}
        <div className={cn(
          "absolute -top-4 -right-4 w-8 h-8 bg-green-500/30 rounded-full blur-sm transition-all duration-1000 delay-500",
          titleVisible ? "opacity-100 animate-bounce" : "opacity-0"
        )} style={{ animationDuration: '3s' }} />
        <div className={cn(
          "absolute -bottom-4 -left-4 w-6 h-6 bg-blue-500/30 rounded-full blur-sm transition-all duration-1000 delay-700",
          titleVisible ? "opacity-100 animate-bounce" : "opacity-0"
        )} style={{ animationDuration: '4s' }} />
      </div>

        <p className={cn(
          "text-xl md:text-2xl max-w-3xl mx-auto mb-14 leading-relaxed transition-all duration-700 ease-out delay-300 font-medium",
          subtitleVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6",
          dark ? "text-gray-400" : "text-gray-500"
        )}>
          ClarityAI analyzes your toughest choices with intelligent reasoning, confidence scoring, and actionable roadmaps.
        </p>

        {/* CTA with Enhanced Animation */}
        <div className={cn(
          "flex items-center justify-center gap-4 mb-20 transition-all duration-700 ease-out",
          ctaVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
        )}>
          <button
            onClick={() => setPage("input")}
            className="group relative px-10 py-5 rounded-[26px] font-bold text-white text-xl overflow-hidden transition-all duration-300 hover:scale-105 hover:-translate-y-1 active:scale-95 shadow-2xl hover:shadow-green-500/50 hover:shadow-2xl"
            style={{
              background: "linear-gradient(135deg, #22C55E 0%, #16A34A 50%, #15803D 100%)",
              boxShadow: "0 8px 32px rgba(34, 197, 94, 0.3)"
            }}
          >
            <span className="relative z-10 flex items-center gap-3">
              Start Decision
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="transition-transform group-hover:translate-x-1">
                <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
              </svg>
            </span>
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-2xl" style={{
              background: "linear-gradient(135deg, #16A34A 0%, #15803D 50%, #166534 100%)"
            }} />
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
            <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 animate-glow" />
          </button>
        </div>

        {/* Stats with Staggered Animation */}
        <div className={cn(
          "grid grid-cols-1 md:grid-cols-3 gap-5 transition-all duration-700 ease-out",
          statsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
        )}>
          {stats.map((s, i) => (
            <div
              key={i}
              className={cn(
                "rounded-2xl p-6 border transition-all duration-300 hover:scale-[1.02] hover:-translate-y-2 cursor-default group backdrop-blur-sm",
                "shadow-lg hover:shadow-2xl",
                dark
                  ? "bg-white/[0.03] border-white/5 hover:bg-white/[0.08] hover:border-white/10 hover:shadow-green-500/10"
                  : "bg-white/90 border-gray-100 hover:shadow-gray-200/50 hover:border-green-200/50",
              )}
              style={{ transitionDelay: `${i * 100}ms` }}
            >
              <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4 text-white transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 shadow-lg")} style={{ background: s.color }}>
                {s.icon}
              </div>
              <div className={cn("text-3xl font-black mb-1 transition-all duration-300 group-hover:text-green-600 group-hover:scale-105", dark ? "text-white" : "text-gray-900")}>{s.value}</div>
              <div className={cn("text-sm transition-all duration-300 group-hover:text-gray-600", dark ? "text-gray-400" : "text-gray-500")}>{s.label}</div>

              {/* Subtle glow on hover */}
              <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-br from-green-500/5 to-blue-500/5 blur-xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── INPUT PAGE ────────────────────────────────────────────────────────────────
const CHIPS = ["Career change", "Investment decision", "Learning new skill", "Relocation", "Starting a business"];

function InputPage({ dark, setPage, setDecision }) {
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const [titleVisible, setTitleVisible] = useState(false);
  const [subtitleVisible, setSubtitleVisible] = useState(false);
  const [inputVisible, setInputVisible] = useState(false);
  const [chipsVisible, setChipsVisible] = useState(false);

  useEffect(() => {
    setTimeout(() => setTitleVisible(true), 100);
    setTimeout(() => setSubtitleVisible(true), 300);
    setTimeout(() => setInputVisible(true), 500);
    setTimeout(() => setChipsVisible(true), 700);
  }, []);

  const handleSubmit = () => {
    if (value.trim().length < 4) return;
    setDecision(value);
    setPage("questions");
  };

  return (
    <div className={cn("min-h-screen pt-20 relative overflow-hidden", dark ? "bg-[#07110f]/76" : "bg-[#f8fcfa]/82")}>

      {/* 🌟 Animated Background */}
      <div className="absolute inset-0 opacity-45">
        <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-bl from-cyan-500/20 via-emerald-500/12 to-violet-500/18 animate-pulse" />
        <div className="absolute top-[18%] right-[14%] w-96 h-96 bg-gradient-to-r from-sky-400/28 to-emerald-300/22 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '7s' }} />
        <div className="absolute bottom-[14%] left-[12%] w-[30rem] h-[30rem] bg-gradient-to-r from-fuchsia-300/20 to-blue-300/22 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '9s', animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[620px] bg-gradient-conic from-blue-500/12 via-transparent to-green-500/12 rounded-full blur-2xl animate-spin" style={{ animationDuration: '25s' }} />
      </div>

      {/* 🌟 Floating Particles */}
      <div className="absolute inset-0 pointer-events-none">
        {[...Array(15)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-blue-400/40 rounded-full animate-ping"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 4}s`,
              animationDuration: `${2 + Math.random() * 2}s`
            }}
          />
        ))}
      </div>

      {/* 🧩 Grid Overlay */}
      <div className="absolute inset-0
        bg-[linear-gradient(rgba(0,0,0,0.02)_1px,transparent_1px),
            linear-gradient(90deg,rgba(0,0,0,0.02)_1px,transparent_1px)]
        dark:bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),
                 linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)]
        bg-[size:40px_40px] animate-pulse" />

      <div className="min-h-screen flex items-center justify-center px-6 relative z-10">
        <div className="w-full max-w-3xl relative">

          {/* Title */}
          <div className="text-center mb-10">
            <h2 className={cn(
              "text-5xl md:text-6xl font-black tracking-tight mb-4 transition-all duration-700 ease-out",
              titleVisible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-6 scale-95",
              dark ? "text-white" : "text-gray-900"
            )}>
              What's on your mind?
            </h2>
            <p className={cn(
              "text-lg md:text-2xl transition-all duration-700 ease-out delay-200 leading-relaxed",
              subtitleVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
              dark ? "text-gray-400" : "text-gray-500"
            )}>
              Describe the decision you're wrestling with — be as specific as you'd like.
            </p>
          </div>

          {/* Input with Enhanced Animation */}
          <div className={cn(
            "rounded-[30px] border transition-all duration-500 mb-8 overflow-hidden backdrop-blur-md shadow-[0_30px_80px_rgba(6,14,11,0.25)]",
            inputVisible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-8 scale-95",
            focused
              ? dark ? "border-emerald-400/45 shadow-[0_0_60px_rgba(52,211,153,0.16)] bg-white/[0.06]" : "border-emerald-400/60 shadow-2xl shadow-emerald-100/60 bg-white/95"
              : dark ? "border-white/10 bg-white/[0.05] hover:border-emerald-300/20" : "border-white/70 bg-white/90 hover:border-slate-300 hover:shadow-lg",
          )}>
            <textarea
              value={value}
              onChange={e => setValue(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="What decision are you struggling with?"
              rows={5}
              className={cn(
                "w-full px-7 pt-6 pb-5 bg-transparent resize-none outline-none text-lg md:text-xl leading-relaxed transition-all duration-300",
                dark ? "text-white placeholder-gray-600" : "text-gray-900 placeholder-gray-400"
              )}
            />
            <div className={cn(
              "flex items-center justify-between px-7 py-4 border-t transition-all duration-300",
              dark ? "border-white/10" : "border-slate-100"
            )}>
              <span className={cn(
                "text-sm transition-colors duration-300",
                dark ? "text-gray-400" : "text-gray-500"
              )}>
                {value.length} characters
              </span>
              <button
                onClick={handleSubmit}
                disabled={value.trim().length < 4}
                className={cn(
                  "flex items-center gap-2 px-7 py-3.5 rounded-2xl font-bold text-base transition-all duration-300",
                  value.trim().length >= 4
                    ? "bg-gradient-to-r from-green-500 to-green-600 text-white hover:from-green-600 hover:to-green-700 hover:scale-105 hover:-translate-y-0.5 shadow-xl shadow-green-500/30 hover:shadow-green-500/50 hover:shadow-2xl"
                    : dark ? "bg-white/5 text-gray-600 cursor-not-allowed" : "bg-gray-100 text-gray-400 cursor-not-allowed"
                )}
              >
                Analyze
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="transition-transform group-hover:translate-x-0.5">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                </svg>
              </button>
            </div>
          </div>

          {/* Chips with Staggered Animation */}
          <div className={cn(
            "transition-all duration-700 ease-out",
            chipsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          )}>
            <p className={cn("text-sm font-semibold tracking-[0.18em] uppercase mb-4", dark ? "text-gray-400" : "text-gray-500")}>Try an example</p>
            <div className="flex flex-wrap gap-3">
              {CHIPS.map((chip, i) => (
                <button
                  key={chip}
                  onClick={() => setValue(`I'm considering a ${chip.toLowerCase()}. Should I proceed?`)}
                  className={cn(
                    "px-5 py-3.5 rounded-2xl text-base font-medium border transition-all duration-300 hover:scale-105 hover:-translate-y-1 backdrop-blur-sm",
                    dark
                      ? "bg-white/[0.03] border-white/5 text-gray-300 hover:bg-white/[0.08] hover:border-green-500/30 hover:text-green-400 hover:shadow-lg hover:shadow-green-500/10"
                      : "bg-white/90 border-gray-200 text-gray-600 hover:border-green-300 hover:text-green-600 hover:bg-green-50 hover:shadow-lg hover:shadow-green-100/50"
                  )}
                  style={{ transitionDelay: `${i * 50}ms` }}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── QUESTION FLOW ─────────────────────────────────────────────────────────────
const DECISION_PROFILES = [
  {
    match: /(job|career|promotion|salary|work|role|interview|switch company|offer)/i,
    label: "career move",
    focus: "career",
    objectives: ["Higher income", "Faster growth", "Better balance", "More meaningful work", "Long-term stability"],
    downsideOptions: ["Income drop", "Burnout", "Skill mismatch", "Losing stability", "Slower advancement"],
    timeHorizons: ["In the next 30 days", "In the next 3 months", "In the next 6 months", "Within a year", "Over a year"],
    regretOptions: ["Staying too long in the safer role", "Jumping too quickly into the new role", "Missing a higher-upside opportunity", "Trading balance for stress", "Not deciding clearly enough"],
    defaultAlternatives: ["Make the career move", "Stay in the current role for now"],
    actionTitles: ["Set the decision rule", "Pressure-test the tradeoffs", "Gather live evidence", "Commit with checkpoints"],
  },
  {
    match: /(invest|stock|fund|crypto|money|buy house|property|loan|finance)/i,
    label: "financial decision",
    focus: "financial",
    objectives: ["Protect capital", "Grow returns", "Improve cash flow", "Reduce uncertainty", "Build long-term wealth"],
    downsideOptions: ["Losing money", "Poor liquidity", "Debt pressure", "Market volatility", "Missing a better option"],
    timeHorizons: ["Within 1 month", "Within 3 months", "Within 6 months", "Within 1 year", "Over 1 year"],
    regretOptions: ["Holding back too long and missing upside", "Entering too early and losing money", "Locking up cash I may need", "Being too cautious to make progress", "Taking more downside than I can tolerate"],
    defaultAlternatives: ["Move ahead with the financial decision", "Wait and gather more evidence"],
    actionTitles: ["Write the risk limit", "Check the numbers", "Validate with real evidence", "Review against a stop-loss"],
  },
  {
    match: /(move|relocat|city|country|abroad|apartment|rent|housing)/i,
    label: "relocation decision",
    focus: "relocation",
    objectives: ["Better lifestyle", "Lower cost of living", "Career access", "Closer relationships", "Fresh start"],
    downsideOptions: ["Social isolation", "Higher costs", "Career disruption", "Logistics stress", "Regret after moving"],
    timeHorizons: ["In the next 30 days", "In the next 3 months", "In the next 6 months", "Within a year", "Over a year"],
    regretOptions: ["Staying put and missing a better fit", "Moving too fast and regretting it", "Underestimating the cost of moving", "Losing support systems I rely on", "Delaying a necessary life change"],
    defaultAlternatives: ["Make the move", "Stay where you are for now"],
    actionTitles: ["Define the move criteria", "Model the real costs", "Test the destination", "Move with a fallback plan"],
  },
  {
    match: /(learn|course|study|degree|skill|certification|bootcamp)/i,
    label: "learning decision",
    focus: "learning",
    objectives: ["Career leverage", "Personal growth", "Practical skill building", "Confidence", "Exploration"],
    downsideOptions: ["Wasted time", "Low ROI", "Loss of motivation", "Too much complexity", "No clear application"],
    timeHorizons: ["Within 2 weeks", "Within 1 month", "Within 3 months", "Within 6 months", "Over 6 months"],
    regretOptions: ["Waiting too long to build the skill", "Paying too much before validating the path", "Choosing the wrong learning format", "Staying stuck instead of experimenting", "Taking on more than I can finish"],
    defaultAlternatives: ["Commit to the learning path", "Delay and validate first"],
    actionTitles: ["Define the skill outcome", "Check the real-world ROI", "Run a low-risk trial", "Review progress against proof"],
  },
  {
    match: /(business|startup|launch|product|freelance|agency|side hustle)/i,
    label: "business decision",
    focus: "business",
    objectives: ["Revenue growth", "Independence", "Market validation", "Creative freedom", "Scalable upside"],
    downsideOptions: ["Running out of cash", "Weak demand", "Execution overload", "Inconsistent income", "Reputational risk"],
    timeHorizons: ["Within 2 weeks", "Within 1 month", "Within 3 months", "Within 6 months", "Over 6 months"],
    regretOptions: ["Waiting too long to test the idea", "Launching too early with weak demand", "Burning cash without proof", "Staying in safety mode too long", "Taking on risk before I have runway"],
    defaultAlternatives: ["Start the venture", "Keep the current path while validating"],
    actionTitles: ["Set the decision metric", "Protect the downside", "Collect market proof", "Launch with a review point"],
  },
];

const DEFAULT_PROFILE = {
  label: "personal decision",
  focus: "general",
  objectives: ["Peace of mind", "Growth", "Stability", "Flexibility", "Better long-term fit"],
  downsideOptions: ["Wasting time", "Stress", "Financial downside", "Missing a better option", "Long-term regret"],
  timeHorizons: ["Within 2 weeks", "Within 1 month", "Within 3 months", "Within 6 months", "Over 6 months"],
  regretOptions: ["Waiting too long and missing a better path", "Acting too fast and regretting it", "Choosing comfort over progress", "Taking too much risk too early", "Staying indecisive for too long"],
  defaultAlternatives: ["Move forward now", "Wait and gather more evidence"],
  actionTitles: ["Clarify the decision rule", "Pressure-test the downside", "Collect real-world proof", "Commit with a review date"],
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function inferDecisionProfile(decision) {
  return DECISION_PROFILES.find((profile) => profile.match.test(decision)) ?? DEFAULT_PROFILE;
}

function cleanChoiceText(text) {
  return text
    .replace(/^[\s"'`]+|[\s"'`.,!?;:]+$/g, "")
    .replace(/^(?:should i|do i|whether i should|is it better to|choose between|deciding between)\s+/i, "")
    .replace(/^(?:i(?:'m| am)\s+)?(?:trying\s+)?to\s+decide\s+whether\s+to\s+/i, "")
    .replace(/^(?:go with|choose|pick)\s+/i, "")
    .trim();
}

function titleizeChoice(text) {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function extractDecisionOptions(decision, profile) {
  let normalized = decision.replace(/\s+/g, " ").replace(/\?+$/g, "").trim();

  [
    /^should i\s+/i,
    /^do i\s+/i,
    /^is it better to\s+/i,
    /^whether i should\s+/i,
    /^i(?:'m| am)\s+(?:trying\s+)?to\s+decide\s+whether\s+to\s+/i,
    /^i need to decide whether to\s+/i,
    /^deciding between\s+/i,
    /^choose between\s+/i,
  ].forEach((pattern) => {
    normalized = normalized.replace(pattern, "");
  });

  const parts = normalized
    .split(/\s+(?:vs\.?|versus|or)\s+/i)
    .map(cleanChoiceText)
    .filter(Boolean);

  if (parts.length >= 2) {
    return {
      optionA: titleizeChoice(parts[0]),
      optionB: titleizeChoice(parts.slice(1).join(" or ")),
    };
  }

  return {
    optionA: profile.defaultAlternatives[0],
    optionB: profile.defaultAlternatives[1],
  };
}

function buildQuestions(decision) {
  const profile = inferDecisionProfile(decision);
  const { optionA, optionB } = extractDecisionOptions(decision, profile);
  const decisionLabel = decision.length > 80 ? `${decision.slice(0, 80)}...` : decision;

  return [
    {
      id: 1,
      text: `How urgent is "${decisionLabel}" for you right now?`,
      type: "slider",
      min: 1,
      max: 10,
      labels: ["Can wait", "Needs action now"],
      key: "urgency",
    },
    {
      id: 2,
      text: `What outcome matters most in this ${profile.label}?`,
      type: "dropdown",
      options: profile.objectives,
      key: "primaryObjective",
    },
    {
      id: 3,
      text: `How comfortable are you with uncertainty if you choose ${optionA.toLowerCase()}?`,
      type: "slider",
      min: 1,
      max: 10,
      labels: ["Need predictability", "Can tolerate ambiguity"],
      key: "riskTolerance",
    },
    {
      id: 4,
      text: `Which downside worries you most about ${optionA.toLowerCase()} or ${optionB.toLowerCase()}?`,
      type: "dropdown",
      options: profile.downsideOptions,
      key: "biggestConcern",
    },
    {
      id: 5,
      text: "How hard would it be to reverse course if this turns out to be the wrong move?",
      type: "slider",
      min: 1,
      max: 10,
      labels: ["Easy to undo", "Hard to undo"],
      key: "reversibility",
    },
    {
      id: 6,
      text: `How much time, money, or support can you realistically commit to this ${profile.focus} choice?`,
      type: "slider",
      min: 1,
      max: 10,
      labels: ["Very limited", "Strong runway"],
      key: "resourceReadiness",
    },
    {
      id: 7,
      text: `How much real-world evidence do you already have for ${optionA.toLowerCase()} vs ${optionB.toLowerCase()}?`,
      type: "slider",
      min: 1,
      max: 10,
      labels: ["Mostly guessing", "Strong evidence"],
      key: "evidenceClarity",
    },
    {
      id: 8,
      text: "How aligned are the people, constraints, or responsibilities affected by this decision?",
      type: "slider",
      min: 1,
      max: 10,
      labels: ["Major friction", "Strong alignment"],
      key: "stakeholderAlignment",
    },
    {
      id: 9,
      text: `When do you realistically need this ${profile.label} to start paying off?`,
      type: "dropdown",
      options: profile.timeHorizons,
      key: "timeHorizon",
    },
    {
      id: 10,
      text: "Which regret would bother you more six months from now?",
      type: "dropdown",
      options: profile.regretOptions,
      key: "regretBias",
    },
  ];
}

function getOptionTraits(option) {
  const lower = option.toLowerCase();
  let boldness = 5;
  let stability = 5;
  let speed = 5;
  let reversibility = 5;
  let cost = 5;

  const includesAny = (keywords) => keywords.some((keyword) => lower.includes(keyword));

  if (includesAny(["startup", "launch", "start", "freelance", "side hustle", "switch", "move", "relocate", "abroad", "invest", "buy", "accept", "new", "change", "business"])) {
    boldness += 3;
    stability -= 1;
    speed += 1;
  }

  if (includesAny(["stay", "keep", "current", "stable", "safe", "wait", "delay", "hold", "save"])) {
    stability += 3;
    boldness -= 1;
    speed -= 1;
  }

  if (includesAny(["pilot", "trial", "part-time", "course", "learn", "test", "explore"])) {
    reversibility += 2;
    boldness += 1;
  }

  if (includesAny(["degree", "bootcamp", "relocate", "move", "buy", "house", "startup", "business", "invest"])) {
    cost += 2;
    stability -= 1;
  }

  if (includesAny(["stay", "wait", "delay", "save", "hold"])) {
    cost -= 1;
    reversibility += 1;
  }

  return {
    boldness: clamp(boldness, 1, 10),
    stability: clamp(stability, 1, 10),
    speed: clamp(speed, 1, 10),
    reversibility: clamp(reversibility, 1, 10),
    cost: clamp(cost, 1, 10),
  };
}

function scoreGoalFit(goal, traits) {
  const lower = goal.toLowerCase();

  if (/(stability|protect|cash flow|peace)/.test(lower)) {
    return traits.stability * 1.8 - traits.boldness * 0.8;
  }

  if (/(growth|income|returns|revenue|wealth|upside|career leverage)/.test(lower)) {
    return traits.boldness * 1.8 + traits.speed * 0.7;
  }

  if (/(balance|flexibility)/.test(lower)) {
    return traits.stability * 1.2 + traits.reversibility * 0.8 - traits.cost * 0.4;
  }

  if (/(meaningful|creative|exploration|fresh start|independence)/.test(lower)) {
    return traits.boldness * 1.3 + traits.reversibility * 0.5;
  }

  return traits.stability + traits.boldness * 0.5;
}

function scoreConcernFit(concern, traits) {
  const lower = concern.toLowerCase();

  if (/(money|cost|debt|liquidity|higher costs)/.test(lower)) {
    return traits.stability * 0.7 - traits.cost * 1.1;
  }

  if (/(stability|burnout|stress|logistics|support)/.test(lower)) {
    return traits.stability - traits.boldness * 0.8;
  }

  if (/(missing|slower advancement|no clear application)/.test(lower)) {
    return traits.boldness * 0.8 + traits.speed * 0.5 - traits.stability * 0.3;
  }

  if (/(regret)/.test(lower)) {
    return traits.reversibility * 0.9;
  }

  return traits.stability * 0.3;
}

function scoreRegretFit(regretBias, traits) {
  const lower = regretBias.toLowerCase();

  if (/(waiting|missing|safer|stuck|holding back)/.test(lower)) {
    return traits.boldness + traits.speed * 0.6;
  }

  if (/(too fast|too early|riskier|regretting it|more downside)/.test(lower)) {
    return traits.stability + traits.reversibility * 0.5 - traits.boldness * 0.4;
  }

  return traits.reversibility * 0.3;
}

function scoreHorizonFit(timeHorizon, traits) {
  const lower = timeHorizon.toLowerCase();

  if (/(30 days|1 month|2 weeks|3 months)/.test(lower)) {
    return traits.speed * 0.8 + traits.stability * 0.2;
  }

  if (/(6 months)/.test(lower)) {
    return traits.speed * 0.5 + traits.reversibility * 0.4;
  }

  if (/(year)/.test(lower)) {
    return traits.boldness * 0.4 + traits.stability * 0.4;
  }

  return traits.boldness * 0.6 + traits.cost * 0.2;
}

function scoreDecisionOption(option, answers) {
  const traits = getOptionTraits(option);
  const urgency = Number(answers.urgency ?? 5);
  const riskTolerance = Number(answers.riskTolerance ?? 5);
  const decisionConstraint = Number(answers.reversibility ?? 5);
  const resourceReadiness = Number(answers.resourceReadiness ?? 5);
  const evidenceClarity = Number(answers.evidenceClarity ?? 5);
  const stakeholderAlignment = Number(answers.stakeholderAlignment ?? 5);

  let score = 50;
  score += (urgency - 5) * (traits.speed / 4);
  score += (riskTolerance - 5) * (traits.boldness / 4);
  score += (decisionConstraint - 5) * (traits.reversibility / 5);
  score += (resourceReadiness - 5) * (traits.cost / 4);
  score += (evidenceClarity - 5) * ((traits.boldness + traits.reversibility) / 8);
  score += (stakeholderAlignment - 5) * ((traits.boldness - traits.stability) / 6);
  score += scoreGoalFit(answers.primaryObjective ?? "", traits);
  score += scoreConcernFit(answers.biggestConcern ?? "", traits);
  score += scoreRegretFit(answers.regretBias ?? "", traits);
  score += scoreHorizonFit(answers.timeHorizon ?? "", traits);

  return clamp(Math.round(score), 0, 100);
}

function shortenLabel(text) {
  return text.length > 16 ? `${text.slice(0, 16)}...` : text;
}

function buildScenarioTitle(kind, choice) {
  return `${kind} if you choose ${choice}`;
}

function generateResult(decision, answers) {
  const profile = inferDecisionProfile(decision);
  const answerMap = Object.fromEntries((answers ?? []).map(({ key, value }) => [key, value]));
  const { optionA, optionB } = extractDecisionOptions(decision, profile);

  const urgency = Number(answerMap.urgency ?? 5);
  const riskTolerance = Number(answerMap.riskTolerance ?? 5);
  const decisionConstraint = Number(answerMap.reversibility ?? 5);
  const resourceReadiness = Number(answerMap.resourceReadiness ?? 5);
  const evidenceClarity = Number(answerMap.evidenceClarity ?? 5);
  const stakeholderAlignment = Number(answerMap.stakeholderAlignment ?? 5);
  const primaryObjective = answerMap.primaryObjective ?? profile.objectives[0];
  const biggestConcern = answerMap.biggestConcern ?? profile.downsideOptions[0];
  const timeHorizon = answerMap.timeHorizon ?? profile.timeHorizons[1];
  const regretBias = answerMap.regretBias ?? profile.regretOptions[0];

  const optionAScore = scoreDecisionOption(optionA, {
    ...answerMap,
    primaryObjective,
    biggestConcern,
    timeHorizon,
    regretBias,
  });
  const optionBScore = scoreDecisionOption(optionB, {
    ...answerMap,
    primaryObjective,
    biggestConcern,
    timeHorizon,
    regretBias,
  });

  const chosenOption = optionAScore >= optionBScore ? optionA : optionB;
  const rejectedOption = chosenOption === optionA ? optionB : optionA;
  const pilotScore = clamp(Math.round(58 + decisionConstraint * 2 + (11 - evidenceClarity) * 2 + (11 - resourceReadiness)), 35, 95);
  const confidence = clamp(
    Math.round(54 + Math.abs(optionAScore - optionBScore) * 0.9 + evidenceClarity * 1.6 + stakeholderAlignment - Math.max(0, 7 - resourceReadiness)),
    48,
    93
  );

  const recommendation = `${optionA} vs ${optionB} -> Choose ${chosenOption}`;
  const reasoning = `Given your goal of ${primaryObjective.toLowerCase()}, ${chosenOption.toLowerCase()} is the stronger fit right now than ${rejectedOption.toLowerCase()}. The decision leans this way because urgency is ${urgency}/10, your tolerance for uncertainty is ${riskTolerance}/10, your available runway is ${resourceReadiness}/10, and the choice needs to start paying off ${timeHorizon.toLowerCase()}. The main thing to manage is ${biggestConcern.toLowerCase()}, so the right move is to commit with guardrails rather than rely on optimism.`;

  const pros = [
    `${chosenOption} gives you the clearest path toward ${primaryObjective.toLowerCase()}.`,
    evidenceClarity >= 6
      ? `You already have enough real-world signal to back ${chosenOption.toLowerCase()} with more than just instinct.`
      : `${chosenOption} can still work, but only if you keep collecting real-world proof early.`,
    stakeholderAlignment >= 6
      ? "The surrounding constraints look aligned enough to support execution."
      : "This can work, but you will need to actively manage friction from people, timing, or responsibilities.",
  ];

  const cons = [
    `${chosenOption} still exposes you to ${biggestConcern.toLowerCase()}.`,
    decisionConstraint >= 7
      ? "Because this is hard to unwind, rushing would be expensive."
      : "Even with some flexibility, the wrong execution plan can still create avoidable mess.",
    `If new evidence starts favoring ${rejectedOption.toLowerCase()}, you will need to be willing to adjust quickly.`,
  ];

  const barData = [
    { name: shortenLabel(optionA), Score: optionAScore },
    { name: shortenLabel(optionB), Score: optionBScore },
    { name: "Pilot first", Score: pilotScore },
  ];

  const executionRisk = clamp(Math.round(22 + urgency * 3 + (11 - stakeholderAlignment) * 2), 15, 65);
  const practicalRisk = clamp(Math.round(18 + (11 - resourceReadiness) * 3 + decisionConstraint * 2), 15, 60);
  const regretRisk = Math.max(10, 100 - executionRisk - practicalRisk);
  const normalization = executionRisk + practicalRisk + regretRisk;
  const executionPct = Math.round((executionRisk / normalization) * 100);
  const practicalPct = Math.round((practicalRisk / normalization) * 100);
  const pieData = [
    { name: "Execution risk", value: executionPct },
    { name: "Financial/Practical", value: practicalPct },
    { name: "Regret risk", value: Math.max(0, 100 - executionPct - practicalPct) },
  ];

  const actionPlan = [
    {
      step: 1,
      title: profile.actionTitles[0],
      desc: `Within the next 48 hours, write down the 3 criteria that matter most, compare ${chosenOption.toLowerCase()} against ${rejectedOption.toLowerCase()}, and set a final decision deadline.`,
    },
    {
      step: 2,
      title: profile.actionTitles[1],
      desc: `This week, quantify the real downside of ${chosenOption.toLowerCase()} by pricing the cost, time, and disruption tied to ${biggestConcern.toLowerCase()}.`,
    },
    {
      step: 3,
      title: profile.actionTitles[2],
      desc: `Before fully committing, gather live proof: talk to 2-3 people with direct experience, verify the numbers, and test the assumption that ${chosenOption.toLowerCase()} serves ${primaryObjective.toLowerCase()}.`,
    },
    {
      step: 4,
      title: profile.actionTitles[3],
      desc: `Take the first concrete step toward ${chosenOption.toLowerCase()}, but add a review checkpoint ${timeHorizon.toLowerCase()} with a clear stop-loss if the evidence turns against you.`,
    },
  ];

  const bestCaseScenario = {
    title: buildScenarioTitle("Best case", chosenOption),
    summary: `If ${chosenOption.toLowerCase()} works well, you make visible progress toward ${primaryObjective.toLowerCase()} by ${timeHorizon.toLowerCase()}, and the downside around ${biggestConcern.toLowerCase()} stays manageable because the execution conditions are better than expected.`,
  };

  const worstCaseScenario = {
    title: buildScenarioTitle("Worst case", chosenOption),
    summary: `If ${chosenOption.toLowerCase()} goes badly, ${biggestConcern.toLowerCase()} becomes real before the upside appears, and you lose time, energy, or money that could have been preserved by spotting weak signals early.`,
  };

  return {
    recommendation,
    recommendedChoice: chosenOption,
    confidence,
    reasoning,
    pros,
    cons,
    barData,
    pieData,
    actionPlan,
    bestCaseScenario,
    worstCaseScenario,
  };
}

function normalizeScenario(scenario, fallback, defaultTitle) {
  if (scenario && typeof scenario === "object" && (scenario.title || scenario.summary)) {
    return {
      title: scenario.title || defaultTitle,
      summary: scenario.summary || fallback.summary,
    };
  }

  if (typeof scenario === "string" && scenario.trim()) {
    return {
      title: defaultTitle,
      summary: scenario,
    };
  }

  return fallback;
}

function normalizeChoiceKey(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function extractRecommendedChoice(aiResult, fallback) {
  const directChoice = typeof aiResult?.recommendedChoice === "string" ? aiResult.recommendedChoice.trim() : "";

  if (directChoice) {
    return directChoice;
  }

  const recommendation = typeof aiResult?.recommendation === "string" ? aiResult.recommendation.trim() : "";
  if (!recommendation) {
    return "";
  }

  const chooseMatch = recommendation.match(/choose\s+(.+)$/i);
  if (chooseMatch?.[1]) {
    return chooseMatch[1].trim();
  }

  const fallbackOptions = [fallback.recommendedChoice];
  const normalizedRecommendation = normalizeChoiceKey(recommendation);

  return fallbackOptions.find((option) => normalizedRecommendation.includes(normalizeChoiceKey(option))) || "";
}

function normalizeAnalysisResult(aiResult, decision, answers) {
  const fallback = generateResult(decision, answers);

  if (!aiResult) {
    return fallback;
  }

  if (typeof aiResult.executiveSummary === "string" && aiResult.executiveSummary.includes("resilient fallback because the AI model was unavailable")) {
    return fallback;
  }

  const confidenceValue = Number.parseInt(aiResult.confidence, 10);
  const normalizedActionPlan = Array.isArray(aiResult.actionPlan)
    ? aiResult.actionPlan
    : Array.isArray(aiResult.roadmap)
      ? aiResult.roadmap.map((item, index) => ({
          step: index + 1,
          title: `Step ${index + 1}`,
          desc: item,
        }))
      : fallback.actionPlan;

  const hasComparisonRecommendation =
    typeof aiResult.recommendation === "string" &&
    /(?:\s+vs\s+|->\s*Choose\s+)/i.test(aiResult.recommendation);
  const aiChoice = extractRecommendedChoice(aiResult, fallback);
  const hasChoiceConflict =
    aiChoice &&
    normalizeChoiceKey(aiChoice) !== normalizeChoiceKey(fallback.recommendedChoice);

  if (hasChoiceConflict) {
    return {
      ...fallback,
      confidence: Number.isFinite(confidenceValue) ? confidenceValue : fallback.confidence,
    };
  }

  return {
    recommendation: hasComparisonRecommendation ? aiResult.recommendation : fallback.recommendation,
    recommendedChoice: aiChoice || fallback.recommendedChoice,
    confidence: Number.isFinite(confidenceValue) ? confidenceValue : fallback.confidence,
    reasoning: aiResult.reasoning || aiResult.reason || aiResult.executiveSummary || fallback.reasoning,
    pros: Array.isArray(aiResult.pros) && aiResult.pros.length ? aiResult.pros : fallback.pros,
    cons: Array.isArray(aiResult.cons) && aiResult.cons.length ? aiResult.cons : fallback.cons,
    barData: fallback.barData,
    pieData: fallback.pieData,
    actionPlan: normalizedActionPlan.length ? normalizedActionPlan : fallback.actionPlan,
    bestCaseScenario: normalizeScenario(
      aiResult.bestCaseScenario || aiResult.bestCase,
      fallback.bestCaseScenario,
      fallback.bestCaseScenario.title
    ),
    worstCaseScenario: normalizeScenario(
      aiResult.worstCaseScenario || aiResult.worstCase,
      fallback.worstCaseScenario,
      fallback.worstCaseScenario.title
    ),
  };
}

function createEmptyDraft(question) {
  return question?.responseType === "scale" ? null : "";
}

function formatAnswerDisplay(value) {
  if (Array.isArray(value)) {
    return value.join(", ");
  }

  return value == null ? "" : String(value).trim();
}

function isQuestionAnswered(question, draftValue) {
  if (!question) {
    return false;
  }

  if (question.responseType === "scale") {
    return Number.isFinite(Number(draftValue));
  }

  return formatAnswerDisplay(draftValue).length > 0;
}

function buildAnswerRecord(question, draftValue) {
  const normalizedValue = question.responseType === "scale"
    ? Number(draftValue)
    : formatAnswerDisplay(draftValue);

  return {
    key: question.id || `question_${question.questionNumber}`,
    questionId: question.id || `question_${question.questionNumber}`,
    question: question.question,
    value: normalizedValue,
    displayValue: formatAnswerDisplay(normalizedValue),
    responseType: question.responseType,
  };
}

function QuestionFlow({ dark, decision, setPage, setAnswers }) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({});
  const [animDir, setAnimDir] = useState("in");
  const [mounted, setMounted] = useState(false);
  const questions = buildQuestions(decision);

  useEffect(() => {
    setTimeout(() => setMounted(true), 50);
  }, []);

  const q = questions[step];
  const progress = ((step + 1) / questions.length) * 100;
  const isAnswered = values[q?.key] !== undefined;

  const go = (dir) => {
    setAnimDir(dir > 0 ? "out-left" : "out-right");
    setTimeout(() => {
      if (dir > 0 && step < questions.length - 1) setStep(s => s + 1);
      else if (dir < 0 && step > 0) setStep(s => s - 1);
      setAnimDir("in");
    }, 200);
  };

  const finish = () => {
    setAnswers(Object.entries(values).map(([k, v]) => ({ key: k, value: v })));
    setPage("loading");
  };

  return (
    <div className={cn("min-h-screen pt-16 relative overflow-hidden", dark ? "bg-[#0B0F0C]" : "bg-[#F9FAFB]")}>

      {/* 🌟 Animated Background */}
      <div className="absolute inset-0 opacity-15">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-purple-500/20 via-blue-500/10 to-green-500/20 animate-pulse" />
        <div className="absolute top-1/4 right-1/4 w-72 h-72 bg-gradient-to-r from-purple-400/30 to-blue-400/30 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '8s' }} />
        <div className="absolute bottom-1/4 left-1/4 w-80 h-80 bg-gradient-to-r from-green-400/30 to-purple-400/30 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '10s', animationDelay: '2s' }} />
        <div className="absolute top-1/2 right-1/2 w-[400px] h-[400px] bg-gradient-conic from-purple-500/10 via-transparent to-blue-500/10 rounded-full blur-2xl animate-spin" style={{ animationDuration: '22s' }} />
      </div>

      {/* 🌟 Floating Particles */}
      <div className="absolute inset-0 pointer-events-none">
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-purple-400/40 rounded-full animate-ping"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${2 + Math.random() * 2}s`
            }}
          />
        ))}
      </div>

      {/* 🧩 Grid Overlay */}
      <div className="absolute inset-0
        bg-[linear-gradient(rgba(0,0,0,0.02)_1px,transparent_1px),
            linear-gradient(90deg,rgba(0,0,0,0.02)_1px,transparent_1px)]
        dark:bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),
                 linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)]
        bg-[size:45px_45px] animate-pulse" />

      <div className="min-h-screen flex items-center justify-center px-6 relative z-10">
        <div className="w-full max-w-xl">

          {/* Progress with Animation */}
          <div className={cn(
            "mb-8 transition-all duration-700 ease-out",
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          )}>
            <div className="flex items-center justify-between mb-3">
              <span className={cn("text-sm font-medium", dark ? "text-gray-400" : "text-gray-500")}>
                Question {step + 1} of {questions.length}
              </span>
              <span className={cn("text-sm font-semibold", dark ? "text-green-400" : "text-green-600")}>{Math.round(progress)}%</span>
            </div>
            <div className={cn("h-2 rounded-full overflow-hidden backdrop-blur-sm", dark ? "bg-white/5" : "bg-gray-200")}>
              <div
                className="h-full rounded-full transition-all duration-700 ease-out shadow-lg"
                style={{
                  width: `${progress}%`,
                  background: "linear-gradient(90deg, #22C55E, #3B82F6)",
                  boxShadow: "0 0 20px rgba(34,197,94,0.4)"
                }}
              />
            </div>
          </div>

          {/* Context Badge */}
          <div className={cn(
            "text-xs font-medium mb-6 px-4 py-2 rounded-xl inline-flex items-center gap-2 backdrop-blur-sm transition-all duration-700 ease-out delay-100",
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
            dark ? "bg-white/5 text-gray-400 border border-white/10" : "bg-gray-100/80 text-gray-500 border border-gray-200"
          )}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            {decision.length > 50 ? decision.slice(0, 50) + "…" : decision}
          </div>

          {/* Card with Enhanced Animation */}
          <div
            className={cn(
              "rounded-3xl p-8 border mb-6 backdrop-blur-sm transition-all duration-300 ease-out",
              mounted ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-8 scale-95",
              dark ? "bg-white/[0.03] border-white/5 shadow-2xl" : "bg-white/90 border-gray-200 shadow-xl",
              animDir === "out-left" ? "opacity-0 -translate-x-8 scale-95" : animDir === "out-right" ? "opacity-0 translate-x-8 scale-95" : "opacity-100 translate-x-0 scale-100"
            )}
          >
            <h3 className={cn("text-2xl font-bold mb-8 transition-all duration-300", dark ? "text-white" : "text-gray-900")}>
              {q.text}
            </h3>

            {q.type === "slider" && (
              <div className="space-y-4">
                <div className="flex justify-between mb-3">
                  {[1,2,3,4,5,6,7,8,9,10].map(n => (
                    <button
                      key={n}
                      onClick={() => setValues(v => ({ ...v, [q.key]: n }))}
                      className={cn(
                        "w-12 h-12 rounded-xl text-sm font-bold transition-all duration-300 hover:scale-110 hover:-translate-y-1",
                        values[q.key] === n
                          ? "bg-gradient-to-br from-green-500 to-green-600 text-white scale-110 shadow-xl shadow-green-500/40"
                          : dark
                            ? "bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white hover:shadow-lg hover:shadow-white/10"
                            : "bg-gray-100 text-gray-500 hover:bg-green-50 hover:text-green-600 hover:shadow-lg hover:shadow-green-100/50"
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between">
                  <span className={cn("text-xs font-medium", dark ? "text-gray-500" : "text-gray-400")}>{q.labels[0]}</span>
                  <span className={cn("text-xs font-medium", dark ? "text-gray-500" : "text-gray-400")}>{q.labels[1]}</span>
                </div>
                {values[q.key] && (
                  <div className="mt-6 text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/10 border border-green-500/20">
                      <span className="text-green-500 font-bold text-lg">{values[q.key]}/10</span>
                      <span className="text-green-500/80 text-sm">Selected</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {q.type === "dropdown" && (
              <div className="grid grid-cols-1 gap-3">
                {q.options.map((opt, i) => (
                  <button
                    key={opt}
                    onClick={() => setValues(v => ({ ...v, [q.key]: opt }))}
                    className={cn(
                      "w-full px-5 py-4 rounded-xl text-left text-sm font-medium border transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5 backdrop-blur-sm",
                      values[q.key] === opt
                        ? "border-green-500 bg-green-500/10 text-green-500 shadow-lg shadow-green-500/20"
                        : dark
                          ? "border-white/5 bg-white/[0.02] text-gray-300 hover:border-white/10 hover:bg-white/5 hover:shadow-lg hover:shadow-white/5"
                          : "border-gray-200 text-gray-700 hover:border-green-300 hover:bg-green-50 hover:shadow-lg hover:shadow-green-100/30"
                    )}
                    style={{ transitionDelay: `${i * 50}ms` }}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all duration-200",
                        values[q.key] === opt ? "border-green-500 bg-green-500 scale-110" : dark ? "border-gray-600" : "border-gray-300"
                      )}>
                        {values[q.key] === opt && <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                      </div>
                      {opt}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Navigation with Enhanced Styling */}
          <div className={cn(
            "flex items-center gap-3 transition-all duration-700 ease-out delay-300",
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          )}>
            {step > 0 && (
              <button
                onClick={() => go(-1)}
                className={cn(
                  "px-6 py-3 rounded-xl font-semibold text-sm border transition-all duration-300 hover:scale-105 hover:-translate-y-0.5 backdrop-blur-sm shadow-lg",
                  dark ? "border-white/5 text-gray-400 hover:bg-white/5 hover:border-white/10 hover:shadow-white/10" : "border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300 hover:shadow-gray-100/50"
                )}
              >
                ← Back
              </button>
            )}
            <button
              onClick={step === questions.length - 1 ? finish : () => go(1)}
              disabled={!isAnswered}
              className={cn(
                "flex-1 py-3 rounded-xl font-bold text-sm transition-all duration-300 hover:scale-105 hover:-translate-y-0.5 backdrop-blur-sm shadow-xl",
                isAnswered
                  ? "bg-gradient-to-r from-green-500 to-green-600 text-white hover:from-green-600 hover:to-green-700 shadow-green-500/30 hover:shadow-green-500/50 hover:shadow-2xl"
                  : dark ? "bg-white/5 text-gray-600 cursor-not-allowed" : "bg-gray-100 text-gray-400 cursor-not-allowed"
              )}
            >
              {step === questions.length - 1 ? "Analyze Decision →" : "Continue →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── LOADING PAGE ──────────────────────────────────────────────────────────────
function DynamicQuestionFlow({ dark, decision, setPage, setAnswers }) {
  const [questions, setQuestions] = useState([]);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({});
  const [mounted, setMounted] = useState(false);
  const [loadingQuestion, setLoadingQuestion] = useState(true);
  const [error, setError] = useState("");
  const [maxQuestions, setMaxQuestions] = useState(7);

  const loadInterview = async () => {
    setLoadingQuestion(true);
    setError("");

    try {
      const response = await fetchApi("/questions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: decision }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Question request failed with ${response.status}`);
      }

      if (!Array.isArray(data.questions) || !data.questions.length) {
        throw new Error("Gemini did not return a usable interview.");
      }

      setQuestions(data.questions);
      setMaxQuestions(data.maxQuestions || data.questions.length || 7);
      setStep(0);
      setValues({});
    } catch (fetchError) {
      setError(fetchError.message || "Unable to load the interview.");
    } finally {
      setLoadingQuestion(false);
    }
  };

  useEffect(() => {
    setTimeout(() => setMounted(true), 50);
    setAnswers([]);
    loadInterview();
  }, [decision, setAnswers]);

  const currentQuestion = questions[step] || null;
  const currentQuestionKey = currentQuestion ? (currentQuestion.id || `question_${currentQuestion.questionNumber}`) : "";
  const draftValue = currentQuestion
    ? (Object.prototype.hasOwnProperty.call(values, currentQuestionKey)
        ? values[currentQuestionKey]
        : createEmptyDraft(currentQuestion))
    : "";
  const currentQuestionNumber = currentQuestion?.questionNumber || 1;
  const progress = (currentQuestionNumber / Math.max(maxQuestions, 1)) * 100;
  const isAnswered = isQuestionAnswered(currentQuestion, draftValue);
  const scaleRange = currentQuestion?.responseType === "scale" && currentQuestion?.scale
    ? Array.from(
        { length: currentQuestion.scale.max - currentQuestion.scale.min + 1 },
        (_, index) => currentQuestion.scale.min + index
      )
    : [];

  const setDraftValue = (value) => {
    if (!currentQuestion) {
      return;
    }

    setValues((prev) => ({
      ...prev,
      [currentQuestionKey]: value,
    }));
  };

  const handleContinue = () => {
    if (!currentQuestion || !isAnswered || loadingQuestion) {
      return;
    }

    if (step >= questions.length - 1 || step >= maxQuestions - 1) {
      const finalAnswers = questions
        .slice(0, maxQuestions)
        .map((question) => {
          const questionKey = question.id || `question_${question.questionNumber}`;
          const value = Object.prototype.hasOwnProperty.call(values, questionKey)
            ? values[questionKey]
            : createEmptyDraft(question);

          return buildAnswerRecord(question, value);
        })
        .filter((answer) => answer.displayValue);

      setAnswers(finalAnswers);
      setPage("loading");
      return;
    }

    setStep((prev) => prev + 1);
  };

  const handleBack = () => {
    if (step === 0 || loadingQuestion) {
      return;
    }

    setStep((prev) => Math.max(0, prev - 1));
    setError("");
  };

  return (
    <div className={cn("min-h-screen pt-20 relative overflow-hidden", dark ? "bg-[#07110f]/76" : "bg-[#f8fcfa]/82")}>
      <div className="absolute inset-0 opacity-45">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-violet-500/18 via-sky-500/10 to-emerald-500/18 animate-pulse" />
        <div className="absolute top-[18%] right-[14%] w-80 h-80 bg-gradient-to-r from-violet-300/24 to-sky-300/18 rounded-full blur-3xl animate-bounce" style={{ animationDuration: "8s" }} />
        <div className="absolute bottom-[14%] left-[10%] w-[26rem] h-[26rem] bg-gradient-to-r from-emerald-300/20 to-cyan-300/18 rounded-full blur-3xl animate-bounce" style={{ animationDuration: "10s", animationDelay: "2s" }} />
        <div className="absolute top-1/2 right-1/2 w-[520px] h-[520px] bg-gradient-conic from-violet-500/12 via-transparent to-blue-500/12 rounded-full blur-2xl animate-spin" style={{ animationDuration: "22s" }} />
      </div>

      <div className="absolute inset-0 pointer-events-none">
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-purple-400/40 rounded-full animate-ping"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${2 + Math.random() * 2}s`
            }}
          />
        ))}
      </div>

      <div className="absolute inset-0
        bg-[linear-gradient(rgba(0,0,0,0.02)_1px,transparent_1px),
            linear-gradient(90deg,rgba(0,0,0,0.02)_1px,transparent_1px)]
        dark:bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),
                 linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)]
        bg-[size:45px_45px] animate-pulse" />

      <div className="min-h-screen flex items-center justify-center px-6 relative z-10">
        <div className="w-full max-w-2xl">
          <div className={cn(
            "mb-8 transition-all duration-700 ease-out",
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          )}>
            <div className="flex items-center justify-between mb-3">
              <span className={cn("text-base font-medium", dark ? "text-gray-300" : "text-gray-600")}>
                Question {currentQuestionNumber} of {maxQuestions}
              </span>
              <span className={cn("text-base font-semibold", dark ? "text-emerald-300" : "text-emerald-700")}>
                {Math.round(progress)}%
              </span>
            </div>
            <div className={cn("h-2 rounded-full overflow-hidden backdrop-blur-sm", dark ? "bg-white/5" : "bg-gray-200")}>
              <div
                className="h-full rounded-full transition-all duration-700 ease-out shadow-lg"
                style={{
                  width: `${progress}%`,
                  background: "linear-gradient(90deg, #22C55E, #3B82F6)",
                  boxShadow: "0 0 20px rgba(34,197,94,0.4)"
                }}
              />
            </div>
          </div>

          <div className={cn(
            "text-sm font-medium mb-8 px-5 py-3 rounded-2xl inline-flex items-center gap-2 backdrop-blur-sm transition-all duration-700 ease-out delay-100 max-w-full",
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
            dark ? "bg-white/8 text-gray-200 border border-white/10" : "bg-white/85 text-gray-600 border border-slate-200"
          )}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            {decision.length > 50 ? `${decision.slice(0, 50)}...` : decision}
          </div>

          <div className={cn(
            "rounded-[30px] p-10 md:p-12 border mb-8 backdrop-blur-md transition-all duration-300 ease-out shadow-[0_30px_80px_rgba(6,14,11,0.20)]",
            mounted ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-8 scale-95",
            dark ? "bg-white/[0.06] border-white/10 shadow-2xl" : "bg-white/92 border-white shadow-xl"
          )}>
            {error ? (
              <div>
                <h3 className={cn("text-3xl md:text-4xl font-bold mb-4", dark ? "text-white" : "text-gray-900")}>
                  Dynamic question generation is unavailable
                </h3>
                <p className={cn("text-base md:text-lg leading-relaxed mb-6", dark ? "text-gray-300" : "text-gray-700")}>
                  {error}
                </p>
                {error.includes("Could not reach the backend") && (
                  <p className={cn("text-sm leading-relaxed mb-6", dark ? "text-gray-400" : "text-gray-500")}>
                    Start the backend server and restart the Vite dev server so the /api proxy can attach cleanly.
                  </p>
                )}
                {error.includes("backend/.env") && (
                  <p className={cn("text-sm leading-relaxed mb-6", dark ? "text-gray-400" : "text-gray-500")}>
                    Update the Gemini key in <code>backend/.env</code>, then restart the backend server.
                  </p>
                )}
                {error.includes("quota is currently exhausted") && (
                  <p className={cn("text-sm leading-relaxed mb-6", dark ? "text-gray-400" : "text-gray-500")}>
                    Your Google Gemini project has hit its current quota limit. Wait for quota to reset, or raise quota and billing on the Google side.
                  </p>
                )}
                {error.includes("currently under high demand") && (
                  <p className={cn("text-sm leading-relaxed mb-6", dark ? "text-gray-400" : "text-gray-500")}>
                    The model is busy on Google&apos;s side right now. Retrying after a short wait usually works.
                  </p>
                )}
                <button
                  onClick={loadInterview}
                  className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 text-white text-base font-semibold shadow-xl shadow-green-500/30"
                >
                  Retry Interview
                </button>
              </div>
            ) : loadingQuestion || !currentQuestion ? (
              <div className="py-8 text-center">
                <div className="w-12 h-12 mx-auto mb-5 border-2 border-green-500/20 border-t-green-500 rounded-full animate-spin" />
                <h3 className={cn("text-3xl md:text-4xl font-bold mb-4", dark ? "text-white" : "text-gray-900")}>
                  Gemini is tailoring your interview
                </h3>
                <p className={cn("text-base md:text-lg", dark ? "text-gray-300" : "text-gray-700")}>
                  We are generating the full 7-question interview in one pass to keep the experience reliable.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <div className={cn(
                    "inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-semibold mb-6 border",
                    dark ? "bg-emerald-500/12 text-emerald-300 border-emerald-400/20" : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  )}>
                    Adaptive Gemini Interview
                  </div>
                  <h3 className={cn("text-3xl md:text-4xl font-bold mb-4 leading-tight", dark ? "text-white" : "text-gray-900")}>
                    {currentQuestion.question}
                  </h3>
                  {currentQuestion.helperText && (
                    <p className={cn("text-base md:text-lg leading-relaxed", dark ? "text-gray-300" : "text-gray-700")}>
                      {currentQuestion.helperText}
                    </p>
                  )}
                </div>

                {currentQuestion.responseType === "scale" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap justify-center gap-3 mb-3">
                      {scaleRange.map((n) => (
                        <button
                          key={n}
                          onClick={() => setDraftValue(n)}
                          className={cn(
                            "w-14 h-14 rounded-2xl text-base font-bold transition-all duration-300 hover:scale-110 hover:-translate-y-1",
                            Number(draftValue) === n
                              ? "bg-gradient-to-br from-green-500 to-green-600 text-white scale-110 shadow-xl shadow-green-500/40"
                              : dark
                                ? "bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white hover:shadow-lg hover:shadow-white/10"
                                : "bg-gray-100 text-gray-500 hover:bg-green-50 hover:text-green-600 hover:shadow-lg hover:shadow-green-100/50"
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className={cn("text-sm font-medium", dark ? "text-gray-400" : "text-gray-500")}>{currentQuestion.scale?.minLabel || "Low"}</span>
                      <span className={cn("text-sm font-medium text-right", dark ? "text-gray-400" : "text-gray-500")}>{currentQuestion.scale?.maxLabel || "High"}</span>
                    </div>
                    {isAnswered && (
                      <div className="mt-6 text-center">
                        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/10 border border-green-500/20">
                          <span className="text-green-500 font-bold text-lg">{draftValue}</span>
                          <span className="text-green-500/80 text-sm">Selected</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {currentQuestion.responseType === "single_choice" && (
                  <div className="grid grid-cols-1 gap-3">
                    {currentQuestion.options.map((opt, i) => (
                      <button
                        key={opt}
                        onClick={() => setDraftValue(opt)}
                        className={cn(
                          "w-full px-6 py-5 rounded-2xl text-left text-base md:text-lg font-medium border transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5 backdrop-blur-sm",
                          draftValue === opt
                            ? "border-green-500 bg-green-500/10 text-green-500 shadow-lg shadow-green-500/20"
                            : dark
                              ? "border-white/5 bg-white/[0.02] text-gray-300 hover:border-white/10 hover:bg-white/5 hover:shadow-lg hover:shadow-white/5"
                              : "border-gray-200 text-gray-700 hover:border-green-300 hover:bg-green-50 hover:shadow-lg hover:shadow-green-100/30"
                        )}
                        style={{ transitionDelay: `${i * 50}ms` }}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all duration-200",
                            draftValue === opt ? "border-green-500 bg-green-500 scale-110" : dark ? "border-gray-600" : "border-gray-300"
                          )}>
                            {draftValue === opt && <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                          </div>
                          {opt}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {currentQuestion.responseType === "short_text" && (
                  <textarea
                    value={draftValue ?? ""}
                    onChange={(e) => setDraftValue(e.target.value)}
                    rows={4}
                    placeholder={currentQuestion.placeholder || "Type your answer here"}
                    className={cn(
                      "w-full px-6 py-5 rounded-[22px] border outline-none resize-none text-base md:text-lg leading-relaxed transition-all duration-300",
                      dark
                        ? "bg-white/[0.03] border-white/10 text-white placeholder-gray-600 focus:border-green-500/40 focus:bg-white/[0.05]"
                        : "bg-white border-gray-200 text-gray-900 placeholder-gray-400 focus:border-green-500/50"
                    )}
                  />
                )}

                {currentQuestion.whyThisMatters && (
                  <div className={cn(
                    "mt-8 p-5 rounded-[22px] border text-base leading-relaxed",
                    dark ? "bg-sky-500/12 border-sky-400/20 text-sky-100" : "bg-sky-50 border-sky-200 text-sky-700"
                  )}>
                    {currentQuestion.whyThisMatters}
                  </div>
                )}
              </>
            )}
          </div>

          <div className={cn(
            "flex items-center gap-3 transition-all duration-700 ease-out delay-300",
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          )}>
            {step > 0 && !loadingQuestion && (
              <button
                onClick={handleBack}
                className={cn(
                  "px-7 py-3.5 rounded-2xl font-semibold text-base border transition-all duration-300 hover:scale-105 hover:-translate-y-0.5 backdrop-blur-sm shadow-lg",
                  dark ? "border-white/10 text-gray-200 hover:bg-white/6 hover:border-white/20 hover:shadow-white/10" : "border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300 hover:shadow-gray-100/50"
                )}
              >
                {"<- Back"}
              </button>
            )}
            <button
              onClick={handleContinue}
              disabled={!isAnswered || loadingQuestion || !!error}
              className={cn(
                "flex-1 py-3.5 rounded-2xl font-bold text-base md:text-lg transition-all duration-300 hover:scale-105 hover:-translate-y-0.5 backdrop-blur-sm shadow-xl",
                isAnswered && !loadingQuestion && !error
                  ? "bg-gradient-to-r from-green-500 to-green-600 text-white hover:from-green-600 hover:to-green-700 shadow-green-500/30 hover:shadow-green-500/50 hover:shadow-2xl"
                  : dark ? "bg-white/5 text-gray-600 cursor-not-allowed" : "bg-gray-100 text-gray-400 cursor-not-allowed"
              )}
            >
              {step === Math.min(questions.length, maxQuestions) - 1 ? "Analyze Decision ->" : "Continue ->"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function LoadingPage({ dark, setPage, decision, answers, setAnalysis }) {
  const [phase, setPhase] = useState(0);
  const [mounted, setMounted] = useState(false);

  const phases = [
    "Parsing decision context…",
    "Running risk models…",
    "Scoring all options…",
    "Generating insights…",
    "Finalizing report…"
  ];

  useEffect(() => {
    setTimeout(() => setMounted(true), 50);
    const minimumLoadingMs = phases.length * 700 + 600;
    const timers = phases.map((_, i) =>
      setTimeout(() => setPhase(i), i * 700)
    );
    let active = true;
    const analyze = async () => {
      const startedAt = Date.now();

      if (active) {
        setAnalysis(null);
      }

      try {
        const response = await fetchApi("/analyze", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ query: decision, answers }),
        });

        if (!response.ok) {
          throw new Error(`Analysis request failed with ${response.status}`);
        }

        const data = await response.json();
        if (active) {
          setAnalysis(data);
        }
      } catch (error) {
        console.error(error);
        if (active) {
          setAnalysis(null);
        }
      }

      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, minimumLoadingMs - elapsed);

      if (remaining) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }

      if (active) {
        setPhase(phases.length - 1);
        setPage("results");
      }
    };

    analyze();
    return () => {
      active = false;
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div className={cn("min-h-screen pt-16 relative overflow-hidden", dark ? "bg-[#0B0F0C]" : "bg-[#F9FAFB]")}>

      {/* 🌟 Animated Background */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-green-500/20 via-blue-500/10 to-purple-500/20 animate-pulse" />
        <div className="absolute top-1/3 left-1/3 w-96 h-96 bg-gradient-to-r from-green-400/30 to-blue-400/30 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '6s' }} />
        <div className="absolute bottom-1/3 right-1/3 w-80 h-80 bg-gradient-to-r from-purple-400/30 to-green-400/30 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '8s', animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-gradient-conic from-green-500/10 via-transparent to-purple-500/10 rounded-full blur-2xl animate-spin" style={{ animationDuration: '18s' }} />
      </div>

      {/* 🌟 Floating Particles */}
      <div className="absolute inset-0 pointer-events-none">
        {[...Array(18)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-green-400/50 rounded-full animate-ping"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 4}s`,
              animationDuration: `${1.5 + Math.random() * 2}s`
            }}
          />
        ))}
      </div>

      {/* 🧩 Grid Overlay */}
      <div className="absolute inset-0
        bg-[linear-gradient(rgba(0,0,0,0.02)_1px,transparent_1px),
            linear-gradient(90deg,rgba(0,0,0,0.02)_1px,transparent_1px)]
        dark:bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),
                 linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)]
        bg-[size:35px_35px] animate-pulse" />

      <div className="min-h-screen flex items-center justify-center relative z-10">
        <div className="text-center relative">

          {/* Enhanced Spinner */}
          <div className={cn(
            "relative w-24 h-24 mx-auto mb-8 transition-all duration-700 ease-out",
            mounted ? "opacity-100 scale-100" : "opacity-0 scale-75"
          )}>
            {/* Outer Ring */}
            <svg className="absolute inset-0 animate-spin" style={{ animationDuration: "2s" }} viewBox="0 0 100 100" fill="none">
              <circle cx="50" cy="50" r="45" stroke={dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"} strokeWidth="2"/>
              <path d="M50 5a45 45 0 0 1 45 45" stroke="url(#gradient)" strokeWidth="2" strokeLinecap="round"/>
              <defs>
                <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#22C55E" />
                  <stop offset="50%" stopColor="#3B82F6" />
                  <stop offset="100%" stopColor="#8B5CF6" />
                </linearGradient>
              </defs>
            </svg>

            {/* Inner Ring */}
            <svg className="absolute inset-2 animate-spin" style={{ animationDuration: "1.5s", animationDirection: 'reverse' }} viewBox="0 0 80 80" fill="none">
              <circle cx="40" cy="40" r="35" stroke={dark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)"} strokeWidth="1"/>
              <path d="M40 5a35 35 0 0 1 35 35" stroke="#22C55E" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>

            {/* Center Dot */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-6 h-6 rounded-full bg-gradient-to-r from-green-500 to-blue-500 flex items-center justify-center shadow-lg shadow-green-500/50">
                <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
              </div>
            </div>
          </div>

          {/* Title */}
          <h3 className={cn(
            "text-2xl md:text-3xl font-bold mb-2 transition-all duration-700 ease-out delay-200",
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
            dark ? "text-white" : "text-gray-900"
          )}>
            Analyzing your decision…
          </h3>

          {/* Subtitle */}
          <p className={cn(
            "text-sm md:text-base mb-8 transition-all duration-700 ease-out delay-400",
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
            dark ? "text-gray-400" : "text-gray-500"
          )}>
            We'll open the report as soon as Gemini finishes the analysis
          </p>

          {/* Progress Steps */}
          <div className={cn(
            "space-y-3 transition-all duration-700 ease-out delay-600",
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          )}>
            {phases.map((p, i) => (
              <div
                key={i}
                className={cn(
                  "flex items-center gap-4 px-6 py-3 rounded-2xl backdrop-blur-sm transition-all duration-500",
                  i <= phase
                    ? dark ? "bg-green-500/10 text-green-400 border border-green-500/20" : "bg-green-50 text-green-700 border border-green-200"
                    : dark ? "text-gray-600 bg-white/[0.02] border border-white/5" : "text-gray-400 bg-white/50 border border-gray-100"
                )}
                style={{ transitionDelay: `${i * 100}ms` }}
              >
                <div className={cn(
                  "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-300",
                  i < phase ? "bg-green-500 scale-110" : i === phase ? "bg-green-500 animate-pulse scale-110" : dark ? "bg-white/10" : "bg-gray-200"
                )}>
                  {i < phase && (
                    <svg width="10" height="10" viewBox="0 0 10 8" fill="none">
                      <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                  {i === phase && (
                    <div className="w-2 h-2 rounded-full bg-white animate-ping" />
                  )}
                </div>
                <span className="text-sm font-medium">{p}</span>
                {i === phase && (
                  <div className="ml-auto">
                    <div className="w-4 h-4 border-2 border-green-500/30 border-t-green-500 rounded-full animate-spin" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── RESULT DASHBOARD ──────────────────────────────────────────────────────────
const CHART_COLORS = ["#22C55E", "#3B82F6", "#8B5CF6"];

function ConfidenceMeter({ dark, value }) {
  const [anim, setAnim] = useState(0);
  useEffect(() => { setTimeout(() => setAnim(value), 500); }, [value]);
  const color = value >= 80 ? "#22C55E" : value >= 60 ? "#F59E0B" : "#EF4444";
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <span className={cn("text-sm font-semibold", dark ? "text-gray-400" : "text-gray-500")}>Confidence Score</span>
        <span className="text-3xl font-black transition-all duration-700 animate-fadeInUp" style={{ color }}>{value}%</span>
      </div>
      <div className={cn("h-4 rounded-full overflow-hidden backdrop-blur-sm relative shadow-inner", dark ? "bg-white/5" : "bg-gray-100")}>
        <div
          className="h-full rounded-full transition-all duration-1500 ease-out relative overflow-hidden shadow-lg"
          style={{
            width: `${anim}%`,
            background: `linear-gradient(90deg, ${color} 0%, ${color}dd 50%, ${color}bb 100%)`,
            boxShadow: `0 0 20px ${color}40`
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer" />
        </div>
        <div className="absolute inset-0 rounded-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-pulse" />
      </div>
    </div>
  );
}

function ResultDashboard({ dark, decision, answers, analysis }) {
  const result = normalizeAnalysisResult(analysis, decision, answers);
  const [mounted, setMounted] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(false);
  const [recommendationVisible, setRecommendationVisible] = useState(false);
  const [chartsVisible, setChartsVisible] = useState(false);
  const [actionPlanVisible, setActionPlanVisible] = useState(false);

  useEffect(() => {
    setTimeout(() => setMounted(true), 50);
    setTimeout(() => setHeaderVisible(true), 200);
    setTimeout(() => setRecommendationVisible(true), 600);
    setTimeout(() => setChartsVisible(true), 1000);
    setTimeout(() => setActionPlanVisible(true), 1400);
  }, []);

  const card = (children, className = "", delay = 0) => (
    <div className={cn(
      "rounded-[28px] p-7 md:p-8 border backdrop-blur-md transition-all duration-500 ease-out hover:scale-[1.01] hover:-translate-y-1 shadow-[0_26px_70px_rgba(5,14,11,0.15)] hover:shadow-2xl",
      dark ? "bg-white/[0.06] border-white/10 hover:bg-white/[0.08] hover:border-emerald-300/20 hover:shadow-green-500/5" : "bg-white/92 border-white hover:shadow-gray-200/50 hover:border-green-200/30",
      className
    )} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );

  return (
    <div className={cn("min-h-screen pt-20 pb-24 px-6 relative overflow-hidden", dark ? "bg-[#07110f]/76" : "bg-[#f8fcfa]/82")}>

      {/* 🌟 Creative Production-Level Background */}
      <div className="absolute inset-0 opacity-25">
        {/* Primary gradient layers */}
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-green-500/15 via-blue-500/8 to-purple-500/15 animate-pulse" />
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-gradient-to-r from-green-400/20 to-blue-400/20 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '9s' }} />
        <div className="absolute bottom-1/4 left-1/4 w-80 h-80 bg-gradient-to-r from-purple-400/20 to-green-400/20 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '11s', animationDelay: '2s' }} />

        {/* Conic gradients for depth */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-conic from-green-500/8 via-transparent to-blue-500/8 rounded-full blur-2xl animate-spin" style={{ animationDuration: '30s' }} />
        <div className="absolute top-1/3 right-1/3 w-[400px] h-[400px] bg-gradient-conic from-purple-500/6 via-transparent to-green-500/6 rounded-full blur-2xl animate-spin" style={{ animationDuration: '25s', animationDirection: 'reverse' }} />

        {/* Mesh gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-green-500/5 via-transparent to-blue-500/5 animate-pulse" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-purple-500/3 to-transparent animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      {/* 🌟 Enhanced Floating Particles */}
      <div className="absolute inset-0 pointer-events-none">
        {[...Array(30)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 rounded-full animate-ping"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 8}s`,
              animationDuration: `${2 + Math.random() * 4}s`,
              background: `rgba(${Math.random() > 0.5 ? '34, 197, 94' : Math.random() > 0.5 ? '59, 130, 246' : '139, 92, 246'}, ${0.3 + Math.random() * 0.4})`
            }}
          />
        ))}
      </div>

      {/* 🧩 Sophisticated Grid Overlay */}
      <div className="absolute inset-0
        bg-[linear-gradient(rgba(0,0,0,0.03)_1px,transparent_1px),
            linear-gradient(90deg,rgba(0,0,0,0.03)_1px,transparent_1px)]
        dark:bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),
                 linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)]
        bg-[size:60px_60px] animate-pulse" />

      {/* ✨ Dynamic noise texture */}
      <div className="absolute inset-0 opacity-[0.03] bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZGVmcz48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuOSIgbnVtT2N0YXZlcz0iNCIgc3RpdGNoVGlsZXM9InN0aXRjaCIvPjwvZmlsdGVyPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWx0ZXI9InVybCgjbm9pc2UpIiBvcGFjaXR5PSIwLjQiLz48L3N2Zz4=')]" />

      {/* Geometric accent elements */}
      <div className="absolute top-20 left-20 w-32 h-32 border border-green-500/20 rounded-full animate-spin" style={{ animationDuration: '20s' }} />
      <div className="absolute bottom-32 right-32 w-24 h-24 border border-blue-500/20 rounded-full animate-spin" style={{ animationDuration: '15s', animationDirection: 'reverse' }} />
      <div className="absolute top-1/2 left-10 w-16 h-16 border border-purple-500/20 rotate-45 animate-pulse" />

      <div className="max-w-6xl mx-auto relative z-10">

        {/* Header */}
        <div className={cn(
          "text-center mb-12 pt-10 transition-all duration-700 ease-out",
          headerVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
        )}>
          <div className={cn(
            "inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-base font-medium mb-6 backdrop-blur-sm border",
            dark ? "bg-green-500/12 text-green-300 border-green-500/20" : "bg-green-50 text-green-700 border-green-200"
          )}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="22 4 12 14.01 9 11.01"/><path d="M22 4L12 14.01 9 11.01 2 18"/>
            </svg>
            Analysis Complete
          </div>
          <h2 className={cn("text-5xl md:text-6xl font-black tracking-tight mb-4", dark ? "text-white" : "text-gray-900")}>
            Your Decision Report
          </h2>
          <p className={cn("text-lg md:text-2xl", dark ? "text-gray-300" : "text-gray-600")}>
            Based on {answers.length} analyzed factors
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* ── Recommendation ── */}
          <div className="lg:col-span-2 space-y-6">
            <div className={cn(
              "rounded-[32px] p-9 md:p-10 border mb-6 relative overflow-hidden backdrop-blur-md transition-all duration-700 ease-out",
              recommendationVisible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-8 scale-95",
              dark ? "bg-green-500/[0.08] border-green-500/20 shadow-2xl shadow-green-500/10" : "bg-green-50/80 border-green-200 shadow-xl shadow-green-100/50"
            )}>
              <div className="absolute top-0 right-0 w-48 h-48 rounded-full opacity-20 blur-3xl animate-pulse" style={{ background: "#22C55E" }} />
              <div className="relative z-10">
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <div className={cn("text-base font-bold uppercase tracking-[0.2em] mb-3", dark ? "text-green-300" : "text-green-600")}>
                      Top Recommendation
                    </div>
                    <h3 className={cn("text-4xl md:text-5xl font-black leading-tight", dark ? "text-white" : "text-gray-900")}>
                      {result.recommendation}
                    </h3>
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-green-500 flex items-center justify-center shadow-xl shadow-green-500/40 animate-bounce" style={{ animationDuration: '2s' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </div>
                </div>
                <ConfidenceMeter dark={dark} value={result.confidence} />
              </div>
            </div>

            {/* Pros/Cons */}
            {card(
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-8 h-8 rounded-xl bg-green-500/20 flex items-center justify-center">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2.5">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    </div>
                    <span className={cn("font-bold text-xl", dark ? "text-white" : "text-gray-900")}>Pros</span>
                  </div>
                  <ul className="space-y-3">
                    {result.pros.map((p, i) => (
                      <li key={i} className={cn("flex items-start gap-3 text-base leading-relaxed", dark ? "text-gray-200" : "text-gray-700")}>
                        <span className="mt-1.5 w-2 h-2 rounded-full bg-green-500 flex-shrink-0 animate-pulse" style={{ animationDelay: `${i * 200}ms` }} />
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-8 h-8 rounded-xl bg-red-500/20 flex items-center justify-center">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="2.5">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </div>
                    <span className={cn("font-bold text-xl", dark ? "text-white" : "text-gray-900")}>Cons</span>
                  </div>
                  <ul className="space-y-3">
                    {result.cons.map((c, i) => (
                      <li key={i} className={cn("flex items-start gap-3 text-base leading-relaxed", dark ? "text-gray-200" : "text-gray-700")}>
                        <span className="mt-1.5 w-2 h-2 rounded-full bg-red-400 flex-shrink-0 animate-pulse" style={{ animationDelay: `${i * 200}ms` }} />
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            , "mb-6", 200)}

            {/* Reasoning */}
            {card(
              <>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/20 flex items-center justify-center">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2">
                      <path d="M12 2a4 4 0 0 1 4 4c0 1.5-.5 2.8-1.4 3.8L16 22H8l1.4-12.2A5.97 5.97 0 0 1 8 6a4 4 0 0 1 4-4z"/>
                    </svg>
                  </div>
                  <span className={cn("font-bold text-xl", dark ? "text-white" : "text-gray-900")}>AI Reasoning</span>
                </div>
                <p className={cn("text-lg leading-relaxed", dark ? "text-gray-200" : "text-gray-700")}>{result.reasoning}</p>
              </>
            , "", 400)}

            {card(
              <>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2">
                      <path d="M12 3l8.5 4.5v9L12 21l-8.5-4.5v-9L12 3z"/>
                      <path d="M12 12l8.5-4.5"/>
                    </svg>
                  </div>
                  <span className={cn("font-bold text-xl", dark ? "text-white" : "text-gray-900")}>Scenario View</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className={cn(
                    "rounded-2xl border p-5",
                    dark ? "bg-green-500/[0.06] border-green-500/20" : "bg-green-50/80 border-green-200"
                  )}>
                    <div className={cn("text-base font-bold uppercase tracking-wider mb-3", dark ? "text-green-300" : "text-green-700")}>
                      Best Case
                    </div>
                    <div className={cn("font-bold text-lg mb-2", dark ? "text-white" : "text-gray-900")}>
                      {result.bestCaseScenario.title}
                    </div>
                    <p className={cn("text-base leading-relaxed", dark ? "text-gray-200" : "text-gray-700")}>
                      {result.bestCaseScenario.summary}
                    </p>
                  </div>
                  <div className={cn(
                    "rounded-2xl border p-5",
                    dark ? "bg-red-500/[0.06] border-red-500/20" : "bg-red-50/80 border-red-200"
                  )}>
                    <div className={cn("text-base font-bold uppercase tracking-wider mb-3", dark ? "text-red-300" : "text-red-700")}>
                      Worst Case
                    </div>
                    <div className={cn("font-bold text-lg mb-2", dark ? "text-white" : "text-gray-900")}>
                      {result.worstCaseScenario.title}
                    </div>
                    <p className={cn("text-base leading-relaxed", dark ? "text-gray-200" : "text-gray-700")}>
                      {result.worstCaseScenario.summary}
                    </p>
                  </div>
                </div>
              </>
            , "", 450)}
          </div>

          {/* ── Right col ── */}
          <div className={cn(
            "space-y-6 transition-all duration-700 ease-out",
            chartsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          )}>
            {/* Bar chart */}
            {card(
              <>
                <div className={cn("font-bold text-lg mb-6", dark ? "text-white" : "text-gray-900")}>Options vs Score</div>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={result.barData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"} />
                    <XAxis dataKey="name" tick={{ fontSize: 14, fill: dark ? "#D1D5DB" : "#475569" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 13, fill: dark ? "#D1D5DB" : "#475569" }} axisLine={false} tickLine={false} domain={[0, 100]} />
                    <Tooltip
                      contentStyle={{
                        background: dark ? "rgba(31, 41, 55, 0.95)" : "rgba(255, 255, 255, 0.95)",
                        border: "1px solid",
                        borderColor: dark ? "rgba(34, 197, 94, 0.3)" : "rgba(34, 197, 94, 0.2)",
                        borderRadius: "12px",
                        fontSize: "14px",
                        boxShadow: dark ? "0 10px 25px rgba(0, 0, 0, 0.5)" : "0 10px 25px rgba(0, 0, 0, 0.1)",
                        backdropFilter: "blur(10px)"
                      }}
                      cursor={{ fill: dark ? "rgba(34, 197, 94, 0.1)" : "rgba(34, 197, 94, 0.05)" }}
                      labelStyle={{ color: dark ? "#F9FAFB" : "#111827", fontWeight: 600 }}
                      itemStyle={{ color: dark ? "#D1D5DB" : "#374151" }}
                    />
                    <Bar dataKey="Score" radius={[8, 8, 0, 0]}>
                      {result.barData.map((entry, index) => (
                        <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </>
            , "", 100)}

            {/* Pie chart */}
            {card(
              <>
                <div className={cn("font-bold text-lg mb-4", dark ? "text-white" : "text-gray-900")}>Risk Distribution</div>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={result.pieData} cx="50%" cy="50%" innerRadius={58} outerRadius={92} paddingAngle={4} dataKey="value">
                      {result.pieData.map((entry, index) => (
                        <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Legend
                      iconType="circle"
                      iconSize={10}
                      formatter={(v) => <span style={{ color: dark ? "#E5E7EB" : "#334155", fontSize: 14, fontWeight: 600 }}>{v}</span>}
                      wrapperStyle={{ paddingTop: '10px' }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: dark ? "rgba(31, 41, 55, 0.95)" : "rgba(255, 255, 255, 0.95)",
                        border: "none",
                        borderRadius: "12px",
                        fontSize: "14px",
                        boxShadow: dark ? "0 10px 25px rgba(0, 0, 0, 0.5)" : "0 10px 25px rgba(0, 0, 0, 0.1)",
                        backdropFilter: "blur(10px)"
                      }}
                      formatter={(v) => [`${v}%`, "Risk"]}
                      labelStyle={{ color: dark ? "#F9FAFB" : "#111827", fontWeight: 600 }}
                      itemStyle={{ color: dark ? "#D1D5DB" : "#374151" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </>
            , "", 300)}
          </div>

          {/* Action Plan */}
          <div className={cn(
            "lg:col-span-3 transition-all duration-700 ease-out",
            actionPlanVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          )}>
            {card(
              <>
                <div className="flex items-center gap-3 mb-8">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                      <polyline points="14 2 14 8 20 8"/>
                      <line x1="16" y1="13" x2="8" y2="13"/>
                      <line x1="16" y1="17" x2="8" y2="17"/>
                      <polyline points="10 9 9 9 8 9"/>
                    </svg>
                  </div>
                  <span className={cn("font-bold text-2xl", dark ? "text-white" : "text-gray-900")}>Action Plan</span>
                  <span className={cn("text-base px-3 py-1 rounded-full ml-2 font-medium", dark ? "bg-purple-500/10 text-purple-300" : "bg-purple-50 text-purple-600")}>
                    {result.actionPlan.length} steps
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {result.actionPlan.map((item, i) => (
                    <div
                      key={item.step}
                      className={cn(
                        "rounded-[24px] p-6 border transition-all duration-300 hover:scale-105 hover:-translate-y-2 backdrop-blur-sm shadow-lg hover:shadow-2xl",
                        dark ? "bg-white/[0.02] border-white/5 hover:bg-white/[0.06] hover:border-purple-500/30 hover:shadow-purple-500/10"
                        : "bg-white/90 border-gray-100 hover:shadow-purple-100/50 hover:border-purple-200/50"
                      )}
                      style={{ transitionDelay: `${i * 100}ms` }}
                    >
                      <div className="w-11 h-11 rounded-xl bg-purple-500/20 flex items-center justify-center text-purple-400 font-black text-lg mb-4 animate-pulse" style={{ animationDelay: `${i * 200}ms` }}>
                        {item.step}
                      </div>
                      <div className={cn("font-bold text-lg mb-2", dark ? "text-white" : "text-gray-900")}>{item.title}</div>
                      <div className={cn("text-base leading-relaxed", dark ? "text-gray-300" : "text-gray-600")}>{item.desc}</div>
                    </div>
                  ))}
                </div>
              </>
            , "", 500)}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── APP SHELL ─────────────────────────────────────────────────────────────────
export default function App() {
  const { dark, toggle } = useTheme();
  const [page, setPage] = useState("landing");
  const [decision, setDecision] = useState("");
  const [answers, setAnswers] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const handleSetPage = (p) => setPage(p);

  return (
    <div className={cn(dark ? "dark" : "", "relative min-h-screen overflow-hidden")} style={{ fontFamily: "'DM Sans', 'Sora', system-ui, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800;900&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { font-size: 17px; }
        body { ${dark ? "background:#07110f; color:#f5f7fb;" : "background:#f8fcfa; color:#0f172a;"} }
        ::selection { background: rgba(52, 211, 153, 0.32); }
        ::-webkit-scrollbar { width: 8px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(52, 211, 153, 0.28); border-radius: 999px; }

        @keyframes gradient-x {
          0%, 100% { background-size: 200% 200%; background-position: left center; }
          50% { background-size: 200% 200%; background-position: right center; }
        }

        .animate-gradient-x {
          animation: gradient-x 3s ease infinite;
          background-size: 200% 200%;
        }

        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }

        .animate-float {
          animation: float 3s ease-in-out infinite;
        }

        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }

        .animate-shimmer {
          animation: shimmer 2s infinite;
        }

        @keyframes typewriter {
          from { width: 0; }
          to { width: 100%; }
        }

        .animate-typewriter {
          overflow: hidden;
          white-space: nowrap;
          animation: typewriter 2s steps(40, end);
        }

        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fadeInUp {
          animation: fadeInUp 0.6s ease-out forwards;
        }

        @keyframes glow {
          0%, 100% { box-shadow: 0 0 20px rgba(34, 197, 94, 0.3); }
          50% { box-shadow: 0 0 40px rgba(34, 197, 94, 0.6); }
        }

        .animate-glow {
          animation: glow 2s ease-in-out infinite;
        }
      `}</style>

      <AppBackdrop dark={dark} />
      <Navbar dark={dark} toggleDark={toggle} page={page} setPage={handleSetPage} />

      {page === "landing" && <LandingPage dark={dark} setPage={handleSetPage} />}
      {page === "input" && <InputPage dark={dark} setPage={handleSetPage} setDecision={(value) => {
        setDecision(value);
        setAnalysis(null);
      }} />}
      {page === "questions" && <DynamicQuestionFlow dark={dark} decision={decision} setPage={handleSetPage} setAnswers={setAnswers} />}
      {page === "loading" && <LoadingPage dark={dark} setPage={handleSetPage} decision={decision} answers={answers} setAnalysis={setAnalysis} />}
      {page === "results" && <ResultDashboard dark={dark} decision={decision} answers={answers} analysis={analysis} />}
    </div>
  );
}

