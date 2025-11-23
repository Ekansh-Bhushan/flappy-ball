import React, { useEffect, useRef, useState } from "react";
import "./App.css";

const GAME_WIDTH = 400;
const GAME_HEIGHT = 600;
const BIRD_SIZE = 28;
const BIRD_X = GAME_WIDTH * 0.25;

const GRAVITY = 0.5;
const JUMP_VELOCITY = -8;
const PIPE_WIDTH = 60;
const PIPE_GAP = 150;
const PIPE_SPEED = 2.5;
const PIPE_DISTANCE = 220; // horizontal distance between pipes

function randomPipeHeight() {
  const minTop = 80;
  const maxTop = GAME_HEIGHT - PIPE_GAP - 120; // leave room at bottom
  return Math.floor(Math.random() * (maxTop - minTop + 1)) + minTop;
}

function createPipe(startX) {
  return {
    x: startX,
    topHeight: randomPipeHeight(),
    scored: false,
  };
}

function App() {
  const [bird, setBird] = useState({
    y: GAME_HEIGHT / 2,
    velocity: 0,
  });

  const [pipes, setPipes] = useState([
    createPipe(GAME_WIDTH + 100),
    createPipe(GAME_WIDTH + 100 + PIPE_DISTANCE),
  ]);

  const [gameState, setGameState] = useState("ready"); // "ready" | "running" | "gameover"
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    const saved = localStorage.getItem("flappy_best_score");
    return saved ? Number(saved) : 0;
  });

  // Refs for game loop to always see latest state
  const birdRef = useRef(bird);
  const pipesRef = useRef(pipes);
  const gameStateRef = useRef(gameState);
  const scoreRef = useRef(score);

  useEffect(() => {
    birdRef.current = bird;
  }, [bird]);

  useEffect(() => {
    pipesRef.current = pipes;
  }, [pipes]);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  // Game loop
  useEffect(() => {
    const fps = 60;
    const interval = setInterval(() => {
      if (gameStateRef.current !== "running") return;

      let { y, velocity } = birdRef.current;
      let currentPipes = [...pipesRef.current];
      let currentScore = scoreRef.current;
      let currentGameState = gameStateRef.current;

      // Physics
      velocity += GRAVITY;
      y += velocity;

      // Ground / ceiling collision
      if (y < 0) {
        y = 0;
        currentGameState = "gameover";
      } else if (y + BIRD_SIZE > GAME_HEIGHT) {
        y = GAME_HEIGHT - BIRD_SIZE;
        currentGameState = "gameover";
      }

      // Move pipes
      currentPipes = currentPipes.map((p) => ({
        ...p,
        x: p.x - PIPE_SPEED,
      }));

      // Remove offscreen pipes
      currentPipes = currentPipes.filter((p) => p.x + PIPE_WIDTH > 0);

      // Add new pipes
      if (
        currentPipes.length === 0 ||
        GAME_WIDTH - (currentPipes[currentPipes.length - 1].x + PIPE_WIDTH) >
          PIPE_DISTANCE
      ) {
        currentPipes.push(
          createPipe(
            currentPipes.length === 0
              ? GAME_WIDTH + 100
              : currentPipes[currentPipes.length - 1].x + PIPE_DISTANCE
          )
        );
      }

      // Collision + scoring
      for (let i = 0; i < currentPipes.length; i++) {
        const p = currentPipes[i];
        const gapTop = p.topHeight;
        const gapBottom = p.topHeight + PIPE_GAP;

        const birdLeft = BIRD_X;
        const birdRight = BIRD_X + BIRD_SIZE;
        const birdTop = y;
        const birdBottom = y + BIRD_SIZE;

        const pipeLeft = p.x;
        const pipeRight = p.x + PIPE_WIDTH;

        const overlapsHorizontally =
          birdRight > pipeLeft && birdLeft < pipeRight;
        const hitsTop = birdTop < gapTop;
        const hitsBottom = birdBottom > gapBottom;

        if (overlapsHorizontally && (hitsTop || hitsBottom)) {
          currentGameState = "gameover";
        }

        // Scoring when bird passes the pipe
        if (!p.scored && pipeRight < BIRD_X) {
          currentScore += 1;
          currentPipes[i] = { ...p, scored: true };
        }
      }

      // Update best score when game ends
      if (currentGameState === "gameover") {
        if (currentScore > bestScore) {
          setBestScore(currentScore);
          localStorage.setItem("flappy_best_score", String(currentScore));
        }
      }

      // Push all updates to React state
      birdRef.current = { y, velocity };
      pipesRef.current = currentPipes;
      gameStateRef.current = currentGameState;
      scoreRef.current = currentScore;

      setBird({ y, velocity });
      setPipes(currentPipes);
      setScore(currentScore);
      setGameState(currentGameState);
    }, 1000 / fps);

    return () => clearInterval(interval);
  }, [bestScore]);

  const resetGame = () => {
    const initialBird = {
      y: GAME_HEIGHT / 2,
      velocity: 0,
    };
    const initialPipes = [
      createPipe(GAME_WIDTH + 100),
      createPipe(GAME_WIDTH + 100 + PIPE_DISTANCE),
    ];

    birdRef.current = initialBird;
    pipesRef.current = initialPipes;
    scoreRef.current = 0;
    gameStateRef.current = "ready";

    setBird(initialBird);
    setPipes(initialPipes);
    setScore(0);
    setGameState("ready");
  };

  const startGame = () => {
    if (gameStateRef.current === "running") return;
    gameStateRef.current = "running";
    setGameState("running");
  };

  const flap = () => {
    // Jump
    const newVel = JUMP_VELOCITY;
    const newY = Math.max(0, birdRef.current.y + newVel);

    const updatedBird = { y: newY, velocity: newVel };
    birdRef.current = updatedBird;
    setBird(updatedBird);
  };

  const handleUserInput = () => {
    if (gameStateRef.current === "ready") {
      startGame();
      flap();
    } else if (gameStateRef.current === "running") {
      flap();
    } else if (gameStateRef.current === "gameover") {
      resetGame();
      startGame();
      flap();
    }
  };

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.code === "Space" ||
        e.code === "ArrowUp" ||
        e.code === "KeyW"
      ) {
        e.preventDefault();
        handleUserInput();
      }
      if (e.code === "Enter" && gameStateRef.current === "gameover") {
        resetGame();
        startGame();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="page">
      <h1 className="title">Flappy Ball</h1>

      <div className="scores">
        <div className="score-box">
          <span>Score</span>
          <strong>{score}</strong>
        </div>
        <div className="score-box">
          <span>Best</span>
          <strong>{bestScore}</strong>
        </div>
      </div>

      <div className="game-wrapper">
        <div
          className="game-area"
          style={{ width: GAME_WIDTH, height: GAME_HEIGHT }}
          onClick={handleUserInput}
        >
          {/* Background */}
          <div className="ground" />

          {/* Bird */}
          <div
            className="bird"
            style={{
              width: BIRD_SIZE,
              height: BIRD_SIZE,
              transform: `translate(${BIRD_X}px, ${bird.y}px)`,
            }}
          />

          {/* Pipes */}
          {pipes.map((p, idx) => {
            const gapTop = p.topHeight;
            const gapBottom = p.topHeight + PIPE_GAP;
            const topHeight = gapTop;
            const bottomHeight = GAME_HEIGHT - gapBottom;

            return (
              <React.Fragment key={idx}>
                {/* Top pipe */}
                <div
                  className="pipe pipe-top"
                  style={{
                    width: PIPE_WIDTH,
                    height: topHeight,
                    transform: `translate(${p.x}px, 0px)`,
                  }}
                />
                {/* Bottom pipe */}
                <div
                  className="pipe pipe-bottom"
                  style={{
                    width: PIPE_WIDTH,
                    height: bottomHeight,
                    transform: `translate(${p.x}px, ${gapBottom}px)`,
                  }}
                />
              </React.Fragment>
            );
          })}

          {/* Overlay messages */}
          {gameState === "ready" && (
            <div className="overlay">
              <p>Click or press Space / ↑ to start</p>
            </div>
          )}
          {gameState === "gameover" && (
            <div className="overlay">
              <h2>Game Over</h2>
              <p>Score: {score}</p>
              <p>Best: {bestScore}</p>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  resetGame();
                  startGame();
                }}
              >
                Play Again
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="hint">
        Controls: click / Space / ↑ / W to jump, Enter to restart.
      </p>
    </div>
  );
}

export default App;
