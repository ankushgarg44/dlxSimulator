
import React, { useState, useEffect, useRef } from 'react';
import Editor from './components/Editor';
import Controls from './components/Controls';
import Registers from './components/Registers';
import Pipeline from './components/Pipeline';
import Memory from './components/Memory';
import { Simulator } from './core/simulator';
import './App.css';

const DEFAULT_CODE = `; Simple DLX Program
; Calculate Sum of first 5 integers
ADDI R1, R0, 5    ; Count
ADDI R2, R0, 0    ; Sum
ADDI R3, R0, 0    ; I = 0

Loop:
ADDI R3, R3, 1
ADD R2, R2, R3
SUB R4, R1, R3    ; R4 = Count - I
BNE R4, R0, Loop

SW R2, 0(R0)      ; Store result
`;

function App() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [simState, setSimState] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState(null);

  // Use ref to keep the simulator instance persistent across renders
  const simRef = useRef(new Simulator());

  const updateState = () => {
    setSimState(simRef.current.getState());
  };

  useEffect(() => {
    // Initial state
    updateState();
  }, []);

  useEffect(() => {
    let interval;
    if (isRunning) {
      interval = setInterval(() => {
        simRef.current.step();
        updateState();
        if (simRef.current.isFinished) {
          setIsRunning(false);
        }
      }, 500); // 500ms cycle for visibility
    }
    return () => clearInterval(interval);
  }, [isRunning]);

  const handleRun = () => {
    // Only load if checking PC=0 or changed?
    // For simplicity, we reload on Run if we were reset, or just resume if paused.
    // If PC is 0 and pipeline empty, we assume clean start.
    // If user edited code, we should reload.
    // Let's reload every time "Run" is clicked if PC is 0.
    if (simRef.current.pc === 0 && simRef.current.clock === 0) {
      const res = simRef.current.loadProgram(code);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setError(null);
    }
    setIsRunning(true);
  };

  const handleStep = () => {
    if (simRef.current.pc === 0 && simRef.current.clock === 0) {
      const res = simRef.current.loadProgram(code);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setError(null);
    }
    simRef.current.step();
    updateState();
    if (simRef.current.isFinished) setIsRunning(false);
  };

  const handleReset = () => {
    setIsRunning(false);
    simRef.current.reset();
    updateState();
    setError(null);
  };

  const handlePause = () => {
    setIsRunning(false);
  };

  const handleMemWrite = (addr, val) => {
    simRef.current.memory.write(addr, val);
    updateState();
  };

  return (
    <div className="app-container">
      <header>
        <h1>DLX Simulator <span className="beta-tag">EDU</span></h1>
        <div className="status-bar">
          <span>PC: 0x{simState?.pc.toString(16).toUpperCase()}</span>
          <span>Clock: {simState?.clock}</span>
          <span>Status: {isRunning ? 'Running' : (simRef.current.isFinished ? 'Finished' : 'Ready')}</span>
        </div>
      </header>

      {error && <div className="error-banner">{error}</div>}

      <div className="main-grid">
        <div className="col-left">
          <Editor code={code} setCode={setCode} />
          <Controls
            onRun={handleRun}
            onStep={handleStep}
            onReset={handleReset}
            onPause={handlePause}
            isRunning={isRunning}
          />
        </div>

        <div className="col-center">
          <Pipeline stages={simState?.pipeline || {}} />
          <div className="bottom-row">
            <Registers registers={simState?.registers || []} />
            <Memory memory={simState?.memory || []} onWrite={handleMemWrite} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
