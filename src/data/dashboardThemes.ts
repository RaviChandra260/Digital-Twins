export type DashboardTheme = 'tactical' | 'cyber' | 'emerald' | 'stealth';

export interface ThemeDefinition {
  id: DashboardTheme;
  name: string;
  subtitle: string;
  tagline: string;
  icon: string;
  accentHex: string;
  accentClass: string;
  accentHoverClass: string;
  accentBg: string;
  accentBorder: string;
  activeTabClass: string;
  modalBgClass: string;
  modalBorderClass: string;
  headerBgClass: string;
  cardBgClass: string;
  cardBorderClass: string;
  cardHoverBorderClass: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  ambientGlow: string;
  barGradient: string;
}

export const DASHBOARD_THEMES: Record<DashboardTheme, ThemeDefinition> = {
  tactical: {
    id: 'tactical',
    name: 'Tactical Amber',
    subtitle: 'Variation 5 Workstation Spec',
    tagline: 'OLED Black • Amber Gold • Syne & Geist Mono',
    icon: '⚡',
    accentHex: '#facc15',
    accentClass: 'text-amber-400',
    accentHoverClass: 'hover:text-amber-300',
    accentBg: 'bg-amber-400/10',
    accentBorder: 'border-amber-400/30',
    activeTabClass: 'bg-amber-400 text-slate-950 font-bold shadow-md shadow-amber-400/20',
    modalBgClass: 'bg-[#0a0a0b]',
    modalBorderClass: 'border-white/10',
    headerBgClass: 'bg-[#0a0a0b]/95 border-b border-white/10',
    cardBgClass: 'bg-[#111112]/90',
    cardBorderClass: 'border-white/10',
    cardHoverBorderClass: 'hover:border-amber-400/50',
    badgeBg: 'bg-amber-400/10',
    badgeText: 'text-amber-400',
    badgeBorder: 'border-amber-400/30',
    ambientGlow: 'rgba(250, 204, 21, 0.12)',
    barGradient: 'from-amber-500 to-yellow-300',
  },
  cyber: {
    id: 'cyber',
    name: 'Cyber Cyan',
    subtitle: 'Futuristic SCADA Telemetry',
    tagline: 'Deep Space Navy • Electric Cyan • High Tech',
    icon: '🌐',
    accentHex: '#06b6d4',
    accentClass: 'text-cyan-400',
    accentHoverClass: 'hover:text-cyan-300',
    accentBg: 'bg-cyan-500/10',
    accentBorder: 'border-cyan-500/30',
    activeTabClass: 'bg-cyan-400 text-slate-950 font-bold shadow-md shadow-cyan-400/20',
    modalBgClass: 'bg-[#040914]',
    modalBorderClass: 'border-cyan-500/30',
    headerBgClass: 'bg-[#040914]/95 border-b border-cyan-500/20',
    cardBgClass: 'bg-[#071324]/90',
    cardBorderClass: 'border-cyan-900/40',
    cardHoverBorderClass: 'hover:border-cyan-400/50',
    badgeBg: 'bg-cyan-500/10',
    badgeText: 'text-cyan-400',
    badgeBorder: 'border-cyan-500/30',
    ambientGlow: 'rgba(6, 182, 212, 0.15)',
    barGradient: 'from-cyan-500 to-blue-400',
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Eco',
    subtitle: 'Sustainable Campus Microgrid',
    tagline: 'Deep Forest • Bio Emerald • Green Energy',
    icon: '🌿',
    accentHex: '#10b981',
    accentClass: 'text-emerald-400',
    accentHoverClass: 'hover:text-emerald-300',
    accentBg: 'bg-emerald-500/10',
    accentBorder: 'border-emerald-500/30',
    activeTabClass: 'bg-emerald-400 text-slate-950 font-bold shadow-md shadow-emerald-400/20',
    modalBgClass: 'bg-[#030d08]',
    modalBorderClass: 'border-emerald-500/30',
    headerBgClass: 'bg-[#030d08]/95 border-b border-emerald-500/20',
    cardBgClass: 'bg-[#06180f]/90',
    cardBorderClass: 'border-emerald-900/40',
    cardHoverBorderClass: 'hover:border-emerald-400/50',
    badgeBg: 'bg-emerald-500/10',
    badgeText: 'text-emerald-400',
    badgeBorder: 'border-emerald-500/30',
    ambientGlow: 'rgba(16, 185, 129, 0.15)',
    barGradient: 'from-emerald-500 to-teal-300',
  },
  stealth: {
    id: 'stealth',
    name: 'Stealth Titanium',
    subtitle: 'Aerospace Monolith & Carbon',
    tagline: 'Matte Titanium • Crimson & White • High Contrast',
    icon: '🛡️',
    accentHex: '#f43f5e',
    accentClass: 'text-rose-400',
    accentHoverClass: 'hover:text-rose-300',
    accentBg: 'bg-rose-500/10',
    accentBorder: 'border-rose-500/30',
    activeTabClass: 'bg-white text-slate-950 font-bold shadow-md shadow-white/20',
    modalBgClass: 'bg-[#0c0c0e]',
    modalBorderClass: 'border-white/15',
    headerBgClass: 'bg-[#0c0c0e]/95 border-b border-white/10',
    cardBgClass: 'bg-[#141416]/90',
    cardBorderClass: 'border-white/10',
    cardHoverBorderClass: 'hover:border-rose-500/50',
    badgeBg: 'bg-rose-500/10',
    badgeText: 'text-rose-400',
    badgeBorder: 'border-rose-500/30',
    ambientGlow: 'rgba(244, 63, 94, 0.15)',
    barGradient: 'from-rose-500 to-red-400',
  },
};
