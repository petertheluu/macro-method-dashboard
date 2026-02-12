'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';

const STAGES = [
  { key: 'ad-optin', label: 'Ad → Opt-In', color: '#3B82F6', icon: '📢' },
  { key: 'optin-checkout', label: 'Opt-In → Checkout', color: '#8B5CF6', icon: '📝' },
  { key: 'checkout-purchase', label: 'Checkout → Purchase', color: '#10B981', icon: '💳' },
  { key: 'order-bumps', label: 'Order Bumps', color: '#F59E0B', icon: '➕' },
  { key: 'upsell1-ds1', label: 'Upsell 1 / DS1', color: '#EF4444', icon: '⬆️' },
  { key: 'upsell2', label: 'Upsell 2 (MitoBurn)', color: '#EC4899', icon: '🔥' },
  { key: 'booking', label: 'Booking Page', color: '#6366F1', icon: '📅' },
];

const STATUS_MAP = {
  Planned: { bg: '#F0F4FF', text: '#4361EE', border: '#C7D2FE', dot: '#4361EE' },
  Running: { bg: '#FFF8E1', text: '#E6A817', border: '#FFE082', dot: '#E6A817' },
  Won: { bg: '#ECFDF5', text: '#059669', border: '#A7F3D0', dot: '#059669' },
  Lost: { bg: '#FEF2F2', text: '#DC2626', border: '#FECACA', dot: '#DC2626' },
  Inconclusive: { bg: '#F3F4F6', text: '#6B7280', border: '#D1D5DB', dot: '#6B7280' },
};

const FUNNEL_STEPS = [
  { step: '1', name: 'Ad → Link Click', offer: 'Ad Creative', metric: 'CTR', stage: 'ad-optin' },
  { step: '2', name: 'Link Click → Opt-In', offer: 'Free (Name + Email)', metric: 'Opt-in Rate', stage: 'ad-optin' },
  { step: '3', name: 'Opt-In → Checkout', offer: 'Macro Method $27', metric: 'Page-to-Cart', stage: 'optin-checkout' },
  { step: '4', name: 'Checkout → Purchase', offer: '$27 Base', metric: 'Checkout CVR', stage: 'checkout-purchase' },
  { step: '5a', name: 'Order Bump 1', offer: '7-Day Metabolism Makeover — $7', metric: 'OB1 Take Rate', stage: 'order-bumps' },
  { step: '5b', name: 'Order Bump 2', offer: 'Hormone Food Guide — $17', metric: 'OB2 Take Rate', stage: 'order-bumps' },
  { step: '5c', name: 'Order Bump 3', offer: 'Supplement Guide — $14', metric: 'OB3 Take Rate', stage: 'order-bumps' },
  { step: '6a', name: 'Upsell 1', offer: 'DFY Meal Prep — $97', metric: 'US1 Take Rate', stage: 'upsell1-ds1' },
  { step: '6b', name: 'Downsell 1', offer: 'Meal Prep Cookbook — $27', metric: 'DS1 Take Rate', stage: 'upsell1-ds1' },
  { step: '7', name: 'Upsell 2', offer: 'MitoBurn — $147', metric: 'US2 Take Rate', stage: 'upsell2' },
  { step: '8', name: 'Booking Page', offer: 'Implementation Call (Free)', metric: 'Booking Rate', stage: 'booking' },
  { step: '9', name: 'Confirmation → Show', offer: '15-min Setter Call', metric: 'Show Rate', stage: 'booking' },
];

// ── Tiny Components ───────────────────────────────────────────
function StatusPill({ status }) {
  const s = STATUS_MAP[status] || STATUS_MAP.Planned;
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: s.bg, color: s.text, border: `1px solid ${s.border}`, padding: '3px 10px', borderRadius: 99, fontSize: 11, fontWeight: 600, letterSpacing: 0.2 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: s.dot }} />{status}</span>;
}
function ImpactTag({ impact }) {
  const c = { CVR: '#3B82F6', AOV: '#F59E0B', Both: '#8B5CF6' }[impact] || '#6B7280';
  return <span style={{ fontSize: 10, fontWeight: 700, color: c, background: c + '12', padding: '2px 8px', borderRadius: 4, letterSpacing: 0.5 }}>{impact}</span>;
}
function ScoreBar({ value, color = '#3B82F6' }) {
  return <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>{[1,2,3,4,5].map(i => <div key={i} style={{ width: 14, height: 6, borderRadius: 2, background: i <= value ? color : '#E5E7EB', transition: 'background 0.2s' }} />)}<span style={{ fontSize: 10, color: '#9CA3AF', marginLeft: 4, fontWeight: 600 }}>{value}/5</span></div>;
}
function NavTab({ active, label, count, onClick }) {
  return <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 18px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: active ? 700 : 500, cursor: 'pointer', background: active ? '#1E293B' : 'transparent', color: active ? '#fff' : '#64748B', transition: 'all 0.2s', whiteSpace: 'nowrap' }}>{label}{count !== undefined && <span style={{ fontSize: 10, fontWeight: 700, background: active ? 'rgba(255,255,255,0.2)' : '#E2E8F0', color: active ? '#fff' : '#64748B', padding: '1px 7px', borderRadius: 99 }}>{count}</span>}</button>;
}
function Field({ label, value, onChange, type = 'text', options, rows = 2 }) {
  const base = { width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #E2E8F0', fontSize: 12, color: '#1E293B', background: '#fff', boxSizing: 'border-box', outline: 'none', fontFamily: 'inherit' };
  return <div style={{ marginTop: 8 }}><label style={{ fontSize: 10, color: '#94A3B8', fontWeight: 700, display: 'block', marginBottom: 3, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</label>{type === 'textarea' ? <textarea value={value || ''} onChange={e => onChange(e.target.value)} rows={rows} style={{ ...base, resize: 'vertical' }} /> : type === 'select' ? <select value={value || ''} onChange={e => onChange(e.target.value)} style={{ ...base, background: '#fff' }}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select> : <input type={type} value={value || ''} onChange={e => onChange(e.target.value)} style={base} />}</div>;
}
function SliderField({ label, value, onChange, color }) {
  return <div style={{ marginTop: 8 }}><label style={{ fontSize: 10, color: '#94A3B8', fontWeight: 700, display: 'flex', justifyContent: 'space-between', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label} <span style={{ color, fontWeight: 800 }}>{value}/5</span></label><div style={{ display: 'flex', gap: 4 }}>{[1,2,3,4,5].map(i => <button key={i} onClick={() => onChange(i)} style={{ flex: 1, height: 28, borderRadius: 5, border: i <= value ? 'none' : '1px solid #E2E8F0', background: i <= value ? color : '#F8FAFC', color: i <= value ? '#fff' : '#94A3B8', fontSize: 11, fontWeight: 700, cursor: 'pointer', transition: 'all 0.15s' }}>{i}</button>)}</div></div>;
}

// ── EPC Hero ──────────────────────────────────────────────────
function EPCHero({ cvr, aov, loading }) {
  const epc = (cvr / 100) * aov;
  const gap = 4.5 - epc;
  const pct = Math.min((epc / 4.5) * 100, 100);
  const hasData = cvr > 0 && aov > 0;

  return (
    <div style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)', borderRadius: 16, padding: '28px 32px', marginBottom: 24, position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.03) 1px, transparent 0)', backgroundSize: '24px 24px', pointerEvents: 'none' }} />
      <div style={{ position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 4 }}>North Star</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#F8FAFC', letterSpacing: -0.5 }}>Earnings Per Click</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 8, padding: '6px 14px', border: '1px solid rgba(255,255,255,0.08)' }}>
            <span style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Target</span>
            <span style={{ fontSize: 20, fontWeight: 800, color: '#3B82F6' }}>$4.50</span>
          </div>
        </div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '30px 0', color: '#475569', fontSize: 14 }}>Loading metrics from Google Sheets...</div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr auto 1fr', gap: 0, alignItems: 'stretch', marginBottom: 20 }}>
              <div style={{ background: 'rgba(59,130,246,0.1)', borderRadius: 12, padding: '20px 24px', border: '1px solid rgba(59,130,246,0.2)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}><div style={{ fontSize: 10, fontWeight: 700, color: '#3B82F6', textTransform: 'uppercase', letterSpacing: 1 }}>Conversion Rate</div><ImpactTag impact="CVR" /></div>
                <div style={{ fontSize: 36, fontWeight: 800, color: '#3B82F6', letterSpacing: -1, lineHeight: 1, marginBottom: 8 }}>{hasData ? `${cvr.toFixed(2)}%` : '—'}</div>
                <div style={{ fontSize: 11, color: '#475569' }}>Buyers ÷ Unique Link Clicks</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 12px' }}><span style={{ fontSize: 24, fontWeight: 300, color: '#475569' }}>×</span></div>
              <div style={{ background: 'rgba(245,158,11,0.1)', borderRadius: 12, padding: '20px 24px', border: '1px solid rgba(245,158,11,0.2)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}><div style={{ fontSize: 10, fontWeight: 700, color: '#F59E0B', textTransform: 'uppercase', letterSpacing: 1 }}>Average Order Value</div><ImpactTag impact="AOV" /></div>
                <div style={{ fontSize: 36, fontWeight: 800, color: '#F59E0B', letterSpacing: -1, lineHeight: 1, marginBottom: 8 }}>{hasData ? `$${aov.toFixed(2)}` : '—'}</div>
                <div style={{ fontSize: 11, color: '#475569' }}>Total Revenue ÷ Buyers</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 12px' }}><span style={{ fontSize: 24, fontWeight: 300, color: '#475569' }}>=</span></div>
              <div style={{ background: hasData ? (epc >= 4.5 ? 'rgba(16,185,129,0.1)' : 'rgba(248,250,252,0.06)') : 'rgba(248,250,252,0.04)', borderRadius: 12, padding: '20px 24px', border: `1px solid ${hasData ? (epc >= 4.5 ? 'rgba(16,185,129,0.3)' : 'rgba(255,255,255,0.1)') : 'rgba(255,255,255,0.06)'}`, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>EPC</div>
                <div style={{ fontSize: 42, fontWeight: 800, color: hasData ? (epc >= 4.5 ? '#10B981' : '#F8FAFC') : '#334155', letterSpacing: -2, lineHeight: 1 }}>{hasData ? `$${epc.toFixed(2)}` : '—'}</div>
                {hasData && <div style={{ fontSize: 12, fontWeight: 600, color: epc >= 4.5 ? '#10B981' : gap <= 1.5 ? '#F59E0B' : '#EF4444', marginTop: 8 }}>{epc >= 4.5 ? '✓ ON TARGET' : `$${gap.toFixed(2)} gap to target`}</div>}
              </div>
            </div>
            {hasData && <div><div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ fontSize: 10, color: '#64748B', fontWeight: 600 }}>Progress to $4.50</span><span style={{ fontSize: 10, color: '#94A3B8', fontWeight: 700 }}>{pct.toFixed(0)}%</span></div><div style={{ height: 6, background: '#1E293B', borderRadius: 99, overflow: 'hidden', border: '1px solid #334155' }}><div style={{ height: '100%', width: `${pct}%`, background: epc >= 4.5 ? 'linear-gradient(90deg, #10B981, #34D399)' : pct > 60 ? 'linear-gradient(90deg, #F59E0B, #FBBF24)' : 'linear-gradient(90deg, #EF4444, #F87171)', borderRadius: 99, transition: 'width 0.6s ease' }} /></div></div>}
          </>
        )}
      </div>
    </div>
  );
}

// ── Test Card ─────────────────────────────────────────────────
function TestCard({ test, rowIndex, onUpdate, stageColor }) {
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleUpdate = async (updated) => {
    onUpdate(updated);
    setSaving(true);
    try {
      await fetch('/api/sheets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'test', rowIndex, data: updated }),
      });
    } catch (e) { console.error('Save failed:', e); }
    setSaving(false);
  };

  return (
    <div style={{ background: '#fff', borderRadius: 10, border: '1px solid #E2E8F0', marginBottom: 6, overflow: 'hidden', borderLeft: `3px solid ${stageColor}`, transition: 'box-shadow 0.2s' }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.06)'} onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}>
      <div onClick={() => setExpanded(!expanded)} style={{ display: 'grid', gridTemplateColumns: '1fr 110px 70px 70px 32px', alignItems: 'center', padding: '12px 16px', cursor: 'pointer', gap: 8 }}>
        <div><div style={{ fontWeight: 600, fontSize: 13, color: '#1E293B', lineHeight: 1.3 }}>{test.name || 'Untitled Test'}</div><div style={{ fontSize: 11, color: '#94A3B8', marginTop: 1 }}>{test.startDate && `Started ${test.startDate}`}{saving && ' • Saving...'}</div></div>
        <StatusPill status={test.status} />
        <ImpactTag impact={test.impact} />
        <span style={{ fontSize: 13, fontWeight: 700, color: test.status === 'Won' ? '#059669' : test.status === 'Lost' ? '#DC2626' : '#94A3B8', textAlign: 'right' }}>{test.lift || '—'}</span>
        <span style={{ fontSize: 14, color: '#CBD5E1', transition: 'transform 0.2s', transform: expanded ? 'rotate(180deg)' : 'none', textAlign: 'center' }}>▾</span>
      </div>
      {expanded && (
        <div style={{ padding: '0 16px 16px', borderTop: '1px solid #F1F5F9' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
            <Field label="Test Name" value={test.name} onChange={v => handleUpdate({ ...test, name: v })} />
            <Field label="Funnel Stage" value={test.stage} onChange={v => handleUpdate({ ...test, stage: v })} type="select" options={STAGES.map(s => ({ value: s.key, label: s.label }))} />
          </div>
          <Field label="Hypothesis" value={test.hypothesis} onChange={v => handleUpdate({ ...test, hypothesis: v })} type="textarea" />
          <Field label="What We Changed" value={test.whatChanged} onChange={v => handleUpdate({ ...test, whatChanged: v })} type="textarea" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
            <Field label="Benchmark (Control)" value={test.benchmark} onChange={v => handleUpdate({ ...test, benchmark: v })} />
            <Field label="Test Result" value={test.result} onChange={v => handleUpdate({ ...test, result: v })} />
            <Field label="Lift / Drop" value={test.lift} onChange={v => handleUpdate({ ...test, lift: v })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 10 }}>
            <Field label="Impacts" value={test.impact} onChange={v => handleUpdate({ ...test, impact: v })} type="select" options={[{ value: 'CVR', label: 'CVR' }, { value: 'AOV', label: 'AOV' }, { value: 'Both', label: 'Both' }]} />
            <Field label="Status" value={test.status} onChange={v => handleUpdate({ ...test, status: v })} type="select" options={Object.keys(STATUS_MAP).map(s => ({ value: s, label: s }))} />
            <Field label="Start Date" value={test.startDate} onChange={v => handleUpdate({ ...test, startDate: v })} type="date" />
            <Field label="End Date" value={test.endDate} onChange={v => handleUpdate({ ...test, endDate: v })} type="date" />
          </div>
          <Field label="Notes & Learnings" value={test.notes} onChange={v => handleUpdate({ ...test, notes: v })} type="textarea" />
        </div>
      )}
    </div>
  );
}

// ── Funnel Overview ───────────────────────────────────────────
function FunnelOverview() {
  const [rates, setRates] = useState({});
  return <div><div style={{ marginBottom: 16 }}><h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#1E293B' }}>Funnel Map</h3><p style={{ margin: '2px 0 0', fontSize: 12, color: '#94A3B8' }}>Your funnel at a glance — track current vs target rates at each stage</p></div><div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{FUNNEL_STEPS.map((step, i) => { const stageInfo = STAGES.find(s => s.key === step.stage); const color = stageInfo?.color || '#6B7280'; return <div key={step.step} style={{ display: 'grid', gridTemplateColumns: '36px 1fr 1fr 120px 120px', alignItems: 'center', gap: 8, padding: '10px 14px', background: i % 2 === 0 ? '#fff' : '#F8FAFC', borderRadius: 8, border: '1px solid #F1F5F9' }}><span style={{ fontSize: 12, fontWeight: 800, color, textAlign: 'center' }}>{step.step}</span><div><div style={{ fontSize: 13, fontWeight: 600, color: '#1E293B' }}>{step.name}</div><div style={{ fontSize: 11, color: '#94A3B8' }}>{step.offer}</div></div><div style={{ fontSize: 11, color: '#64748B' }}>{step.metric}</div><div><label style={{ fontSize: 9, color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>Current</label><input type="text" placeholder="0.0%" value={rates[`${step.step}-current`] || ''} onChange={e => setRates({ ...rates, [`${step.step}-current`]: e.target.value })} style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #E2E8F0', fontSize: 12, fontWeight: 600, color: '#1E293B', boxSizing: 'border-box', outline: 'none' }} /></div><div><label style={{ fontSize: 9, color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>Target</label><input type="text" placeholder="0.0%" value={rates[`${step.step}-target`] || ''} onChange={e => setRates({ ...rates, [`${step.step}-target`]: e.target.value })} style={{ width: '100%', padding: '6px 8px', borderRadius: 5, border: '1px solid #E2E8F0', fontSize: 12, fontWeight: 600, color: '#3B82F6', boxSizing: 'border-box', outline: 'none' }} /></div></div>; })}</div></div>;
}

// ── Backlog Card ──────────────────────────────────────────────
function BacklogCard({ item, rowIndex, stageInfo, onUpdate }) {
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const score = item.ease * item.importance * item.likelihood;
  const scoreColor = score >= 60 ? '#059669' : score >= 30 ? '#F59E0B' : '#94A3B8';

  const handleUpdate = async (fields) => {
    const updated = { ...item, ...fields };
    onUpdate(item.id, fields);
    setSaving(true);
    try {
      await fetch('/api/sheets', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'backlog', rowIndex, data: updated }) });
    } catch (e) { console.error('Save failed:', e); }
    setSaving(false);
  };

  return (
    <div style={{ background: '#fff', borderRadius: 10, border: '1px solid #E2E8F0', marginBottom: 6, overflow: 'hidden', borderLeft: `3px solid ${stageInfo?.color || '#94A3B8'}` }}>
      <div onClick={() => setExpanded(!expanded)} style={{ display: 'grid', gridTemplateColumns: '1fr 90px 90px 90px 60px 80px 32px', alignItems: 'center', padding: '12px 14px', cursor: 'pointer', gap: 6 }}>
        <div><div style={{ fontSize: 13, fontWeight: 600, color: '#1E293B' }}>{item.idea || 'Untitled idea'}</div><div style={{ fontSize: 10, color: '#94A3B8' }}>{stageInfo?.label}{saving && ' • Saving...'}</div></div>
        <ScoreBar value={item.ease} color="#10B981" /><ScoreBar value={item.importance} color="#F59E0B" /><ScoreBar value={item.likelihood} color="#3B82F6" />
        <span style={{ fontSize: 16, fontWeight: 800, color: scoreColor, textAlign: 'center' }}>{score}</span>
        <span style={{ fontSize: 10, fontWeight: 600, color: item.status === 'Ready' ? '#059669' : item.status === 'In Test Log' ? '#3B82F6' : '#94A3B8', background: item.status === 'Ready' ? '#ECFDF5' : item.status === 'In Test Log' ? '#EFF6FF' : '#F3F4F6', padding: '3px 8px', borderRadius: 4, textAlign: 'center' }}>{item.status}</span>
        <span style={{ fontSize: 14, color: '#CBD5E1', transition: 'transform 0.2s', transform: expanded ? 'rotate(180deg)' : 'none', textAlign: 'center' }}>▾</span>
      </div>
      {expanded && (
        <div style={{ padding: '0 14px 14px', borderTop: '1px solid #F1F5F9' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
            <Field label="Test Idea" value={item.idea} onChange={v => handleUpdate({ idea: v })} />
            <Field label="Funnel Stage" value={item.stage} onChange={v => handleUpdate({ stage: v })} type="select" options={STAGES.map(s => ({ value: s.key, label: s.label }))} />
          </div>
          <Field label="Hypothesis" value={item.hypothesis} onChange={v => handleUpdate({ hypothesis: v })} type="textarea" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 10, marginTop: 8 }}>
            <SliderField label="Ease of Test" value={item.ease} onChange={v => handleUpdate({ ease: v })} color="#10B981" />
            <SliderField label="Importance" value={item.importance} onChange={v => handleUpdate({ importance: v })} color="#F59E0B" />
            <SliderField label="Likelihood of Winning" value={item.likelihood} onChange={v => handleUpdate({ likelihood: v })} color="#3B82F6" />
            <Field label="Status" value={item.status} onChange={v => handleUpdate({ status: v })} type="select" options={[{ value: 'Idea', label: 'Idea' }, { value: 'Ready', label: 'Ready to Test' }, { value: 'In Test Log', label: 'In Test Log' }, { value: 'Parked', label: 'Parked' }]} />
          </div>
        </div>
      )}
    </div>
  );
}

// ── Test Backlog Container ────────────────────────────────────
function TestBacklog({ backlog, setBacklog }) {
  const addIdea = async () => {
    const newItem = { id: backlog.length + 1, stage: 'ad-optin', idea: '', hypothesis: '', ease: 3, importance: 3, likelihood: 3, status: 'Idea' };
    setBacklog([...backlog, newItem]);
    try {
      await fetch('/api/sheets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'backlog', data: newItem }) });
    } catch (e) { console.error('Add failed:', e); }
  };
  const update = (id, fields) => setBacklog(backlog.map(b => b.id === id ? { ...b, ...fields } : b));
  const sorted = [...backlog].sort((a, b) => (b.ease * b.importance * b.likelihood) - (a.ease * a.importance * a.likelihood));

  return <div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
      <div><h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#1E293B' }}>Test Backlog</h3><p style={{ margin: '2px 0 0', fontSize: 12, color: '#94A3B8' }}>Score = Ease × Importance × Likelihood — higher = do first</p></div>
      <button onClick={addIdea} style={{ background: '#1E293B', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>+ Add Idea</button>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px 90px 90px 60px 80px 32px', gap: 6, padding: '8px 14px', marginBottom: 4 }}>{['IDEA','EASE','IMPORTANCE','LIKELIHOOD','SCORE','STATUS',''].map(h => <span key={h} style={{ fontSize: 9, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</span>)}</div>
    {sorted.map((item, i) => <BacklogCard key={item.id} item={item} rowIndex={backlog.indexOf(item)} stageInfo={STAGES.find(s => s.key === item.stage)} onUpdate={update} />)}
    {backlog.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: '#CBD5E1' }}><div style={{ fontSize: 28, marginBottom: 8 }}>💡</div><div style={{ fontSize: 13, fontWeight: 600, color: '#94A3B8' }}>No ideas yet — click &quot;+ Add Idea&quot;</div></div>}
  </div>;
}

// ── Main Dashboard ────────────────────────────────────────────
export default function Dashboard() {
  const [tab, setTab] = useState('tests');
  const [loading, setLoading] = useState(true);
  const [cvr, setCvr] = useState(0);
  const [aov, setAov] = useState(0);
  const [tests, setTests] = useState([]);
  const [backlog, setBacklog] = useState([]);
  const [stageFilter, setStageFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/sheets');
      const data = await res.json();
      if (data.cvr !== undefined) setCvr(data.cvr < 1 ? data.cvr * 100 : data.cvr); // Handle both decimal (0.042) and percentage (4.2) formats
      if (data.aov !== undefined) setAov(data.aov);
      if (data.tests) setTests(data.tests);
      if (data.backlog) setBacklog(data.backlog);
    } catch (e) { console.error('Fetch failed:', e); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const stats = useMemo(() => {
    const w = tests.filter(t => t.status === 'Won').length;
    const l = tests.filter(t => t.status === 'Lost').length;
    return { total: tests.length, won: w, lost: l, running: tests.filter(t => t.status === 'Running').length, winRate: w + l > 0 ? Math.round((w / (w + l)) * 100) : 0 };
  }, [tests]);

  const filteredTests = useMemo(() => tests.filter(t => (stageFilter === 'all' || t.stage === stageFilter) && (statusFilter === 'all' || t.status === statusFilter)), [tests, stageFilter, statusFilter]);
  const groupedTests = useMemo(() => { const g = {}; STAGES.forEach(s => { g[s.key] = []; }); filteredTests.forEach(t => { if (g[t.stage]) g[t.stage].push(t); }); return g; }, [filteredTests]);

  const addTest = async () => {
    const newTest = { id: tests.length + 1, testNum: `T-${String(tests.length + 1).padStart(3, '0')}`, stage: 'ad-optin', name: '', hypothesis: '', whatChanged: '', benchmark: '', result: '', lift: '', impact: 'CVR', status: 'Planned', startDate: '', endDate: '', notes: '' };
    setTests([...tests, newTest]);
    try {
      await fetch('/api/sheets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'test', data: newTest }) });
    } catch (e) { console.error('Add test failed:', e); }
  };

  const updateTest = (updated) => setTests(tests.map(t => t.id === updated.id ? updated : t));

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto', padding: '20px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: '#1E293B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🧪</div>
            <div><div style={{ fontSize: 18, fontWeight: 800, color: '#1E293B', letterSpacing: -0.5 }}>Macro Method</div><div style={{ fontSize: 11, color: '#94A3B8', fontWeight: 500 }}>Funnel Testing Dashboard</div></div>
          </div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            {[{ label: 'Tests', val: stats.total, color: '#1E293B' }, { label: 'Running', val: stats.running, color: '#F59E0B' }, { label: 'Won', val: stats.won, color: '#059669' }, { label: 'Win Rate', val: `${stats.winRate}%`, color: '#8B5CF6' }].map(({ label, val, color }) => <div key={label} style={{ textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, color, lineHeight: 1 }}>{val}</div><div style={{ fontSize: 9, color: '#94A3B8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</div></div>)}
            <button onClick={fetchData} style={{ background: 'none', border: '1px solid #E2E8F0', borderRadius: 7, padding: '6px 12px', fontSize: 11, color: '#64748B', cursor: 'pointer', fontWeight: 600 }}>↻ Refresh</button>
          </div>
        </div>

        <EPCHero cvr={cvr} aov={aov} loading={loading} />

        <div style={{ display: 'flex', gap: 4, marginBottom: 20, background: '#E2E8F0', borderRadius: 10, padding: 3 }}>
          <NavTab active={tab === 'tests'} label="Test Log" count={stats.total} onClick={() => setTab('tests')} />
          <NavTab active={tab === 'funnel'} label="Funnel Map" onClick={() => setTab('funnel')} />
          <NavTab active={tab === 'backlog'} label="Test Backlog" count={backlog.length} onClick={() => setTab('backlog')} />
        </div>

        {tab === 'tests' && <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <select value={stageFilter} onChange={e => setStageFilter(e.target.value)} style={{ padding: '7px 12px', borderRadius: 7, border: '1px solid #E2E8F0', fontSize: 12, background: '#fff', color: '#1E293B', fontWeight: 500 }}><option value="all">All Stages</option>{STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ padding: '7px 12px', borderRadius: 7, border: '1px solid #E2E8F0', fontSize: 12, background: '#fff', color: '#1E293B', fontWeight: 500 }}><option value="all">All Statuses</option>{Object.keys(STATUS_MAP).map(s => <option key={s}>{s}</option>)}</select>
              <span style={{ fontSize: 11, color: '#94A3B8', alignSelf: 'center' }}>{filteredTests.length} test{filteredTests.length !== 1 ? 's' : ''}</span>
            </div>
            <button onClick={addTest} style={{ background: '#1E293B', color: '#fff', border: 'none', padding: '8px 18px', borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>+ New Test</button>
          </div>
          {STAGES.map(stage => { const st = groupedTests[stage.key]; if (!st || st.length === 0) return null; return <div key={stage.key} style={{ marginBottom: 16 }}><div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, padding: '6px 0' }}><span style={{ fontSize: 16 }}>{stage.icon}</span><span style={{ fontSize: 13, fontWeight: 700, color: stage.color, textTransform: 'uppercase', letterSpacing: 0.5 }}>{stage.label}</span><span style={{ fontSize: 10, color: '#94A3B8', fontWeight: 600 }}>({st.length})</span></div>{st.map(test => <TestCard key={test.id} test={test} rowIndex={tests.indexOf(test)} stageColor={stage.color} onUpdate={updateTest} />)}</div>; })}
          {filteredTests.length === 0 && !loading && <div style={{ textAlign: 'center', padding: 48, color: '#CBD5E1' }}><div style={{ fontSize: 32, marginBottom: 8 }}>🧪</div><div style={{ fontSize: 14, fontWeight: 600, color: '#94A3B8' }}>{tests.length === 0 ? 'No tests yet — click "+ New Test" to start' : 'No tests match your filters'}</div></div>}
        </div>}

        {tab === 'funnel' && <FunnelOverview />}
        {tab === 'backlog' && <TestBacklog backlog={backlog} setBacklog={setBacklog} />}
      </div>
    </div>
  );
}
