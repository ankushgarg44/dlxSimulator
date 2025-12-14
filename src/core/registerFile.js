
export class RegisterFile {
    constructor() {
        this.registers = new Int32Array(32);
        this.reset();
    }

    read(reg) {
        if (reg === 0) return 0;
        return this.registers[reg];
    }

    write(reg, value) {
        if (reg === 0) return; // r0 is hardwired to 0
        this.registers[reg] = value;
    }

    reset() {
        this.registers.fill(0);
    }

    // Helper for UI to get all values
    getAll() {
        return Array.from(this.registers);
    }
}
