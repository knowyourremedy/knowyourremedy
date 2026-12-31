const card = {
  background: '#fffdf8',
  border: '1px solid #efe6d8',
  borderRadius: 14,
  padding: '8px 9px 9px',
  boxShadow: '0 6px 14px rgba(70, 52, 32, .07)',
  minHeight: 118,
} as const;

function ScanArt() {
  return (
    <div style={{ position: 'relative', width: 62, height: 44 }}>
      <div style={{ position: 'absolute', left: 0, bottom: 2, width: 38, height: 28, background: '#fff', border: '1px solid #d7cfc2', borderRadius: 3, display: 'flex', alignItems: 'stretch', justifyContent: 'center', gap: 1.5, padding: '4px' }}>
        {[2, 1, 2, 3, 1, 2, 1, 2, 3, 2, 1].map((width, index) => (
          <i key={index} style={{ display: 'block', width, background: width === 3 ? 'transparent' : '#1a2e27' }} />
        ))}
      </div>
      <div style={{ position: 'absolute', right: 0, top: 0, width: 28, height: 44, border: '2px solid #2d4a3e', borderRadius: 6, background: 'rgba(244,250,246,.92)', boxShadow: '0 2px 6px rgba(45,74,62,.16)' }}>
        <span style={{ position: 'absolute', left: 8, right: 8, top: 3, height: 2, borderRadius: 2, background: '#2d4a3e' }} />
        <span style={{ position: 'absolute', left: 4, right: 4, top: 18, height: 2, background: '#C5623C' }} />
      </div>
    </div>
  );
}

function GradeArt() {
  const pill = { borderRadius: 999, padding: '2px 6px', fontSize: 9, fontWeight: 750 } as const;
  return (
    <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap', justifyContent: 'center' }}>
      <span style={{ ...pill, background: '#27ae60', color: '#fff' }}>Clean</span>
      <span style={{ ...pill, background: '#c4a035', color: '#1a2e27' }}>Usable</span>
      <span style={{ ...pill, background: '#c0392b', color: '#fff' }}>Not clean</span>
    </div>
  );
}

function CabinetArt() {
  return (
    <div style={{ width: 62, height: 44, border: '3px solid #c49662', borderRadius: 7, background: 'linear-gradient(#f3dcbb, #e4c49a)', position: 'relative', boxShadow: 'inset 0 0 0 2px #f7ead6' }}>
      <img src="/cabinet/container-bottle.webp" alt="" style={{ position: 'absolute', left: 10, bottom: 3, height: 30, width: 18, objectFit: 'contain' }} />
      <img src="/cabinet/container-jar.webp" alt="" style={{ position: 'absolute', left: 32, bottom: 3, height: 30, width: 18, objectFit: 'contain' }} />
      <span style={{ position: 'absolute', right: -7, top: -8, width: 18, height: 18, borderRadius: '50%', background: '#f9e6da', border: '1px solid #edd0bf', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="4.2" cy="5.2" r="1.5" fill="#C5623C" />
          <circle cx="8" cy="3.8" r="1.5" fill="#C5623C" />
          <circle cx="11.8" cy="5.2" r="1.5" fill="#C5623C" />
          <ellipse cx="8" cy="10.2" rx="3.3" ry="2.6" fill="#C5623C" />
        </svg>
      </span>
    </div>
  );
}

function DealsArt() {
  return (
    <svg width="58" height="34" viewBox="0 0 58 34" aria-hidden="true">
      <path d="M16 2h38a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H16L3 17 16 2z" fill="#e5f6ec" stroke="#0C9B57" strokeWidth="1.8" />
      <circle cx="14.5" cy="17" r="2.4" fill="#fffdf8" stroke="#0C9B57" strokeWidth="1.4" />
      <text x="34" y="22.5" textAnchor="middle" fontSize="15" fontWeight="800" fill="#0B6B3C">$</text>
    </svg>
  );
}

export default function SignupFeatureCards({ deals, compact }: { deals: boolean; compact?: boolean }) {
  const cards = [
    { key: 'scan', color: '#2d4a3e', title: 'Scan any bottle', line: 'Barcode or ingredient label, graded in seconds.', art: <ScanArt /> },
    { key: 'grades', color: '#187C86', title: "Know what's inside", line: 'Every grade backed by sources like the FDA and EFSA.', art: <GradeArt /> },
    { key: 'cabinet', color: '#C5623C', title: 'A Cabinet for everyone', line: 'Each family member gets one, dogs included.', art: <CabinetArt />, wide: !deals },
    ...(deals ? [{ key: 'deals', color: '#0C9B57', title: 'Deal$ on clean picks', line: 'Sales on products that grade Clean.', art: <DealsArt /> }] : []),
  ];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
      {cards.map((item) => (
        <article
          key={item.key}
          style={{
            ...card,
            minHeight: item.wide ? 0 : compact ? 96 : 118,
            padding: compact ? '7px 8px 8px' : card.padding,
            gridColumn: item.wide ? '1 / -1' : undefined,
            display: item.wide ? 'grid' : 'block',
            gridTemplateColumns: item.wide ? '72px 1fr' : undefined,
            gap: item.wide ? 10 : undefined,
            alignItems: item.wide ? 'center' : undefined,
          }}
        >
          <div style={{ height: item.wide ? 52 : compact ? 36 : 46, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: item.wide ? 0 : compact ? 4 : 6 }}>
            {item.art}
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: compact ? 12 : 13, lineHeight: 1.2, fontWeight: 750, color: item.color }}>{item.title}</h2>
            <p style={{ margin: '3px 0 0', color: '#4d5852', fontSize: compact ? 10.5 : 11, lineHeight: 1.28 }}>{item.line}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
