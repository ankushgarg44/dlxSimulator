
export class Pipeline {
    constructor() {
        this.reset();
    }

    reset() {
        this.stages = {
            IF: null,
            ID: null,
            EX: null,
            MEM: null,
            WB: null
        };
        this.finishedInstructions = [];
    }

    step(registers, memory, instructionMemory, pc) {
        // We calculate next state (N+1) from current state (N)
        // Order of execution logic matters to simulate data flow within the cycle
        // WB -> Updates Regs.
        // MEM -> Produces Result for WB latch.
        // EX -> Produces Result for MEM latch.
        // ID -> Decodes & Reads Regs (Forwarding needed here or we model forwarding in EX).
        //       For simplicity in this JS simulator, we resolve values in ID.
        //       This means we must forward from "Future" states of older instructions.

        const nextStages = {
            IF: null, ID: null, EX: null, MEM: null, WB: null
        };

        let nextPC = pc;
        let branchAction = null; // { target: number, taken: boolean }
        let stall = false;

        // =========================================================================
        // 1. Write Back (WB) Stage
        // =========================================================================
        if (this.stages.WB) {
            const { inst, result } = this.stages.WB;
            // Write to register if applicable
            // Note: SW, BEQ, BNE do not write back
            if (inst.rd !== undefined && !['SW', 'BEQ', 'BNE'].includes(inst.opcode)) {
                registers.write(inst.rd, result);
            }
            this.finishedInstructions.push(this.stages.WB);
        }

        // =========================================================================
        // 2. Memory (MEM) Stage
        // =========================================================================
        if (this.stages.MEM) {
            const { inst, aluResult, dataToWrite } = this.stages.MEM;
            let result = aluResult; // Default: pass through ALU result

            if (inst.opcode === 'LW') {
                result = memory.read(aluResult);
            } else if (inst.opcode === 'SW') {
                memory.write(aluResult, dataToWrite);
            } else if (inst.opcode === 'LB') {
                result = memory.readByte(aluResult);
            } else if (inst.opcode === 'SB') {
                memory.writeByte(aluResult, dataToWrite);
            }

            // Latch to WB
            nextStages.WB = { inst, result };
        }

        // =========================================================================
        // 3. Execution (EX) Stage
        // =========================================================================
        // Branch resolution happens here (or in ID). We'll do it in EX for "No Delay Slot" simulation logic.
        if (this.stages.EX) {
            const { inst, op1, op2, imm, pc: instPC } = this.stages.EX;
            let aluResult = 0;

            // ALU Logic
            switch (inst.opcode) {
                case 'ADD': aluResult = op1 + op2; break;
                case 'ADDI': aluResult = op1 + imm; break;
                case 'SUB': aluResult = op1 - op2; break;
                case 'SUBI': aluResult = op1 - imm; break;
                case 'AND': aluResult = op1 & op2; break;
                case 'ANDI': aluResult = op1 & imm; break;
                case 'OR': aluResult = op1 | op2; break;
                case 'ORI': aluResult = op1 | imm; break;
                case 'XOR': aluResult = op1 ^ op2; break; // bitwise XOR
                case 'XORI': aluResult = op1 ^ imm; break;
                case 'SLL': aluResult = op1 << op2; break; // Logic Left
                case 'SRL': aluResult = op1 >>> op2; break; // Logic Right (Zero fill)
                case 'SRA': aluResult = op1 >> op2; break; // Arith Right (Sign fill)
                case 'SLT': aluResult = (op1 < op2) ? 1 : 0; break; // Set Less Than
                case 'SLTI': aluResult = (op1 < imm) ? 1 : 0; break;
                case 'LB':
                case 'SB':
                case 'LW':
                case 'SW': aluResult = op1 + imm; break; // Address calc
                case 'BEQ':
                    if (op1 === op2) {
                        branchAction = { target: instPC + 4 + imm, taken: true };
                        // console.log(`🔀 BEQ Taken: PC=${instPC.toString(16)}, Target=${branchAction.target.toString(16)}`);
                    }
                    break;
                case 'BNE':
                    if (op1 !== op2) {
                        branchAction = { target: instPC + 4 + imm, taken: true };
                        // console.log(`🔀 BNE Taken: PC=${instPC.toString(16)}, Target=${branchAction.target.toString(16)}`);
                    }
                    break;
                case 'J': // Unconditional Jump
                    branchAction = { target: instPC + 4 + imm, taken: true };
                    break;
                case 'NOP': // Do nothing
                    break;
            }

            // Latch to MEM
            nextStages.MEM = {
                inst,
                aluResult,
                dataToWrite: op2 // For SW/SB, the value to store is op2
            };
        }

        // =========================================================================
        // 4. Decode (ID) Stage
        // =========================================================================
        if (this.stages.ID) {
            const { inst, pc: instPC } = this.stages.ID;

            // --- Hazard Detection (Load-Use) ---
            // Check if instruction in EX (now in nextStages.MEM) is a Load 
            // AND destination matches our sources.
            if (nextStages.MEM && (nextStages.MEM.inst.opcode === 'LW' || nextStages.MEM.inst.opcode === 'LB')) {
                const loadReg = nextStages.MEM.inst.rd;
                if (loadReg !== 0) { // Don't stall on R0
                    if (inst.rs1 === loadReg ||
                        (inst.rs2 === loadReg && !['SW', 'SB'].includes(inst.opcode)) || // SW/SB don't use Rs2 as source usually (parser puts base in Rs1)
                        (['SW', 'SB'].includes(inst.opcode) && inst.rd === loadReg))    // SW/SB use RD as source value to store
                    {
                        stall = true;
                        // console.log(`⏸️ Stall detected for Load dependency on R${loadReg}`);
                    }
                }
            }

            if (!stall) {
                // Formatting Function
                // We resolve operands here.
                const resolveOperand = (reg) => {
                    if (reg === undefined || reg === 0) return 0;

                    // 1. Forwarding from EX Stage Result
                    // The instruction that was in EX is now in nextStages.MEM
                    if (nextStages.MEM && nextStages.MEM.inst.rd === reg) {
                        // If it's LW/LB, we can't forward (data only available after MEM).
                        // But we stalled above for that case! So safe to assume it's ALU result if here.
                        if (nextStages.MEM.inst.opcode !== 'LW' && nextStages.MEM.inst.opcode !== 'LB') {
                            return nextStages.MEM.aluResult;
                        }
                    }

                    // 2. Forwarding from MEM Stage Result
                    // The instruction that was in MEM is now in nextStages.WB
                    if (nextStages.WB && nextStages.WB.inst.rd === reg) {
                        return nextStages.WB.result;
                    }

                    // 3. Register File (WB stage already wrote to it at start of step)
                    return registers.read(reg);
                };

                const op1 = resolveOperand(inst.rs1);

                // For SW/SB, we need the value to store. It's in 'rd' from parser.
                // For others, second operand is rs2.
                let op2 = 0;
                if (inst.opcode === 'SW' || inst.opcode === 'SB') {
                    op2 = resolveOperand(inst.rd);
                } else {
                    op2 = resolveOperand(inst.rs2);
                }

                // Latch to EX
                nextStages.EX = {
                    inst,
                    op1,
                    op2,
                    imm: inst.imm || 0,
                    pc: instPC
                };
            }
        }

        // =========================================================================
        // Branch & Stall Handling
        // =========================================================================

        if (branchAction && branchAction.taken) {
            // FLUSH pipeline (No delay slot simulation)
            // Kill ID (instruction that would have gone to EX)
            // Kill IF (instruction that would have gone to ID)
            nextStages.EX = null;
            nextStages.ID = null;
            nextStages.IF = null;

            nextPC = branchAction.target;
        }
        else if (stall) {
            // Stall: Keep ID and IF instructions for next cycle
            // Insert bubble into EX
            nextStages.EX = null;
            nextStages.ID = this.stages.ID; // Keep current ID
            // IF also stays same? No, IF hasn't happened yet.
            // But we shouldn't fetch new instruction if we can't accept it in ID.
            // So we copy this.stages.IF to nextStages.IF?
            // Yes.
            nextStages.IF = this.stages.IF;
            // PC doesn't change
            nextPC = pc;
        }
        else {
            // Normal Flow
            // =========================================================================
            // 5. Fetch (IF) Stage
            // =========================================================================

            // Move IF -> ID
            if (this.stages.IF) {
                nextStages.ID = { ...this.stages.IF };
            }

            // Fetch new
            const instr = instructionMemory.find(i => i.address === pc);
            if (instr) {
                nextStages.IF = { inst: instr, pc };
                nextPC = pc + 4;
            } else {
                nextStages.IF = null;
            }
        }

        this.stages = nextStages;
        return nextPC;
    }
}
