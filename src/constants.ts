export const cellWidth = 80;

// Maximum number of pieces each player can have on the board at once. Placing
// another piece removes that player's oldest piece, making draws impossible.
export const maxPiecesPerPlayer = 3;

export const defaultGameData = {
  claimedCells: {
    0: null,
    1: null,
    2: null,
    3: null,
    4: null,
    5: null,
    6: null,
    7: null,
    8: null,
  },
  isGameOver: false,
  isResetInProgress: false,
  lastInteraction: null,
  lastPlayerTurn: null,
  playerCount: 0,
  playerO: { profileId: null, username: null, visitorId: null },
  playerOMoves: [],
  playerX: { profileId: null, username: null, visitorId: null },
  playerXMoves: [],
  resetCount: 0,
  turnCount: 0,
};

export const defaultGameText = "Click X or O to begin!";
