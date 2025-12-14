
import React from 'react';

const Editor = ({ code, setCode }) => {
    return (
        <div className="editor-container">
            <h3>Assembly Editor</h3>
            <textarea
                className="code-editor"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck="false"
                placeholder="Enter DLX Assembly..."
            />
        </div>
    );
};

export default Editor;
