/**
 * Smart Sudoku Logical Hint Coach (v2)
 * Implements real human Sudoku techniques with concrete, cell-by-cell Vietnamese explanations:
 * 1. Wrong-cell detector
 * 2. Last Free Cell (Row / Col / Box)
 * 3. Hidden Single with exact blocking cell coordinates
 * 4. Naked Single with exact row/col/box blockers
 * 5. Locked Candidates (Pointing Pair/Triple) -> immediate single
 * 6. Naked Pair -> immediate single
 * 7. Honest 2-candidate / minimal-candidate fallback with exact blocker breakdown
 */

const BOX_NAMES = [
    ['trên-trái', 'trên-giữa', 'trên-phải'],
    ['giữa-trái', 'trung tâm', 'giữa-phải'],
    ['dưới-trái', 'dưới-giữa', 'dưới-phải'],
];

const cellLabel = (r, c) => `(H${r + 1}, C${c + 1})`;
const boxName = (r, c) => BOX_NAMES[Math.floor(r / 3)][Math.floor(c / 3)];

const computeCandidateGrid = (board) => {
    const grid = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => []));
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (board[r][c]?.value !== 0) continue;
            const used = new Set();
            for (let i = 0; i < 9; i++) {
                if (board[r][i]?.value) used.add(board[r][i].value);
                if (board[i][c]?.value) used.add(board[i][c].value);
            }
            const br = Math.floor(r / 3) * 3;
            const bc = Math.floor(c / 3) * 3;
            for (let dr = 0; dr < 3; dr++) {
                for (let dc = 0; dc < 3; dc++) {
                    const v = board[br + dr][bc + dc]?.value;
                    if (v) used.add(v);
                }
            }
            const cands = [];
            for (let n = 1; n <= 9; n++) if (!used.has(n)) cands.push(n);
            grid[r][c] = cands;
        }
    }
    return grid;
};

const describeBlockers = (board, r, c) => {
    const rowVals = new Set();
    const colVals = new Set();
    const boxVals = new Set();
    for (let i = 0; i < 9; i++) {
        if (i !== c && board[r][i]?.value) rowVals.add(board[r][i].value);
        if (i !== r && board[i][c]?.value) colVals.add(board[i][c].value);
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
            const rr = br + dr;
            const cc = bc + dc;
            if ((rr !== r || cc !== c) && board[rr][cc]?.value) boxVals.add(board[rr][cc].value);
        }
    }
    return {
        rowList: [...rowVals].sort((a, b) => a - b),
        colList: [...colVals].sort((a, b) => a - b),
        boxList: [...boxVals].sort((a, b) => a - b),
    };
};

// Find concrete cells containing `num` that block other empty cells in box (br, bc)
const findBlockingReasonsInBox = (board, br, bc, num, targetR, targetC) => {
    const reasons = [];
    const seen = new Set();
    for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
            const r = br * 3 + dr;
            const c = bc * 3 + dc;
            if ((r === targetR && c === targetC) || board[r][c].value !== 0) continue;
            // Check row blocker
            for (let cc = 0; cc < 9; cc++) {
                if (board[r][cc].value === num) {
                    const key = `r${r}-${cc}`;
                    if (!seen.has(key)) {
                        seen.add(key);
                        reasons.push(`số ${num} ở ${cellLabel(r, cc)} chặn Hàng ${r + 1}`);
                    }
                    break;
                }
            }
            // Check col blocker
            for (let rr = 0; rr < 9; rr++) {
                if (board[rr][c].value === num) {
                    const key = `c${rr}-${c}`;
                    if (!seen.has(key)) {
                        seen.add(key);
                        reasons.push(`số ${num} ở ${cellLabel(rr, c)} chặn Cột ${c + 1}`);
                    }
                    break;
                }
            }
        }
    }
    return reasons.slice(0, 3);
};

export function findSmartSudokuHint(board, solution, selectedCell = null) {
    if (!board || board.length !== 9 || !solution || solution.length !== 9) return null;

    // 0. Check if any cell currently has an incorrect value
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const cell = board[r][c];
            if (cell && cell.value !== 0 && cell.value !== solution[r][c]) {
                return {
                    row: r,
                    col: c,
                    value: solution[r][c],
                    strategy: 'Phát hiện ô điền sai',
                    steps: [
                        `Ô ${cellLabel(r, c)} hiện đang điền số ${cell.value} bị sai so với đáp án.`,
                        `Hãy sửa ô ${cellLabel(r, c)} thành số ${solution[r][c]} trước khi tiếp tục suy luận.`
                    ]
                };
            }
        }
    }

    const candGrid = computeCandidateGrid(board);

    const makeNakedSingleHint = (r, c) => {
        const cands = candGrid[r][c];
        if (cands.length === 1 && cands[0] === solution[r][c]) {
            const val = cands[0];
            const { rowList, colList, boxList } = describeBlockers(board, r, c);
            const steps = [];
            if (rowList.length) steps.push(`Hàng ${r + 1} đã có: ${rowList.join(', ')}.`);
            if (colList.length) steps.push(`Cột ${c + 1} đã có: ${colList.join(', ')}.`);
            if (boxList.length) steps.push(`Khối 3×3 ${boxName(r, c)} đã có: ${boxList.join(', ')}.`);
            steps.push(`Loại hết các số trùng → ô ${cellLabel(r, c)} chỉ còn duy nhất số ${val}!`);
            return {
                row: r,
                col: c,
                value: val,
                strategy: 'Loại trừ trực tiếp (1 số duy nhất)',
                steps
            };
        }
        return null;
    };

    // 1. Prioritize selected empty cell if it's directly a Naked Single
    if (selectedCell && board[selectedCell.row]?.[selectedCell.col]?.value === 0) {
        const direct = makeNakedSingleHint(selectedCell.row, selectedCell.col);
        if (direct) return direct;
    }

    // 2. Last Free Cell (Row / Col / Box)
    for (let r = 0; r < 9; r++) {
        const empties = [];
        for (let c = 0; c < 9; c++) if (board[r][c].value === 0) empties.push(c);
        if (empties.length === 1) {
            const c = empties[0];
            const val = solution[r][c];
            return {
                row: r,
                col: c,
                value: val,
                strategy: 'Ô trống cuối cùng trên Hàng',
                steps: [
                    `Hàng ${r + 1} đã điền đủ 8/9 số, chỉ còn duy nhất ô ${cellLabel(r, c)} trống.`,
                    `Kiểm tra từ 1–9 thấy Hàng ${r + 1} thiếu đúng số ${val} → điền ${val}!`
                ]
            };
        }
    }

    for (let c = 0; c < 9; c++) {
        const empties = [];
        for (let r = 0; r < 9; r++) if (board[r][c].value === 0) empties.push(r);
        if (empties.length === 1) {
            const r = empties[0];
            const val = solution[r][c];
            return {
                row: r,
                col: c,
                value: val,
                strategy: 'Ô trống cuối cùng trên Cột',
                steps: [
                    `Cột ${c + 1} đã điền đủ 8/9 số, chỉ còn duy nhất ô ${cellLabel(r, c)} trống.`,
                    `Kiểm tra từ 1–9 thấy Cột ${c + 1} thiếu đúng số ${val} → điền ${val}!`
                ]
            };
        }
    }

    for (let br = 0; br < 3; br++) {
        for (let bc = 0; bc < 3; bc++) {
            const empties = [];
            for (let dr = 0; dr < 3; dr++) {
                for (let dc = 0; dc < 3; dc++) {
                    const r = br * 3 + dr;
                    const c = bc * 3 + dc;
                    if (board[r][c].value === 0) empties.push({ r, c });
                }
            }
            if (empties.length === 1) {
                const { r, c } = empties[0];
                const val = solution[r][c];
                return {
                    row: r,
                    col: c,
                    value: val,
                    strategy: 'Ô trống cuối cùng trong Khối 3×3',
                    steps: [
                        `Khối 3×3 ${BOX_NAMES[br][bc]} đã điền đủ 8/9 số, chỉ còn ô ${cellLabel(r, c)} trống.`,
                        `Khối này thiếu đúng số ${val} → điền ${val}!`
                    ]
                };
            }
        }
    }

    // 3. Hidden Single in 3x3 Box (with exact blocking coordinates!)
    for (let br = 0; br < 3; br++) {
        for (let bc = 0; bc < 3; bc++) {
            for (let num = 1; num <= 9; num++) {
                let exists = false;
                const spots = [];
                for (let dr = 0; dr < 3; dr++) {
                    for (let dc = 0; dc < 3; dc++) {
                        const r = br * 3 + dr;
                        const c = bc * 3 + dc;
                        if (board[r][c].value === num) { exists = true; break; }
                        if (board[r][c].value === 0 && candGrid[r][c].includes(num)) spots.push({ r, c });
                    }
                    if (exists) break;
                }
                if (!exists && spots.length === 1 && solution[spots[0].r][spots[0].c] === num) {
                    const { r, c } = spots[0];
                    const reasons = findBlockingReasonsInBox(board, br, bc, num, r, c);
                    const steps = [
                        `Xét số ${num} trong khối 3×3 ${BOX_NAMES[br][bc]}.`
                    ];
                    if (reasons.length > 0) {
                        steps.push(`Các ô trống khác bị chặn vì: ${reasons.join('; ')}.`);
                    }
                    steps.push(`Chỉ còn duy nhất ô ${cellLabel(r, c)} đặt được số ${num}!`);
                    return {
                        row: r,
                        col: c,
                        value: num,
                        strategy: 'Quét chiếu Khối 3×3 (Vị trí duy nhất)',
                        steps
                    };
                }
            }
        }
    }

    // 4. Naked Single anywhere on board
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const single = makeNakedSingleHint(r, c);
            if (single) return single;
        }
    }

    // 5. Hidden Single in Row or Column
    for (let r = 0; r < 9; r++) {
        for (let num = 1; num <= 9; num++) {
            let exists = false;
            const spots = [];
            for (let c = 0; c < 9; c++) {
                if (board[r][c].value === num) { exists = true; break; }
                if (board[r][c].value === 0 && candGrid[r][c].includes(num)) spots.push(c);
            }
            if (!exists && spots.length === 1 && solution[r][spots[0]] === num) {
                const c = spots[0];
                return {
                    row: r,
                    col: c,
                    value: num,
                    strategy: 'Vị trí duy nhất trên Hàng',
                    steps: [
                        `Xét Hàng ${r + 1}: số ${num} chưa xuất hiện trên hàng này.`,
                        `Mọi ô trống khác trên Hàng ${r + 1} đều bị trùng số ${num} ở cột dọc hoặc khối 3×3 tương ứng.`,
                        `Nên ô ${cellLabel(r, c)} là vị trí duy nhất cho số ${num}!`
                    ]
                };
            }
        }
    }

    for (let c = 0; c < 9; c++) {
        for (let num = 1; num <= 9; num++) {
            let exists = false;
            const spots = [];
            for (let r = 0; r < 9; r++) {
                if (board[r][c].value === num) { exists = true; break; }
                if (board[r][c].value === 0 && candGrid[r][c].includes(num)) spots.push(r);
            }
            if (!exists && spots.length === 1 && solution[spots[0]][c] === num) {
                const r = spots[0];
                return {
                    row: r,
                    col: c,
                    value: num,
                    strategy: 'Vị trí duy nhất trên Cột',
                    steps: [
                        `Xét Cột ${c + 1}: số ${num} chưa xuất hiện trên cột này.`,
                        `Mọi ô trống khác trên Cột ${c + 1} đều bị trùng số ${num} ở hàng ngang hoặc khối 3×3 tương ứng.`,
                        `Nên ô ${cellLabel(r, c)} là vị trí duy nhất cho số ${num}!`
                    ]
                };
            }
        }
    }

    // 6. Locked Candidates (Pointing Pair/Triple) leading directly to a Single!
    for (let br = 0; br < 3; br++) {
        for (let bc = 0; bc < 3; bc++) {
            for (let num = 1; num <= 9; num++) {
                const spots = [];
                for (let dr = 0; dr < 3; dr++) {
                    for (let dc = 0; dc < 3; dc++) {
                        const r = br * 3 + dr;
                        const c = bc * 3 + dc;
                        if (board[r][c].value === 0 && candGrid[r][c].includes(num)) spots.push({ r, c });
                    }
                }
                if (spots.length < 2 || spots.length > 3) continue;

                // All spots on the same row?
                const allSameRow = spots.every(s => s.r === spots[0].r);
                if (allSameRow) {
                    const lockedRow = spots[0].r;
                    // Check if eliminating `num` from other cells on lockedRow produces a Naked Single or Hidden Single
                    for (let c = 0; c < 9; c++) {
                        if (Math.floor(c / 3) === bc) continue;
                        const cands = candGrid[lockedRow][c];
                        if (cands.includes(num) && cands.length === 2) {
                            const remaining = cands.find(x => x !== num);
                            if (remaining === solution[lockedRow][c]) {
                                return {
                                    row: lockedRow,
                                    col: c,
                                    value: remaining,
                                    strategy: 'Khóa hàng ngang (Pointing Pair)',
                                    steps: [
                                        `Trong khối 3×3 ${BOX_NAMES[br][bc]}, số ${num} chỉ có thể nằm ở ${spots.map(s => cellLabel(s.r, s.c)).join(' hoặc ')} (đều thuộc Hàng ${lockedRow + 1}).`,
                                        `Suy ra số ${num} không thể xuất hiện ở các ô khác trên Hàng ${lockedRow + 1}.`,
                                        `Ô ${cellLabel(lockedRow, c)} vốn chỉ có 2 ứng viên [${cands.join(', ')}] → loại ${num}, còn duy nhất số ${remaining}!`
                                    ]
                                };
                            }
                        }
                    }
                }

                // All spots on the same col?
                const allSameCol = spots.every(s => s.c === spots[0].c);
                if (allSameCol) {
                    const lockedCol = spots[0].c;
                    for (let r = 0; r < 9; r++) {
                        if (Math.floor(r / 3) === br) continue;
                        const cands = candGrid[r][lockedCol];
                        if (cands.includes(num) && cands.length === 2) {
                            const remaining = cands.find(x => x !== num);
                            if (remaining === solution[r][lockedCol]) {
                                return {
                                    row: r,
                                    col: lockedCol,
                                    value: remaining,
                                    strategy: 'Khóa cột dọc (Pointing Pair)',
                                    steps: [
                                        `Trong khối 3×3 ${BOX_NAMES[br][bc]}, số ${num} chỉ có thể nằm ở ${spots.map(s => cellLabel(s.r, s.c)).join(' hoặc ')} (đều thuộc Cột ${lockedCol + 1}).`,
                                        `Suy ra số ${num} không thể xuất hiện ở các ô khác trên Cột ${lockedCol + 1}.`,
                                        `Ô ${cellLabel(r, lockedCol)} vốn chỉ có 2 ứng viên [${cands.join(', ')}] → loại ${num}, còn duy nhất số ${remaining}!`
                                    ]
                                };
                            }
                        }
                    }
                }
            }
        }
    }

    // 7. Naked Pair in Row / Col / Box leading directly to a Single!
    const checkNakedPairInUnit = (cells, unitLabel) => {
        const pairCells = cells.filter(({ r, c }) => candGrid[r][c].length === 2);
        for (let i = 0; i < pairCells.length; i++) {
            for (let j = i + 1; j < pairCells.length; j++) {
                const a = pairCells[i];
                const b = pairCells[j];
                const ca = candGrid[a.r][a.c];
                const cb = candGrid[b.r][b.c];
                if (ca[0] === cb[0] && ca[1] === cb[1]) {
                    const [p1, p2] = ca;
                    for (const other of cells) {
                        if ((other.r === a.r && other.c === a.c) || (other.r === b.r && other.c === b.c)) continue;
                        const oc = candGrid[other.r][other.c];
                        if (oc.length > 0 && (oc.includes(p1) || oc.includes(p2))) {
                            const left = oc.filter(x => x !== p1 && x !== p2);
                            if (left.length === 1 && left[0] === solution[other.r][other.c]) {
                                return {
                                    row: other.r,
                                    col: other.c,
                                    value: left[0],
                                    strategy: 'Cặp đôi khóa chỗ (Naked Pair)',
                                    steps: [
                                        `Trong ${unitLabel}, 2 ô ${cellLabel(a.r, a.c)} và ${cellLabel(b.r, b.c)} đều chỉ có đúng 2 khả năng là {${p1}, ${p2}}.`,
                                        `Do đó ${p1} và ${p2} bắt buộc nằm ở 2 ô này, không thể nằm ở ô khác trong ${unitLabel}.`,
                                        `Ô ${cellLabel(other.r, other.c)} có [${oc.join(', ')}] → bỏ ${p1}, ${p2} thì chỉ còn duy nhất số ${left[0]}!`
                                    ]
                                };
                            }
                        }
                    }
                }
            }
        }
        return null;
    };

    for (let r = 0; r < 9; r++) {
        const unit = Array.from({ length: 9 }, (_, c) => ({ r, c }));
        const found = checkNakedPairInUnit(unit, `Hàng ${r + 1}`);
        if (found) return found;
    }
    for (let c = 0; c < 9; c++) {
        const unit = Array.from({ length: 9 }, (_, r) => ({ r, c }));
        const found = checkNakedPairInUnit(unit, `Cột ${c + 1}`);
        if (found) return found;
    }
    for (let br = 0; br < 3; br++) {
        for (let bc = 0; bc < 3; bc++) {
            const unit = [];
            for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) unit.push({ r: br * 3 + dr, c: bc * 3 + dc });
            const found = checkNakedPairInUnit(unit, `Khối 3×3 ${BOX_NAMES[br][bc]}`);
            if (found) return found;
        }
    }

    // 8. Honest minimal-candidate fallback (picks the cell with the FEWEST candidates on the entire board!)
    let best = null;
    let minCands = 10;
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (board[r][c].value === 0) {
                const len = candGrid[r][c].length;
                if (len > 0 && len < minCands) {
                    minCands = len;
                    best = { row: r, col: c };
                }
            }
        }
    }
    if (!best) return null;

    const cands = candGrid[best.row][best.col];
    const val = solution[best.row][best.col];
    const { rowList, colList, boxList } = describeBlockers(board, best.row, best.col);
    const blockedCount = 9 - cands.length;

    return {
        row: best.row,
        col: best.col,
        value: val,
        strategy: `Gợi ý mở nút thắt (${cands.length} khả năng)`,
        steps: [
            `Ô ${cellLabel(best.row, best.col)} là ô hẹp nhất hiện tại: đã loại được ${blockedCount}/9 số (Hàng ${best.row + 1}: [${rowList.join(', ') || 'trống'}], Cột ${best.col + 1}: [${colList.join(', ') || 'trống'}], Khối ${boxName(best.row, best.col)}: [${boxList.join(', ') || 'trống'}]).`,
            `Chỉ còn ${cands.length} ứng viên [${cands.join(', ')}] — bàn hiện tại không còn bước đơn lẻ, cần mở 1 nút thắt để đi tiếp.`,
            `Số đúng của ô ${cellLabel(best.row, best.col)} là ${val} (bấm "Điền số ${val}" để mở mạch giải tiếp!).`
        ]
    };
}
