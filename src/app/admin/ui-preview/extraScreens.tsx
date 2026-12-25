'use client';

import React from 'react';
import {
  Bell,
  Send,
  Upload,
  Clock,
  Shield,
  Users,
  Search,
  Check,
  AlertCircle,
  BookOpen,
  FileText,
  CreditCard,
  Calendar,
  Settings,
  Video,
  Home,
  List,
  MessageSquare,
} from 'lucide-react';

export interface PreviewPalette {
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

export function AdminShell({
  p,
  active,
  title,
  subtitle,
  children,
}: {
  p: PreviewPalette;
  active: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const nav = [
    { label: 'Today', Icon: Home },
    { label: 'Live monitor', Icon: Video },
    { label: 'Exams', Icon: FileText },
    { label: 'Question bank', Icon: BookOpen },
    { label: 'Students', Icon: Users },
    { label: 'Attendance', Icon: Calendar },
    { label: 'Fees', Icon: CreditCard },
    { label: 'Reports', Icon: AlertCircle },
    { label: 'Chat & Notices', Icon: MessageSquare },
    { label: 'Settings', Icon: Settings },
  ];

  return (
    <div
      style={{
        minWidth: '1100px',
        background: p.bg,
        color: p.text,
        borderRadius: '24px',
        border: '1px solid rgba(255,255,255,0.09)',
        boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        display: 'grid',
        gridTemplateColumns: '210px 1fr',
        overflow: 'hidden',
      }}
    >
      <aside style={{ background: p.bgSoft, borderRight: `1px solid ${p.border}`, padding: '18px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '4px 8px 16px' }}>
          <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: 'linear-gradient(145deg,#5e2c3a,#41202c)', display: 'grid', placeItems: 'center', fontSize: '10px', fontWeight: 700, color: '#d8c8cc' }}>YC</div>
          <span style={{ fontSize: '14.5px', fontWeight: 600, color: p.textBright }}>YASHCOM</span>
        </div>
        {nav.map(({ label, Icon }) => {
          const isOn = active === label;
          return (
            <div
              key={label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '9px 12px',
                borderRadius: '999px',
                background: isOn ? p.navActiveBg : 'transparent',
                color: isOn ? p.textBright : p.text2,
                fontSize: '13px',
                fontWeight: isOn ? 600 : 500,
                border: isOn ? '1px solid rgba(255,255,255,0.07)' : '1px solid transparent',
              }}
            >
              <Icon size={15} /> <span>{label}</span>
            </div>
          );
        })}
      </aside>
      <main style={{ padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '26px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>{title}</h2>
            <span style={{ fontSize: '13px', color: p.textMuted }}>{subtitle}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: p.surface, border: `1px solid ${p.border}`, borderRadius: '999px', padding: '7px 14px', width: '210px', color: p.textMuted, fontSize: '12.5px' }}>
            <Search size={14} /> Search...
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}

export function ExtraMobileScreen({
  id,
  p,
  phoneShellStyle,
  cardStyle,
  bottomNav,
}: {
  id: string;
  p: PreviewPalette;
  phoneShellStyle: React.CSSProperties;
  cardStyle: React.CSSProperties;
  bottomNav: React.ReactNode;
}) {
  if (id === 'student-attendance') {
    return (
      <div style={phoneShellStyle}>
        <div style={{ fontSize: '30px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Attendance</div>
        <div style={{ background: p.sageBg, border: '1px solid rgba(95,160,123,0.18)', borderRadius: '24px', padding: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '12.5px', color: '#8fa698' }}>December 2026</div>
            <div style={{ fontSize: '36px', fontWeight: 600, color: '#cddbd2', lineHeight: 1.1 }}>94%</div>
            <div style={{ fontSize: '12px', color: '#9eb5a6', marginTop: '3px' }}>17 Present · 1 Absent · 0 Leave</div>
          </div>
          <span style={{ fontSize: '13px', fontWeight: 600, padding: '6px 12px', borderRadius: '99px', background: 'rgba(95,160,123,0.16)', color: p.sageAccent }}>On Track</span>
        </div>
        <div style={cardStyle}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '5px', textAlign: 'center', fontSize: '11px', color: p.textMuted, marginBottom: '8px' }}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '5px' }}>
            {Array.from({ length: 28 }).map((_, i) => {
              const day = i + 1;
              const absent = day === 10;
              const future = day > 25;
              return (
                <div key={day} style={{ height: '36px', borderRadius: '10px', display: 'grid', placeItems: 'center', fontSize: '12px', fontWeight: 600, background: future ? p.bgSoft : absent ? p.terraBg : p.sageBg, color: future ? p.textMuted : absent ? p.terraAccent : '#b9d4c4' }}>
                  {day}
                </div>
              );
            })}
          </div>
        </div>
        {bottomNav}
      </div>
    );
  }

  if (id === 'student-notifications') {
    return (
      <div style={phoneShellStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '30px', fontWeight: 600, color: p.textBright, letterSpacing: '-0.03em' }}>Notices</div>
          <Bell size={20} color={p.text2} />
        </div>
        {[
          { tag: 'Exam', col: p.infoAccent, bg: p.heroBg, title: 'Science 1 Weekly Test', sub: 'Scheduled Monday at 5:00 PM. Complete hardware check 10 min early.', time: '2h ago' },
          { tag: 'Reminder', col: p.terraAccent, bg: p.terraBg, title: 'Reflection Pending', sub: 'Complete mistake review for Maths 1 — Quadratics to unlock next exam.', time: 'Yesterday' },
          { tag: 'Class', col: p.sageAccent, bg: p.sageBg, title: 'Extra Revision Batch', sub: 'Saturday 9:00 AM — Refraction numericals & ray diagrams.', time: '2 days ago' },
        ].map((n) => (
          <div key={n.title} style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 9px', borderRadius: '99px', background: n.bg, color: n.col }}>{n.tag}</span>
              <span style={{ fontSize: '11.5px', color: p.textMuted }}>{n.time}</span>
            </div>
            <div style={{ fontSize: '15px', fontWeight: 600, color: p.textBright }}>{n.title}</div>
            <div style={{ fontSize: '13px', color: p.text2, lineHeight: 1.45 }}>{n.sub}</div>
          </div>
        ))}
        {bottomNav}
      </div>
    );
  }

  if (id === 'student-chat' || id === 'parent-chat') {
    const isParent = id === 'parent-chat';
    return (
      <div style={phoneShellStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '24px', fontWeight: 600, color: p.textBright }}>{isParent ? 'Teacher Chat' : 'Class 10 Group'}</div>
            <div style={{ fontSize: '12px', color: p.textMuted }}>{isParent ? 'Direct Message · Yashcom Faculty' : '24 students · Active today'}</div>
          </div>
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
          <div style={{ alignSelf: 'flex-start', maxWidth: '82%', background: p.surface2, border: `1px solid ${p.border}`, borderRadius: '18px 18px 18px 6px', padding: '11px 14px', fontSize: '13.5px', color: p.text }}>
            <div style={{ fontSize: '11px', color: p.sageAccent, fontWeight: 600, marginBottom: '3px' }}>Prof. Sharma</div>
            {isParent ? 'Aarav did very well in Gravitation (85%). Let us focus on Quadratics tonight.' : 'Please revise Snell’s Law examples before tomorrow’s weekly test.'}
          </div>
          <div style={{ alignSelf: 'flex-end', maxWidth: '80%', background: p.heroBg2, border: `1px solid ${p.heroBorder}`, borderRadius: '18px 18px 6px 18px', padding: '11px 14px', fontSize: '13.5px', color: '#dce4ef' }}>
            {isParent ? 'Thank you sir, we will complete the reflection check-in at 9:20 PM.' : 'Okay sir, practicing the 2 adaptive sets now.'}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: p.surface2, border: `1px solid ${p.border}`, borderRadius: '999px', padding: '8px 8px 8px 16px' }}>
          <span style={{ flex: 1, fontSize: '13px', color: p.textMuted }}>Type a message...</span>
          <span style={{ width: '36px', height: '36px', borderRadius: '50%', background: p.ctaBg, color: p.ctaText, display: 'grid', placeItems: 'center' }}><Send size={15} /></span>
        </div>
        {bottomNav}
      </div>
    );
  }

  if (id === 'student-take-exam') {
    return (
      <div style={{ ...phoneShellStyle, paddingBottom: '22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '16px', background: p.surface2, border: `1px solid ${p.border}` }}>
          <span style={{ fontSize: '13px', fontWeight: 600, color: p.textBright }}>Q 4 / 20</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontWeight: 600, color: p.sageAccent }}><Clock size={14} /> 38:12</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: '#a9c4b4' }}><span style={{ width: '7px', height: '7px', borderRadius: '50%', background: p.sageAccent }} /> Proctored</span>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: '11.5px', color: p.textMuted, marginBottom: '6px' }}>Single Choice · +4 Marks</div>
          <div style={{ fontSize: '16.5px', fontWeight: 600, color: p.textBright, lineHeight: 1.4 }}>
            If the absolute refractive index of glass is 1.5 and speed of light in vacuum is 3×10⁸ m/s, find the speed of light in glass.
          </div>
        </div>
        {['3 × 10⁸ m/s', '2 × 10⁸ m/s', '1.5 × 10⁸ m/s', '4.5 × 10⁸ m/s'].map((opt, i) => (
          <div key={opt} style={{ padding: '14px 16px', borderRadius: '18px', background: i === 1 ? '#213552' : p.surface, border: i === 1 ? '1.5px solid #5a82ad' : `1px solid ${p.border}`, color: i === 1 ? '#dce6f2' : p.text, fontSize: '14.5px', fontWeight: 500, display: 'flex', gap: '10px' }}>
            <strong style={{ color: i === 1 ? '#9fc0de' : p.textMuted }}>{String.fromCharCode(65 + i)}.</strong> {opt}
          </div>
        ))}
        <div style={{ marginTop: 'auto', display: 'flex', gap: '10px' }}>
          <div style={{ flex: 1, padding: '13px', borderRadius: '999px', background: p.surface2, border: `1px solid ${p.border}`, textAlign: 'center', fontSize: '14px', fontWeight: 600, color: p.text }}>Prev</div>
          <div style={{ flex: 1.4, padding: '13px', borderRadius: '999px', background: p.ctaBg, textAlign: 'center', fontSize: '14px', fontWeight: 600, color: p.ctaText }}>Save &amp; Next</div>
        </div>
      </div>
    );
  }

  // student-take-subjective
  return (
    <div style={{ ...phoneShellStyle, paddingBottom: '22px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '16px', background: p.surface2, border: `1px solid ${p.border}` }}>
        <span style={{ fontSize: '13px', fontWeight: 600, color: p.textBright }}>Written Exam</span>
        <span style={{ fontSize: '13px', fontWeight: 600, color: p.sageAccent }}>52:40 left</span>
      </div>
      <div style={cardStyle}>
        <div style={{ fontSize: '11.5px', color: p.textMuted }}>Q2 · Long Answer · 4 Marks</div>
        <div style={{ fontSize: '15.5px', fontWeight: 600, color: p.textBright, marginTop: '6px', lineHeight: 1.4 }}>
          State Snell’s Law of Refraction and draw a labelled diagram for a light ray passing through a rectangular glass slab.
        </div>
      </div>
      <div style={{ border: `1.5px dashed ${p.border}`, background: p.bgSoft, borderRadius: '22px', padding: '26px 18px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
        <span style={{ width: '44px', height: '44px', borderRadius: '50%', background: p.heroBg, color: '#9fc0de', display: 'grid', placeItems: 'center' }}><Upload size={20} /></span>
        <div style={{ fontSize: '14.5px', fontWeight: 600, color: p.textBright }}>Upload Answer Sheet Photo</div>
        <div style={{ fontSize: '12px', color: p.textMuted }}>Clear top-down photo • Auto-compressed</div>
      </div>
      <div style={{ ...cardStyle, display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 14px' }}>
        <Check size={16} color={p.sageAccent} />
        <span style={{ fontSize: '13px', color: p.text, flex: 1 }}>Page_1_Answer.jpg uploaded</span>
        <span style={{ fontSize: '11.5px', color: p.textMuted }}>118 KB</span>
      </div>
      <div style={{ marginTop: 'auto', padding: '14px', borderRadius: '999px', background: p.ctaBg, color: p.ctaText, textAlign: 'center', fontSize: '14.5px', fontWeight: 600 }}>
        Submit Written Exam
      </div>
    </div>
  );
}

export function ExtraAdminScreen({ id, p }: { id: string; p: PreviewPalette }) {
  const card: React.CSSProperties = { background: p.surface, border: `1px solid ${p.border}`, borderRadius: '20px', padding: '18px' };

  if (id === 'admin-live') {
    return (
      <AdminShell p={p} active="Live monitor" title="Science weekly test" subtitle="24 writing · 3 need a look · 12:40 left">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr) 260px', gap: '12px' }}>
          <div style={{ gridColumn: '1 / 5', display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '10px' }}>
            {[
              ['Neel Bhosale', '95%', p.sageBg, ''],
              ['Kabir Sawant', '55%', p.plumBg, 'Left tab twice'],
              ['Sara Shaikh', '75%', p.sageBg, 'Looked away'],
              ['Riya Naik', '65%', p.terraBg, 'Two faces'],
              ['Meera Iyer', '100%', p.surface, ''],
              ['Arjun More', '100%', p.surface, ''],
              ['Zoya Khan', '95%', p.surface, ''],
              ['Om Shinde', '100%', p.surface, ''],
            ].map(([name, score, bg, flag]) => (
              <div key={String(name)} style={{ background: String(bg), border: flag ? '1.5px solid rgba(196,126,110,0.45)' : `1px solid ${p.border}`, borderRadius: '18px', padding: '14px', minHeight: '112px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>{flag && <span style={{ fontSize: '10.5px', fontWeight: 600, padding: '2px 8px', borderRadius: '99px', background: 'rgba(196,126,110,0.18)', color: '#e2bdb4' }}>{flag}</span>}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: p.textBright }}>{name}</span>
                  <span style={{ fontSize: '12px', color: p.text2, fontWeight: 600 }}>{score}</span>
                </div>
              </div>
            ))}
          </div>
          <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '16px', fontWeight: 600, color: p.textBright }}>Kabir Sawant</div>
            <div style={{ fontSize: '34px', fontWeight: 600, color: p.terraAccent }}>55%</div>
            <div style={{ fontSize: '12px', color: p.textMuted }}>Integrity Score</div>
            {[['Left exam tab', '-10'], ['No face in view', '-10'], ['Looked away', '-5']].map(([e, pen]) => (
              <div key={e} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', padding: '7px 0', borderBottom: `1px solid ${p.borderSoft}` }}>
                <span style={{ color: p.text2 }}>{e}</span><strong style={{ color: p.terraAccent }}>{pen}</strong>
              </div>
            ))}
            <div style={{ marginTop: 'auto', padding: '10px', borderRadius: '99px', background: p.heroBg2, color: '#dce4ef', textAlign: 'center', fontSize: '13px', fontWeight: 600 }}>Send Warning</div>
          </div>
        </div>
      </AdminShell>
    );
  }

  if (id === 'admin-students') {
    return (
      <AdminShell p={p} active="Students" title="Students" subtitle="186 active in 7 batches">
        <div style={{ display: 'flex', gap: '6px' }}>
          {['All', 'Class 8', 'Class 9', 'Class 10', 'Needs help', 'Overdue fees'].map((f, i) => (
            <span key={f} style={{ padding: '7px 13px', borderRadius: '99px', fontSize: '12.5px', fontWeight: 600, background: i === 0 ? p.navActiveBg : p.surface, color: i === 0 ? p.textBright : p.textMuted, border: `1px solid ${p.border}` }}>{f}</span>
          ))}
        </div>
        <div style={{ ...card, padding: '8px 18px' }}>
          {[
            ['Aarav Patil', 'Class 10', '64%', '94%', 'Due 31 Dec', p.heroBg],
            ['Ananya Rao', 'Class 10', '82%', '98%', 'Paid', p.sageBg],
            ['Ishaan Kulkarni', 'Class 10', '31%', '72%', 'Overdue', p.terraBg],
            ['Meera Iyer', 'Class 9', '91%', '100%', 'Paid', p.sageBg],
          ].map(([name, cls, m, att, fee, fbg], idx) => (
            <div key={String(name)} style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr 0.8fr 0.9fr', alignItems: 'center', padding: '12px 0', borderBottom: idx < 3 ? `1px solid ${p.borderSoft}` : 'none' }}>
              <div><div style={{ fontSize: '13.5px', fontWeight: 600, color: p.textBright }}>{name}</div><div style={{ fontSize: '11.5px', color: p.textMuted }}>{cls}</div></div>
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: p.textBright }}>{m}</span>
              <span style={{ fontSize: '13.5px', color: p.text2 }}>{att}</span>
              <span style={{ fontSize: '11.5px', fontWeight: 600, padding: '4px 10px', borderRadius: '99px', background: String(fbg), color: p.textBright, width: 'fit-content' }}>{fee}</span>
            </div>
          ))}
        </div>
      </AdminShell>
    );
  }

  if (id === 'admin-exams') {
    return (
      <AdminShell p={p} active="Exams" title="Exams & Generator" subtitle="Create, assign & schedule tests">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '12px' }}>
          <div style={{ ...card, background: p.heroBg }}><div style={{ fontSize: '12.5px', color: '#9bb0c9' }}>Active Today</div><div style={{ fontSize: '30px', fontWeight: 600, color: p.textBright }}>3</div></div>
          <div style={card}><div style={{ fontSize: '12.5px', color: p.textMuted }}>Unassigned Drafts</div><div style={{ fontSize: '30px', fontWeight: 600, color: p.textBright }}>5</div></div>
          <div style={{ ...card, background: p.sageBg }}><div style={{ fontSize: '12.5px', color: '#9eb5a6' }}>Graded This Week</div><div style={{ fontSize: '30px', fontWeight: 600, color: '#cddbd2' }}>14</div></div>
        </div>
        <div style={card}>
          {['Science 1 Weekly Test · Class 10 · 40 Marks', 'Maths 1 Unit Test · Class 9 · 30 Marks', 'Science 2 Written Exam · Class 10 · 40 Marks'].map((e, i) => (
            <div key={e} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: i < 2 ? `1px solid ${p.borderSoft}` : 'none' }}>
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: p.textBright }}>{e}</span>
              <span style={{ fontSize: '12px', padding: '5px 12px', borderRadius: '99px', background: p.surface2, color: p.text }}>Open Report</span>
            </div>
          ))}
        </div>
      </AdminShell>
    );
  }

  if (id === 'admin-qb') {
    return (
      <AdminShell p={p} active="Question bank" title="Question Bank & Syllabus" subtitle="Competitive quality vaults">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
          <div style={card}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: p.textBright, marginBottom: '10px', display: 'flex', gap: '6px', alignItems: 'center' }}><List size={15} /> Subjects</div>
            {['MH-10-SCIT1 · Science 1', 'MH-10-MTH1 · Algebra', 'MH-9-SCIT · Science', 'CBSE-8-MGP1 · Ganit'].map((s, i) => (
              <div key={s} style={{ padding: '9px 12px', borderRadius: '12px', background: i === 0 ? p.navActiveBg : 'transparent', color: i === 0 ? p.textBright : p.text2, fontSize: '13px', marginBottom: '4px' }}>{s}</div>
            ))}
          </div>
          <div style={card}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: p.textBright, marginBottom: '10px' }}>Sample Vault Entries</div>
            {['MH-10-SCIT1-6-6.1-OSC-004 · Laws of refraction', 'MH-10-SCIT1-6-6.2-ONE-012 · Glass slab shift', 'MH-10-SCIT1-6-6.3-OAR-008 · Refractive index assertion'].map((q, i) => (
              <div key={q} style={{ padding: '11px 0', borderBottom: i < 2 ? `1px solid ${p.borderSoft}` : 'none', fontSize: '13px', color: p.text }}>{q}</div>
            ))}
          </div>
        </div>
      </AdminShell>
    );
  }

  if (id === 'admin-attendance') {
    return (
      <AdminShell p={p} active="Attendance" title="Attendance Sheet" subtitle="Class 10 · 25 December 2026">
        <div style={card}>
          {['Aarav Patil', 'Ananya Rao', 'Ishaan Kulkarni', 'Meera Iyer', 'Sara Shaikh'].map((name, i) => (
            <div key={name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '11px 0', borderBottom: i < 4 ? `1px solid ${p.borderSoft}` : 'none' }}>
              <span style={{ fontSize: '14px', fontWeight: 600, color: p.textBright }}>{name}</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                {['P', 'A', 'L'].map((st) => {
                  const on = (i === 2 && st === 'A') || (i !== 2 && st === 'P');
                  return (
                    <span key={st} style={{ width: '32px', height: '30px', borderRadius: '8px', display: 'grid', placeItems: 'center', fontSize: '12px', fontWeight: 600, background: on ? (st === 'A' ? p.terraBg : p.sageBg) : p.surface2, color: on ? (st === 'A' ? p.terraAccent : p.sageAccent) : p.textMuted, border: `1px solid ${p.border}` }}>{st}</span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </AdminShell>
    );
  }

  if (id === 'admin-fees') {
    return (
      <AdminShell p={p} active="Fees" title="Fees Manager" subtitle="Ledger, overdue alerts & receipts">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '12px' }}>
          <div style={{ ...card, background: p.sageBg }}><div style={{ fontSize: '12.5px', color: '#9eb5a6' }}>Collected</div><div style={{ fontSize: '28px', fontWeight: 600, color: '#cddbd2' }}>₹6,84,000</div></div>
          <div style={{ ...card, background: p.terraBg }}><div style={{ fontSize: '12.5px', color: '#b29790' }}>Overdue</div><div style={{ fontSize: '28px', fontWeight: 600, color: '#d6c6c1' }}>₹54,000</div></div>
          <div style={card}><div style={{ fontSize: '12.5px', color: p.textMuted }}>Students Due</div><div style={{ fontSize: '28px', fontWeight: 600, color: p.textBright }}>12</div></div>
        </div>
        <div style={card}>
          {[['Ishaan Kulkarni', '₹9,000 overdue', p.terraAccent], ['Sara Shaikh', '₹4,500 overdue', p.terraAccent], ['Aarav Patil', '₹4,500 due 31 Dec', p.infoAccent]].map(([n, s, c], i) => (
            <div key={String(n)} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: i < 2 ? `1px solid ${p.borderSoft}` : 'none' }}>
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: p.textBright }}>{n}</span>
              <span style={{ fontSize: '13px', fontWeight: 600, color: String(c) }}>{s}</span>
            </div>
          ))}
        </div>
      </AdminShell>
    );
  }

  if (id === 'admin-reports') {
    return (
      <AdminShell p={p} active="Reports" title="Reports & Remediation" subtitle="Intervention queue, LQ & integrity">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div style={card}>
            <div style={{ fontSize: '15px', fontWeight: 600, color: p.textBright, marginBottom: '10px' }}>Learning Quotient (LQ) Summary</div>
            {[['Class 8', '74%'], ['Class 9', '61%'], ['Class 10', '69%']].map(([c, v]) => (
              <div key={c} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: `1px solid ${p.borderSoft}`, fontSize: '13.5px' }}>
                <span style={{ color: p.text2 }}>{c}</span><strong style={{ color: p.textBright }}>{v}</strong>
              </div>
            ))}
          </div>
          <div style={{ ...card, background: p.plumBg }}>
            <div style={{ fontSize: '15px', fontWeight: 600, color: '#d8d2e6', marginBottom: '10px' }}>Remediation Priority</div>
            <div style={{ fontSize: '13px', color: '#aca2c2', lineHeight: 1.55 }}>8 students below 50% mastery require targeted 2-set adaptive practice this week.</div>
          </div>
        </div>
      </AdminShell>
    );
  }

  if (id === 'admin-chat') {
    return (
      <AdminShell p={p} active="Chat & Notices" title="Notices & Live Chat" subtitle="Class groups & parent DMs">
        <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: '12px' }}>
          <div style={card}>
            {['Class 10 Batch', 'Class 9 Batch', 'DM · Parent (Aarav)'].map((c, i) => (
              <div key={c} style={{ padding: '10px 12px', borderRadius: '12px', background: i === 0 ? p.navActiveBg : 'transparent', color: i === 0 ? p.textBright : p.text2, fontSize: '13px', marginBottom: '4px' }}>{c}</div>
            ))}
          </div>
          <div style={card}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: p.textBright, marginBottom: '10px' }}>Class 10 Batch Announcement</div>
            <div style={{ padding: '12px 14px', borderRadius: '14px', background: p.surface2, fontSize: '13px', color: p.text }}>Reminder: Science 1 weekly test starts Monday at 5:00 PM IST.</div>
          </div>
        </div>
      </AdminShell>
    );
  }

  // admin-settings
  return (
    <AdminShell p={p} active="Settings" title="System Settings & Audit" subtitle="Maintenance, cost guard & backups">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <div style={{ ...card, background: p.sageBg }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600, color: '#cddbd2' }}><Shield size={16} /> Cost Guard Active</div>
          <div style={{ fontSize: '12.5px', color: '#9eb5a6', marginTop: '6px' }}>Real-time payload ceiling 30 KB • Zero idle proctoring streaming</div>
        </div>
        <div style={card}>
          <div style={{ fontSize: '14px', fontWeight: 600, color: p.textBright }}>Pre-Mutation Snapshot Engine</div>
          <div style={{ fontSize: '12.5px', color: p.textMuted, marginTop: '6px' }}>All bulk updates automatically backed up before write.</div>
        </div>
      </div>
    </AdminShell>
  );
}
