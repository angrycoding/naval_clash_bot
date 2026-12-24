import GameState from "./GameState";

export default interface ServerToClientEvents {
	inviteResponse: (gameState: GameState) => void;
	shot: (fromUserId: string, index: number) => void;
	readyToReplayResponse: (replayId: string, withUserId: string) => void;
	// client has to answer with iAmHere, otherwise he won't get into the random game
	areYouHere: (probeId: string) => void;
	startGameResponse: (gameState: GameState) => void;
}