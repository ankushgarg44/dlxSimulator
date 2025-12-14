
import React from 'react';

const PipelineStage = ({ name, data }) => {
    return (
        <div className={`pipeline-stage ${data ? 'active' : ''}`}>
            <div className="stage-header">{name}</div>
            <div className="stage-content">
                {data ? (
                    <>
                        <div className="inst-text">{data.inst.opcode} {displayOperands(data.inst)}</div>
                        {data.result !== undefined && <div className="stage-detail">Res: {data.result}</div>}
                        {data.aluResult !== undefined && <div className="stage-detail">ALU: {data.aluResult}</div>}
                        {data.inst.imm !== undefined && <div className="stage-detail">Imm: {data.inst.imm}</div>}
                    </>
                ) : (
                    <span className="empty-bubble">Bubble</span>
                )}
            </div>
        </div>
    );
};

// Helper format operands
const displayOperands = (inst) => {
    // simplified display
    let s = '';
    if (inst.rd !== undefined) s += `R${inst.rd} `;
    if (inst.rs1 !== undefined) s += `R${inst.rs1} `;
    if (inst.rs2 !== undefined) s += `R${inst.rs2} `;
    if (inst.label) s += `${inst.label}`;
    return s;
};

const Pipeline = ({ stages }) => {
    return (
        <div className="pipeline-container">
            <h3>Datapath / Pipeline</h3>
            <div className="pipeline-flow">
                <PipelineStage name="IF" data={stages.IF} />
                <div className="arrow">→</div>
                <PipelineStage name="ID" data={stages.ID} />
                <div className="arrow">→</div>
                <PipelineStage name="EX" data={stages.EX} />
                <div className="arrow">→</div>
                <PipelineStage name="MEM" data={stages.MEM} />
                <div className="arrow">→</div>
                <PipelineStage name="WB" data={stages.WB} />
            </div>
        </div>
    );
};

export default Pipeline;
