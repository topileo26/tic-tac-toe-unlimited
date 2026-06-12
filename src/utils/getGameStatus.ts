export const combos = {
  H_TOP: [0, 1, 2],
  H_MID: [3, 4, 5],
  H_BOT: [6, 7, 8],
  V_LEFT: [0, 3, 6],
  V_MID: [1, 4, 7],
  V_RIGHT: [2, 5, 8],
  L_CROSS: [2, 4, 6],
  R_CROSS: [0, 4, 8],
};

// A draw is impossible in this game mode: each player has at most three pieces
// on the board at once, so the board can never fill up.
export const getGameStatus = (claimedCells) => {
  for (const winningCombo of Object.values(combos)) {
    const [a, b, c] = winningCombo;
    if (claimedCells[a] && claimedCells[a] === claimedCells[b] && claimedCells[b] === claimedCells[c]) {
      return { hasWinningCombo: true, winningCombo };
    }
  }
  return { hasWinningCombo: false };
};
