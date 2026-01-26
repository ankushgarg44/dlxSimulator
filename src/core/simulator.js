
import { parseAssembly } from './parser';
import { RegisterFile } from './registerFile';
import { Memory } from './memory';
import { Pipeline } from './pipeline';

export class Simulator {
    constructor() {
        this.registers = new RegisterFile();
        this.memory = new Memory(); // Data memory
        this.pipeline = new Pipeline();
        this.instructionMemory = []; // List of instructions
        this.pc = 0;
        this.clock = 0;
        this.isFinished = false;
    }

    loadProgram(assemblyCode) {
        try {
            const { instructions, memoryInit } = parseAssembly(assemblyCode);
            this.instructionMemory = instructions;
            this.reset();

            // Initialize Data Memory
            if (memoryInit && memoryInit.length > 0) {
                memoryInit.forEach(item => {
                    if (item.isByte) {
                        this.memory.writeByte(item.address, item.value);
                    } else {
                        // Word write
                        this.memory.write(item.address, item.value);
                    }
                });
            }
            return { success: true };
        } catch (e) {
            return { success: false, error: e.message };
        }
    }

    reset() {
        this.pc = 0;
        this.clock = 0;
        this.registers.reset();
        this.memory.reset();
        this.pipeline.reset();
        this.isFinished = false;
    }

    step() {
        // Check if pipeline is empty and no more instructions to fetch
        const pipelineEmpty = Object.values(this.pipeline.stages).every(s => s === null);
        const hasMoreInstructions = this.instructionMemory.some(i => i.address === this.pc);

        if (pipelineEmpty && !hasMoreInstructions) {
            this.isFinished = true;
            return;
        }

        this.clock++;
        this.pc = this.pipeline.step(
            this.registers,
            this.memory,
            this.instructionMemory,
            this.pc
        );
    }

    // Getters for UI
    getState() {
        return {
            pc: this.pc,
            clock: this.clock,
            registers: this.registers.getAll(),
            pipeline: this.pipeline.stages,
            memory: this.memory.getSnapshot(), // or partial
            finishedInstructions: this.pipeline.finishedInstructions // for history log if needed
        };
    }
}
