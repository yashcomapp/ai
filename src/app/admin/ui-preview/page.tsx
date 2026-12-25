'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Home,
  BookOpen,
  ClipboardCheck,
  User,
  Bell,
  Search,
  ArrowUpRight,
  X,
  Video,
  BarChart3,
  CreditCard,
  Calendar,
  Users,
  Shield,
  FileText,
  List,
  AlertCircle,
  ArrowLeft,
  Eye,
  Smartphone,
  Monitor,
  Check,
} from 'lucide-react';

import { ExtraMobileScreen, ExtraAdminScreen } from './extraScreens';

type RoleFilter = 'all' | 'student' | 'parent' | 'admin';

type ScreenKey =
  | 'student-home'
  | 'student-learn'
  | 'student-practice'
  | 'student-exams'
  | 'student-attendance'
  | 'student-notifications'
  | 'student-chat'
  | 'student-fees'
  | 'student-profile'
  | 'student-take-exam'
  | 'student-take-subjective'
  | 'parent-home'
  | 'parent-progress'
  | 'parent-attendance'
  | 'parent-fees'
  | 'parent-review'
  | 'parent-chat'
  | 'admin-dashboard'
  | 'admin-live'
  | 'admin-students'
  | 'admin-exams'
  | 'admin-qb'
  | 'admin-attendance'
  | 'admin-fees'
  | 'admin-reports'
  | 'admin-chat'
  | 'admin-settings';

type ToneKey = 'matte' | 'warm-night' | 'crisp-slate';

interface Palette {
  label: string;
  desc: string;
  bg: string;
  bgSoft: string;
  surface: string;
  surface2: string;
  surface3: string;
  border: string;
  borderSoft: string;
  text: string;
  textBright: string;
  text2: string;
  textMuted: string;
  heroBg: string;
  heroBg2: string;
  heroBorder: string;
  sageBg: string;
  sageAccent: string;
  sageTrack: string;
  plumBg: string;
  plumAccent: string;
  plumTrack: string;
  terraBg: string;
  terraAccent: string;
  terraTrack: string;
  infoAccent: string;
  ctaBg: string;
  ctaText: string;
  navBg: string;
  navActiveBg: string;
  navActiveText: string;
}

const PALETTES: Record<ToneKey, Palette> = {
  matte: {
    label: 'Matte Obsidian (Recommended)',
    desc: 'Zero glare, calibrated to match theme.css',
    bg: '#111318',
    bgSoft: '#151820',
    surface: '#181b23',
    surface2: '#1f232d',
    surface3: '#272c38',
    border: 'rgba(255,255,255,0.07)',
    borderSoft: 'rgba(255,255,255,0.05)',
    text: '#c4cbd6',
    textBright: '#cfd5df',
    text2: '#9ba5b5',
    textMuted: '#7c8798',
    heroBg: '#1d2e47',
    heroBg2: '#263c5a',
    heroBorder: 'rgba(125,165,196,0.16)',
    sageBg: '#1c2822',
    sageAccent: '#5fa07b',
    sageTrack: '#2b3d34',
    plumBg: '#231f2e',
    plumAccent: '#9a86ba',
    plumTrack: '#342f44',
    terraBg: '#2b211e',
    terraAccent: '#c47e6e',
    terraTrack: '#40302b',
    infoAccent: '#5d8aa8',
    ctaBg: '#c6cedb',
    ctaText: '#14171e',
    navBg: '#1b1f28',
    navActiveBg: '#2c3444',
    navActiveText: '#d0d7e2',
  },
  'warm-night': {
    label: 'Warm Night',
    desc: 'Lower blue light for 9–11 PM study sessions',
    bg: '#141210',
    bgSoft: '#191714',
    surface: '#1d1a17',
    surface2: '#24201c',
    surface3: '#2d2823',
    border: 'rgba(255,244,230,0.07)',
    borderSoft: 'rgba(255,244,230,0.05)',
    text: '#c9c1b6',
    textBright: '#d4ccc1',
    text2: '#a3998d',
    textMuted: '#82796e',
    heroBg: '#262934',
    heroBg2: '#31333f',
    heroBorder: 'rgba(210,190,165,0.14)',
    sageBg: '#1e251f',
    sageAccent: '#6b9d78',
    sageTrack: '#2e382f',
    plumBg: '#252028',
    plumAccent: '#a28db0',
    plumTrack: '#38303d',
    terraBg: '#2c211a',
    terraAccent: '#c78a65',
    terraTrack: '#423127',
    infoAccent: '#7896a8',
    ctaBg: '#cfc5b8',
    ctaText: '#191612',
    navBg: '#1c1916',
    navActiveBg: '#302b25',
    navActiveText: '#d5cdc2',
  },
  'crisp-slate': {
    label: 'Crisp Slate',
    desc: 'Slightly stronger contrast for bright rooms',
    bg: '#0f1218',
    bgSoft: '#141923',
    surface: '#171c26',
    surface2: '#1f2634',
    surface3: '#283040',
    border: 'rgba(255,255,255,0.09)',
    borderSoft: 'rgba(255,255,255,0.06)',
    text: '#cfd6e2',
    textBright: '#dde3ee',
    text2: '#a5b0c2',
    textMuted: '#8592a6',
    heroBg: '#1d3454',
    heroBg2: '#27456e',
    heroBorder: 'rgba(130,175,220,0.22)',
    sageBg: '#1b2c25',
    sageAccent: '#64ad84',
    sageTrack: '#2a4237',
    plumBg: '#242034',
    plumAccent: '#a48fc7',
    plumTrack: '#36304d',
    terraBg: '#2e211e',
    terraAccent: '#ce8472',
    terraTrack: '#45312c',
    infoAccent: '#6699bf',
    ctaBg: '#d4dce8',
    ctaText: '#10141c',
    navBg: '#191f2a',
    navActiveBg: '#2e3a4e',
    navActiveText: '#dde4ef',
  },
};

const SCREENS: { key: ScreenKey; label: string; kind: 'mobile' | 'desktop'; role: Exclude<RoleFilter, 'all'> }[] = [
  // All 11 Student routes
  { key: 'student-home', label: 'Home', kind: 'mobile', role: 'student' },
  { key: 'student-learn', label: 'Learn', kind: 'mobile', role: 'student' },
  { key: 'student-practice', label: 'Practice', kind: 'mobile', role: 'student' },
  { key: 'student-exams', label: 'Exams & Results', kind: 'mobile', role: 'student' },
  { key: 'student-attendance', label: 'Attendance', kind: 'mobile', role: 'student' },
  { key: 'student-notifications', label: 'Notices', kind: 'mobile', role: 'student' },
  { key: 'student-chat', label: 'Live Chat', kind: 'mobile', role: 'student' },
  { key: 'student-fees', label: 'Fees', kind: 'mobile', role: 'student' },
  { key: 'student-profile', label: 'Profile', kind: 'mobile', role: 'student' },
  { key: 'student-take-exam', label: 'Objective Exam', kind: 'mobile', role: 'student' },
  { key: 'student-take-subjective', label: 'Subjective Exam', kind: 'mobile', role: 'student' },
  // All 6 Parent routes
  { key: 'parent-home', label: 'Home', kind: 'mobile', role: 'parent' },
  { key: 'parent-progress', label: 'Progress', kind: 'mobile', role: 'parent' },
  { key: 'parent-attendance', label: 'Attendance', kind: 'mobile', role: 'parent' },
  { key: 'parent-fees', label: 'Fees', kind: 'mobile', role: 'parent' },
  { key: 'parent-review', label: 'Check-in / Review', kind: 'mobile', role: 'parent' },
  { key: 'parent-chat', label: 'Live Chat', kind: 'mobile', role: 'parent' },
  // All 10 Admin layout categories (covering all 29 Admin routes)
  { key: 'admin-dashboard', label: 'Today', kind: 'desktop', role: 'admin' },
  { key: 'admin-live', label: 'Live Monitor', kind: 'desktop', role: 'admin' },
  { key: 'admin-students', label: 'Students & Batches', kind: 'desktop', role: 'admin' },
  { key: 'admin-exams', label: 'Exams & Generator', kind: 'desktop', role: 'admin' },
  { key: 'admin-qb', label: 'QB & Syllabus', kind: 'desktop', role: 'admin' },
  { key: 'admin-attendance', label: 'Attendance', kind: 'desktop', role: 'admin' },
  { key: 'admin-fees', label: 'Fees Manager', kind: 'desktop', role: 'admin' },
  { key: 'admin-reports', label: 'Reports & LQ', kind: 'desktop', role: 'admin' },
  { key: 'admin-chat', label: 'Chat & Notices', kind: 'desktop', role: 'admin' },
  { key: 'admin-settings', label: 'Settings & Audit', kind: 'desktop', role: 'admin' },
];

function Ring({
  size,
  stroke,
  pct,
  fg,
  track,
  label,
  textColor,
}: {
  size: number;
  stroke: number;
  pct: number;
  fg: string;
  track: string;
  label?: string;
  textColor?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct / 100);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={fg}
        strokeWidth={stroke}
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      {label && (
        <text
          x="50%"
          y="50%"
          dominantBaseline="central"
          textAnchor="middle"
          fill={textColor || '#cfd5df'}
          fontSize={size > 90 ? 24 : 14}
          fontWeight={600}
        >
          {label}
        </text>
      )}
    </svg>
  );
}

export default function AdminUiPreviewPage() {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('student');
  const [screen, setScreen] = useState<ScreenKey>('student-home');
  const [tone, setTone] = useState<ToneKey>('matte');
  const [selectedSubject, setSelectedSubject] = useState('Science 1');
  const [selectedOption, setSelectedOption] = useState<'A' | 'B' | 'C' | 'D'>('B');
  const [examTab, setExamTab] = useState<'upcoming' | 'results'>('upcoming');
  const [notifOn, setNotifOn] = useState(true);
  const [darkOn, setDarkOn] = useState(true);

  const visibleScreens = roleFilter === 'all' ? SCREENS : SCREENS.filter((s) => s.role === roleFilter);
  const p = PALETTES[tone];
  const currentMeta = SCREENS.find((s) => s.key === screen)!;

  const handleRoleChange = (nextRole: RoleFilter) => {
    setRoleFilter(nextRole);
    if (nextRole !== 'all') {
      const first = SCREENS.find((s) => s.role === nextRole);
      if (first) setScreen(first.key);
    }
  };

  const phoneShellStyle: React.CSSProperties = {
    width: '390px',
    maxWidth: '100%',
    minHeight: '812px',
    background: p.bg,
    color: p.text,
    borderRadius: '38px',
    border: '1px solid rgba(255,255,255,0.10)',
    boxShadow: '0 24px 70px rgba(0,0,0,0.48)',
    padding: '20px 16px 96px',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    overflow: 'hidden',
    margin: '0 auto',
  };

  const cardStyle: React.CSSProperties = {
    background: p.surface,
    border: `1px solid ${p.border}`,
    borderRadius: '24px',
    padding: '16px',
  };

  const iconCircle: React.CSSProperties = {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    background: p.surface2,
    border: `1px solid ${p.border}`,
    display: 'grid',
    placeItems: 'center',
    color: p.text,
    flexShrink: 0,
  };

  const renderBottomNav = (
    active: 'home' | 'learn' | 'exams' | 'profile' | 'review' | 'progress' | 'fees',
    isParent = false
  ) => {
    const items = isParent
      ? [
          { id: 'home', label: 'Home', Icon: Home, target: 'parent-home' as ScreenKey },
          { id: 'review', label: 'Review', Icon: Video, target: 'parent-review' as ScreenKey },
          { id: 'progress', label: 'Progress', Icon: BarChart3, target: 'parent-progress' as ScreenKey },
          { id: 'fees', label: 'Fees', Icon: CreditCard, target: 'parent-fees' as ScreenKey },
        ]
      : [
          { id: 'home', label: 'Home', Icon: Home, target: 'student-home' as ScreenKey },
          { id: 'learn', label: 'Learn', Icon: BookOpen, target: 'student-learn' as ScreenKey },
          { id: 'exams', label: 'Exams', Icon: ClipboardCheck, target: 'student-exams' as ScreenKey },
          { id: 'profile', label: 'Profile', Icon: User, target: 'student-profile' as ScreenKey },
        ];

    return (
      <div
        style={{
          position: 'absolute',
          left: '14px',
          right: '14px',
          bottom: '14px',
          height: '62px',
          borderRadius: '31px',
          background: p.navBg,
          border: `1px solid ${p.border}`,
          padding: '6px',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
        }}
      >
        {items.map(({ id, label, Icon, target }) => {
          const isOn = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setScreen(target)}
              style={{
                flex: isOn ? 1.55 : 1,
                height: '100%',
                borderRadius: '26px',
                border: isOn ? '1px solid rgba(255,255,255,0.08)' : 'none',
                background: isOn ? p.navActiveBg : 'transparent',
                color: isOn ? p.navActiveText : p.textMuted,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '7px',
                fontSize: '13.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Icon size={18} />
              {isOn && <span>{label}</span>}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ padding: '16px 20px 60px', maxWidth: '1480px', margin: '0 auto', width: '100%' }}>
      {/* Top Preview Control Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '14px 18px',
          borderRadius: '18px',
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          marginBottom: '18px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <Link
            href="/admin"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '999px',
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              color: 'var(--text)',
              fontSize: '12.5px',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <ArrowLeft size={14} /> Back to Admin
          </Link>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 600, color: 'var(--text)' }}>
              <Eye size={16} /> Modern Anti-Glare UI Preview
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '999px',
                  background: 'rgba(95,160,123,0.14)',
                  color: '#7ab996',
                  border: '1px solid rgba(95,160,123,0.28)',
                }}
              >
                Isolated • Zero Live Changes
              </span>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Review sample data safely here before rolling out Phase 1–3. Uses zero Firestore reads.
            </div>
          </div>
        </div>

        {/* Tone Switcher */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          {(Object.keys(PALETTES) as ToneKey[]).map((key) => {
            const active = tone === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTone(key)}
                title={PALETTES[key].desc}
                style={{
                  padding: '7px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: active ? '1px solid rgba(255,255,255,0.16)' : '1px solid var(--border)',
                  background: active ? PALETTES[key].navActiveBg : 'var(--surface-2)',
                  color: active ? PALETTES[key].textBright : 'var(--text-muted)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span
                  style={{
                    width: '9px',
                    height: '9px',
                    borderRadius: '50%',
                    background: PALETTES[key].heroBg2,
                    border: '1px solid rgba(255,255,255,0.2)',
                  }}
                />
                {PALETTES[key].label.split(' (')[0]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Role Tabs + Screen Selector Pills */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          marginBottom: '12px',
        }}
      >
        <div style={{ display: 'inline-flex', gap: '4px', padding: '4px', borderRadius: '999px', background: 'var(--surface)', border: '1px solid var(--border)' }}>
          {([
            ['student', 'Student (11)'],
            ['parent', 'Parent (6)'],
            ['admin', 'Admin (10)'],
            ['all', 'All (27)'],
          ] as [RoleFilter, string][]).map(([r, lbl]) => {
            const active = roleFilter === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleChange(r)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '999px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: 'none',
                  background: active ? p.navActiveBg : 'transparent',
                  color: active ? p.textBright : 'var(--text-muted)',
                }}
              >
                {lbl}
              </button>
            );
          })}
        </div>

        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          Active tone: <strong style={{ color: 'var(--text)' }}>{p.label}</strong> — tap inside the phone nav to click through screens!
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '18px',
        }}
      >
        {visibleScreens.map((s) => {
          const active = screen === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => setScreen(s.key)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '8px 14px',
                borderRadius: '999px',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                border: active ? '1px solid rgba(255,255,255,0.16)' : '1px solid var(--border)',
                background: active ? p.navActiveBg : 'var(--surface)',
                color: active ? p.textBright : 'var(--text-muted)',
              }}
            >
              {s.kind === 'mobile' ? <Smartphone size={13} /> : <Monitor size={13} />}
              {roleFilter === 'all' ? `${s.role[0].toUpperCase() + s.role.slice(1)} · ${s.label}` : s.label}
            </button>
          );
        })}
      </div>

      {/* Palette Swatch Strip */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '22px',
          padding: '10px 14px',
          borderRadius: '14px',
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          fontSize: '11.5px',
          color: 'var(--text-muted)',
        }}
      >
        {[
          ['Canvas', p.bg],
          ['Surface', p.surface],
          ['Hero', p.heroBg2],
          ['Mastered', p.sageBg],
          ['Average', p.plumBg],
          ['Alert', p.terraBg],
          ['CTA Pill', p.ctaBg],
          ['Text', p.textBright],
        ].map(([name, hex]) => (
          <div key={name} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', paddingRight: '10px' }}>
            <span
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '4px',
                background: hex,
                border: '1px solid rgba(255,255,255,0.18)',
              }}
            />
            <span>{name}:</span>
            <code style={{ color: 'var(--text)', fontSize: '11px' }}>{hex}</code>
          </div>
        ))}
      </div>

      {/* Preview Stage */}
      <div style={{ width: '100%', overflowX: 'auto', paddingBottom: '12px' }}>
        {screen === 'student-home' && (
          <div style={phoneShellStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '50%',
                    background: 'linear-gradient(145deg,#5e2c3a,#41202c)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#d8c8cc',
                  }}
                >
                  YC
                </div>
                <div>
                  <div style={{ fontSize: '20px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.02em' }}>Hi, Aarav</div>
                  <div style={{ fontSize: '12.5px', color: p.textMuted }}>Class 10, Maharashtra Board</div>
                </div>
              </div>
              <div style={iconCircle}><Bell size={18} /></div>
            </div>

            <div
              style={{
                position: 'relative',
                overflow: 'hidden',
                borderRadius: '28px',
                padding: '22px',
                minHeight: '250px',
                background: `linear-gradient(145deg, ${p.heroBg}, ${p.heroBg2})`,
                border: `1px solid ${p.heroBorder}`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <svg width="240" height="250" viewBox="0 0 240 250" style={{ position: 'absolute', right: '-16px', top: 0, opacity: 0.85, pointerEvents: 'none' }}>
                <circle cx="195" cy="80" r="130" fill="rgba(125,165,196,0.08)" />
                <rect x="102" y="34" width="82" height="168" rx="20" transform="rotate(20 143 118)" fill="none" stroke="rgba(196,208,224,0.28)" strokeWidth="1.6" />
                <line x1="230" y1="22" x2="90" y2="245" stroke={p.sageAccent} strokeWidth="3.2" strokeLinecap="round" />
                <circle cx="176" cy="108" r="5" fill={p.textBright} />
                <circle cx="136" cy="172" r="5" fill={p.textBright} />
              </svg>
              <div style={{ position: 'relative' }}>
                <div style={{ fontSize: '13.5px', color: '#9bb0c9', fontWeight: 500 }}>Today&apos;s practice</div>
                <div style={{ fontSize: '34px', fontWeight: 600, color: '#d6dde8', lineHeight: 1.06, letterSpacing: '-0.03em', marginTop: '8px' }}>
                  Refractive<br />index
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                  <span style={{ padding: '6px 12px', borderRadius: '999px', background: 'rgba(15,24,38,0.45)', border: '1px solid rgba(255,255,255,0.08)', fontSize: '12.5px', color: '#b8c7d9' }}>6 questions</span>
                  <span style={{ padding: '6px 12px', borderRadius: '999px', background: 'rgba(15,24,38,0.45)', border: '1px solid rgba(255,255,255,0.08)', fontSize: '12.5px', color: '#b8c7d9' }}>12 min</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScreen('student-practice')}
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '12px',
                  background: p.ctaBg,
                  color: p.ctaText,
                  border: 'none',
                  borderRadius: '999px',
                  padding: '6px 6px 6px 20px',
                  width: 'fit-content',
                  fontSize: '15px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Start practice
                <span style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#181d27', color: '#c8d0dc', display: 'grid', placeItems: 'center' }}>
                  <ArrowUpRight size={17} />
                </span>
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: '10px' }}>
              <div style={{ background: p.sageBg, border: '1px solid rgba(95,160,123,0.18)', borderRadius: '24px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', minHeight: '180px' }}>
                <Ring size={106} stroke={12} pct={64} fg={p.sageAccent} track={p.sageTrack} label="64%" textColor={p.textBright} />
                <div style={{ fontSize: '14px', fontWeight: 600, color: '#b6c7bc' }}>Topics mastered</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ flex: 1, background: p.plumBg, border: '1px solid rgba(154,134,186,0.16)', borderRadius: '24px', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: '30px', fontWeight: 600, color: '#d2cde0', letterSpacing: '-0.03em' }}>78%</div>
                  <div style={{ fontSize: '13px', color: '#9f96b3', marginTop: '2px' }}>Average marks</div>
                </div>
                <div style={{ flex: 1, ...cardStyle, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: '30px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>82%</div>
                  <div style={{ fontSize: '13px', color: p.textMuted, marginTop: '2px' }}>Effort</div>
                </div>
              </div>
            </div>

            <div style={{ ...cardStyle, display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 16px' }}>
              <div style={{ textAlign: 'center', minWidth: '36px' }}>
                <div style={{ fontSize: '22px', fontWeight: 600, color: p.textBright, lineHeight: 1 }}>28</div>
                <div style={{ fontSize: '11.5px', color: p.textMuted, marginTop: '3px' }}>Dec</div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>Science 1 weekly test</div>
                <div style={{ fontSize: '12.5px', color: p.textMuted, marginTop: '2px' }}>Monday, 5:00 PM</div>
              </div>
              <div style={{ ...iconCircle, width: '36px', height: '36px' }}><ArrowUpRight size={16} /></div>
            </div>

            <div style={{ background: p.terraBg, border: '1px solid rgba(196,126,110,0.16)', borderRadius: '24px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Ring size={44} stroke={6} pct={42} fg={p.terraAccent} track={p.terraTrack} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '15px', fontWeight: 600, color: '#d6c6c1' }}>Quadratic equations</div>
                <div style={{ fontSize: '12.5px', color: '#a8918a', marginTop: '2px' }}>42%, needs two more sets</div>
              </div>
              <div style={{ ...iconCircle, width: '36px', height: '36px', background: 'rgba(196,126,110,0.12)', borderColor: 'rgba(196,126,110,0.16)' }}><ArrowUpRight size={16} /></div>
            </div>

            {renderBottomNav('home')}
          </div>
        )}

        {screen === 'student-learn' && (
          <div style={phoneShellStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: '32px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Learn</div>
              <div style={iconCircle}><Search size={18} /></div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {['Science 1', 'Science 2', 'Maths 1'].map((subj) => {
                const on = selectedSubject === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSelectedSubject(subj)}
                    style={{
                      padding: '9px 16px',
                      borderRadius: '999px',
                      fontSize: '13.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: on ? '1px solid rgba(255,255,255,0.12)' : `1px solid ${p.border}`,
                      background: on ? p.navActiveBg : p.surface2,
                      color: on ? p.textBright : p.text2,
                    }}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>

            <div style={{ ...cardStyle, padding: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ fontSize: '23px', fontWeight: 600, color: p.textBright, lineHeight: 1.15 }}>Refraction<br />of Light</div>
                <span style={{ fontSize: '13px', color: p.textMuted }}>3 of 7</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '5px', margin: '16px 0' }}>
                {[p.infoAccent, p.infoAccent, p.infoAccent, '#3a4a5e', '#3a4a5e', p.surface3, p.surface3].map((c, i) => (
                  <div key={i} style={{ height: '7px', borderRadius: '99px', background: c }} />
                ))}
              </div>
              {[
                ['#5fa07b', 'Laws of refraction', '94%', false],
                ['#c29b57', 'Refraction through a slab', '64%', false],
                [p.infoAccent, 'Refractive index', 'Today', true],
              ].map(([dot, title, val, highlight], idx) => (
                <div
                  key={String(title)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px 0',
                    borderBottom: idx < 2 ? `1px solid ${p.borderSoft}` : 'none',
                  }}
                >
                  <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: String(dot) }} />
                  <span style={{ flex: 1, fontSize: '14.5px', color: p.text }}>{title}</span>
                  <span style={{ fontSize: '14px', fontWeight: 600, color: highlight ? '#7da5c4' : p.textBright }}>{val}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[
                { bg: p.plumBg, fg: p.plumAccent, tr: p.plumTrack, pct: 33, lbl: '2/6', name: 'Effects of Electric Current' },
                { bg: p.sageBg, fg: p.sageAccent, tr: p.sageTrack, pct: 100, lbl: '6/6', name: 'Gravitation' },
                { bg: p.terraBg, fg: p.terraAccent, tr: p.terraTrack, pct: 20, lbl: '1/5', name: 'Heat' },
                { bg: p.surface, fg: '#5f697a', tr: p.surface3, pct: 0, lbl: '0/4', name: 'Space Missions' },
              ].map((ch) => (
                <div key={ch.name} style={{ background: ch.bg, border: `1px solid ${p.border}`, borderRadius: '24px', padding: '16px', minHeight: '158px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <Ring size={60} stroke={7} pct={ch.pct} fg={ch.fg} track={ch.tr} label={ch.lbl} textColor={p.textBright} />
                  <div style={{ fontSize: '15px', fontWeight: 600, color: p.textBright, lineHeight: 1.25 }}>{ch.name}</div>
                </div>
              ))}
            </div>

            {renderBottomNav('learn')}
          </div>
        )}

        {screen === 'student-practice' && (
          <div style={{ ...phoneShellStyle, paddingBottom: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button type="button" onClick={() => setScreen('student-home')} style={{ ...iconCircle, width: '38px', height: '38px', cursor: 'pointer' }}>
                <X size={17} />
              </button>
              <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: '5px' }}>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} style={{ height: '6px', borderRadius: '99px', background: i < 5 ? p.infoAccent : p.surface3 }} />
                ))}
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 11px', borderRadius: '999px', background: p.sageBg, border: '1px solid rgba(95,160,123,0.22)', color: '#a9c4b4', fontSize: '11.5px', fontWeight: 600 }}>
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: p.sageAccent }} /> Camera on
              </span>
            </div>

            <div style={{ marginTop: '6px' }}>
              <div style={{ fontSize: '13px', color: p.textMuted }}>Question 6 of 6</div>
              <div style={{ fontSize: '26px', fontWeight: 600, color: p.textBright, lineHeight: 1.15, letterSpacing: '-0.025em', marginTop: '6px' }}>
                How fast does light travel through glass?
              </div>
              <div style={{ fontSize: '14px', color: p.text2, marginTop: '8px' }}>It enters from air. Glass has an index of 1.5.</div>
            </div>

            <div style={{ borderRadius: '24px', overflow: 'hidden', border: `1px solid ${p.border}`, background: '#1a2230', marginTop: '4px' }}>
              <svg width="100%" height="220" viewBox="0 0 358 220" style={{ display: 'block' }}>
                <rect x="0" y="0" width="358" height="96" fill="#1c2635" />
                <rect x="0" y="96" width="358" height="124" fill="#172438" />
                <line x1="0" y1="96" x2="358" y2="96" stroke="rgba(196,208,224,0.16)" strokeWidth="1.5" />
                <line x1="179" y1="18" x2="179" y2="205" stroke="rgba(155,165,181,0.35)" strokeWidth="1.6" strokeDasharray="5 6" />
                <line x1="90" y1="18" x2="179" y2="96" stroke="#c4cbd6" strokeWidth="3.6" strokeLinecap="round" />
                <line x1="179" y1="96" x2="226" y2="202" stroke={p.sageAccent} strokeWidth="3.6" strokeLinecap="round" />
                <circle cx="179" cy="96" r="6.5" fill="#d0d7e2" />
                <text x="18" y="80" fill="#9ba5b5" fontSize="13.5" fontWeight="500">Air</text>
                <text x="18" y="122" fill="#8ca8c4" fontSize="13.5" fontWeight="500">Glass, 1.5</text>
              </svg>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '4px' }}>
              {([
                ['A', '3 × 10⁸'],
                ['B', '2 × 10⁸'],
                ['C', '1.5 × 10⁸'],
                ['D', '4.5 × 10⁸'],
              ] as const).map(([key, val]) => {
                const active = selectedOption === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedOption(key)}
                    style={{
                      background: active ? '#213552' : p.surface,
                      border: active ? '1.5px solid #5a82ad' : `1px solid ${p.border}`,
                      borderRadius: '22px',
                      padding: '16px',
                      minHeight: '106px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: active ? '#9fc0de' : p.textMuted, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      {key} {active && <Check size={13} />}
                    </span>
                    <span style={{ fontSize: '18.5px', fontWeight: 600, color: active ? '#d6e2ee' : p.textBright }}>
                      {val} <small style={{ fontSize: '13px', fontWeight: 500, color: active ? '#a9c4dc' : p.text2 }}>m/s</small>
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ marginTop: 'auto', background: p.ctaBg, color: p.ctaText, height: '54px', borderRadius: '999px', display: 'grid', placeItems: 'center', fontSize: '15.5px', fontWeight: 600 }}>
              Check answer (Selected: {selectedOption})
            </div>
          </div>
        )}

        {screen === 'student-exams' && (
          <div style={phoneShellStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: '32px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Exams</div>
              <div style={iconCircle}><Calendar size={18} /></div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {(['upcoming', 'results'] as const).map((t) => {
                const on = examTab === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setExamTab(t)}
                    style={{
                      padding: '11px',
                      borderRadius: '999px',
                      fontSize: '14px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: on ? '1px solid rgba(255,255,255,0.1)' : `1px solid ${p.border}`,
                      background: on ? p.navActiveBg : p.surface,
                      color: on ? p.textBright : p.textMuted,
                      textTransform: 'capitalize',
                    }}
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            {examTab === 'upcoming' ? (
              <>
                <div style={{ position: 'relative', overflow: 'hidden', borderRadius: '28px', padding: '22px', background: `linear-gradient(155deg,${p.surface},#1e2533)`, border: `1px solid ${p.border}`, display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <svg width="180" height="180" viewBox="0 0 180 180" style={{ position: 'absolute', right: '-34px', top: '-26px', pointerEvents: 'none' }}>
                    <circle cx="90" cy="90" r="72" fill="none" stroke="#252c3a" strokeWidth="22" />
                    <circle cx="90" cy="90" r="72" fill="none" stroke="#4f759c" strokeWidth="16" strokeDasharray="290 460" strokeLinecap="round" transform="rotate(-110 90 90)" />
                  </svg>
                  <div style={{ position: 'relative' }}>
                    <div style={{ fontSize: '48px', fontWeight: 600, color: '#d2d8e2', letterSpacing: '-0.035em', lineHeight: 1 }}>3 days</div>
                    <div style={{ fontSize: '14.5px', color: p.text2, marginTop: '6px' }}>until your next exam</div>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <div style={{ fontSize: '20px', fontWeight: 600, color: p.textBright }}>Science 1 weekly test</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginTop: '12px' }}>
                      <div><div style={{ fontSize: '18px', fontWeight: 600, color: p.textBright }}>5:00 PM</div><div style={{ fontSize: '12px', color: p.textMuted }}>Monday</div></div>
                      <div><div style={{ fontSize: '18px', fontWeight: 600, color: p.textBright }}>45 min</div><div style={{ fontSize: '12px', color: p.textMuted }}>Duration</div></div>
                      <div><div style={{ fontSize: '18px', fontWeight: 600, color: p.textBright }}>40</div><div style={{ fontSize: '12px', color: p.textMuted }}>Marks</div></div>
                    </div>
                  </div>
                  <div style={{ position: 'relative', background: p.sageBg, border: '1px solid rgba(95,160,123,0.28)', color: '#c4dacb', borderRadius: '999px', padding: '14px', textAlign: 'center', fontSize: '14.5px', fontWeight: 600 }}>
                    Test camera and mic
                  </div>
                </div>

                <div style={{ ...cardStyle, padding: '6px 16px' }}>
                  {[
                    ['31', 'Dec', 'Maths 1 unit test', '4:30 PM, 60 minutes'],
                    ['2', 'Jan', 'Science 2 written test', '11:00 AM, upload your answers'],
                    ['5', 'Jan', 'Science 1 mock test', 'Any time that day'],
                  ].map(([day, mon, name, sub], idx) => (
                    <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 0', borderBottom: idx < 2 ? `1px solid ${p.borderSoft}` : 'none' }}>
                      <div style={{ minWidth: '34px', textAlign: 'center' }}>
                        <div style={{ fontSize: '20px', fontWeight: 600, color: p.textBright, lineHeight: 1 }}>{day}</div>
                        <div style={{ fontSize: '11.5px', color: p.textMuted, marginTop: '3px' }}>{mon}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>{name}</div>
                        <div style={{ fontSize: '12.5px', color: p.textMuted, marginTop: '2px' }}>{sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div style={{ ...cardStyle, padding: '6px 16px' }}>
                {[
                  ['Science 1 — Gravitation', '34 / 40', '85%', p.sageAccent],
                  ['Maths 1 — Linear Eqns', '31 / 40', '78%', p.infoAccent],
                  ['Maths 1 — Quadratics', '17 / 40', '42%', p.terraAccent],
                ].map(([name, marks, pct, col], idx) => (
                  <div key={name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '15px 0', borderBottom: idx < 2 ? `1px solid ${p.borderSoft}` : 'none' }}>
                    <div>
                      <div style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>{name}</div>
                      <div style={{ fontSize: '12.5px', color: p.textMuted, marginTop: '3px' }}>{marks}</div>
                    </div>
                    <span style={{ fontSize: '15px', fontWeight: 600, color: col }}>{pct}</span>
                  </div>
                ))}
              </div>
            )}

            {renderBottomNav('exams')}
          </div>
        )}

        {screen === 'parent-home' && (
          <div style={phoneShellStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', background: p.surface, border: `1px solid ${p.border}`, borderRadius: '999px', padding: '5px 14px 5px 5px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'linear-gradient(145deg,#5e2c3a,#41202c)', display: 'grid', placeItems: 'center', fontSize: '10px', fontWeight: 700, color: '#d8c8cc' }}>YC</div>
                <span style={{ fontSize: '14px', fontWeight: 600, color: p.textBright }}>Aarav, Class 10 ▾</span>
              </div>
              <div style={iconCircle}><Bell size={18} /></div>
            </div>

            <div style={{ fontSize: '25px', fontWeight: 600, color: p.textBright, lineHeight: 1.18, letterSpacing: '-0.025em' }}>
              Aarav had a good day.<br />Maths needs help.
            </div>

            <div style={{ position: 'relative', overflow: 'hidden', borderRadius: '26px', padding: '20px', minHeight: '190px', background: p.plumBg, border: '1px solid rgba(154,134,186,0.18)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <svg width="180" height="190" viewBox="0 0 180 190" style={{ position: 'absolute', right: 0, bottom: 0, pointerEvents: 'none' }}>
                <circle cx="140" cy="130" r="105" fill="rgba(154,134,186,0.08)" />
                <circle cx="90" cy="96" r="22" fill="#6d5d91" />
                <path d="M48 190a42 42 0 0 1 84 0" fill="#5e507e" />
                <circle cx="144" cy="122" r="18" fill="#b47b6c" />
                <path d="M108 190a36 36 0 0 1 72 0" fill="#9c6a5d" />
              </svg>
              <div style={{ position: 'relative' }}>
                <div style={{ fontSize: '13.5px', color: '#aca2c2' }}>Tonight&apos;s check-in</div>
                <div style={{ fontSize: '36px', fontWeight: 600, color: '#d6d0e3', letterSpacing: '-0.03em', marginTop: '4px' }}>9:20 PM</div>
                <div style={{ fontSize: '13px', color: '#9b91b0', marginTop: '3px' }}>Closes at 10:20 PM</div>
              </div>
              <button type="button" onClick={() => setScreen('parent-review')} style={{ position: 'relative', background: '#2f3545', color: '#cfd5df', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '999px', padding: '10px 20px', width: 'fit-content', fontSize: '13.5px', fontWeight: 600, cursor: 'pointer' }}>
                Get ready
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ background: p.sageBg, border: '1px solid rgba(95,160,123,0.18)', borderRadius: '24px', padding: '16px' }}>
                <div style={{ fontSize: '30px', fontWeight: 600, color: '#cddbd2' }}>94%</div>
                <div style={{ fontSize: '13px', color: '#8fa698' }}>Attendance</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '14px' }}>
                  {[['S', p.sageAccent], ['M', p.sageAccent], ['T', p.terraAccent], ['W', p.sageAccent], ['T', p.sageAccent], ['F', '#3a5245']].map(([d, c], idx) => (
                    <div key={idx} style={{ textAlign: 'center' }}>
                      <div style={{ width: '8px', height: '30px', borderRadius: '99px', background: c }} />
                      <div style={{ fontSize: '10.5px', color: '#8fa698', marginTop: '4px' }}>{d}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={cardStyle}>
                <div style={{ fontSize: '30px', fontWeight: 600, color: p.textBright }}>83%</div>
                <div style={{ fontSize: '13px', color: p.textMuted }}>Accuracy today</div>
                <div style={{ display: 'flex', gap: '5px', marginTop: '22px' }}>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span key={i} style={{ flex: 1, height: '9px', borderRadius: '99px', background: i < 5 ? p.infoAccent : p.surface3 }} />
                  ))}
                </div>
                <div style={{ fontSize: '12px', color: p.textMuted, marginTop: '10px' }}>2 sets in 24 min</div>
              </div>
            </div>

            <div style={{ ...cardStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 18px' }}>
              <div>
                <div style={{ fontSize: '24px', fontWeight: 600, color: p.textBright }}>₹4,500</div>
                <div style={{ fontSize: '12.5px', color: p.textMuted, marginTop: '2px' }}>Due 31 December</div>
              </div>
              <button type="button" onClick={() => setScreen('parent-fees')} style={{ background: p.heroBg2, color: '#cfdbe8', border: `1px solid ${p.heroBorder}`, borderRadius: '999px', padding: '10px 18px', fontSize: '13.5px', fontWeight: 600, cursor: 'pointer' }}>
                View fee
              </button>
            </div>

            <div style={{ ...cardStyle, display: 'grid', gridTemplateColumns: '1fr 1fr', padding: '16px 18px' }}>
              <div style={{ borderRight: `1px solid ${p.border}`, paddingRight: '14px' }}>
                <div style={{ fontSize: '26px', fontWeight: 600, color: p.textBright }}>74</div>
                <div style={{ fontSize: '12.5px', color: p.textMuted }}>Student Quotient</div>
              </div>
              <div style={{ paddingLeft: '16px' }}>
                <div style={{ fontSize: '26px', fontWeight: 600, color: p.textBright }}>68</div>
                <div style={{ fontSize: '12.5px', color: p.textMuted }}>Parent Quotient</div>
              </div>
            </div>

            {renderBottomNav('home', true)}
          </div>
        )}

        {screen === 'student-fees' && (
          <div style={phoneShellStyle}>
            <div style={{ fontSize: '32px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Fees</div>
            <div style={{ background: p.terraBg, border: '1px solid rgba(196,126,110,0.18)', borderRadius: '26px', padding: '22px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ fontSize: '13px', color: '#b29790' }}>January instalment</div>
              <div style={{ fontSize: '38px', fontWeight: 600, color: '#dfd0cb', letterSpacing: '-0.03em', marginTop: '6px' }}>₹4,500</div>
              <div style={{ fontSize: '13px', color: '#a8918a', marginTop: '4px' }}>Due by 31 December</div>
            </div>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>Paid ₹31,500</span>
                <span style={{ fontSize: '12.5px', color: p.textMuted }}>of ₹54,000</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12,1fr)', gap: '4px', margin: '14px 0 10px' }}>
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} style={{ height: '10px', borderRadius: '99px', background: i < 7 ? p.infoAccent : i === 7 ? p.terraAccent : p.surface3 }} />
                ))}
              </div>
              <div style={{ fontSize: '12.5px', color: p.textMuted }}>7 of 12 instalments. ₹22,500 left this year.</div>
            </div>
            <div style={{ ...cardStyle, padding: '14px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '15.5px', fontWeight: 600, color: p.textBright }}>Receipts</span>
                <span style={{ fontSize: '12.5px', color: '#7da5c4', fontWeight: 600 }}>See all 7</span>
              </div>
              {[
                ['December', 'UPI, paid 28 Nov', '₹4,500'],
                ['November', 'Cash, paid 30 Oct', '₹4,500'],
                ['October', 'UPI, paid 29 Sep', '₹4,500'],
              ].map(([m, sub, amt], idx) => (
                <div key={m} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 0', borderBottom: idx < 2 ? `1px solid ${p.borderSoft}` : 'none' }}>
                  <span style={{ width: '34px', height: '34px', borderRadius: '50%', background: p.sageBg, color: p.sageAccent, display: 'grid', placeItems: 'center' }}><Check size={16} /></span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '14.5px', fontWeight: 600, color: p.textBright }}>{m}</div>
                    <div style={{ fontSize: '12px', color: p.textMuted }}>{sub}</div>
                  </div>
                  <span style={{ fontSize: '14.5px', fontWeight: 600, color: p.textBright }}>{amt}</span>
                </div>
              ))}
            </div>
            {renderBottomNav('profile')}
          </div>
        )}

        {screen === 'student-profile' && (
          <div style={phoneShellStyle}>
            <div style={{ position: 'relative', overflow: 'hidden', borderRadius: '28px', padding: '22px', minHeight: '176px', background: p.plumBg, border: '1px solid rgba(154,134,186,0.18)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <svg width="160" height="176" viewBox="0 0 160 176" style={{ position: 'absolute', right: '-8px', bottom: 0, pointerEvents: 'none' }}>
                <circle cx="112" cy="115" r="88" fill="rgba(154,134,186,0.10)" />
                <circle cx="96" cy="74" r="24" fill="#b47b6c" />
                <path d="M52 176a46 46 0 0 1 92 0" fill="#a26d5f" />
              </svg>
              <div style={{ position: 'relative', fontSize: '13.5px', color: '#aca2c2', fontWeight: 500 }}>Class 10<br />Maharashtra Board</div>
              <div style={{ position: 'relative', fontSize: '30px', fontWeight: 600, color: '#d8d2e6', lineHeight: 1.05, letterSpacing: '-0.025em' }}>Aarav<br />Patil</div>
            </div>
            <div style={{ ...cardStyle, padding: '4px 16px' }}>
              {[
                { label: 'Attendance', sub: '94% this year', bg: p.sageBg, col: p.sageAccent, Icon: Calendar, target: 'student-home' as ScreenKey },
                { label: 'Fees & Receipts', sub: '₹4,500 due 31 Dec', bg: p.heroBg, col: '#7da5c4', Icon: CreditCard, target: 'student-fees' as ScreenKey },
                { label: 'Camera and mic test', sub: 'Do this before every exam', bg: p.terraBg, col: p.terraAccent, Icon: Video, target: 'student-exams' as ScreenKey },
              ].map((item, idx) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setScreen(item.target)}
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', padding: '13px 0', background: 'none', border: 'none', borderBottom: idx < 2 ? `1px solid ${p.borderSoft}` : 'none', textAlign: 'left', cursor: 'pointer' }}
                >
                  <span style={{ width: '40px', height: '40px', borderRadius: '14px', background: item.bg, color: item.col, display: 'grid', placeItems: 'center' }}><item.Icon size={18} /></span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '14.5px', fontWeight: 600, color: p.textBright }}>{item.label}</div>
                    <div style={{ fontSize: '12px', color: p.textMuted }}>{item.sub}</div>
                  </div>
                  <span style={{ color: p.textMuted, fontSize: '18px' }}>›</span>
                </button>
              ))}
            </div>
            <div style={{ ...cardStyle, padding: '4px 16px' }}>
              {[
                { label: 'Notifications', sub: 'Exams, fees and notices', on: notifOn, toggle: () => setNotifOn((v) => !v), bg: p.sageBg, col: p.sageAccent, Icon: Bell },
                { label: 'Anti-glare Dark Mode', sub: 'Calibrated for low eye strain', on: darkOn, toggle: () => setDarkOn((v) => !v), bg: p.plumBg, col: p.plumAccent, Icon: Eye },
              ].map((row, idx) => (
                <div key={row.label} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '13px 0', borderBottom: idx === 0 ? `1px solid ${p.borderSoft}` : 'none' }}>
                  <span style={{ width: '40px', height: '40px', borderRadius: '14px', background: row.bg, color: row.col, display: 'grid', placeItems: 'center' }}><row.Icon size={18} /></span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '14.5px', fontWeight: 600, color: p.textBright }}>{row.label}</div>
                    <div style={{ fontSize: '12px', color: p.textMuted }}>{row.sub}</div>
                  </div>
                  <button
                    type="button"
                    onClick={row.toggle}
                    aria-label={row.label}
                    style={{ width: '46px', height: '26px', borderRadius: '99px', border: 'none', padding: '3px', background: row.on ? p.infoAccent : p.surface3, cursor: 'pointer', display: 'flex', justifyContent: row.on ? 'flex-end' : 'flex-start', alignItems: 'center' }}
                  >
                    <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: '#d4dce8' }} />
                  </button>
                </div>
              ))}
            </div>
            <div style={{ textAlign: 'center', color: p.terraAccent, fontSize: '14px', fontWeight: 600, padding: '6px 0' }}>Sign out</div>
            {renderBottomNav('profile')}
          </div>
        )}

        {screen === 'parent-progress' && (
          <div style={phoneShellStyle}>
            <div>
              <div style={{ fontSize: '32px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Progress</div>
              <div style={{ fontSize: '13px', color: p.textMuted, marginTop: '2px' }}>How well Aarav knows each subject</div>
            </div>
            {[
              { name: 'Science 2', sub: 'Strong and steady', pct: 74, bg: p.sageBg, fg: p.sageAccent, tr: p.sageTrack },
              { name: 'Science 1', sub: 'Up 6 points this month', pct: 67, bg: p.heroBg, fg: '#7da5c4', tr: '#283d59' },
              { name: 'Maths 1', sub: 'Quadratic equations is hard', pct: 51, bg: p.terraBg, fg: p.terraAccent, tr: p.terraTrack },
            ].map((s) => (
              <div key={s.name} style={{ background: s.bg, border: `1px solid ${p.border}`, borderRadius: '24px', padding: '16px', display: 'flex', alignItems: 'center', gap: '16px' }}>
                <Ring size={62} stroke={8} pct={s.pct} fg={s.fg} track={s.tr} label={String(s.pct)} textColor={p.textBright} />
                <div>
                  <div style={{ fontSize: '18px', fontWeight: 600, color: p.textBright }}>{s.name}</div>
                  <div style={{ fontSize: '13px', color: p.text2, marginTop: '2px' }}>{s.sub}</div>
                </div>
              </div>
            ))}
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '14px' }}>
                <span style={{ fontSize: '21px', fontWeight: 600, color: p.textBright }}>2 h 44 min</span>
                <span style={{ fontSize: '12px', color: p.textMuted }}>practice this week</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '8px', alignItems: 'end', height: '104px' }}>
                {[['Sa', 42, false], ['Su', 24, false], ['Mo', 72, false], ['Tu', 18, false], ['We', 90, false], ['Th', 68, false], ['Fr', 82, true]].map(([d, h, on]) => (
                  <div key={String(d)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', height: '100%', justifyContent: 'flex-end' }}>
                    <div style={{ width: '100%', height: `${h}%`, borderRadius: '8px', background: on ? p.infoAccent : p.surface3 }} />
                    <span style={{ fontSize: '11px', color: on ? p.textBright : p.textMuted }}>{d}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ background: p.surface2, border: `1px solid ${p.border}`, borderRadius: '24px', padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>Talk about it tonight</div>
                <div style={{ fontSize: '12.5px', color: p.textMuted, marginTop: '2px' }}>Check-in opens at 9:20 PM</div>
              </div>
              <button type="button" onClick={() => setScreen('parent-review')} style={{ width: '40px', height: '40px', borderRadius: '50%', border: 'none', background: p.sageBg, color: p.sageAccent, display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
                <ArrowUpRight size={18} />
              </button>
            </div>
            {renderBottomNav('progress', true)}
          </div>
        )}

        {screen === 'parent-attendance' && (
          <div style={phoneShellStyle}>
            <div style={{ fontSize: '32px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Attendance</div>
            <div style={{ background: p.sageBg, border: '1px solid rgba(95,160,123,0.18)', borderRadius: '26px', padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '13px', color: '#8fa698' }}>December 2026</div>
                <div style={{ fontSize: '40px', fontWeight: 600, color: '#cddbd2', lineHeight: 1.05, marginTop: '4px' }}>94%</div>
                <div style={{ fontSize: '12.5px', color: '#9eb5a6', marginTop: '4px' }}>17 Present · 1 Absent · 0 Leave</div>
              </div>
              <Ring size={82} stroke={10} pct={94} fg={p.sageAccent} track={p.sageTrack} />
            </div>
            <div style={cardStyle}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '6px', textAlign: 'center', fontSize: '11px', color: p.textMuted, marginBottom: '10px' }}>
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '6px' }}>
                {Array.from({ length: 28 }).map((_, i) => {
                  const day = i + 1;
                  const isAbsent = day === 10;
                  const isFuture = day > 25;
                  return (
                    <div key={day} style={{ height: '38px', borderRadius: '12px', display: 'grid', placeItems: 'center', fontSize: '12.5px', fontWeight: 600, background: isFuture ? p.bgSoft : isAbsent ? p.terraBg : p.sageBg, color: isFuture ? p.textMuted : isAbsent ? p.terraAccent : '#b9d4c4', border: `1px solid ${isAbsent ? 'rgba(196,126,110,0.22)' : 'transparent'}` }}>
                      {day}
                    </div>
                  );
                })}
              </div>
            </div>
            <div style={{ background: p.terraBg, border: '1px solid rgba(196,126,110,0.16)', borderRadius: '22px', padding: '14px 16px' }}>
              <div style={{ fontSize: '14px', fontWeight: 600, color: '#d6c6c1' }}>Absent on 10 Dec</div>
              <div style={{ fontSize: '12.5px', color: '#a8918a', marginTop: '2px' }}>Acknowledged by parent • Maths 1 class</div>
            </div>
            {renderBottomNav('home', true)}
          </div>
        )}

        {screen === 'parent-fees' && (
          <div style={phoneShellStyle}>
            <div style={{ fontSize: '32px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Fees</div>
            <div style={{ background: p.terraBg, border: '1px solid rgba(196,126,110,0.18)', borderRadius: '26px', padding: '22px' }}>
              <div style={{ fontSize: '13px', color: '#b29790' }}>January fee (Aarav, Class 10)</div>
              <div style={{ fontSize: '38px', fontWeight: 600, color: '#dfd0cb', marginTop: '6px' }}>₹4,500</div>
              <div style={{ fontSize: '13px', color: '#a8918a', marginTop: '4px' }}>Due by 31 December</div>
            </div>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>Paid ₹31,500</span>
                <span style={{ fontSize: '12.5px', color: p.textMuted }}>of ₹54,000</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12,1fr)', gap: '4px', margin: '14px 0 10px' }}>
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} style={{ height: '10px', borderRadius: '99px', background: i < 7 ? p.infoAccent : i === 7 ? p.terraAccent : p.surface3 }} />
                ))}
              </div>
              <div style={{ fontSize: '12.5px', color: p.textMuted }}>7 of 12 instalments completed</div>
            </div>
            <div style={{ ...cardStyle, padding: '14px 16px' }}>
              <div style={{ fontSize: '15.5px', fontWeight: 600, color: p.textBright, marginBottom: '6px' }}>Recent Receipts</div>
              {[
                ['December', 'UPI · 28 Nov', '₹4,500'],
                ['November', 'Cash · 30 Oct', '₹4,500'],
                ['October', 'UPI · 29 Sep', '₹4,500'],
              ].map(([m, sub, amt], idx) => (
                <div key={m} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 0', borderBottom: idx < 2 ? `1px solid ${p.borderSoft}` : 'none' }}>
                  <span style={{ width: '34px', height: '34px', borderRadius: '50%', background: p.sageBg, color: p.sageAccent, display: 'grid', placeItems: 'center' }}><Check size={16} /></span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '14.5px', fontWeight: 600, color: p.textBright }}>{m}</div>
                    <div style={{ fontSize: '12px', color: p.textMuted }}>{sub}</div>
                  </div>
                  <span style={{ fontSize: '14.5px', fontWeight: 600, color: p.textBright }}>{amt}</span>
                </div>
              ))}
            </div>
            {renderBottomNav('fees', true)}
          </div>
        )}

        {screen === 'parent-review' && (
          <div style={phoneShellStyle}>
            <div style={{ fontSize: '32px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Review</div>
            <div style={{ background: p.plumBg, border: '1px solid rgba(154,134,186,0.18)', borderRadius: '26px', padding: '20px' }}>
              <div style={{ fontSize: '13px', color: '#aca2c2' }}>Tonight&apos;s reflection check-in</div>
              <div style={{ fontSize: '28px', fontWeight: 600, color: '#d8d2e6', marginTop: '4px' }}>9:20 PM – 10:20 PM</div>
              <div style={{ fontSize: '13px', color: '#9b91b0', marginTop: '6px' }}>2 pending items for Aarav to review together tonight.</div>
            </div>
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>Maths 1 — Quadratics</span>
                <span style={{ fontSize: '12px', fontWeight: 600, padding: '4px 10px', borderRadius: '99px', background: p.terraBg, color: p.terraAccent }}>Needs Sign-off</span>
              </div>
              <div style={{ fontSize: '13px', color: p.text2 }}>Score: 17/40 (42%) • Self-reflection completed by student.</div>
              <div style={{ background: p.ctaBg, color: p.ctaText, borderRadius: '999px', padding: '11px', textAlign: 'center', fontSize: '13.5px', fontWeight: 600 }}>Acknowledge &amp; Sign Off</div>
            </div>
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>Science 1 — Gravitation</span>
                <span style={{ fontSize: '12px', fontWeight: 600, padding: '4px 10px', borderRadius: '99px', background: p.sageBg, color: p.sageAccent }}>Signed Off</span>
              </div>
              <div style={{ fontSize: '13px', color: p.text2 }}>Score: 34/40 (85%) • Reviewed on 21 Dec.</div>
            </div>
            {renderBottomNav('review', true)}
          </div>
        )}

        {screen === 'admin-dashboard' && (
          <div
            style={{
              minWidth: '1120px',
              background: p.bg,
              color: p.text,
              borderRadius: '24px',
              border: '1px solid rgba(255,255,255,0.09)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
              display: 'grid',
              gridTemplateColumns: '220px 1fr',
              overflow: 'hidden',
            }}
          >
            <aside style={{ background: p.bgSoft, borderRight: `1px solid ${p.border}`, padding: '18px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '4px 8px 16px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'linear-gradient(145deg,#5e2c3a,#41202c)', display: 'grid', placeItems: 'center', fontSize: '10px', fontWeight: 700, color: '#d8c8cc' }}>YC</div>
                <span style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>YASHCOM</span>
              </div>
              {[
                { label: 'Today', Icon: Home, active: true },
                { label: 'Live monitor', Icon: Video },
                { label: 'Create exam', Icon: FileText },
                { label: 'Question bank', Icon: BookOpen },
                { label: 'Syllabus', Icon: List },
                { label: 'Students', Icon: Users },
                { label: 'Attendance', Icon: Calendar },
                { label: 'Fees', Icon: CreditCard },
                { label: 'Who needs help', Icon: AlertCircle },
                { label: 'Integrity', Icon: Shield },
              ].map(({ label, Icon, active }) => (
                <div
                  key={label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 13px',
                    borderRadius: '999px',
                    background: active ? p.navActiveBg : 'transparent',
                    color: active ? p.textBright : p.text2,
                    fontSize: '13.5px',
                    fontWeight: active ? 600 : 500,
                    border: active ? '1px solid rgba(255,255,255,0.07)' : '1px solid transparent',
                  }}
                >
                  <Icon size={16} /> <span>{label}</span>
                </div>
              ))}
            </aside>

            <main style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
                  <h2 style={{ margin: 0, fontSize: '28px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Today</h2>
                  <span style={{ fontSize: '13.5px', color: p.textMuted }}>Friday, 25 December</span>
                </div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: p.surface, border: `1px solid ${p.border}`, borderRadius: '999px', padding: '8px 16px', width: '240px', color: p.textMuted, fontSize: '13px' }}>
                    <Search size={15} /> Find a student
                  </div>
                  <div style={{ background: p.ctaBg, color: p.ctaText, borderRadius: '999px', padding: '9px 18px', fontSize: '13.5px', fontWeight: 600 }}>Create exam</div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr 0.9fr', gap: '14px' }}>
                <div style={{ background: `linear-gradient(135deg,${p.heroBg},${p.heroBg2})`, border: `1px solid ${p.heroBorder}`, borderRadius: '24px', padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '160px' }}>
                  <div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: '#b2c4d8' }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#c29b57' }} /> Live now, ends 5:45 PM
                    </div>
                    <div style={{ fontSize: '25px', fontWeight: 600, color: '#d6dde8', marginTop: '6px' }}>Science weekly test</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex' }}>
                      {['NB', 'KS', 'SS', 'MI', '+20'].map((t, i) => (
                        <span key={t} style={{ width: '32px', height: '32px', borderRadius: '50%', background: ['#2c4138', '#382f4c', '#42312a', '#2c4352', '#151d28'][i], border: '2px solid #223550', color: '#cfd5df', fontSize: '10.5px', fontWeight: 600, display: 'grid', placeItems: 'center', marginLeft: i ? '-7px' : 0 }}>
                          {t}
                        </span>
                      ))}
                    </div>
                    <span style={{ background: p.sageBg, border: '1px solid rgba(95,160,123,0.32)', color: '#c5dccd', borderRadius: '999px', padding: '9px 16px', fontSize: '13px', fontWeight: 600 }}>Watch, 3 need a look</span>
                  </div>
                </div>

                <div style={{ background: p.sageBg, border: '1px solid rgba(95,160,123,0.18)', borderRadius: '24px', padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
                    <span style={{ fontSize: '13px', color: '#9eb5a6' }}>Present today</span>
                    <span style={{ fontSize: '38px', fontWeight: 600, color: '#cddbd2' }}>91%</span>
                  </div>
                  <Ring size={86} stroke={11} pct={91} fg={p.sageAccent} track={p.sageTrack} />
                </div>

                <div style={{ background: p.terraBg, border: '1px solid rgba(196,126,110,0.16)', borderRadius: '24px', padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '13px', color: '#b29790' }}>Overdue fees</span>
                  <div>
                    <div style={{ fontSize: '38px', fontWeight: 600, color: '#d6c6c1', lineHeight: 1 }}>12</div>
                    <div style={{ fontSize: '13px', color: '#a08881', marginTop: '5px' }}>of 186 students</div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: '14px' }}>
                <div style={{ ...cardStyle, padding: '20px' }}>
                  <div style={{ fontSize: '17.5px', fontWeight: 600, color: p.textBright, marginBottom: '12px' }}>Who needs help first</div>
                  {[
                    ['IK', 'Ishaan Kulkarni', 'Class 10', 'Missed two exams', 'Call parent'],
                    ['SS', 'Sara Shaikh', 'Class 9', 'No practice for 6 days', 'Send reminder'],
                    ['AP', 'Aarav Patil', 'Class 10', 'Quadratics at 42%', 'Assign practice'],
                    ['DJ', 'Diya Joshi', 'Class 8', 'Integrity fell to 65%', 'See report'],
                  ].map(([init, name, cls, why, btn], idx) => (
                    <div key={name} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1.2fr 0.8fr', alignItems: 'center', padding: '11px 0', borderBottom: idx < 3 ? `1px solid ${p.borderSoft}` : 'none' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ width: '34px', height: '34px', borderRadius: '50%', background: p.surface2, color: p.textBright, fontSize: '11.5px', fontWeight: 600, display: 'grid', placeItems: 'center' }}>{init}</span>
                        <div>
                          <div style={{ fontSize: '13.5px', fontWeight: 600, color: p.textBright }}>{name}</div>
                          <div style={{ fontSize: '11.5px', color: p.textMuted }}>{cls}</div>
                        </div>
                      </div>
                      <span style={{ fontSize: '13px', color: p.text2 }}>{why}</span>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ display: 'inline-block', padding: '6px 12px', borderRadius: '999px', background: p.surface2, border: `1px solid ${p.border}`, fontSize: '12px', fontWeight: 600, color: p.text }}>{btn}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ ...cardStyle, padding: '20px' }}>
                  <div style={{ fontSize: '17.5px', fontWeight: 600, color: p.textBright }}>Topic strength</div>
                  <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {[
                      ['Class 8', '71%', [p.sageAccent, p.sageAccent, p.infoAccent, p.infoAccent, p.infoAccent, p.surface3]],
                      ['Class 9', '58%', [p.sageAccent, p.infoAccent, p.infoAccent, p.terraAccent, p.terraAccent, p.surface3]],
                      ['Class 10', '66%', [p.sageAccent, p.sageAccent, p.infoAccent, p.infoAccent, p.terraAccent, p.surface3]],
                    ].map(([cls, pct, segs]) => (
                      <div key={String(cls)}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                          <span style={{ color: p.textBright, fontWeight: 600 }}>{cls}</span>
                          <span style={{ color: p.text2 }}>{pct}</span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: '4px' }}>
                          {(segs as string[]).map((c, i) => (
                            <div key={i} style={{ height: '10px', borderRadius: '99px', background: c }} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </main>
          </div>
        )}

        {(screen === 'student-attendance' ||
          screen === 'student-notifications' ||
          screen === 'student-chat' ||
          screen === 'student-take-exam' ||
          screen === 'student-take-subjective' ||
          screen === 'parent-chat') && (
          <ExtraMobileScreen
            id={screen}
            p={p}
            phoneShellStyle={phoneShellStyle}
            cardStyle={cardStyle}
            bottomNav={renderBottomNav('home', screen === 'parent-chat')}
          />
        )}

        {(screen === 'admin-live' ||
          screen === 'admin-students' ||
          screen === 'admin-exams' ||
          screen === 'admin-qb' ||
          screen === 'admin-attendance' ||
          screen === 'admin-fees' ||
          screen === 'admin-reports' ||
          screen === 'admin-chat' ||
          screen === 'admin-settings') && (
          <ExtraAdminScreen id={screen} p={p} />
        )}
      </div>

      {/* Bottom meta note */}
      <div style={{ marginTop: '16px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
        Showing <strong style={{ color: 'var(--text)' }}>{currentMeta.label}</strong> ({currentMeta.kind} preview) • This page is strictly admin-only and does not affect Student, Parent, or existing Admin routes.
      </div>
    </div>
  );
}
