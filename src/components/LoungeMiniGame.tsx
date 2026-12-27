import React, { useEffect, useRef, useState } from 'react';
import { storeAudio } from '../audio/storeAudio.ts';

interface Props {
  onClose: () => void;
  onUnlockDiscount: (percent: number, code: string) => void;
}

type Stage = 'MENU' | 'GRIND' | 'ROLL' | 'VAPE' | 'RESULT' | 'QUIZ';

const QUIZ_QUESTIONS = [
  {
    q: 'อุณหภูมิ "Sweet Spot" ที่นิยมใช้กับเครื่องอบสมุนไพร (Dry-Herb) เพื่อได้กลิ่นเทอร์ปีนชัดและควันนุ่มคือช่วงไหน?',
    options: ['120°C – 140°C', '185°C – 210°C', '290°C – 320°C', '60°C – 80°C'],
    answer: 1
  },
  {
    q: 'อุปกรณ์ตัวไหนต่อไปนี้เป็นสาย "E-Rig" สำหรับ Concentrates โดยเฉพาะ?',
    options: ['Puffco Peak Pro', 'Grinder 4 ชั้น', 'กระดาษโรล Raw', 'ตะแกรงสแตนเลส'],
    answer: 0
  },
  {
    q: 'ข้อดีหลักของการใช้ Dry-Herb Vaporizer แทนการเผาไหม้ตรงๆ คืออะไร?',
    options: [
      'ไม่ต้องชาร์จแบตตลอดชีวิต',
      'ดึงรสชาติและกลิ่นชัดกว่า ไม่เผาไหม้เป็นควันทาร์',
      'ใช้แทนไฟแช็กได้',
      'ทำให้น้ำแข็งไม่ละลาย'
    ],
    answer: 1
  }
];

export function LoungeMiniGame({ onClose, onUnlockDiscount }: Props) {
  const [stage, setStage] = useState<Stage>('MENU');
  const [score, setScore] = useState(0);

  // Stage 1: Grind Rush
  const [grindPct, setGrindPct] = useState(0);
  const [grindAngle, setGrindAngle] = useState(0);
  const [grindTime, setGrindTime] = useState(6.0);

  // Stage 2: Perfect Roll Timing
  const [rollNeedle, setRollNeedle] = useState(10);
  const rollDirRef = useRef(1);
  const [rollRound, setRollRound] = useState(1);
  const [rollFeedback, setRollFeedback] = useState('');

  // Stage 3: Vape Sweet Spot Temperature Control (190-212°C)
  const [temp, setTemp] = useState(170);
  const heatingRef = useRef(false);
  const [vapeTime, setVapeTime] = useState(6.0);
  const [sweetTicks, setSweetTicks] = useState(0);

  // Quiz mode
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizCorrect, setQuizCorrect] = useState(0);

  const resetAndStartRollMaster = () => {
    setScore(0);
    setGrindPct(0);
    setGrindAngle(0);
    setGrindTime(6.0);
    setRollRound(1);
    setRollFeedback('');
    setTemp(170);
    setVapeTime(6.0);
    setSweetTicks(0);
    heatingRef.current = false;
    setStage('GRIND');
  };

  // Stage 1 timer
  useEffect(() => {
    if (stage !== 'GRIND') return;
    const id = setInterval(() => {
      setGrindTime((t) => {
        if (t <= 0.1) {
          setStage('ROLL');
          return 0;
        }
        return Number((t - 0.1).toFixed(1));
      });
    }, 100);
    return () => clearInterval(id);
  }, [stage]);

  // Stage 2 needle sweep
  useEffect(() => {
    if (stage !== 'ROLL') return;
    const id = setInterval(() => {
      setRollNeedle((pos) => {
        let next = pos + rollDirRef.current * 4.4;
        if (next >= 96) {
          next = 96;
          rollDirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          rollDirRef.current = 1;
        }
        return next;
      });
    }, 24);
    return () => clearInterval(id);
  }, [stage]);

  // Stage 3 temp physics
  useEffect(() => {
    if (stage !== 'VAPE') return;
    const id = setInterval(() => {
      setTemp((cur) => {
        const delta = heatingRef.current ? 2.6 : -1.8;
        const next = Math.max(145, Math.min(240, cur + delta));
        if (next >= 190 && next <= 212) {
          setSweetTicks((s) => s + 1);
          setScore((sc) => sc + 3);
        }
        return next;
      });
      setVapeTime((t) => {
        if (t <= 0.08) {
          setStage('RESULT');
          return 0;
        }
        return Number((t - 0.08).toFixed(2));
      });
    }, 80);
    return () => clearInterval(id);
  }, [stage]);

  const handleGrindClick = () => {
    storeAudio.playChatPop();
    setGrindAngle((a) => a + 45);
    setGrindPct((p) => {
      const next = Math.min(100, p + 9);
      if (next >= 100) {
        const speedBonus = Math.round(grindTime * 18);
        setScore((s) => s + 60 + speedBonus);
        storeAudio.playAddToCart();
        setStage('ROLL');
      }
      return next;
    });
  };

  const handleRollLock = () => {
    const dist = Math.abs(rollNeedle - 50);
    let pts = 20;
    let label = '😅 เบี้ยวนิดนึง +20';
    if (dist <= 9) {
      pts = 100;
      label = '🔥 PERFECT ROLL! +100';
      storeAudio.playAddToCart();
    } else if (dist <= 20) {
      pts = 60;
      label = '✨ GOOD! +60';
      storeAudio.playChatPop();
    }
    setScore((s) => s + pts);
    setRollFeedback(label);
    if (rollRound >= 3) {
      setTimeout(() => setStage('VAPE'), 450);
    } else {
      setRollRound((r) => r + 1);
    }
  };

  const claimResultReward = () => {
    if (score >= 280) {
      storeAudio.playCheckoutScan();
      onUnlockDiscount(10, 'GREENMASTER10');
    } else if (score >= 160) {
      storeAudio.playAddToCart();
      onUnlockDiscount(5, 'LOUNGE420');
    }
    onClose();
  };

  const handleQuizAnswer = (idx: number) => {
    const isRight = idx === QUIZ_QUESTIONS[quizIdx].answer;
    const nextCorrect = quizCorrect + (isRight ? 1 : 0);
    if (isRight) storeAudio.playAddToCart();
    else storeAudio.playSitSofa();
    setQuizCorrect(nextCorrect);

    if (quizIdx + 1 >= QUIZ_QUESTIONS.length) {
      setScore(nextCorrect * 100);
      setStage('RESULT');
    } else {
      setQuizIdx(quizIdx + 1);
    }
  };

  const inSweetSpot = temp >= 190 && temp <= 212;
  const tooHot = temp > 218;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card small" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ fontSize: 12, color: '#34d399', fontWeight: 700 }}>🛋️ CHILL & PLAY LOUNGE</div>
            <h2 style={{ fontSize: 20 }}>🌿 มินิเกมสายเขียว 420</h2>
          </div>
          <button id="btn-close-minigame" className="close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        {stage === 'MENU' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 48 }}>🌿⚙️🔥</div>
            <p style={{ fontSize: 13.5, color: '#cbd5e1', lineHeight: 1.55 }}>
              นั่งชิลบนโซฟาแล้วมาประลองฝีมือ! ทำคะแนนถึงเกณฑ์รับ <b>คูปองส่วนลด 5% – 10%</b> ใช้ลดราคาในตะกร้าได้จริงทันที!
            </p>
            <button id="btn-start-rollmaster" className="btn btn-emerald" onClick={resetAndStartRollMaster}>
              🎮 เริ่มเล่น: ROLL & VAPE MASTER (3 ด่าน)
            </button>
            <button
              id="btn-start-quiz"
              className="btn btn-gold"
              onClick={() => {
                setQuizIdx(0);
                setQuizCorrect(0);
                setStage('QUIZ');
              }}
            >
              🧠 เริ่มเล่น: ควิซเซียนสายเขียว (3 ข้อ)
            </button>
          </div>
        )}

        {stage === 'GRIND' && (
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#fde68a' }}>
              <span>ด่าน 1/3: ⚙️ รัวบดให้ละเอียด!</span>
              <span>⏱️ {grindTime.toFixed(1)} วิ</span>
            </div>
            <div
              style={{
                width: 110,
                height: 110,
                margin: '4px auto',
                borderRadius: '50%',
                border: '5px solid #f59e0b',
                background: 'radial-gradient(circle, #065f46, #0f172a)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 44,
                transform: `rotate(${grindAngle}deg)`,
                transition: 'transform 0.08s ease'
              }}
            >
              ⚙️
            </div>
            <div style={{ background: '#1e293b', borderRadius: 999, height: 14, overflow: 'hidden' }}>
              <div style={{ width: `${grindPct}%`, height: '100%', background: 'linear-gradient(90deg, #10b981, #fbbf24)' }} />
            </div>
            <button id="btn-grind-tap" className="btn btn-emerald" style={{ fontSize: 18, padding: 14 }} onClick={handleGrindClick}>
              ⚙️ กดรัวๆ เพื่อบด! ({grindPct}%)
            </button>
          </div>
        )}

        {stage === 'ROLL' && (
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#fde68a' }}>
              <span>ด่าน 2/3: 📜 จับจังหวะพันลำ ({rollRound}/3)</span>
              <span>คะแนน: {score}</span>
            </div>
            <div style={{ fontSize: 14, minHeight: 22, color: '#34d399', fontWeight: 700 }}>{rollFeedback || 'กดหยุดให้ตรงโซนสีเขียวตรงกลาง!'}</div>
            <div
              style={{
                position: 'relative',
                height: 36,
                background: '#1e293b',
                borderRadius: 999,
                overflow: 'hidden',
                border: '1px solid rgba(255,255,255,0.18)'
              }}
            >
              {/* Sweet target zone */}
              <div
                style={{
                  position: 'absolute',
                  left: '41%',
                  width: '18%',
                  top: 0,
                  bottom: 0,
                  background: 'rgba(16, 185, 129, 0.55)',
                  borderLeft: '2px solid #34d399',
                  borderRight: '2px solid #34d399'
                }}
              />
              {/* Moving needle */}
              <div
                style={{
                  position: 'absolute',
                  left: `${rollNeedle}%`,
                  top: 2,
                  bottom: 2,
                  width: 8,
                  transform: 'translateX(-50%)',
                  background: '#fbbf24',
                  borderRadius: 6,
                  boxShadow: '0 0 12px #fbbf24'
                }}
              />
            </div>
            <button id="btn-roll-lock" className="btn btn-gold" style={{ fontSize: 17, padding: 13 }} onClick={handleRollLock}>
              🎯 กดหยุดจังหวะ!
            </button>
          </div>
        )}

        {stage === 'VAPE' && (
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#fde68a' }}>
              <span>ด่าน 3/3: 🌡️ เลี้ยงไฟ Sweet Spot (190–212°C)</span>
              <span>⏱️ {vapeTime.toFixed(1)} วิ</span>
            </div>
            <div style={{ fontSize: 38, fontWeight: 900, color: tooHot ? '#ef4444' : inSweetSpot ? '#4ade80' : '#38bdf8' }}>
              {Math.round(temp)}°C
            </div>
            <div style={{ fontSize: 13, color: tooHot ? '#fca5a5' : inSweetSpot ? '#6ee7b7' : '#94a3b8' }}>
              {tooHot ? '🔥 ร้อนไป! ปล่อยนิ้ว!' : inSweetSpot ? '✨ SWEET SPOT! ควันนุ่มหอมจัด! (+คะแนนรัวๆ)' : '❄️ เย็นไป กดค้างเพื่อเร่งไฟ!'}
            </div>
            <div style={{ position: 'relative', height: 24, background: '#1e293b', borderRadius: 999, overflow: 'hidden' }}>
              <div
                style={{
                  position: 'absolute',
                  left: `${((190 - 145) / 95) * 100}%`,
                  width: `${((212 - 190) / 95) * 100}%`,
                  top: 0,
                  bottom: 0,
                  background: 'rgba(16, 185, 129, 0.45)'
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: `${((temp - 145) / 95) * 100}%`,
                  top: 0,
                  bottom: 0,
                  width: 10,
                  transform: 'translateX(-50%)',
                  background: '#fff',
                  borderRadius: 4
                }}
              />
            </div>
            <button
              id="btn-vape-heat"
              className="btn btn-emerald"
              style={{ fontSize: 17, padding: 14 }}
              onPointerDown={() => (heatingRef.current = true)}
              onPointerUp={() => (heatingRef.current = false)}
              onPointerLeave={() => (heatingRef.current = false)}
            >
              🔥 กดค้างเพื่อเร่งไฟ (ปล่อยเพื่อลดไฟ) • Score: {score}
            </button>
            <div style={{ fontSize: 11.5, color: '#94a3b8' }}>เลี้ยงใน Sweet Spot ได้แล้ว {sweetTicks} จังหวะ</div>
          </div>
        )}

        {stage === 'QUIZ' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12.5, color: '#fbbf24' }}>
              คำถามข้อ {quizIdx + 1} / {QUIZ_QUESTIONS.length}
            </div>
            <div style={{ fontSize: 15.5, fontWeight: 700, lineHeight: 1.45 }}>
              {QUIZ_QUESTIONS[quizIdx].q}
            </div>
            {QUIZ_QUESTIONS[quizIdx].options.map((opt, idx) => (
              <button
                key={opt}
                className="btn btn-outline"
                style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                onClick={() => handleQuizAnswer(idx)}
              >
                {idx + 1}. {opt}
              </button>
            ))}
          </div>
        )}

        {stage === 'RESULT' && (
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 48 }}>{score >= 280 ? '👑🌿' : score >= 160 ? '🔥✨' : '💨😅'}</div>
            <h3 style={{ fontSize: 22, color: '#4ade80' }}>คะแนนรวม: {score} แต้ม!</h3>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#fde68a' }}>
              {score >= 280
                ? 'ฉายา: เจ้าพ่อสายเขียวระดับ S+ (รับคูปองลด 10%!)'
                : score >= 160
                ? 'ฉายา: สายเขียวตัวตึง Grade A (รับคูปองลด 5%!)'
                : 'ฉายา: มือใหม่หัดพัน — ลองอีกรอบเพื่อรับคูปองส่วนลด!'}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={resetAndStartRollMaster}>
                🔄 เล่นอีกรอบ
              </button>
              <button id="btn-claim-coupon" className="btn btn-emerald" style={{ flex: 1 }} onClick={claimResultReward}>
                {score >= 160 ? '🎁 รับคูปองส่วนลด!' : 'ปิดหน้าต่าง'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
