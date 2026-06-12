export type PlayerMoveType = {
  cell: number;
  droppedAssetId: string;
};

export type GameDataType = {
  claimedCells?: object;
  isGameOver?: boolean;
  isResetInProgress?: boolean;
  keyAssetId?: string;
  lastInteraction?: Date;
  lastPlayerTurn?: number;
  playerCount?: number;
  playerO?: {
    profileId?: string;
    username?: string;
    visitorId?: number;
  };
  playerOMoves?: PlayerMoveType[];
  playerX?: {
    profileId?: string;
    username?: string;
    visitorId?: number;
  };
  playerXMoves?: PlayerMoveType[];
  resetCount?: number;
  turnCount?: number;
};
