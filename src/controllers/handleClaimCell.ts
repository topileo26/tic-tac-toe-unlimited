import { Request, Response } from "express";
import {
  dropWebImageAsset,
  errorHandler,
  getCredentials,
  getDroppedAsset,
  getDroppedAssetDataObject,
  getGameStatus,
  getFinishLineOptions,
  getWorldDataObject,
  lockDataObject,
  updateGameText,
  addNewRowToGoogleSheets,
  Visitor,
  World,
} from "../utils/index.js";
import { GameDataType } from "../types/gameDataType";
import { cellWidth, maxPiecesPerPlayer } from "../constants.js";

export const handleClaimCell = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.body);
    const { displayName, identityId, profileId, urlSlug, visitorId } = credentials;
    const { username } = req.body;
    let text = "",
      shouldUpdateGame = false,
      analytics = [];

    const cell = parseInt(req.params.cell);
    if (isNaN(cell)) throw "Cell is missing.";

    const { keyAsset } = await getDroppedAssetDataObject(credentials);

    let {
      claimedCells,
      isGameOver,
      isResetInProgress,
      keyAssetId,
      lastPlayerTurn,
      playerO,
      playerOMoves,
      playerX,
      playerXMoves,
      resetCount,
      turnCount,
    } = keyAsset.dataObject as GameDataType;

    if (isResetInProgress) throw "Reset in progress.";

    // games created before the unlimited update won't have move queues yet
    if (!playerOMoves) playerOMoves = [];
    if (!playerXMoves) playerXMoves = [];

    const updatedData = {
      isGameOver,
      lastPlayerTurn,
      lastInteraction: new Date(),
      turnCount: turnCount + 1,
    };

    try {
      try {
        const timestamp = new Date(Math.round(new Date().getTime() / 5000) * 5000);
        await lockDataObject(`${keyAssetId}-${resetCount}-${turnCount}-${timestamp}`, keyAsset);
      } catch (error) {
        return res.status(409).json({ message: "Move already in progress." });
      }

      const isPlayerO = playerO.visitorId === visitorId;

      if (isGameOver) {
        text = "Game over! Press Reset to play again.";
      } else if (!playerO.visitorId || !playerX.visitorId) {
        text = "Two players are needed to get started.";
      } else if (!isPlayerO && playerX.visitorId !== visitorId) {
        text = "Game in progress.";
      } else if (claimedCells[cell]) {
        text = "Cannot place your move here.";
      } else if (lastPlayerTurn === visitorId) {
        const username = isPlayerO ? playerX.username : playerO.username;
        text = `It's ${username}'s turn.`;
      } else {
        updatedData.lastPlayerTurn = visitorId;
        shouldUpdateGame = true;
        const nextUsername = isPlayerO ? playerX.username : playerO.username;
        text = `It's ${nextUsername}'s turn.`;
      }

      if (!shouldUpdateGame) {
        await updateGameText(credentials, text, `${keyAssetId}_TicTacToe_gameText`);
        throw text;
      }

      const promises = [];

      const cellAsset = await getDroppedAsset(credentials);
      const newMoveAsset = await dropWebImageAsset({
        credentials,
        layer1: `${process.env.BUCKET}${isPlayerO ? "blue_o" : "pink_x"}.png`,
        position: cellAsset.position,
        uniqueName: `${keyAssetId}_TicTacToe_move`,
      });

      claimedCells[cell] = visitorId;
      const playerMoves = isPlayerO ? playerOMoves : playerXMoves;
      playerMoves.push({ cell, droppedAssetId: newMoveAsset.id });

      // each player may only have maxPiecesPerPlayer pieces on the board: placing
      // another one removes that player's oldest piece so the cell can be reused
      if (playerMoves.length > maxPiecesPerPlayer) {
        const oldestMove = playerMoves.shift();
        claimedCells[oldestMove.cell] = null;
        promises.push(
          World.deleteDroppedAssets(urlSlug, [oldestMove.droppedAssetId], process.env.INTERACTIVE_SECRET, credentials),
        );
      }

      // win is checked after the oldest piece is removed so a winning line can
      // never rely on a piece that just vanished
      const gameStatus = await getGameStatus(claimedCells);
      if (gameStatus.hasWinningCombo) {
        const keyAssetPosition = keyAsset.position;

        text = `${username} wins!`;
        updatedData.isGameOver = true;

        // drop a finishing line
        const finishLineOptions = await getFinishLineOptions(
          isPlayerO,
          keyAssetId,
          keyAssetPosition,
          gameStatus.winningCombo,
        );
        promises.push(
          dropWebImageAsset({
            credentials,
            ...finishLineOptions,
          }),
        );

        // drop crown
        const position = {
          x: isPlayerO ? keyAssetPosition.x + 200 : keyAssetPosition.x - 200,
          y: keyAssetPosition.y - 180 - cellWidth * 2,
        };
        promises.push(
          dropWebImageAsset({
            credentials,
            layer0: `${process.env.BUCKET}crown.png`,
            position,
            uniqueName: `${keyAssetId}_TicTacToe_crown`,
          }),
        );

        // update world data object
        const world = await getWorldDataObject(credentials);
        promises.push(world.incrementDataObjectValue(`keyAssets.${keyAssetId}.gamesWonByUser.${profileId}.count`, 1));
        promises.push(
          world.incrementDataObjectValue(`keyAssets.${keyAssetId}.totalGamesWonCount`, 1, {
            analytics: [
              { analyticName: "wins", profileId, urlSlug, uniqueKey: profileId },
              { analyticName: "completions", profileId: playerO.profileId, urlSlug, uniqueKey: playerO.profileId },
              { analyticName: "completions", profileId: playerX.profileId, urlSlug, uniqueKey: playerX.profileId },
            ],
          }),
        );

        const visitor = await Visitor.create(visitorId, urlSlug, { credentials });

        visitor.triggerParticle({ name: "crown_float" }).catch((error) =>
          errorHandler({
            error,
            functionName: "handleClaimCell",
            message: "Error triggering particle effects",
          }),
        );

        addNewRowToGoogleSheets([
          {
            displayName,
            identityId,
            event: "completions",
            urlSlug,
          },
        ]);
      }

      promises.push(
        keyAsset.updateDataObject(
          {
            ...updatedData,
            claimedCells,
            playerOMoves,
            playerXMoves,
          },
          { analytics },
        ),
      );

      promises.push(updateGameText(credentials, text, `${keyAssetId}_TicTacToe_gameText`));

      await Promise.all(promises);
    } catch (error) {
      await keyAsset.updateDataObject({ turnCount: turnCount + 1 });
      throw error;
    }
    return res.status(200).send({ message: "Move successfully made." });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleClaimCell",
      message: "Error making a move.",
      req,
      res,
    });
  }
};
