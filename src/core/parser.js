
export const parseAssembly = (text) => {
  const lines = text.split('\n');
  const instructions = [];
  const labels = {};

  // First pass: Find labels and clean lines
  const cleanedLines = [];
  let currentAddress = 0;

  lines.forEach((line, originalIndex) => {
    // Remove comments
    let content = line.split(';')[0].split('#')[0].trim();
    if (!content) return;

    // Check for label
    if (content.includes(':')) {
      const parts = content.split(':');
      const label = parts[0].trim();
      labels[label] = currentAddress;
      content = parts[1] ? parts[1].trim() : '';
    }

    if (content) {
      cleanedLines.push({ content, address: currentAddress, originalIndex });
      currentAddress += 4; // Each instruction is 4 bytes
    }
  });

  // Second pass: Parse instructions
  cleanedLines.forEach((item) => {
    const tokens = item.content.split(/[\s,()]+/); // Split by whitespace, comma, parens
    const opcode = tokens[0].toUpperCase();

    // Parse operands based on opcode type
    let instruction = {
      address: item.address,
      opcode: opcode,
      source: item.content
    };

    try {
      if (['ADD', 'SUB', 'AND'].includes(opcode)) {
        // R-type: ADD Rd, Rs1, Rs2
        instruction.rd = parseRegister(tokens[1]);
        instruction.rs1 = parseRegister(tokens[2]);
        instruction.rs2 = parseRegister(tokens[3]);
        instruction.type = 'R';
      } else if (['ADDI', 'SUBI', 'ANDI'].includes(opcode)) {
        // I-type: ADDI Rd, Rs1, Imm
        instruction.rd = parseRegister(tokens[1]);
        instruction.rs1 = parseRegister(tokens[2]);
        instruction.imm = parseInt(tokens[3]);
        instruction.type = 'I';
      } else if (['LW', 'SW'].includes(opcode)) {
        // LW Rd, Offset(Rs1) -> tokens: LW, Rd, Offset, Rs1
        // OR LW Rd, Rs1      -> tokens: LW, Rd, Rs1
        instruction.rd = parseRegister(tokens[1]);

        // Check if second operand is a register (implicit offset 0)
        const isReg2 = /^r\d+$/i.test(tokens[2]);

        if (isReg2) {
          instruction.imm = 0;
          instruction.rs1 = parseRegister(tokens[2]);
        } else {
          // Standard format: Offset(Base)
          instruction.imm = parseInt(tokens[2]);
          if (isNaN(instruction.imm)) {
            // Maybe it's a label used as address?
            // For now assume 0 if parsing fails, but warn?
            instruction.imm = 0;
          }
          // The base register is in tokens[3] if present (e.g. 100(R1))
          // If simply "LW R1, 100", then tokens[3] is undefined -> Rs1=0 (R0)
          instruction.rs1 = tokens[3] ? parseRegister(tokens[3]) : 0;
        }
        instruction.type = 'M';
      } else if (['BEQ', 'BNE'].includes(opcode)) {
        // BEQ Rs1, Rs2, Label/Offset
        instruction.rs1 = parseRegister(tokens[1]);
        instruction.rs2 = parseRegister(tokens[2]);
        const target = tokens[3];
        if (labels.hasOwnProperty(target)) {
          // Calculate relative offset
          instruction.imm = labels[target] - item.address - 4; // PC is usually current + 4
        } else {
          instruction.imm = parseInt(target); // Direct offset
        }
        instruction.label = target;
        instruction.type = 'B';
      } else {
        throw new Error(`Unknown opcode: ${opcode}`);
      }
      instructions.push(instruction);
    } catch (e) {
      console.error(`Error parsing line ${item.originalIndex + 1}: ${item.content}`, e);
      // We might want to expose this error to UI, for now simplistic
    }
  });

  return instructions;
};

const parseRegister = (token) => {
  if (!token) return 0;
  const match = token.match(/^r(\d+)$/i);
  if (match) {
    const reg = parseInt(match[1]);
    if (reg >= 0 && reg < 32) return reg;
  }
  throw new Error(`Invalid register: ${token}`);
};
