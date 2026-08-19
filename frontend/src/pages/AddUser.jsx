import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const ANGLES = [
  { label: 'Look straight ahead',  key: 'center' },
  { label: 'Turn your head left',  key: 'left'   },
  { label: 'Turn your head right', key: 'right'  },
  { label: 'Tilt your head up',    key: 'up'     },
  { label: 'Tilt your head down',  key: 'down'   },
];

const HOLD_FRAMES  = 40;   // ~4s of stable detection before capture
const COOLDOWN_MS  = 2000; // 2s gap between captures to let you move

export default function AddUser() {
  const nav = useNavigate();
  const [step, setStep]                 = useState('scan');
  const [angleIdx, setAngleIdx]         = useState(0);
  const [captures, setCaptures]         = useState([]);
  const [faceDetected, setFaceDetected] = useState(false);
  const [capturing, setCapturing]       = useState(false);
  const [inCooldown, setInCooldown]     = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [countdown, setCountdown]       = useState(0);
  const [name, setName]                 = useState('');
  const [error, setError]               = useState('');
  const [saving, setSaving]             = useState(false);
  const detectInterval = useRef(null);
  const holdInterval   = useRef(null);
  const holdCount      = useRef(0);

  // ── Face detection polling ───────────────────────────
  useEffect(() => {
    if (step !== 'scan') return;
    detectInterval.current = setInterval(async () => {
      try {
        const { data } = await axios.post('http://localhost:5000/detect');
        setFaceDetected(data.face_detected);
      } catch { setFaceDetected(false); }
    }, 100);
    return () => clearInterval(detectInterval.current);
  }, [step]);

  // ── Hold-to-capture logic ────────────────────────────
  useEffect(() => {
    if (step !== 'scan' || capturing || inCooldown) return;
    clearInterval(holdInterval.current);

    if (faceDetected) {
      holdInterval.current = setInterval(() => {
        holdCount.current += 1;
        const progress = Math.round((holdCount.current / HOLD_FRAMES) * 100);
        setHoldProgress(progress);
        setCountdown(Math.ceil(((HOLD_FRAMES - holdCount.current) / HOLD_FRAMES) * 4));
        if (holdCount.current >= HOLD_FRAMES) {
          clearInterval(holdInterval.current);
          holdCount.current = 0;
          setHoldProgress(0);
          setCountdown(0);
          doCapture();
        }
      }, 100);
    } else {
      holdCount.current = 0;
      setHoldProgress(0);
      setCountdown(0);
    }
    return () => clearInterval(holdInterval.current);
  }, [faceDetected, step, capturing, inCooldown]);

  async function doCapture() {
    setCapturing(true);
    setError('');
    try {
      const { data } = await axios.post('http://localhost:5000/capture');
      if (!data.success) {
        setError(data.message);
        setCapturing(false);
        return;
      }
      const updated = [...captures, {
        preview:   data.face_preview,
        embedding: data.embedding
      }];
      setCaptures(updated);

      if (updated.length >= ANGLES.length) {
        clearInterval(detectInterval.current);
        setCapturing(false);
        setStep('name');
      } else {
        // Cooldown — gives you time to move to the next angle
        setInCooldown(true);
        setCapturing(false);
        setAngleIdx(updated.length);
        setTimeout(() => setInCooldown(false), COOLDOWN_MS);
      }
    } catch {
      setError('Capture failed. Make sure Flask is running.');
      setCapturing(false);
    }
  }

  async function register() {
    if (!name.trim()) { setError('Please enter your name.'); return; }
    setSaving(true);
    setError('');
    try {
      const { data } = await axios.post('http://localhost:5000/register', {
        name:       name.trim(),
        embeddings: captures.map(c => c.embedding),
      });
      if (data.success) setStep('success');
      else setError(data.error || 'Registration failed.');
    } catch (err) {
      setError('Could not reach server. Is Flask running?');
    } finally { setSaving(false); }
  }

  // ── SVG ring ─────────────────────────────────────────
  const OVAL_W = 260, OVAL_H = 320;
  const cx = OVAL_W / 2, cy = OVAL_H / 2;
  const rx = 108, ry = 140;
  const circ = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  const holdDash = (holdProgress / 100) * circ;

  // ── Success screen ───────────────────────────────────
  if (step === 'success') return (
    <div className="page" style={{ gap: '1.5rem', textAlign: 'center' }}>
      <div style={{
        width: 80, height: 80, borderRadius: '50%',
        background: 'var(--success)', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        fontSize: '2rem', animation: 'popIn 0.4s ease'
      }}>✓</div>
      <p style={{ fontFamily: 'var(--font-head)', fontSize: '1.4rem' }}>
        Face ID set up for <span style={{ color: 'var(--accent)' }}>{name}</span>
      </p>
      <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
        {captures.length} angles captured
      </p>
      <button className="btn primary" onClick={() => nav('/')}>Done</button>
      <style>{`@keyframes popIn{from{transform:scale(0)}to{transform:scale(1)}}`}</style>
    </div>
  );

  // ── Name entry screen ────────────────────────────────
  if (step === 'name') return (
    <div className="page" style={{ gap: '1.5rem', maxWidth: 400, width: '100%', textAlign: 'center' }}>
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginBottom: '0.5rem' }}>
        {captures.map((c, i) => (
          <img key={i} src={c.preview} alt=""
               style={{ width: 48, height: 48, borderRadius: '50%',
                        objectFit: 'cover', border: '2px solid var(--accent)' }} />
        ))}
      </div>
      <p className="tag">all angles captured — enter your name</p>
      <input
        autoFocus
        value={name}
        onChange={e => setName(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && register()}
        placeholder="Your name"
        style={{
          width: '100%', background: 'var(--surface)',
          border: '1px solid var(--border)', borderRadius: 6,
          padding: '0.9rem 1.2rem', color: 'var(--text)',
          fontFamily: 'var(--font-mono)', fontSize: '1rem', outline: 'none'
        }}
        onFocus={e => e.target.style.borderColor = 'var(--accent)'}
        onBlur={e => e.target.style.borderColor = 'var(--border)'}
      />
      {error && <p style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>{error}</p>}
      <button className="btn primary" style={{ width: '100%', padding: '0.9rem' }}
              onClick={register} disabled={saving}>
        {saving ? 'Saving…' : 'Create Face ID'}
      </button>
    </div>
  );

  // ── Main scan screen ─────────────────────────────────
  const currentAngle = ANGLES[angleIdx];
  return (
    <div className="page" style={{ gap: '1.5rem', maxWidth: 400, width: '100%',
                                   alignItems: 'center', textAlign: 'center' }}>
      {/* Header */}
      <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button className="btn" style={{ padding: '0.5rem 1rem' }}
                onClick={() => nav('/')}>← back</button>
        <p className="tag">set up face id · {angleIdx + 1} of {ANGLES.length}</p>
      </div>

      {/* Oval camera */}
      <div style={{ position: 'relative', width: OVAL_W, height: OVAL_H }}>
        <div style={{
          position: 'absolute', inset: 0,
          clipPath: `ellipse(${rx}px ${ry}px at ${cx}px ${cy}px)`,
          overflow: 'hidden'
        }}>
          <img src="http://localhost:5000/stream" alt="camera"
               style={{ width: '100%', height: '100%', objectFit: 'cover',
                        transform: 'scaleX(-1)' }} />
        </div>

        <svg width={OVAL_W} height={OVAL_H} style={{ position: 'absolute', inset: 0 }}>
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry}
                   fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3"/>
          {/* Completed segments */}
          {captures.map((_, i) => (
            <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry}
                     fill="none" stroke="var(--success)" strokeWidth="3"
                     strokeDasharray={`${circ / ANGLES.length - 4} ${circ}`}
                     strokeDashoffset={-(i / ANGLES.length) * circ}
                     style={{ transform: 'rotate(-90deg)',
                              transformOrigin: `${cx}px ${cy}px` }}/>
          ))}
          {/* Hold progress arc */}
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry}
                   fill="none"
                   stroke={inCooldown ? 'var(--success)'
                          : faceDetected ? 'var(--accent)'
                          : 'rgba(255,255,255,0.2)'}
                   strokeWidth="3"
                   strokeDasharray={`${inCooldown ? circ / ANGLES.length - 4 : holdDash} ${circ}`}
                   strokeDashoffset={-(captures.length / ANGLES.length) * circ}
                   style={{ transform: 'rotate(-90deg)',
                            transformOrigin: `${cx}px ${cy}px`,
                            transition: 'stroke 0.3s' }}/>
        </svg>

        {/* Cooldown flash */}
        {inCooldown && (
          <div style={{
            position: 'absolute', inset: 0,
            clipPath: `ellipse(${rx}px ${ry}px at ${cx}px ${cy}px)`,
            background: 'rgba(0,255,163,0.2)',
            animation: 'fadeOut 0.6s ease forwards'
          }}/>
        )}

        {/* Countdown number inside oval */}
        {!inCooldown && faceDetected && holdProgress > 0 && (
          <div style={{
            position: 'absolute', bottom: 32, left: '50%',
            transform: 'translateX(-50%)',
            fontFamily: 'var(--font-head)', fontSize: '1.8rem',
            color: 'var(--accent)', fontWeight: 800,
            textShadow: '0 0 12px var(--accent)'
          }}>
            {countdown}
          </div>
        )}
      </div>

      {/* Instruction */}
      <div>
        <p style={{ fontFamily: 'var(--font-head)', fontSize: '1.3rem', fontWeight: 600 }}>
          {inCooldown ? 'Got it! Get ready…' : currentAngle.label}
        </p>
        <p style={{ color: 'var(--muted)', fontSize: '0.8rem', marginTop: '0.4rem' }}>
          {inCooldown    ? `Next: ${ANGLES[angleIdx].label}`
           : capturing   ? 'Capturing…'
           : faceDetected ? 'Hold still…'
           :                'Position your face in the oval'}
        </p>
      </div>

      {/* Progress dots */}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        {ANGLES.map((_, i) => (
          <div key={i} style={{
            width: 8, height: 8, borderRadius: '50%',
            background: i < captures.length ? 'var(--success)'
                      : i === angleIdx ? 'var(--accent)'
                      : 'var(--border)',
            transition: 'background 0.3s'
          }}/>
        ))}
      </div>

      {error && <p style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>{error}</p>}

      <style>{`
        @keyframes fadeOut { from{opacity:1} to{opacity:0} }
      `}</style>
    </div>
  );
}