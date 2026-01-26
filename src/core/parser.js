export const parseAssembly = (text) => {
  const lines = text.split('\n');
  const instructions = [];
  const memoryInit = []; // List of { address, value, isByte }
  const labels = {}; // Label -> Address

  // Segment Counters
  let section = 'text'; // 'text' or 'data'
  let textAddress = 0;
  let dataAddress = 0x1000; // Standard start for data segment

  // Cleaned lines for Pass 2
  const sourceMap = []; // { type: 'inst'|'data', content, address, originalIndex, tokens... }

  // =================================================================================
  // PASS 1: Symbol Table & Address Layout
  // =================================================================================
  lines.forEach((line, originalIndex) => {
    // 1. Clean Code
    let content = line.split(';')[0].split('#')[0].trim();
    if (!content) return;

    // 2. Handle Labels
    // Labels can be on same line: "Loop: ADDI..." or separate "Loop:"
    if (content.includes(':')) {
      // Handle quoted strings in .asciiz which might contain ':' (rare but possible)
      // Simple check: split by first ':'
      const colonIdx = content.indexOf(':');
      const labelName = content.substring(0, colonIdx).trim();

      // Save Label
      labels[labelName] = (section === 'text') ? textAddress : dataAddress;

      // Remaining content
      content = content.substring(colonIdx + 1).trim();
    }
    if (!content) return; // Line was just a label

    // 3. Handle Directives
    if (content.startsWith('.')) {
      const parts = content.split(/\s+/);
      const directive = parts[0];

      if (directive === '.text') {
        section = 'text';
        return;
      } else if (directive === '.data') {
        section = 'data';
        return;
      } else if (directive === '.word') {
        // .word 10, 20, 30
        // Parse values (comma separated)
        const args = content.substring(content.indexOf(' ') + 1).split(',');
        args.forEach(arg => {
          const val = parseInt(arg.trim());
          sourceMap.push({
            type: 'data_word',
            address: dataAddress,
            value: isNaN(val) ? 0 : val
          });
          dataAddress += 4;
        });
        return;
      } else if (directive === '.asciiz') {
        // .asciiz "Hello"
        const startQuote = content.indexOf('"');
        const endQuote = content.lastIndexOf('"');
        if (startQuote !== -1 && endQuote > startQuote) {
          const str = content.substring(startQuote + 1, endQuote);
          sourceMap.push({
            type: 'data_asciiz',
            address: dataAddress,
            value: str
          });
          // Calculate size: len + 1 (null terminator)
          dataAddress += str.length + 1;
        }
        return;
      } else if (directive === '.space') {
        // .space N (bytes)
        const size = parseInt(parts[1]);
        dataAddress += isNaN(size) ? 0 : size;
        return;
      }
    }

    // 4. Handle Instructions (Text Segment)
    if (section === 'text') {
      sourceMap.push({
        type: 'inst',
        content: content,
        address: textAddress,
        originalIndex
      });
      textAddress += 4;
    }
  });

  // =================================================================================
  // DATA GENERATION (from Pass 1 results)
  // =================================================================================
  sourceMap.forEach(item => {
    if (item.type === 'data_word') {
      memoryInit.push({ address: item.address, value: item.value, isByte: false });
    } else if (item.type === 'data_asciiz') {
      // Flatten string into bytes
      const str = item.value;
      for (let i = 0; i < str.length; i++) {
        memoryInit.push({ address: item.address + i, value: str.charCodeAt(i), isByte: true });
      }
      memoryInit.push({ address: item.address + str.length, value: 0, isByte: true }); // Null term
    }
  });

  // =================================================================================
  // PASS 2: Instruction Parsing
  // =================================================================================
  sourceMap.forEach((item) => {
    if (item.type !== 'inst') return;

    // Use regex to split but keep quoted things together? 
    // Simple split by comma/space/parens is usually enough for DLX standard syntax
    const tokens = item.content.split(/[\s,()]+/);
    const opcode = tokens[0].toUpperCase();

    let instruction = {
      address: item.address,
      opcode: opcode,
      source: item.content
    };

    try {
      if (['ADD', 'SUB', 'AND', 'OR', 'XOR', 'SLL', 'SRL', 'SRA', 'SLT'].includes(opcode)) {
        // R-type: ADD Rd, Rs1, Rs2
        instruction.rd = parseRegister(tokens[1]);
        instruction.rs1 = parseRegister(tokens[2]);
        instruction.rs2 = parseRegister(tokens[3]);
        instruction.type = 'R';
      } else if (['ADDI', 'SUBI', 'ANDI', 'ORI', 'XORI', 'SLTI'].includes(opcode)) {
        // I-type: ADDI Rd, Rs1, Imm
        instruction.rd = parseRegister(tokens[1]);
        instruction.rs1 = parseRegister(tokens[2]);

        // Resolve Imm (Value or Label?)
        instruction.imm = resolveImmediate(tokens[3], labels, item.address);
        instruction.type = 'I';
      } else if (['LW', 'SW', 'LB', 'SB'].includes(opcode)) {
        // LW Rd, Offset(Rs1)
        instruction.rd = parseRegister(tokens[1]);

        // Check format: Offset(Rs1) vs Label(Rs1) vs Label
        const token2 = tokens[2];
        const token3 = tokens[3]; // Registers inside parens usually end up here due to split

        // Helper: Is token2 a register?
        const isReg2 = /^r\d+$/i.test(token2);

        if (isReg2) {
          // Format: LW R1, R2 (Implied offset 0)
          instruction.imm = 0;
          instruction.rs1 = parseRegister(token2);
        } else {
          // Format: LW R1, 100(R2)  -> tokens: LW, R1, 100, R2
          // Format: LW R1, Label(R2)
          // Format: LW R1, Label    -> tokens: LW, R1, Label

          instruction.imm = resolveImmediate(token2, labels, 0); // Absolute address for load? No, offset.
          // If label is used in LW, it usually means Absolute Address.
          // In MIPS/DLX: lw $t0, label -> lw $t0, offset($gp) usually.
          // Simulator Simplification: If label, treat as Absolute Address (Base=0).

          if (token3) {
            instruction.rs1 = parseRegister(token3);
          } else {
            instruction.rs1 = 0; // Base 0
          }
        }
        instruction.type = 'M';
      } else if (['BEQ', 'BNE'].includes(opcode)) {
        instruction.rs1 = parseRegister(tokens[1]);
        instruction.rs2 = parseRegister(tokens[2]);
        // For branches, resolve relative offset
        let target = tokens[3];
        if (labels.hasOwnProperty(target)) {
          instruction.imm = labels[target] - item.address - 4;
        } else {
          instruction.imm = parseInt(target);
        }
        instruction.label = tokens[3];
        instruction.type = 'B';
      } else if (opcode === 'J') {
        let target = tokens[1];
        if (labels.hasOwnProperty(target)) {
          instruction.imm = labels[target] - item.address - 4;
        } else {
          instruction.imm = parseInt(target);
        }
        instruction.label = target;
        instruction.type = 'J';
      } else if (opcode === 'NOP') {
        instruction.type = 'N';
      } else {
        throw new Error(`Unknown opcode: ${opcode}`);
      }
      instructions.push(instruction);
    } catch (e) {
      console.error(`Error parsing line ${item.originalIndex + 1}: ${item.content}`, e);
    }
  });

  return { instructions, memoryInit };
};

// Helper: Resolve immediate value (number or label)
const resolveImmediate = (token, labels, currentPC) => {
  if (labels.hasOwnProperty(token)) {
    // Label used in ADDI/LW. Usually means load address of label?
    // ADDI R1, R0, Label -> Load Address of Label
    return labels[token];
  }
  const val = parseInt(token);
  return isNaN(val) ? 0 : val;
};

const parseRegister = (token) => {
  if (!token) return 0;
  const match = token.match(/^r(\d+)$/i);
  if (match) {
    const reg = parseInt(match[1]);
    if (reg >= 0 && reg < 32) return reg;
  }
  return 0; // Return R0 on error to prevent crash? Or throw.
};
