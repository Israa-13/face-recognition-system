import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

export default function Login() {
  const nav = useNavigate();
  const [status, setStatus]           = useState('idle');
  const [result, setResult]           = useState(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const detectRef = useRef(null);
  const scanRef   = useRef(null);

  // ── Continuous face detection ────────────────────────
  useEffect(() => {
    detectRef.current = setInterval(async () => {
      try {
        const { data } = await axios.post('http://localhost:5000/detect');
        setFaceDetected(data.face_detected);
      } catch { setFaceDetected(false); }
    }, 150);
    return () => clearInterval(detectRef.current);
  }, []);

  // ── Auto-scan when face detected ─────────────────────
  useEffect(() => {
    if (faceDetected && status === 'idle') startScan();
  }, [faceDetected, status]);

  function startScan() {
    setStatus('scanning');
    setResult(null);
    let attempts = 0;
    scanRef.current = setInterval(async () => {
      attempts++;
      try {
        const { data } = await axios.post('http://localhost:5000/login');
        if (data.success) {
          clearInterval(scanRef.current);
          setResult(data);
          setStatus('success');
          setTimeout(() => { setStatus('idle'); setResult(null); }, 3000);
        } else if (attempts >= 6) {
          clearInterval(scanRef.current);
          setResult(data);
          setStatus('fail');
          setTimeout(() => { setStatus('idle'); setResult(null); }, 2500);
        }
      } catch {
        clearInterval(scanRef.current);
        setStatus('idle');
      }
    }, 800);
  }

  useEffect(() => () => clearInterval(scanRef.current), []);

  const OVAL_W = 260, OVAL_H = 320;
  const cx = OVAL_W / 2, cy = OVAL_H / 2;
  const rx = 108, ry = 140;
  const circ = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));

  const ringColor = status === 'success' ? 'var(--success)'
                  : status === 'fail'    ? 'var(--danger)'
                  : faceDetected         ? 'var(--accent)'
                  :                        'rgba(255,255,255,0.15)';

  const statusText = {
    idle:     faceDetected ? 'Face detected — scanning…' : 'Position your face',
    scanning: 'Scanning…',
    success:  `Welcome, ${result?.name} ✓`,
    fail:     'Face not recognised',
  }[status];

  return (
    <div className="page" style={{
      gap: '1.5rem',
      alignItems: 'center',
      textAlign: 'center',
      width: '100%'
    }}>
      {/* Header */}
      <div style={{ width: '100%', maxWidth: 400, display: 'flex',
                    alignItems: 'center', gap: '1rem' }}>
        <button className="btn" style={{ padding: '0.5rem 1rem' }}
                onClick={() => nav('/')}>← back</button>
        <p className="tag">face id login</p>
      </div>

      {/* Oval */}
      <div style={{ position: 'relative', width: OVAL_W, height: OVAL_H }}>
        <div style={{
          position: 'absolute', inset: 0,
          clipPath: `ellipse(${rx}px ${ry}px at ${cx}px ${cy}px)`,
          overflow: 'hidden'
        }}>
          <img src="http://localhost:5000/stream" alt="camera"
               style={{ width: '100%', height: '100%',
                        objectFit: 'cover', transform: 'scaleX(-1)' }} />
        </div>

        <svg width={OVAL_W} height={OVAL_H} style={{ position: 'absolute', inset: 0 }}>
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry}
                   fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2.5"/>
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry}
                   fill="none" stroke={ringColor} strokeWidth="2.5"
                   strokeDasharray={status === 'scanning'
                     ? `${circ * 0.25} ${circ}` : `${circ} 0`}
                   strokeLinecap="round"
                   style={{
                     transform: 'rotate(-90deg)',
                     transformOrigin: `${cx}px ${cy}px`,
                     transition: 'stroke 0.4s',
                     animation: status === 'scanning'
                       ? 'spin 1.2s linear infinite' : 'none'
                   }}/>
        </svg>

        {/* Success / fail overlay */}
        {(status === 'success' || status === 'fail') && (
          <div style={{
            position: 'absolute', inset: 0,
            clipPath: `ellipse(${rx}px ${ry}px at ${cx}px ${cy}px)`,
            background: status === 'success'
              ? 'rgba(0,255,163,0.18)' : 'rgba(255,77,109,0.18)',
            display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: '3rem',
            animation: 'fadeIn 0.3s ease'
          }}>
            {status === 'success' ? '✓' : '✕'}
          </div>
        )}
      </div>

      {/* Status text */}
      <p style={{
        fontFamily: 'var(--font-head)', fontSize: '1.1rem',
        color: status === 'success' ? 'var(--success)'
             : status === 'fail'    ? 'var(--danger)'
             : 'var(--text)',
        transition: 'color 0.3s'
      }}>
        {statusText}
      </p>

      {result?.score && (
        <p style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>
          confidence: {result.score}
        </p>
      )}

      <style>{`
        @keyframes spin {
          from { stroke-dashoffset: 0; }
          to   { stroke-dashoffset: -${circ}; }
        }
        @keyframes fadeIn { from{opacity:0} to{opacity:1} }
      `}</style>
    </div>
  );
}