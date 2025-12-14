
import React from 'react';

const Registers = ({ registers }) => {
    return (
        <div className="registers-panel">
            <h3>Registers</h3>
            <div className="registers-grid">
                {registers.map((val, idx) => (
                    <div key={idx} className={`register-item ${val !== 0 ? 'active' : ''}`}>
                        <span className="reg-name">R{idx}</span>
                        <span className="reg-val">{val}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Registers;
