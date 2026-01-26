
export class Memory {
    constructor(sizeInBytes = 4096) {
        this.size = sizeInBytes;
        this.buffer = new ArrayBuffer(sizeInBytes);
        this.view = new DataView(this.buffer);
    }

    reset() {
        // Create new zeroed buffer
        this.buffer = new ArrayBuffer(this.size);
        this.view = new DataView(this.buffer);
    }

    // --- Core Accessors ---

    // Standard DLX Memory Access (Word Aligned)
    read(address) {
        if (address < 0 || address > this.size - 4) {
            console.warn(`Memory read out of bounds: ${address}`);
            return 0;
        }
        // Enforce word alignment? DLX usually requires it.
        // If address is not divisible by 4, this might throw or read misaligned.
        // Let's enforce 0-alignment for now to prevent weirdness.
        const alignedAddr = address & ~3;
        return this.view.getInt32(alignedAddr, false); // Big Endian for stability/convention? Or Little? 
        // JS DataView defaults to Big Endian (Network order). 
        // Let's use Little Endian as it matches x86/WASM usually, but DLX is Big Endian.
        // Actually, for a high-level simulator, Endianness doesn't matter AS LONG AS it's consistent.
        // Let's stick to DataView default (Big Endian) which is closer to DLX.
    }

    write(address, value) {
        if (address < 0 || address > this.size - 4) {
            console.warn(`Memory write out of bounds: ${address}`);
            return;
        }
        const alignedAddr = address & ~3;
        this.view.setInt32(alignedAddr, value, false); // Big Endian
    }

    // Byte Access (for LB, SB, Strings)
    readByte(address) {
        if (address < 0 || address >= this.size) return 0;
        return this.view.getInt8(address); // Signed byte (-128 to 127)
    }

    writeByte(address, value) {
        if (address < 0 || address >= this.size) return;
        this.view.setInt8(address, value);
    }

    // Helper for loading strings (e.g. .asciiz)
    loadString(address, string) {
        for (let i = 0; i < string.length; i++) {
            this.writeByte(address + i, string.charCodeAt(i));
        }
        this.writeByte(address + string.length, 0); // Null terminator
    }

    // For UI: Get non-zero memory or a range
    getSnapshot() {
        // Convert buffer to Int32 Array for easy UI rendering
        // Note: This view will be platform endian dependent if we just use Int32Array(buffer)
        // If we wrote BigEndian with DataView, reading with system (LittleEndian) Int32Array will swap bytes visually.
        // To be consistent for UI, we should manually unpack.

        const words = [];
        for (let i = 0; i < this.size; i += 4) {
            words.push(this.view.getInt32(i, false));
        }
        return words;
    }
}
