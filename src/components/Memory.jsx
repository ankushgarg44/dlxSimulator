
import React, { useState } from 'react';

const Memory = ({ memory, onWrite }) => {
    const [editAddr, setEditAddr] = useState('');
    const [editVal, setEditVal] = useState('');

    // We optimize rendering by only showing non-zero or specific range
    // memory is an array of Int32
    // We can just filter non-zero for display
    const nonZero = memory.map((val, idx) => ({ addr: idx * 4, val })).filter(x => x.val !== 0);

    const handleUpdate = () => {
        const addr = parseInt(editAddr);
        const val = parseInt(editVal);
        if (!isNaN(addr) && !isNaN(val)) {
            onWrite(addr, val);
            setEditAddr('');
            setEditVal('');
        }
    };

    return (
        <div className="memory-panel">
            <h3>Memory (Data)</h3>
            <div className="memory-controls">
                <input
                    placeholder="Addr (byte)"
                    value={editAddr}
                    onChange={e => setEditAddr(e.target.value)}
                    type="number"
                />
                <input
                    placeholder="Value"
                    value={editVal}
                    onChange={e => setEditVal(e.target.value)}
                    type="number"
                />
                <button onClick={handleUpdate} className="btn small">Update</button>
            </div>
            <div className="memory-list">
                {nonZero.length === 0 ? (
                    <div className="empty-mem">Memory Empty</div>
                ) : (
                    nonZero.map((item) => (
                        <div key={item.addr} className="mem-row">
                            <span className="mem-addr">0x{item.addr.toString(16).toUpperCase().padStart(4, '0')}</span>
                            <span className="mem-val">{item.val}</span>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default Memory;
