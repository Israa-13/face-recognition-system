import { useNavigate } from 'react-router-dom';

export default function Home() {
  const nav = useNavigate();
  return (
    <div className="page" style={{ gap: '3rem' }}>
      <div style={{ textAlign: 'center' }}>
        <p className="tag" style={{ marginBottom: '1rem' }}>facial recognition system</p>
        <h1 style={{ fontFamily: 'var(--font-head)', fontSize: 'clamp(2.5rem,6vw,5rem)',
                     fontWeight: 800, lineHeight: 1, letterSpacing: '-0.02em' }}>
          FACE<span style={{ color: 'var(--accent)' }}>ID</span>
        </h1>
        <p style={{ color: 'var(--muted)', marginTop: '1rem', fontSize: '0.85rem' }}>
          local · private · real-time
        </p>
      </div>

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button className="btn primary" style={{ fontSize: '1rem', padding: '1rem 2.5rem' }}
                onClick={() => nav('/add-user')}>
          + Add User
        </button>
        <button className="btn" style={{ fontSize: '1rem', padding: '1rem 2.5rem' }}
                onClick={() => nav('/login')}>
          → Login
        </button>
      </div>

      <div style={{ position: 'fixed', inset: 0, zIndex: -1, overflow: 'hidden', pointerEvents: 'none' }}>
        {[...Array(6)].map((_, i) => (
          <div key={i} style={{
            position: 'absolute',
            width: `${120 + i * 60}px`, height: `${120 + i * 60}px`,
            border: '1px solid',
            borderColor: i % 2 === 0 ? 'var(--accent)' : 'var(--accent2)',
            borderRadius: '50%',
            top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            opacity: 0.04 + i * 0.015,
            animation: `pulse ${3 + i}s ease-in-out infinite alternate`
          }} />
        ))}
        <style>{`@keyframes pulse { from{transform:translate(-50%,-50%) scale(1)} to{transform:translate(-50%,-50%) scale(1.06)} }`}</style>
      </div>
    </div>
  );
}