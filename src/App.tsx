import React, { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';
import h2oIcon from './assets/h2o.png'; // 수증기 분자 아이콘

// 게임 설정값
const BOARD_SIZE = 600;
const PLAYER_BASE_SIZE = 40;
const ITEM_SIZE = 30;
const MAX_LIVES = 5;
const WIN_CONDITION = 10;
const SAFE_MARGIN = 100; // 캐릭터 주변 안전지대
const GAME_TIME = 120; // 게임 제한 시간 (초)

type Mode = 'coalescence' | 'iceCrystal';
type ItemType = 'drop' | 'vapor';
interface Item {
  id: number;
  type: ItemType;
  x: number;
  y: number;
}

const App: React.FC = () => {
  const [mode, setMode] = useState<Mode>('coalescence');
  const [score, setScore] = useState<number>(0);
  const [lives, setLives] = useState<number>(MAX_LIVES);
  const [collected, setCollected] = useState<number>(0);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [items, setItems] = useState<Item[]>([]);
  const [playerPos, setPlayerPos] = useState({ x: 300, y: 300 });
  const [effect, setEffect] = useState<'rain' | 'snow' | null>(null);
  
  // [추가] 제한 시간 상태
  const [timeLeft, setTimeLeft] = useState<number>(GAME_TIME);

  const playerSize = PLAYER_BASE_SIZE + collected * 5;
  const playerPosRef = useRef(playerPos);
  const playerSizeRef = useRef(playerSize);

  useEffect(() => {
    playerPosRef.current = playerPos;
    playerSizeRef.current = playerSize;
  }, [playerPos, playerSize]);

  const isCoalescence = mode === 'coalescence';
  const playerIcon = isCoalescence ? '💧' : '❄️';
  const targetItem: ItemType = isCoalescence ? 'drop' : 'vapor';
  const poisonItem: ItemType = isCoalescence ? 'vapor' : 'drop';

  // 남은 시간이 30초 이하인지 판별하는 변수 (피버 타임)
  const isFrenzy = timeLeft <= 30;

  // 안전지대 계산 함수
  const getSafePosition = useCallback((pPos: {x: number, y: number}, pSize: number) => {
    let x = 0, y = 0, distance = 0;
    let attempts = 0;

    do {
      x = Math.floor(Math.random() * (BOARD_SIZE - ITEM_SIZE));
      y = Math.floor(Math.random() * (BOARD_SIZE - ITEM_SIZE));
      
      const dx = pPos.x + pSize / 2 - (x + ITEM_SIZE / 2);
      const dy = pPos.y + pSize / 2 - (y + ITEM_SIZE / 2);
      distance = Math.sqrt(dx * dx + dy * dy);
      
      attempts++;
    } while (distance < (pSize / 2 + ITEM_SIZE / 2 + SAFE_MARGIN) && attempts < 50);
    
    return { x, y };
  }, []);

  // 아이템 초기 생성
  const generateItems = useCallback((startX = 300, startY = 300, startSize = PLAYER_BASE_SIZE) => {
    const newItems: Item[] = [];
    for (let i = 0; i < 30; i++) {
      const { x, y } = getSafePosition({ x: startX, y: startY }, startSize);
      newItems.push({
        id: Math.random(),
        type: i % 2 === 0 ? 'drop' : 'vapor',
        x,
        y,
      });
    }
    setItems(newItems);
  }, [getSafePosition]);

  // [추가] 타이머 로직 (1초마다 시간 감소)
  useEffect(() => {
    if (gameOver || effect) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setGameOver(true); // 시간이 0이 되면 게임 오버
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameOver, effect]);

  // 게임 처음 시작 시 아이템 배치
  useEffect(() => {
    if (items.length === 0 && !gameOver && !effect) {
      generateItems();
    }
  }, [items.length, gameOver, effect, generateItems]);

  // [수정] 아이템 리스폰 로직 (30초 남았을 때 속도 변경)
  useEffect(() => {
    if (gameOver || effect) return;

    // isFrenzy가 true(30초 이하)면 150ms(0.15초), false면 500ms(0.5초) 적용
    const spawnRate = isFrenzy ? 150 : 500;

    const interval = setInterval(() => {
      setItems((prevItems) => {
        if (prevItems.length === 0) return prevItems;
        
        const newItems = [...prevItems];
        const randomIndex = Math.floor(Math.random() * newItems.length);
        const safePos = getSafePosition(playerPosRef.current, playerSizeRef.current);
        
        newItems[randomIndex] = { ...newItems[randomIndex], ...safePos };
        return newItems;
      });
    }, spawnRate);

    return () => clearInterval(interval);
  }, [gameOver, effect, getSafePosition, isFrenzy]); // isFrenzy가 바뀔 때마다 interval 재설정

  // 키보드 이동 로직
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameOver || effect) return;
      const speed = 20;
      setPlayerPos((prev) => {
        let newX = prev.x;
        let newY = prev.y;
        if (e.key === 'ArrowUp') newY = Math.max(0, prev.y - speed);
        if (e.key === 'ArrowDown') newY = Math.min(BOARD_SIZE - playerSize, prev.y + speed);
        if (e.key === 'ArrowLeft') newX = Math.max(0, prev.x - speed);
        if (e.key === 'ArrowRight') newX = Math.min(BOARD_SIZE - playerSize, prev.x + speed);
        return { x: newX, y: newY };
      });
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameOver, effect, playerSize]);

  // 충돌 감지 로직
  useEffect(() => {
    if (gameOver || effect) return;

    let hitItem: Item | null = null;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const dx = playerPos.x + playerSize / 2 - (item.x + ITEM_SIZE / 2);
      const dy = playerPos.y + playerSize / 2 - (item.y + ITEM_SIZE / 2);
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < playerSize / 2 + ITEM_SIZE / 2 - 5) {
        hitItem = item;
        break;
      }
    }

    if (hitItem) {
      const currentHitItem = hitItem;
      setItems((prev) => prev.filter((item) => item.id !== currentHitItem.id));

      if (currentHitItem.type === targetItem) {
        const newCollected = collected + 1;
        setCollected(newCollected);

        if (newCollected >= WIN_CONDITION) {
          setEffect(isCoalescence ? 'rain' : 'snow');
          setScore((s) => s + 10);
          
          setTimeout(() => {
            setEffect(null);
            setCollected(0);
            setMode(Math.random() > 0.5 ? 'coalescence' : 'iceCrystal');
            setPlayerPos({ x: 300, y: 300 }); 
            generateItems(300, 300, PLAYER_BASE_SIZE);
          }, 2500);
        }
      } else if (currentHitItem.type === poisonItem) {
        const newLives = lives - 1;
        setLives(newLives);
        if (newLives <= 0) setGameOver(true);
      }
    }
  }, [playerPos, items, playerSize, targetItem, poisonItem, collected, lives, gameOver, effect, isCoalescence, generateItems]);

  const restartGame = () => {
    setMode(Math.random() > 0.5 ? 'coalescence' : 'iceCrystal');
    setScore(0);
    setLives(MAX_LIVES);
    setCollected(0);
    setGameOver(false);
    setEffect(null);
    setTimeLeft(GAME_TIME); // 시간 초기화
    setPlayerPos({ x: 300, y: 300 });
    generateItems(300, 300, PLAYER_BASE_SIZE);
  };

  // 타이머를 MM:SS 형식으로 변환하는 함수
  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = time % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="game-container">
      <div className="header">
        <h1>비가 만들어지는 과정 🌧️</h1>
        <div className="stats">
          <p>모드: <strong>{isCoalescence ? '병합설 (물방울 합치기)' : '빙정설 (얼음결정에 수증기 붙기)'}</strong></p>
          <p>
            점수: {score} | 목숨: {'❤️'.repeat(lives)} | 모은 개수: {collected}/{WIN_CONDITION}
            <span style={{ 
              marginLeft: '15px', 
              color: isFrenzy ? '#ff6b6b' : '#61dafb', // 30초 이하일 때 빨간색으로 경고
              fontWeight: 'bold' 
            }}>
              ⏳ 남은 시간: {formatTime(timeLeft)}
            </span>
          </p>
          <p className="hint">
            {isCoalescence 
              ? '조작: 방향키 | 목표: 💧(물방울)을 먹으세요! [수증기 분자]를 먹으면 아파요!' 
              : '조작: 방향키 | 목표: [수증기 분자]를 먹으세요! 💧(물방울)을 먹으면 아파요!'}
          </p>
        </div>
      </div>

      <div className="game-board">
        {/* 아이템 렌더링 */}
        {!gameOver && !effect && items.map((item) => (
          <div
            key={item.id}
            className="item"
            style={{ left: item.x, top: item.y }}
          >
            {item.type === 'drop' ? (
              '💧'
            ) : (
              <img src={h2oIcon} alt="h2o molecule" className="vapor-icon" />
            )}
          </div>
        ))}

        {/* 플레이어 렌더링 */}
        {!gameOver && !effect && (
          <div
            className="player"
            style={{
              left: playerPos.x,
              top: playerPos.y,
              width: playerSize,
              height: playerSize,
              fontSize: playerSize * 0.7,
            }}
          >
            {playerIcon}
          </div>
        )}

        {effect && (
          <div className={`effect-layer ${effect}`}>
            {effect === 'rain' ? '비가 내립니다! 🌧️ (병합설)' : '눈이 내립니다! 🌨️ (빙정설)'}
          </div>
        )}

        {gameOver && (
          <div className="game-over">
            <h2>게임 오버!</h2>
            <p>최종 점수: {score}점</p>
            {/* 목숨이 0이 된 것인지 시간이 다 된 것인지 표시 */}
            <p style={{ color: '#ffeb3b', marginBottom: '20px' }}>
              {lives <= 0 ? '목숨을 모두 잃었습니다.' : '시간이 초과되었습니다!'}
            </p>
            <button onClick={restartGame}>다시 시작하기</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;