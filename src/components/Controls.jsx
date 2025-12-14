
import React from 'react';

const Controls = ({ onRun, onStep, onReset, onPause, isRunning }) => {
    return (
        <div className="controls">
            <button onClick={onStep} disabled={isRunning} className="btn primary">Step</button>
            <button onClick={isRunning ? onPause : onRun} className="btn accent">
                {isRunning ? 'Pause' : 'Run'}
            </button>
            <button onClick={onReset} className="btn danger">Reset</button>
        </div>
    );
};

export default Controls;
