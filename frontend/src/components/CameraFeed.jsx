export default function CameraFeed({ style }) {
  return (
    <div style={{ position: 'relative', ...style }}>
      <img
        src="http://localhost:5000/stream"
        alt="camera feed"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          transform: 'scaleX(-1)'   // unmirror
        }}
      />
      {[
        { top: 0, left: 0, borderTop: '2px solid var(--accent)', borderLeft: '2px solid var(--accent)' },
        { top: 0, right: 0, borderTop: '2px solid var(--accent)', borderRight: '2px solid var(--accent)' },
        { bottom: 0, left: 0, borderBottom: '2px solid var(--accent)', borderLeft: '2px solid var(--accent)' },
        { bottom: 0, right: 0, borderBottom: '2px solid var(--accent)', borderRight: '2px solid var(--accent)' },
      ].map((s, i) => (
        <div key={i} style={{ position: 'absolute', width: 24, height: 24, ...s }} />
      ))}
    </div>
  );
}