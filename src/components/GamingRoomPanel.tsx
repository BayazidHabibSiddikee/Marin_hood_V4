import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  CameraOff,
  Gamepad2,
  Heart,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trophy,
} from 'lucide-react';
import type {
  GameId,
  MarinActionType,
  MarinMood,
  PhysicalGameOverlay,
} from '../types/desktop';

interface GamingRoomPanelProps {
  onWalkMarinPhysical: (x: number, z: number, speed?: number) => void;
  onGameOverlayChange: (overlay: PhysicalGameOverlay | null) => void;
  onTriggerMarinAction: (action: MarinActionType, mood?: MarinMood) => void;
  onSetGameRoom: () => void;
  onUpdateTvGame: (title: string, summary: string) => void;
  onSpeech: (text: string) => void;
}

const GAME_LIST: Array<{ id: GameId; label: string; tag: string }> = [
  { id: 'snake', label: '3D Floor Snake', tag: 'Physical' },
  { id: 'room_chase', label: 'Room-to-Room Chase', tag: 'Physical' },
  { id: 'rps_gesture', label: 'Gesture RPS', tag: 'Webcam / Gesture' },
  { id: 'dance_duel', label: 'Rhythm Dance Duel', tag: 'Dance' },
  { id: 'catch_hearts', label: 'Catch Hearts', tag: 'Physical' },
  { id: 'simon_poses', label: 'Simon Says Poses', tag: '3D Poses' },
  { id: 'tic_tac_toe', label: 'Marin Tic-Tac-Toe', tag: 'Romantic' },
];

// 3D Snake Grid Mapping (11 cols x 7 rows onto desktop stage)
const SNAKE_COLS = 11;
const SNAKE_ROWS = 7;
function gridToWorld(gx: number, gz: number): { x: number; z: number } {
  return {
    x: (gx - 5) * 0.72,
    z: (gz - 3) * 0.72,
  };
}

const CHASE_ZONES = [
  { label: 'Swimming Pool Edge', x: -3.2, z: -2.3 },
  { label: 'Kitchen Counter', x: 0.2, z: -2.3 },
  { label: 'TV Lounge Rug', x: 2.8, z: 0.8 },
  { label: 'Office Desk', x: -3.8, z: 0.6 },
  { label: 'Front Stage', x: 0.0, z: 2.3 },
  { label: 'Study Corner', x: 3.4, z: -2.1 },
];

const SIMON_MOVES: Array<{
  id: string;
  label: string;
  action: MarinActionType;
  mood: MarinMood;
}> = [
  { id: 'wave', label: 'Wave Hi', action: 'wave', mood: 'happy' },
  { id: 'twirl', label: 'Twirl Spin', action: 'twirl_pose', mood: 'romantic' },
  { id: 'cheer', label: 'Jump Cheer', action: 'cheer', mood: 'excited' },
  { id: 'eat', label: 'Snack Bite', action: 'eat_meal', mood: 'happy' },
];

type RpsMove = 'rock' | 'paper' | 'scissors';

export const GamingRoomPanel: React.FC<GamingRoomPanelProps> = ({
  onWalkMarinPhysical,
  onGameOverlayChange,
  onTriggerMarinAction,
  onSetGameRoom,
  onUpdateTvGame,
  onSpeech,
}) => {
  const [activeGame, setActiveGame] = useState<GameId>('snake');

  // Cleanup 3D arena overlay on unmount
  useEffect(() => {
    return () => {
      onGameOverlayChange(null);
    };
  }, [onGameOverlayChange]);

  const selectGame = (gid: GameId) => {
    setActiveGame(gid);
    onSetGameRoom();
    onGameOverlayChange(null);
    onTriggerMarinAction('game_play', 'excited');
    const found = GAME_LIST.find((g) => g.id === gid);
    onUpdateTvGame(
      `Gaming: ${found?.label ?? gid}`,
      `Playing ${found?.label ?? gid} physically with Marin in the Gaming Loft!`
    );
  };

  // ==================== 1. 3D FLOOR SNAKE ====================
  const [snake, setSnake] = useState<Array<{ gx: number; gz: number }>>([
    { gx: 5, gz: 3 },
    { gx: 4, gz: 3 },
    { gx: 3, gz: 3 },
  ]);
  const [food, setFood] = useState<{ gx: number; gz: number }>({ gx: 8, gz: 3 });
  const [snakeDir, setSnakeDir] = useState<{ dx: number; dz: number }>({ dx: 1, dz: 0 });
  const [snakeRunning, setSnakeRunning] = useState(false);
  const [snakeAutoCoop, setSnakeAutoCoop] = useState(false);
  const [snakeScore, setSnakeScore] = useState(0);
  const [snakeGameOver, setSnakeGameOver] = useState(false);

  const snakeDirRef = useRef(snakeDir);
  snakeDirRef.current = snakeDir;

  const resetSnake = () => {
    const init = [
      { gx: 5, gz: 3 },
      { gx: 4, gz: 3 },
      { gx: 3, gz: 3 },
    ];
    setSnake(init);
    setFood({ gx: 8, gz: 3 });
    setSnakeDir({ dx: 1, dz: 0 });
    setSnakeScore(0);
    setSnakeGameOver(false);
    setSnakeRunning(true);
    onSetGameRoom();
    const headW = gridToWorld(5, 3);
    onWalkMarinPhysical(headW.x, headW.z, 3.8);
    onSpeech("3D Floor Snake started! Watch me dash after every golden apple~!");
  };

  useEffect(() => {
    if (activeGame !== 'snake') return;
    const fw = gridToWorld(food.gx, food.gz);
    onGameOverlayChange({
      active: true,
      gameId: 'snake',
      snakeCells: snake.map((c) => {
        const w = gridToWorld(c.gx, c.gz);
        return [w.x, w.z] as [number, number];
      }),
      foodCell: [fw.x, fw.z],
    });
  }, [activeGame, snake, food, onGameOverlayChange]);

  useEffect(() => {
    if (activeGame !== 'snake' || !snakeRunning || snakeGameOver) return;
    const timer = window.setInterval(() => {
      setSnake((prev) => {
        const head = prev[0];
        let dir = snakeDirRef.current;

        if (snakeAutoCoop) {
          if (food.gx > head.gx && dir.dx !== -1) dir = { dx: 1, dz: 0 };
          else if (food.gx < head.gx && dir.dx !== 1) dir = { dx: -1, dz: 0 };
          else if (food.gz > head.gz && dir.dz !== -1) dir = { dx: 0, dz: 1 };
          else if (food.gz < head.gz && dir.dz !== 1) dir = { dx: 0, dz: -1 };
          setSnakeDir(dir);
        }

        const nx = head.gx + dir.dx;
        const nz = head.gz + dir.dz;

        if (
          nx < 0 ||
          nx >= SNAKE_COLS ||
          nz < 0 ||
          nz >= SNAKE_ROWS ||
          prev.some((s) => s.gx === nx && s.gz === nz)
        ) {
          setSnakeGameOver(true);
          setSnakeRunning(false);
          onTriggerMarinAction('poke', 'teasing');
          onSpeech("Whoa!! Crashed into the wall! Rematch right now, okay~?");
          return prev;
        }

        const nextHead = { gx: nx, gz: nz };
        const w = gridToWorld(nx, nz);
        onWalkMarinPhysical(w.x, w.z, 4.2);

        const ate = nx === food.gx && nz === food.gz;
        const nextBody = ate ? [nextHead, ...prev] : [nextHead, ...prev.slice(0, -1)];
        if (ate) {
          setSnakeScore((sc) => sc + 10);
          onTriggerMarinAction('cheer', 'romantic');
          onSpeech("Got the golden apple! Ehehe, aren't we an unstoppable duo~?");
          let fx = Math.floor(Math.random() * SNAKE_COLS);
          let fz = Math.floor(Math.random() * SNAKE_ROWS);
          if (nextBody.some((s) => s.gx === fx && s.gz === fz)) {
            fx = (fx + 3) % SNAKE_COLS;
            fz = (fz + 2) % SNAKE_ROWS;
          }
          setFood({ gx: fx, gz: fz });
        }
        return nextBody;
      });
    }, 360);
    return () => window.clearInterval(timer);
  }, [
    activeGame,
    snakeRunning,
    snakeGameOver,
    snakeAutoCoop,
    food,
    onTriggerMarinAction,
    onWalkMarinPhysical,
    onSpeech,
  ]);

  // ==================== 2. ROOM-TO-ROOM CHASE ====================
  const [chaseRunning, setChaseRunning] = useState(false);
  const [chaseTime, setChaseTime] = useState(30);
  const [chaseScore, setChaseScore] = useState(0);
  const [chaseZoneIdx, setChaseZoneIdx] = useState(0);

  const startChase = () => {
    setChaseRunning(true);
    setChaseTime(30);
    setChaseScore(0);
    const nextIdx = Math.floor(Math.random() * CHASE_ZONES.length);
    setChaseZoneIdx(nextIdx);
    const z = CHASE_ZONES[nextIdx];
    onGameOverlayChange({ active: true, gameId: 'room_chase', beaconPos: [z.x, z.z] });
    onWalkMarinPhysical(z.x, z.z, 3.4);
    onSpeech(`Catch the glowing beacon at ${z.label}!`);
  };

  useEffect(() => {
    if (activeGame !== 'room_chase' || !chaseRunning) return;
    const t = window.setInterval(() => {
      setChaseTime((sec) => {
        if (sec <= 1) {
          setChaseRunning(false);
          onGameOverlayChange(null);
          onTriggerMarinAction('cheer', 'romantic');
          onSpeech("Time's up! Look how fast I sprinted across the rooms for you~");
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [activeGame, chaseRunning, onGameOverlayChange, onSpeech, onTriggerMarinAction]);

  const hitChaseZone = (idx: number) => {
    if (!chaseRunning) return;
    const z = CHASE_ZONES[idx];
    onWalkMarinPhysical(z.x, z.z, 4.4);
    if (idx === chaseZoneIdx) {
      setChaseScore((s) => s + 1);
      onTriggerMarinAction('cheer', 'excited');
      const next = (idx + 1 + Math.floor(Math.random() * (CHASE_ZONES.length - 1))) % CHASE_ZONES.length;
      setChaseZoneIdx(next);
      const nz = CHASE_ZONES[next];
      onGameOverlayChange({ active: true, gameId: 'room_chase', beaconPos: [nz.x, nz.z] });
      onSpeech(`Nice! Now sprinting to ${nz.label}!`);
    } else {
      onTriggerMarinAction('poke', 'teasing');
    }
  };

  // ==================== 3. GESTURE RPS (WITH WEBCAM MOTION) ====================
  const [rpsUser, setRpsUser] = useState<RpsMove | null>(null);
  const [rpsMarin, setRpsMarin] = useState<RpsMove | null>(null);
  const [rpsResult, setRpsResult] = useState<string>('Choose Rock, Paper, or Scissors — or use Webcam Gesture!');
  const [rpsScore, setRpsScore] = useState({ you: 0, marin: 0 });
  const [gestureCamOn, setGestureCamOn] = useState(false);
  const [gestureEnergy, setGestureEnergy] = useState(0);
  const [gestureError, setGestureError] = useState<string | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camRafRef = useRef<number>(0);

  const playRps = useCallback(
    (move: RpsMove) => {
      const choices: RpsMove[] = ['rock', 'paper', 'scissors'];
      const marinChoice = choices[Math.floor(Math.random() * 3)];
      setRpsUser(move);
      setRpsMarin(marinChoice);

      if (move === marinChoice) {
        setRpsResult(`Draw! Both picked ${move.toUpperCase()}!`);
        onTriggerMarinAction('wave', 'teasing');
        onSpeech("Aha! We think alike~ Let's go again!");
      } else if (
        (move === 'rock' && marinChoice === 'scissors') ||
        (move === 'paper' && marinChoice === 'rock') ||
        (move === 'scissors' && marinChoice === 'paper')
      ) {
        setRpsScore((s) => ({ ...s, you: s.you + 1 }));
        setRpsResult(`You Win! (${move} beats ${marinChoice})`);
        onTriggerMarinAction('twirl_pose', 'romantic');
        onSpeech("Muu~ You beat me! Fine, you earn a kiss-blow & spin~");
      } else {
        setRpsScore((s) => ({ ...s, marin: s.marin + 1 }));
        setRpsResult(`Marin Wins! (${marinChoice} beats ${move})`);
        onTriggerMarinAction('cheer', 'teasing');
        onSpeech("Ehehe~ I won! You have to compliment my outfit now!");
      }
    },
    [onSpeech, onTriggerMarinAction]
  );

  const stopGestureCam = useCallback(() => {
    cancelAnimationFrame(camRafRef.current);
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    setGestureCamOn(false);
    setGestureEnergy(0);
  }, []);

  useEffect(() => {
    return () => stopGestureCam();
  }, [stopGestureCam]);

  const toggleGestureCam = async () => {
    if (gestureCamOn) {
      stopGestureCam();
      return;
    }
    try {
      setGestureError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 160, height: 120, facingMode: 'user' },
      });
      camStreamRef.current = stream;
      const vid = document.createElement('video');
      vid.srcObject = stream;
      vid.muted = true;
      await vid.play();

      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 36;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      let prevFrame: Uint8ClampedArray | null = null;
      let lastTrigger = 0;

      setGestureCamOn(true);

      const loop = () => {
        if (!camStreamRef.current || !ctx) return;
        ctx.drawImage(vid, 0, 0, 48, 36);
        const curr = ctx.getImageData(0, 0, 48, 36).data;
        if (prevFrame) {
          let diff = 0;
          for (let i = 0; i < curr.length; i += 4) {
            diff += Math.abs(curr[i] - prevFrame[i]);
          }
          const energy = Math.min(1, diff / (48 * 36 * 32));
          setGestureEnergy(energy);
          const now = performance.now();
          if (energy > 0.34 && now - lastTrigger > 1600) {
            lastTrigger = now;
            const autoMove: RpsMove =
              energy > 0.65 ? 'paper' : energy > 0.48 ? 'scissors' : 'rock';
            playRps(autoMove);
          }
        }
        prevFrame = new Uint8ClampedArray(curr);
        camRafRef.current = requestAnimationFrame(loop);
      };
      camRafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      setGestureError(err instanceof Error ? err.message : 'Camera access declined.');
    }
  };

  // ==================== 4. RHYTHM DANCE DUEL ====================
  const [danceRunning, setDanceRunning] = useState(false);
  const [danceCombo, setDanceCombo] = useState(0);
  const [danceScore, setDanceScore] = useState(0);
  const [danceNotes, setDanceNotes] = useState<Array<{ id: number; lane: number; y: number }>>([]);
  const noteIdRef = useRef(1);

  useEffect(() => {
    if (activeGame !== 'dance_duel' || !danceRunning) return;
    const tick = window.setInterval(() => {
      setDanceNotes((prev) => {
        const moved = prev
          .map((n) => ({ ...n, y: n.y + 8 }))
          .filter((n) => {
            if (n.y > 102) {
              setDanceCombo(0);
              return false;
            }
            return true;
          });
        if (Math.random() < 0.36) {
          moved.push({
            id: noteIdRef.current++,
            lane: Math.floor(Math.random() * 4),
            y: 0,
          });
        }
        return moved;
      });
    }, 120);
    return () => window.clearInterval(tick);
  }, [activeGame, danceRunning]);

  const hitDanceLane = useCallback(
    (lane: number) => {
      if (!danceRunning) return;
      setDanceNotes((prev) => {
        const idx = prev.findIndex((n) => n.lane === lane && n.y >= 64 && n.y <= 98);
        if (idx === -1) {
          setDanceCombo(0);
          return prev;
        }
        const actions: MarinActionType[] = ['idol_dance', 'twirl_pose', 'groove', 'cheer'];
        onTriggerMarinAction(actions[lane % 4], 'excited');
        setDanceCombo((c) => c + 1);
        setDanceScore((s) => s + 25);
        return prev.filter((_, i) => i !== idx);
      });
    },
    [danceRunning, onTriggerMarinAction]
  );

  // ==================== 5. CATCH FALLING HEARTS ====================
  const [heartLane, setHeartLane] = useState(2);
  const [heartTargetLane, setHeartTargetLane] = useState(3);
  const [heartProgress, setHeartProgress] = useState(0);
  const [heartScore, setHeartScore] = useState(0);
  const [heartRunning, setHeartRunning] = useState(false);

  const moveHeartCatcher = useCallback(
    (lane: number) => {
      const clamped = Math.max(0, Math.min(4, lane));
      setHeartLane(clamped);
      const worldX = (clamped - 2) * 1.45;
      onWalkMarinPhysical(worldX, 1.8, 4.2);
    },
    [onWalkMarinPhysical]
  );

  useEffect(() => {
    if (activeGame !== 'catch_hearts' || !heartRunning) return;
    const t = window.setInterval(() => {
      setHeartProgress((p) => {
        if (p >= 100) {
          if (heartLane === heartTargetLane) {
            setHeartScore((s) => s + 15);
            onTriggerMarinAction('twirl_pose', 'romantic');
            onSpeech("Caught your heart~! Ehehe, I'm never letting go~");
          } else {
            onTriggerMarinAction('poke', 'teasing');
          }
          const nl = Math.floor(Math.random() * 5);
          setHeartTargetLane(nl);
          onGameOverlayChange({
            active: true,
            gameId: 'catch_hearts',
            beaconPos: [(nl - 2) * 1.45, 1.8],
          });
          return 0;
        }
        return p + 12;
      });
    }, 170);
    return () => window.clearInterval(t);
  }, [
    activeGame,
    heartRunning,
    heartLane,
    heartTargetLane,
    onGameOverlayChange,
    onSpeech,
    onTriggerMarinAction,
  ]);

  // ==================== 6. SIMON SAYS 3D POSES ====================
  const [simonSeq, setSimonSeq] = useState<number[]>([]);
  const [simonStep, setSimonStep] = useState(0);
  const [simonPlaying, setSimonPlaying] = useState(false);
  const [simonMsg, setSimonMsg] = useState('Press Start to watch Marin act out 3D poses!');

  const playSimonRound = useCallback(
    (seq: number[]) => {
      setSimonPlaying(true);
      setSimonStep(0);
      setSimonMsg('Watch Marin perform her sequence...');
      seq.forEach((moveIdx, i) => {
        window.setTimeout(() => {
          const mv = SIMON_MOVES[moveIdx];
          onTriggerMarinAction(mv.action, mv.mood);
          setSimonMsg(`Marin pose #${i + 1}: ${mv.label}!`);
          if (i === seq.length - 1) {
            window.setTimeout(() => {
              setSimonPlaying(false);
              setSimonMsg('Now tap the exact pose sequence!');
            }, 650);
          }
        }, i * 1050);
      });
    },
    [onTriggerMarinAction]
  );

  const startSimon = () => {
    const first = [Math.floor(Math.random() * SIMON_MOVES.length)];
    setSimonSeq(first);
    playSimonRound(first);
  };

  const guessSimon = (idx: number) => {
    if (simonPlaying || simonSeq.length === 0) return;
    const mv = SIMON_MOVES[idx];
    onTriggerMarinAction(mv.action, mv.mood);
    if (simonSeq[simonStep] === idx) {
      if (simonStep + 1 === simonSeq.length) {
        const nextSeq = [...simonSeq, Math.floor(Math.random() * SIMON_MOVES.length)];
        setSimonSeq(nextSeq);
        onSpeech(`Round ${nextSeq.length}! You're totally synced with me~`);
        window.setTimeout(() => playSimonRound(nextSeq), 650);
      } else {
        setSimonStep(simonStep + 1);
      }
    } else {
      setSimonMsg(`Missed at step ${simonStep + 1}! Final streak: ${simonSeq.length - 1}`);
      setSimonSeq([]);
      onTriggerMarinAction('poke', 'teasing');
    }
  };

  // ==================== 7. ROMANTIC TIC-TAC-TOE ====================
  const [tttBoard, setTttBoard] = useState<Array<'X' | 'O' | null>>(Array(9).fill(null));
  const [tttStatus, setTttStatus] = useState('Your move (X) vs Marin (O)!');

  const checkWinner = (b: Array<'X' | 'O' | null>) => {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];
    for (const [a, c, d] of lines) {
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
    }
    return null;
  };

  const playTtt = (idx: number) => {
    if (tttBoard[idx] || checkWinner(tttBoard)) return;
    const next = [...tttBoard];
    next[idx] = 'X';
    const winX = checkWinner(next);
    if (winX) {
      setTttBoard(next);
      setTttStatus('You beat Marin! She blushes & cheers~');
      onTriggerMarinAction('twirl_pose', 'romantic');
      onSpeech('N-no fair! You win this round... I owe you a coffee date~');
      return;
    }
    const empty = next
      .map((v, i) => (v === null ? i : -1))
      .filter((i) => i !== -1);
    if (empty.length === 0) {
      setTttBoard(next);
      setTttStatus('Draw! Evenly matched!');
      onTriggerMarinAction('wave', 'happy');
      return;
    }
    const pick = empty[Math.floor(Math.random() * empty.length)];
    next[pick] = 'O';
    setTttBoard(next);
    onWalkMarinPhysical(((pick % 3) - 1) * 1.1, (Math.floor(pick / 3) - 1) * 0.9, 3.2);
    const winO = checkWinner(next);
    if (winO) {
      setTttStatus('Marin Wins! Playful wink!');
      onTriggerMarinAction('cheer', 'teasing');
      onSpeech('Ehehe~ Better luck next time, cutie~!');
    } else {
      setTttStatus('Your move!');
    }
  };

  // Global keyboard listener for Snake / Dance Duel / Catch Hearts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (activeGame === 'snake' && snakeRunning) {
        if (e.key === 'ArrowUp' || e.key === 'w') setSnakeDir((d) => (d.dz === 1 ? d : { dx: 0, dz: -1 }));
        if (e.key === 'ArrowDown' || e.key === 's') setSnakeDir((d) => (d.dz === -1 ? d : { dx: 0, dz: 1 }));
        if (e.key === 'ArrowLeft' || e.key === 'a') setSnakeDir((d) => (d.dx === 1 ? d : { dx: -1, dz: 0 }));
        if (e.key === 'ArrowRight' || e.key === 'd') setSnakeDir((d) => (d.dx === -1 ? d : { dx: 1, dz: 0 }));
      } else if (activeGame === 'dance_duel' && danceRunning) {
        if (e.key === 'ArrowLeft') hitDanceLane(0);
        if (e.key === 'ArrowUp') hitDanceLane(1);
        if (e.key === 'ArrowDown') hitDanceLane(2);
        if (e.key === 'ArrowRight') hitDanceLane(3);
      } else if (activeGame === 'catch_hearts' && heartRunning) {
        if (e.key === 'ArrowLeft' || e.key === 'a') moveHeartCatcher(heartLane - 1);
        if (e.key === 'ArrowRight' || e.key === 'd') moveHeartCatcher(heartLane + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeGame, snakeRunning, danceRunning, heartRunning, heartLane, hitDanceLane, moveHeartCatcher]);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0a0d16]">
      {/* 7-Game Selector Strip */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/8 bg-[#121622] px-3 py-2.5">
        {GAME_LIST.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => selectGame(g.id)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
              activeGame === g.id
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="desktop-scroll min-h-0 flex-1 overflow-y-auto p-4 space-y-3">
        {/* 1. 3D FLOOR SNAKE */}
        {activeGame === 'snake' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-200">
                <Trophy className="h-4 w-4 text-amber-400" />
                <span className="font-semibold tabular-nums">Score: {snakeScore}</span>
                {snakeGameOver && (
                  <span className="rounded bg-red-500/20 px-2 py-0.5 text-[11px] text-red-300">
                    Crashed!
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSnakeAutoCoop((a) => !a)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                    snakeAutoCoop
                      ? 'bg-emerald-600 text-white'
                      : 'border border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  {snakeAutoCoop ? 'Marin Auto-Pilot: On' : 'Manual WASD'}
                </button>
                <button
                  type="button"
                  onClick={resetSnake}
                  className="flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{snakeRunning ? 'Restart' : 'Start 3D Snake'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-11 gap-1 rounded-xl border border-cyan-500/25 bg-[#070910] p-2">
              {Array.from({ length: SNAKE_ROWS * SNAKE_COLS }).map((_, idx) => {
                const gx = idx % SNAKE_COLS;
                const gz = Math.floor(idx / SNAKE_COLS);
                const isHead = snake[0]?.gx === gx && snake[0]?.gz === gz;
                const isBody = snake.slice(1).some((s) => s.gx === gx && s.gz === gz);
                const isFood = food.gx === gx && food.gz === gz;
                return (
                  <div
                    key={idx}
                    className={`aspect-square rounded-sm ${
                      isHead
                        ? 'bg-rose-500'
                        : isBody
                        ? 'bg-emerald-400/80'
                        : isFood
                        ? 'bg-amber-400'
                        : 'bg-white/5'
                    }`}
                  />
                );
              })}
            </div>

            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={() => setSnakeDir((d) => (d.dz === 1 ? d : { dx: 0, dz: -1 }))}
                className="rounded-lg border border-white/10 bg-[#121622] p-2 text-slate-200 hover:bg-white/10"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setSnakeDir((d) => (d.dx === 1 ? d : { dx: -1, dz: 0 }))}
                  className="rounded-lg border border-white/10 bg-[#121622] p-2 text-slate-200 hover:bg-white/10"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSnakeDir((d) => (d.dz === -1 ? d : { dx: 0, dz: 1 }))}
                  className="rounded-lg border border-white/10 bg-[#121622] p-2 text-slate-200 hover:bg-white/10"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSnakeDir((d) => (d.dx === -1 ? d : { dx: 1, dz: 0 }))}
                  className="rounded-lg border border-white/10 bg-[#121622] p-2 text-slate-200 hover:bg-white/10"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Look at the 3D desktop floor — Marin physically runs tile-to-tile!
              </p>
            </div>
          </div>
        )}

        {/* 2. ROOM-TO-ROOM CHASE */}
        {activeGame === 'room_chase' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs text-slate-200 tabular-nums">
                Score: <strong className="text-amber-300">{chaseScore}</strong> · Time:{' '}
                <strong className="text-cyan-300">{chaseTime}s</strong>
              </div>
              <button
                type="button"
                onClick={startChase}
                className="flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{chaseRunning ? 'Restart Chase' : 'Start 30s Chase'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CHASE_ZONES.map((z, idx) => {
                const isTarget = chaseRunning && idx === chaseZoneIdx;
                return (
                  <button
                    key={z.label}
                    type="button"
                    onClick={() => hitChaseZone(idx)}
                    className={`rounded-xl border px-3 py-3 text-left text-xs font-medium transition-colors ${
                      isTarget
                        ? 'border-pink-400 bg-pink-500/25 text-white'
                        : 'border-white/10 bg-[#121622] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div>{z.label}</div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {isTarget ? 'Glowing 3D Beacon Here — Tap!' : 'Send Marin here'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. GESTURE ROCK-PAPER-SCISSORS */}
        {activeGame === 'rps_gesture' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#121622] p-3">
              <div className="text-xs text-slate-200 tabular-nums">
                You <strong className="text-emerald-300">{rpsScore.you}</strong> —{' '}
                <strong className="text-rose-300">{rpsScore.marin}</strong> Marin
              </div>
              <button
                type="button"
                onClick={() => void toggleGestureCam()}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium ${
                  gestureCamOn
                    ? 'bg-emerald-600 text-white'
                    : 'border border-white/10 bg-white/8 text-slate-200'
                }`}
              >
                {gestureCamOn ? <Camera className="h-3.5 w-3.5" /> : <CameraOff className="h-3.5 w-3.5" />}
                <span>{gestureCamOn ? 'Webcam Gesture On' : 'Use Webcam Gesture'}</span>
              </button>
            </div>
            {gestureCamOn && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-[11px] text-emerald-200">
                Wave hand in front of webcam to throw! Motion energy:{' '}
                <span className="font-mono tabular-nums">{Math.round(gestureEnergy * 100)}%</span>
              </div>
            )}
            {gestureError && <p className="text-xs text-amber-300">{gestureError}</p>}
            <div className="rounded-xl border border-white/10 bg-[#121622] p-4 text-center">
              <div className="text-sm font-semibold text-white">{rpsResult}</div>
              {rpsUser && rpsMarin && (
                <div className="mt-2 text-xs text-slate-400">
                  You: <strong className="text-white">{rpsUser.toUpperCase()}</strong> vs Marin:{' '}
                  <strong className="text-rose-300">{rpsMarin.toUpperCase()}</strong>
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['rock', 'paper', 'scissors'] as RpsMove[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => playRps(m)}
                  className="rounded-xl border border-white/12 bg-[#161b29] py-3 text-xs font-semibold uppercase tracking-wide text-white hover:border-rose-400"
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4. RHYTHM DANCE DUEL */}
        {activeGame === 'dance_duel' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs text-slate-200 tabular-nums">
                Score: <strong className="text-amber-300">{danceScore}</strong> · Combo:{' '}
                <strong className="text-pink-300">{danceCombo}x</strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDanceRunning((r) => !r);
                  if (!danceRunning) {
                    setDanceScore(0);
                    setDanceCombo(0);
                    setDanceNotes([]);
                  }
                }}
                className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500"
              >
                {danceRunning ? <Square className="h-3 w-3 fill-current" /> : <Music className="h-3.5 w-3.5" />}
                <span>{danceRunning ? 'Stop' : 'Start Dance Duel'}</span>
              </button>
            </div>
            <div className="relative grid h-44 grid-cols-4 gap-2 overflow-hidden rounded-xl border border-white/10 bg-[#070910] p-2">
              {[0, 1, 2, 3].map((lane) => (
                <div key={lane} className="relative rounded-lg bg-white/5">
                  <div className="absolute bottom-3 left-1 right-1 h-4 rounded border border-rose-400/50 bg-rose-500/15" />
                  {danceNotes
                    .filter((n) => n.lane === lane)
                    .map((n) => (
                      <div
                        key={n.id}
                        className="absolute left-2 right-2 h-3 rounded bg-cyan-400"
                        style={{ top: `${n.y}%` }}
                      />
                    ))}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {['← Left', '↑ Up', '↓ Down', '→ Right'].map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => hitDanceLane(idx)}
                  className="rounded-lg border border-white/12 bg-[#161b29] py-2 text-xs font-semibold text-white hover:bg-rose-600"
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 5. CATCH FALLING HEARTS */}
        {activeGame === 'catch_hearts' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs text-slate-200 tabular-nums">
                Hearts Caught: <strong className="text-rose-400">{heartScore}</strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !heartRunning;
                  setHeartRunning(next);
                  if (next) {
                    onGameOverlayChange({
                      active: true,
                      gameId: 'catch_hearts',
                      beaconPos: [(heartTargetLane - 2) * 1.45, 1.8],
                    });
                    moveHeartCatcher(heartLane);
                  } else {
                    onGameOverlayChange(null);
                  }
                }}
                className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white"
              >
                <Heart className="h-3.5 w-3.5 fill-current" />
                <span>{heartRunning ? 'Stop' : 'Start Catch Hearts'}</span>
              </button>
            </div>
            <div className="grid h-40 grid-cols-5 gap-1.5 rounded-xl border border-white/10 bg-[#070910] p-2">
              {[0, 1, 2, 3, 4].map((lane) => (
                <button
                  key={lane}
                  type="button"
                  onClick={() => moveHeartCatcher(lane)}
                  className="relative flex flex-col justify-end rounded-lg bg-white/5 p-1.5 hover:bg-white/10"
                >
                  {heartRunning && heartTargetLane === lane && (
                    <Heart
                      className="absolute left-1/2 h-5 w-5 -translate-x-1/2 fill-rose-500 text-rose-400"
                      style={{ top: `${Math.min(82, heartProgress * 0.82)}%` }}
                    />
                  )}
                  <div
                    className={`h-3 w-full rounded ${
                      heartLane === lane ? 'bg-amber-400' : 'bg-white/10'
                    }`}
                  />
                </button>
              ))}
            </div>
            <p className="text-center text-[11px] text-slate-400">
              Click any lane (or press ← / →) to sprint Marin across the stage & catch hearts!
            </p>
          </div>
        )}

        {/* 6. SIMON SAYS 3D POSES */}
        {activeGame === 'simon_poses' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#121622] p-3">
              <div className="text-xs text-slate-200">{simonMsg}</div>
              <button
                type="button"
                onClick={startSimon}
                className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-500 shrink-0 ml-2"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Start</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SIMON_MOVES.map((mv, idx) => (
                <button
                  key={mv.id}
                  type="button"
                  disabled={simonPlaying}
                  onClick={() => guessSimon(idx)}
                  className="rounded-xl border border-white/12 bg-[#161b29] py-3 text-xs font-semibold text-white hover:border-indigo-400 disabled:opacity-50"
                >
                  {mv.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 7. MARIN TIC-TAC-TOE */}
        {activeGame === 'tic_tac_toe' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs text-slate-200">
                <Gamepad2 className="h-4 w-4 text-rose-400" />
                <span>{tttStatus}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTttBoard(Array(9).fill(null));
                  setTttStatus('Your move (X) vs Marin (O)!');
                }}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
            <div className="mx-auto grid w-56 grid-cols-3 gap-2">
              {tttBoard.map((cell, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => playTtt(idx)}
                  className={`flex h-16 items-center justify-center rounded-xl border text-xl font-bold ${
                    cell === 'X'
                      ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                      : cell === 'O'
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      : 'border-white/10 bg-[#121622] text-slate-500 hover:border-white/25'
                  }`}
                >
                  {cell ?? ''}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
