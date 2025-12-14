
export class Memory {
    constructor(sizeInBytes = 4096) {
        // efficient storage, but we treat it as an array of words
        this.size = sizeInBytes;
        this.memory = new Int32Array(sizeInBytes / 4);
    }

    read(address) {
        if (address < 0 || address >= this.size) {
            console.warn(`Memory read out of bounds: ${address}`);
            return 0;
        }
        // Align to word boundary
        const index = Math.floor(address / 4);
        return this.memory[index];
    }

    write(address, value) {
        if (address < 0 || address >= this.size) {
            console.warn(`Memory write out of bounds: ${address}`);
            return;
        }
        const index = Math.floor(address / 4);
        this.memory[index] = value;
    }

    reset() {
        this.memory.fill(0);
    }

    // For UI: Get non-zero memory or a range
    getSnapshot() {
        // Return formatted array for viewing
        // Only returning first 64 words for simplicity or sparse map
        // Let's return the whole array, it's small enough.
        return Array.from(this.memory);
    }
}
