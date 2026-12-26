// Shared by the UI and the 3D board (kept free of three.js so the UI can import it cheaply).
/** The course is a knight's tour: one square per module (file, rank), each step a legal knight move. */
export const TOUR = [[0, 0], [2, 1], [4, 0], [6, 1], [7, 3], [5, 4], [3, 3], [1, 4], [0, 6], [2, 7], [4, 6], [6, 7], [7, 5]];
/** The piece that stands for each module, in course order. Incident Day is the king: the endgame. Master games follow it. */
export const MODULE_PIECE = ['pawn', 'pawn', 'knight', 'bishop', 'knight', 'rook', 'bishop', 'rook', 'queen', 'queen', 'rook', 'king', 'rook'];
/** Algebraic square name, e.g. [0, 0] -> "a1". */
export const squareName = ([f, r]) => `${'abcdefgh'[f]}${r + 1}`;
