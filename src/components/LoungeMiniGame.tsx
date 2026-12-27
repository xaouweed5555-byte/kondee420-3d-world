import React, { useEffect, useRef, useState } from 'react';
import { storeAudio } from '../audio/storeAudio.ts';

interface Props {
  onClose: () => void;
  onUnlockDiscount: (percent: number, code: string) => void;
}

type Mode = 'ARCADE' | 'WHEEL';

interface SmokeRing {
  x: number;
  y: number;
  vy: number;
  radius: number;
  power: number; // 0..1
  sweet: boolean;
  alpha: number;
  scored: boolean;
}

interface TerpeneTarget {
  x: number;
  y: number;
  vx: number;
  radius: number;
  label: string;
  color: string;
  points: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
}

const WHEEL_SLICES = [
  { label: 'ลด 10%', color: '#10b981', discount: 10, code: 'WHEEL420X' },
  { label: 'ลด 5%', color: '#0ea5e9', discount: 5, code: 'CHILL5' },
  { label: 'หมุนฟรี!', color: '#8b5cf6', discount: 0, code: '' },
  { label: 'ลด 7%', color: '#f59e0b', discount: 7, code: 'TERPENE7' },
  { label: 'ลด 5%', color: '#14b8a6', discount: 5, code: 'LOUNGE5' },
  { label: 'ลด 12%!', color: '#ec4899', discount: 12, code: 'JACKPOT420' },
  { label: 'ลด 5%', color: '#6366f1', discount: 5, code: 'GREEN5' },
  { label: 'ลด 8%', color: '#22c55e', discount: 8, code: 'VIP8OFF' }
];

export function LoungeMiniGame({ onClose, onUnlockDiscount }: Props) {
  const [mode, setMode] = useState<Mode>('ARCADE');

  // Arcade state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [arcadePhase, setArcadePhase] = useState<'READY' | 'PLAYING' | 'DONE'>('READY');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(25);
  const [feedback, setFeedback] = useState('กดค้างเพื่อดึงควัน • ปล่อยตอนแถบสีทองเพื่อเป่าวงแหวนเข้าเป้า!');

  const holdingRef = useRef(false);
  const chargeRef = useRef(0);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const ringsRef = useRef<SmokeRing[]>([]);
  const targetsRef = useRef<TerpeneTarget[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const bubblesRef = useRef<Bubble[]>([]);
  const lastBubbleSfx = useRef(0);

  // Wheel state
  const wheelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelAngleRef = useRef(0);
  const wheelVelRef = useRef(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelResult, setWheelResult] = useState<(typeof WHEEL_SLICES)[number] | null>(null);

  const spawnTargets = () => {
    targetsRef.current = [
      { x: 110, y: 78, vx: 1.55, radius: 34, label: '🍋 Limonene', color: '#facc15', points: 100 },
      { x: 310, y: 132, vx: -1.95, radius: 30, label: '🌲 Pinene', color: '#34d399', points: 130 },
      { x: 200, y: 184, vx: 2.35, radius: 26, label: '🍇 Myrcene', color: '#c084fc', points: 160 }
    ];
  };

  const startArcade = () => {
    scoreRef.current = 0;
    comboRef.current = 0;
    chargeRef.current = 0;
    holdingRef.current = false;
    ringsRef.current = [];
    sparksRef.current = [];
    bubblesRef.current = [];
    spawnTargets();
    setScore(0);
    setCombo(0);
    setTimeLeft(25);
    setFeedback('🫧 กดค้างปุ่มดึงควัน — ปล่อยตอนแถบทอง (Sweet Spot) ให้วงแหวนทะลุเป้า!');
    setArcadePhase('PLAYING');
  };

  const fireSmokeRing = () => {
    if (arcadePhase !== 'PLAYING') return;
    const power = chargeRef.current;
    chargeRef.current = 0;
    if (power < 0.14) return;

    const sweet = power >= 0.52 && power <= 0.86;
    const overheated = power > 0.92;
    if (overheated) {
      comboRef.current = 0;
      setCombo(0);
      setFeedback('🔥 ร้อนเกินไป! ควันแตก ปล่อยก่อนถึงขีดแดงนะ!');
      storeAudio.playSitSofa();
      return;
    }

    storeAudio.playChatPop();
    ringsRef.current.push({
      x: 220,
      y: 256,
      vy: sweet ? -4.8 : -3.7,
      radius: sweet ? 24 : 17,
      power,
      sweet,
      alpha: 1,
      scored: false
    });
  };

  // Arcade Countdown Timer
  useEffect(() => {
    if (mode !== 'ARCADE' || arcadePhase !== 'PLAYING') return;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          holdingRef.current = false;
          setArcadePhase('DONE');
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [mode, arcadePhase]);

  // 60FPS Canvas Animation Loop for Cloud Ring Arcade!
  useEffect(() => {
    if (mode !== 'ARCADE') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;

    const render = () => {
      raf = requestAnimationFrame(render);
      const W = canvas.width;
      const H = canvas.height;
      const now = performance.now();

      // Atmospheric deep botanical gradient background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0a1816');
      bg.addColorStop(0.65, '#102421');
      bg.addColorStop(1, '#1a1510');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle glowing lounge grid dots
      ctx.fillStyle = 'rgba(52, 211, 153, 0.08)';
      for (let gx = 20; gx < W; gx += 32) {
        for (let gy = 20; gy < H - 70; gy += 32) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      // Charge logic & water bubbles when holding!
      if (arcadePhase === 'PLAYING' && holdingRef.current) {
        chargeRef.current = Math.min(1, chargeRef.current + 0.022);
        if (Math.random() < 0.45) {
          bubblesRef.current.push({
            x: 202 + Math.random() * 36,
            y: 316,
            r: 2.5 + Math.random() * 4,
            vy: -1.2 - Math.random() * 1.4
          });
        }
        if (now - lastBubbleSfx.current > 120) {
          lastBubbleSfx.current = now;
          storeAudio.playWaterBubble();
        }
      }

      // Move & draw floating Terpene Bonus Hoops
      for (const t of targetsRef.current) {
        t.x += t.vx;
        if (t.x < 55 || t.x > W - 55) t.vx *= -1;

        ctx.save();
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 4;
        ctx.shadowColor = t.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.ellipse(t.x, t.y, t.radius, t.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 12px "Kanit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(t.label, t.x, t.y - t.radius * 0.55 - 4);
        ctx.restore();
      }

      // Update & draw Smoke Rings + Hit Detection
      for (let i = ringsRef.current.length - 1; i >= 0; i--) {
        const r = ringsRef.current[i];
        r.y += r.vy;
        r.radius += 0.25;
        r.alpha = Math.max(0, r.alpha - 0.011);

        // Check collision with Terpene Hoops
        for (const t of targetsRef.current) {
          if (!r.scored && Math.abs(r.y - t.y) < 16 && Math.abs(r.x - t.x) < t.radius + r.radius * 0.55) {
            r.scored = true;
            comboRef.current += 1;
            const mult = Math.min(4, 1 + Math.floor(comboRef.current / 2));
            const bonus = (r.sweet ? t.points + 50 : t.points) * mult;
            scoreRef.current += bonus;
            setScore(scoreRef.current);
            setCombo(comboRef.current);
            setFeedback(
              `${r.sweet ? '✨ SWEET SPOT!' : '💨 โดนเป้า!'} ${t.label} +${bonus}${mult > 1 ? ` (COMBO x${mult}!)` : ''}`
            );
            storeAudio.playComboChime(comboRef.current);

            for (let s = 0; s < 16; s++) {
              const ang = (s / 16) * Math.PI * 2;
              sparksRef.current.push({
                x: t.x,
                y: t.y,
                vx: Math.cos(ang) * (1.8 + Math.random() * 2.4),
                vy: Math.sin(ang) * (1.8 + Math.random() * 2.4),
                color: t.color,
                life: 1
              });
            }
          }
        }

        // Draw glowing smoke ring
        ctx.save();
        ctx.globalAlpha = r.alpha;
        ctx.strokeStyle = r.sweet ? '#fde68a' : '#a7f3d0';
        ctx.lineWidth = r.sweet ? 6 : 4;
        ctx.shadowColor = r.sweet ? '#f59e0b' : '#34d399';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (r.y < -20 || r.alpha <= 0.02) {
          if (!r.scored && arcadePhase === 'PLAYING') {
            comboRef.current = 0;
            setCombo(0);
          }
          ringsRef.current.splice(i, 1);
        }
      }

      // Draw sparks
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= 0.035;
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (sp.life <= 0) sparksRef.current.splice(i, 1);
      }

      // Draw Stylized Glass Bubbler / E-Rig at Bottom Center!
      ctx.save();
      // Base chamber
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(192, 278, 56, 46, 18);
      ctx.fill();
      ctx.stroke();

      // Animated turquoise water inside chamber
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.roundRect(195, 298, 50, 23, 12);
      ctx.fill();

      // Bubbling water particles
      for (let i = bubblesRef.current.length - 1; i >= 0; i--) {
        const b = bubblesRef.current[i];
        b.y += b.vy;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.8)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        if (b.y < 294) bubblesRef.current.splice(i, 1);
      }

      // Glass neck
      ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.beginPath();
      ctx.roundRect(208, 248, 24, 34, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Charge Bar (Right side vertical sweet-spot gauge)
      const barX = W - 34;
      const barY = 76;
      const barH = 210;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.roundRect(barX, barY, 16, barH, 8);
      ctx.fill();

      // Sweet Spot golden zone (52%..86%)
      const sweetTop = barY + barH * (1 - 0.86);
      const sweetHeight = barH * (0.86 - 0.52);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.fillRect(barX + 1, sweetTop, 14, sweetHeight);

      // Overheat red top
      ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.fillRect(barX + 1, barY + 1, 14, barH * 0.08);

      // Live fill level
      const ch = chargeRef.current;
      const fillH = barH * ch;
      ctx.fillStyle = ch > 0.92 ? '#ef4444' : ch >= 0.52 ? '#facc15' : '#34d399';
      ctx.beginPath();
      ctx.roundRect(barX + 2, barY + barH - fillH, 12, fillH, 6);
      ctx.fill();
    };

    render();
    return () => cancelAnimationFrame(raf);
  }, [mode, arcadePhase]);

  // 60FPS Canvas Animation Loop for Terpene Prize Wheel!
  useEffect(() => {
    if (mode !== 'WHEEL') return;
    const canvas = wheelCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;

    const renderWheel = () => {
      raf = requestAnimationFrame(renderWheel);
      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2;
      const cy = H / 2;
      const R = 128;

      if (wheelVelRef.current > 0.002) {
        wheelAngleRef.current += wheelVelRef.current;
        wheelVelRef.current *= 0.982;
        if (wheelVelRef.current <= 0.002) {
          wheelVelRef.current = 0;
          setWheelSpinning(false);
          // Determine winning slice at top pointer (-PI/2)
          const sliceArc = (Math.PI * 2) / WHEEL_SLICES.length;
          const norm = (((-Math.PI / 2 - wheelAngleRef.current) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const idx = Math.floor(norm / sliceArc) % WHEEL_SLICES.length;
          const prize = WHEEL_SLICES[idx];
          setWheelResult(prize);
          storeAudio.playCheckoutScan();
        }
      }

      ctx.clearRect(0, 0, W, H);
      const sliceArc = (Math.PI * 2) / WHEEL_SLICES.length;

      WHEEL_SLICES.forEach((s, i) => {
        const a0 = wheelAngleRef.current + i * sliceArc;
        const a1 = a0 + sliceArc;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R, a0, a1);
        ctx.closePath();
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a0 + sliceArc / 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 14px "Kanit", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.label, R - 14, 0);
        ctx.restore();
      });

      // Center hub
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = '800 13px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('420', cx, cy + 1);

      // Top Golden Pointer
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - R - 10);
      ctx.lineTo(cx + 12, cy - R - 10);
      ctx.lineTo(cx, cy - R + 14);
      ctx.closePath();
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
    };

    renderWheel();
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  const spinWheel = () => {
    if (wheelSpinning) return;
    setWheelResult(null);
    setWheelSpinning(true);
    wheelVelRef.current = 0.32 + Math.random() * 0.22;
    storeAudio.playAddToCart();
  };

  const claimArcadeCoupon = () => {
    if (score >= 450) {
      storeAudio.playCheckoutScan();
      onUnlockDiscount(10, 'CLOUDKING10');
    } else if (score >= 200) {
      storeAudio.playAddToCart();
      onUnlockDiscount(5, 'CHILL420');
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card small" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 11.5, color: '#34d399', fontWeight: 700 }}>🛋️ CHILL & PLAY LOUNGE</div>
            <h2 style={{ fontSize: 19 }}>🌿 CLOUD LAB 420 ARCADE</h2>
          </div>
          <button id="btn-close-minigame" className="close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="social-tabs" style={{ marginBottom: 12 }}>
          <button
            id="tab-mg-arcade"
            className={`social-tab ${mode === 'ARCADE' ? 'active' : ''}`}
            onClick={() => setMode('ARCADE')}
          >
            💨 เป่าวงแหวน Cloud Ring
          </button>
          <button
            id="tab-mg-wheel"
            className={`social-tab ${mode === 'WHEEL' ? 'active' : ''}`}
            onClick={() => setMode('WHEEL')}
          >
            🎰 วงล้อลุ้นคูปอง 420
          </button>
        </div>

        {mode === 'ARCADE' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13.5,
                fontWeight: 700,
                background: 'rgba(255,255,255,0.05)',
                padding: '6px 12px',
                borderRadius: 10
              }}
            >
              <span>🏆 คะแนน: <b style={{ color: '#4ade80' }}>{score}</b></span>
              <span>🔥 Combo: <b style={{ color: '#fbbf24' }}>x{Math.max(1, combo)}</b></span>
              <span>⏱️ {timeLeft} วิ</span>
            </div>

            <canvas
              ref={canvasRef}
              width={440}
              height={330}
              style={{
                width: '100%',
                borderRadius: 14,
                border: '1px solid rgba(52, 211, 153, 0.35)',
                touchAction: 'none'
              }}
            />

            <div style={{ fontSize: 12.5, color: '#fde68a', textAlign: 'center', minHeight: 20 }}>
              {feedback}
            </div>

            {arcadePhase === 'READY' && (
              <button id="btn-start-rollmaster" className="btn btn-emerald" style={{ width: '100%' }} onClick={startArcade}>
                🎮 เริ่มเป่าวงแหวน! (25 วิ • ทำ 200+ รับคูปองลด 5–10%)
              </button>
            )}

            {arcadePhase === 'PLAYING' && (
              <button
                id="btn-cloud-pull"
                className="btn btn-gold"
                style={{ width: '100%', padding: 14, fontSize: 16 }}
                onPointerDown={() => (holdingRef.current = true)}
                onPointerUp={() => {
                  holdingRef.current = false;
                  fireSmokeRing();
                }}
                onPointerLeave={() => {
                  if (holdingRef.current) {
                    holdingRef.current = false;
                    fireSmokeRing();
                  }
                }}
              >
                🫧 กดค้างเพื่อดึงควัน — ปล่อยเพื่อเป่าวงแหวน!
              </button>
            )}

            {arcadePhase === 'DONE' && (
              <div style={{ width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#4ade80' }}>
                  {score >= 450
                    ? `👑 เทพสายควัน! (${score} แต้ม) ปลดล็อกคูปองลด 10%!`
                    : score >= 200
                    ? `🌿 สายเขียวตัวตึง! (${score} แต้ม) ปลดล็อกคูปองลด 5%!`
                    : `💨 ได้ ${score} แต้ม (ทำอีกนิดถึง 200 เพื่อรับคูปอง!)`}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-outline" style={{ flex: 1 }} onClick={startArcade}>
                    🔄 เล่นอีกรอบ
                  </button>
                  <button id="btn-claim-coupon" className="btn btn-emerald" style={{ flex: 1 }} onClick={claimArcadeCoupon}>
                    {score >= 200 ? '🎁 รับคูปองใช้ในตะกร้า!' : 'ปิดหน้าต่าง'}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
            <canvas ref={wheelCanvasRef} width={300} height={300} style={{ maxWidth: '100%' }} />

            {wheelResult && (
              <div
                style={{
                  width: '100%',
                  background: 'rgba(16,185,129,0.16)',
                  border: '1px solid #34d399',
                  borderRadius: 12,
                  padding: 10,
                  textAlign: 'center',
                  fontSize: 14,
                  fontWeight: 700
                }}
              >
                {wheelResult.discount > 0
                  ? `🎉 ยินดีด้วย! ได้คูปองส่วนลด ${wheelResult.discount}% (${wheelResult.code})`
                  : '✨ ได้สิทธิ์หมุนฟรีอีก 1 รอบ กดหมุนต่อได้เลย!'}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, width: '100%' }}>
              <button id="btn-spin-wheel" className="btn btn-gold" style={{ flex: 1 }} disabled={wheelSpinning} onClick={spinWheel}>
                {wheelSpinning ? '🎰 กำลังหมุน...' : '🎰 หมุนวงล้อเลย!'}
              </button>
              {wheelResult && wheelResult.discount > 0 && (
                <button
                  className="btn btn-emerald"
                  style={{ flex: 1 }}
                  onClick={() => {
                    onUnlockDiscount(wheelResult.discount, wheelResult.code);
                    onClose();
                  }}
                >
                  🎁 เก็บคูปอง -{wheelResult.discount}%
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
