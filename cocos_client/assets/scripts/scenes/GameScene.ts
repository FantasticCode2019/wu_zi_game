/**
 * 游戏场景控制器
 * 包含：棋盘、游戏控制、抛硬币、聊天、悔棋、观战
 */

import { _decorator, Component, Node, Label, Button, EditBox, ScrollView, Prefab, instantiate, director, Graphics, Color, UITransform, Vec3, Input, EventTouch, Tween, tween, easing } from 'cc';
import { GameManager, RoomInfo, GameState, ChatMessage, UndoRequest } from '../GameManager';
import {
    BOARD_SIZE,
    PLAYER_BLACK,
    PLAYER_WHITE,
    GAME_PHASE_WAITING,
    GAME_PHASE_COIN_TOSS,
    GAME_PHASE_PLAYING,
    GAME_PHASE_FINISHED,
    COIN_HEAD,
    COIN_TAIL,
    CHAT_MESSAGE_TYPE_TEXT,
    CHAT_MESSAGE_TYPE_SYSTEM,
    MOVE_TIMEOUT_SECONDS
} from '../Constants';

const { ccclass, property } = _decorator;

@ccclass('GameScene')
export class GameScene extends Component {
    
    @property(Node)
    boardNode: Node | null = null;
    
    @property(Graphics)
    boardGraphics: Graphics | null = null;
    
    @property(Graphics)
    pieceGraphics: Graphics | null = null;
    
    @property(Label)
    turnLabel: Label | null = null;
    
    @property(Label)
    myColorLabel: Label | null = null;
    
    @property(Label)
    statusLabel: Label | null = null;
    
    @property(Label)
    timerLabel: Label | null = null;
    
    @property(Label)
    messageLabel: Label | null = null;
    
    @property(Node)
    coinTossPanel: Node | null = null;
    
    @property(Button)
    headBtn: Button | null = null;
    
    @property(Button)
    tailBtn: Button | null = null;
    
    @property(Node)
    coinResultPanel: Node | null = null;
    
    @property(Label)
    coinResultLabel: Label | null = null;
    
    @property(Button)
    undoBtn: Button | null = null;
    
    @property(Button)
    resetBtn: Button | null = null;
    
    @property(Button)
    resignBtn: Button | null = null;
    
    @property(ScrollView)
    chatScroll: ScrollView | null = null;
    
    @property(Prefab)
    chatItemPrefab: Prefab | null = null;
    
    @property(EditBox)
    chatInput: EditBox | null = null;
    
    @property(Button)
    sendChatBtn: Button | null = null;
    
    @property(Node)
    spectatePanel: Node | null = null;
    
    @property(Label)
    spectatorCountLabel: Label | null = null;
    
    @property(Button)
    leaveSpectateBtn: Button | null = null;
    
    @property(Node)
    undoRequestPanel: Node | null = null;
    
    @property(Label)
    undoRequestLabel: Label | null = null;
    
    @property(Button)
    acceptUndoBtn: Button | null = null;
    
    @property(Button)
    declineUndoBtn: Button | null = null;
    
    @property(Node)
    gameOverPanel: Node | null = null;
    
    @property(Label)
    gameOverLabel: Label | null = null;
    
    @property(Label)
    gameOverSubLabel: Label | null = null;
    
    @property(Button)
    backToLobbyBtn: Button | null = null;

    private board: number[][] = [];
    private lastMove: { row: number; col: number } | null = null;
    private myColor: number | null = null;
    private gamePhase: string = GAME_PHASE_WAITING;
    private isSpectating: boolean = false;
    private clickEnabled: boolean = false;
    private cellSize: number = 30;
    private margin: number = 40;
    private chatMessages: ChatMessage[] = [];
    private pendingUndoRequest: UndoRequest | null = null;
    private gameOverShown: boolean = false;
    private timerInterval: number | null = null;
    private currentTimer: number = 0;
    private timerPlayer: number = PLAYER_BLACK;

    onLoad() {
        this.initializeBoard();
        this.setupEventListeners();
        this.checkGameState();
    }

    start() {
        if (this.boardNode) {
            this.boardNode.on(Input.EventType.TOUCH_END, this.onBoardClicked, this);
        }
    }

    initializeBoard() {
        this.board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(0));
        this.renderBoard();
    }

    setupEventListeners() {
        GameManager.instance.on('roomUpdated', this.onRoomUpdated.bind(this));
        GameManager.instance.on('myColorChanged', this.onMyColorChanged.bind(this));
        GameManager.instance.on('exitedSpectateMode', this.onExitedSpectateMode.bind(this));
    }

    async checkGameState() {
        const gm = GameManager.instance;
        
        if (gm.currentRoomId && gm.playerId) {
            this.isSpectating = gm.isSpectating;
            this.updateSpectateUI();
            
            const result = await GameManager.instance.getRoomInfo(gm.currentRoomId, gm.playerId);
            if (result.success && result.room) {
                this.onRoomUpdated(result.room);
            }
        }
    }

    onRoomUpdated(room: RoomInfo) {
        const gameState = room.game_state;
        
        if (gameState) {
            this.updateGameState(gameState);
        }
        
        if (room.spectator_count !== undefined) {
            this.updateSpectatorCount(room.spectator_count, room.is_hot_game);
        }
        
        if (room.undo_request) {
            this.handleUndoRequest(room.undo_request);
        }
        
        if (room.chat_messages && room.chat_messages.length > 0) {
            this.handleChatMessages(room.chat_messages);
        }
    }

    updateGameState(gameState: GameState) {
        if (gameState.board) {
            this.board = gameState.board;
            this.renderBoard();
        }
        
        const newPhase = gameState.game_phase;
        if (newPhase !== this.gamePhase) {
            this.gamePhase = newPhase;
            this.onGamePhaseChanged(newPhase);
        }
        
        if (gameState.player_color && gameState.player_color !== this.myColor) {
            this.myColor = gameState.player_color;
            this.updateMyColorDisplay();
        }
        
        this.updateTurnDisplay(gameState);
        this.updateGameStatus(gameState);
        
        if (gameState.game_over && !this.gameOverShown) {
            this.gameOverShown = true;
            this.onGameOver(gameState.winner, gameState.resign_reason);
        }
        
        if (gameState.time_since_last_move !== undefined) {
            this.updateTimer(gameState.current_player, gameState.time_since_last_move);
        }
    }

    onGamePhaseChanged(phase: string) {
        if (this.coinTossPanel) {
            this.coinTossPanel.active = phase === GAME_PHASE_COIN_TOSS;
        }
        
        if (phase === GAME_PHASE_PLAYING) {
            this.clickEnabled = !this.isSpectating;
            this.enableGameControls(true);
        } else {
            this.clickEnabled = false;
            this.enableGameControls(false);
        }
        
        if (phase === GAME_PHASE_WAITING) {
            this.gameOverShown = false;
        }
    }

    onMyColorChanged(color: number) {
        this.myColor = color;
        this.updateMyColorDisplay();
    }

    updateMyColorDisplay() {
        if (this.myColorLabel) {
            if (this.isSpectating) {
                this.myColorLabel.string = '观战模式';
                this.myColorLabel.color = new Color(255, 193, 7);
            } else if (this.myColor === PLAYER_BLACK) {
                this.myColorLabel.string = '⚫ 执黑棋';
                this.myColorLabel.color = new Color(0, 0, 0);
            } else if (this.myColor === PLAYER_WHITE) {
                this.myColorLabel.string = '⚪ 执白棋';
                this.myColorLabel.color = new Color(255, 255, 255);
            }
        }
    }

    updateTurnDisplay(gameState: GameState) {
        if (!this.turnLabel) return;
        
        const currentPlayer = gameState.current_player;
        const isMyTurn = gameState.is_my_turn;
        const playerName = currentPlayer === PLAYER_BLACK ? '黑棋' : '白棋';
        
        if (this.isSpectating) {
            this.turnLabel.string = `当前: ${playerName}的回合`;
            this.turnLabel.color = new Color(74, 144, 217);
        } else if (isMyTurn) {
            this.turnLabel.string = `当前: ${playerName}的回合 (您的回合!)`;
            this.turnLabel.color = new Color(0, 200, 0);
        } else {
            this.turnLabel.string = `当前: ${playerName}的回合`;
            this.turnLabel.color = new Color(74, 144, 217);
        }
    }

    updateGameStatus(gameState: GameState) {
        if (!this.statusLabel) return;
        
        const phase = gameState.game_phase;
        let statusText = '';
        
        switch (phase) {
            case GAME_PHASE_WAITING:
                statusText = '游戏状态: 等待开始';
                break;
            case GAME_PHASE_COIN_TOSS:
                statusText = '游戏状态: 抛硬币阶段';
                break;
            case GAME_PHASE_PLAYING:
                statusText = '游戏状态: 游戏进行中';
                break;
            case GAME_PHASE_FINISHED:
                statusText = '游戏状态: 已结束';
                break;
        }
        
        this.statusLabel.string = statusText;
    }

    updateTimer(currentPlayer: number, timeSinceLastMove: number) {
        const remaining = Math.max(0, MOVE_TIMEOUT_SECONDS - timeSinceLastMove);
        
        if (this.timerPlayer !== currentPlayer) {
            this.timerPlayer = currentPlayer;
            this.currentTimer = remaining;
        }
        
        if (this.timerLabel) {
            const minutes = Math.floor(remaining / 60);
            const seconds = remaining % 60;
            this.timerLabel.string = `${minutes}:${seconds.toString().padStart(2, '0')}`;
        }
    }

    updateSpectateUI() {
        if (this.spectatePanel) {
            this.spectatePanel.active = this.isSpectating;
        }
        this.updateMyColorDisplay();
        
        if (this.isSpectating) {
            this.clickEnabled = false;
            this.enableGameControls(false);
        }
    }

    updateSpectatorCount(count: number, isHot: boolean) {
        if (this.spectatorCountLabel) {
            const hotText = isHot ? '🔥 热门' : '';
            this.spectatorCountLabel.string = `👥 ${count}人观战 ${hotText}`;
        }
    }

    enableGameControls(enabled: boolean) {
        if (this.undoBtn) this.undoBtn.node.active = enabled && !this.isSpectating;
        if (this.resetBtn) this.resetBtn.node.active = enabled && !this.isSpectating;
        if (this.resignBtn) this.resignBtn.node.active = enabled && !this.isSpectating;
    }

    renderBoard() {
        this.renderBoardLines();
        this.renderPieces();
    }

    renderBoardLines() {
        const g = this.boardGraphics;
        if (!g) return;
        
        g.clear();
        
        const boardSize = this.cellSize * (BOARD_SIZE - 1);
        const startX = this.margin;
        const startY = this.margin;
        
        g.fillColor = new Color(245, 222, 179);
        g.rect(startX - 10, startY - 10, boardSize + 20, boardSize + 20);
        g.fill();
        
        g.strokeColor = new Color(80, 50, 20);
        g.lineWidth = 1;
        
        for (let i = 0; i < BOARD_SIZE; i++) {
            g.moveTo(startX, startY + i * this.cellSize);
            g.lineTo(startX + boardSize, startY + i * this.cellSize);
            g.stroke();
            
            g.moveTo(startX + i * this.cellSize, startY);
            g.lineTo(startX + i * this.cellSize, startY + boardSize);
            g.stroke();
        }
        
        const starPositions = [
            [3, 3], [3, 7], [3, 11],
            [7, 3], [7, 7], [7, 11],
            [11, 3], [11, 7], [11, 11]
        ];
        
        g.fillColor = new Color(80, 50, 20);
        starPositions.forEach(([row, col]) => {
            const x = startX + col * this.cellSize;
            const y = startY + row * this.cellSize;
            g.circle(x, y, 3);
            g.fill();
        });
    }

    renderPieces() {
        const g = this.pieceGraphics;
        if (!g) return;
        
        g.clear();
        
        const startX = this.margin;
        const startY = this.margin;
        const pieceRadius = this.cellSize / 2 - 2;
        
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                const piece = this.board[row][col];
                if (piece === 0) continue;
                
                const x = startX + col * this.cellSize;
                const y = startY + row * this.cellSize;
                
                if (piece === PLAYER_BLACK) {
                    g.fillColor = new Color(30, 30, 30);
                } else {
                    g.fillColor = new Color(240, 240, 240);
                }
                
                g.circle(x, y, pieceRadius);
                g.fill();
                
                if (this.lastMove && this.lastMove.row === row && this.lastMove.col === col) {
                    g.strokeColor = new Color(255, 0, 0);
                    g.lineWidth = 2;
                    g.circle(x, y, 5);
                    g.stroke();
                }
            }
        }
    }

    onBoardClicked(event: EventTouch) {
        if (!this.clickEnabled || this.isSpectating) return;
        if (this.gamePhase !== GAME_PHASE_PLAYING) return;
        
        const uiTransform = this.boardNode?.getComponent(UITransform);
        if (!uiTransform) return;
        
        const touchPos = event.getUILocation();
        const localPos = uiTransform.convertToNodeSpaceAR(new Vec3(touchPos.x, touchPos.y, 0));
        
        const col = Math.round((localPos.x - this.margin) / this.cellSize);
        const row = Math.round((localPos.y - this.margin) / this.cellSize);
        
        if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) return;
        
        if (this.board[row][col] !== 0) return;
        
        const dx = Math.abs(localPos.x - (this.margin + col * this.cellSize));
        const dy = Math.abs(localPos.y - (this.margin + row * this.cellSize));
        
        if (dx > this.cellSize / 2 || dy > this.cellSize / 2) return;
        
        this.tryPlacePiece(row, col);
    }

    async tryPlacePiece(row: number, col: number) {
        this.showMessage(`尝试落子: 行=${row}, 列=${col}`);
        
        const result = await GameManager.instance.placePiece(row, col);
        
        if (result.success) {
            this.showMessage(`✓ 落子成功: 行=${row}, 列=${col}`);
            this.lastMove = { row, col };
        } else {
            this.showMessage(`✗ 落子失败: ${result.message}`);
        }
    }

    onHeadClicked() {
        this.makeCoinChoice(COIN_HEAD);
    }

    onTailClicked() {
        this.makeCoinChoice(COIN_TAIL);
    }

    async makeCoinChoice(choice: number) {
        if (this.headBtn) this.headBtn.interactable = false;
        if (this.tailBtn) this.tailBtn.interactable = false;
        
        const choiceName = choice === COIN_HEAD ? '正面' : '反面';
        this.showMessage(`正在提交硬币选择: ${choiceName}...`);
        
        const result = await GameManager.instance.makeCoinChoice(choice);
        
        if (result.success) {
            this.showMessage(`✓ 硬币选择已提交: ${choiceName}`);
            
            if (result.auto_assigned) {
                this.showMessage(`系统已自动为对方分配: ${result.other_player_choice}`);
                
                setTimeout(async () => {
                    const resolveResult = await GameManager.instance.resolveCoinToss();
                    if (resolveResult.success) {
                        this.showCoinResult(resolveResult);
                    }
                }, 1000);
            }
        } else {
            this.showMessage(`✗ 提交选择失败: ${result.message}`);
            if (this.headBtn) this.headBtn.interactable = true;
            if (this.tailBtn) this.tailBtn.interactable = true;
        }
    }

    showCoinResult(result: any) {
        if (this.coinResultPanel) {
            this.coinResultPanel.active = true;
        }
        
        const gm = GameManager.instance;
        const isMyWin = result.winner_id === gm.playerId;
        
        if (this.coinResultLabel) {
            if (isMyWin) {
                this.coinResultLabel.string = `🎉 恭喜！您猜对了！硬币结果是${result.coin_result}。您执黑棋！`;
            } else {
                this.coinResultLabel.string = `对方猜对了。硬币结果是${result.coin_result}。您执白棋。`;
            }
        }
        
        setTimeout(() => {
            if (this.coinTossPanel) this.coinTossPanel.active = false;
            if (this.coinResultPanel) this.coinResultPanel.active = false;
        }, 2000);
    }

    handleUndoRequest(request: UndoRequest) {
        const isRequestedToMe = request.is_requested_to_me;
        const status = request.status;
        
        if (isRequestedToMe && status === 'pending') {
            if (this.pendingUndoRequest?.id !== request.id) {
                this.pendingUndoRequest = request;
                this.showUndoRequestDialog(request);
            }
        }
    }

    showUndoRequestDialog(request: UndoRequest) {
        if (this.undoRequestPanel) {
            this.undoRequestPanel.active = true;
        }
        
        if (this.undoRequestLabel) {
            this.undoRequestLabel.string = `${request.requester_name} 向您请求悔棋，是否同意？`;
        }
    }

    async onAcceptUndoClicked() {
        if (this.undoRequestPanel) {
            this.undoRequestPanel.active = false;
        }
        
        const result = await GameManager.instance.respondUndo(true);
        
        if (result.success) {
            this.showMessage('✓ 已同意悔棋请求');
        } else {
            this.showMessage(`✗ 操作失败: ${result.message}`);
        }
        
        this.pendingUndoRequest = null;
    }

    async onDeclineUndoClicked() {
        if (this.undoRequestPanel) {
            this.undoRequestPanel.active = false;
        }
        
        const result = await GameManager.instance.respondUndo(false);
        
        if (result.success) {
            this.showMessage('✓ 已拒绝悔棋请求');
        } else {
            this.showMessage(`✗ 操作失败: ${result.message}`);
        }
        
        this.pendingUndoRequest = null;
    }

    async onUndoClicked() {
        this.showMessage('正在向对手发起悔棋请求...');
        
        const result = await GameManager.instance.requestUndo();
        
        if (result.success) {
            this.showMessage('✓ 悔棋请求已发送，等待对手同意...');
        } else {
            this.showMessage(`✗ 发起悔棋请求失败: ${result.message}`);
        }
    }

    async onResetClicked() {
        this.showMessage('正在重置游戏...');
        
        const result = await GameManager.instance.resetGame();
        
        if (result.success) {
            this.showMessage('✓ 游戏已重置');
            this.gameOverShown = false;
            if (this.gameOverPanel) {
                this.gameOverPanel.active = false;
            }
        } else {
            this.showMessage(`✗ 重置失败: ${result.message}`);
        }
    }

    async onResignClicked() {
        this.showMessage('正在认输...');
        
        const result = await GameManager.instance.resign();
        
        if (result.success) {
            this.showMessage('✓ 认输成功');
        } else {
            this.showMessage(`✗ 认输失败: ${result.message}`);
        }
    }

    onGameOver(winner: number | null, resignReason?: string) {
        if (this.gameOverPanel) {
            this.gameOverPanel.active = true;
        }
        
        const winnerName = winner === PLAYER_BLACK ? '黑棋' : '白棋';
        const gm = GameManager.instance;
        const isMyWin = winner === this.myColor;
        
        let reasonText = '';
        if (resignReason === 'user') {
            reasonText = isMyWin ? '对手主动认输' : '您主动认输';
        } else if (resignReason === 'timeout') {
            reasonText = isMyWin ? '对手超时未下子' : '您超时未下子';
        } else if (resignReason === 'offline') {
            reasonText = isMyWin ? '对手已离线' : '您已离线';
        }
        
        if (this.gameOverLabel) {
            this.gameOverLabel.string = isMyWin ? '🎉 恭喜！您获胜了！' : '😢 您输了...';
        }
        
        if (this.gameOverSubLabel) {
            if (reasonText) {
                this.gameOverSubLabel.string = `${reasonText}，${winnerName}获胜！`;
            } else {
                this.gameOverSubLabel.string = `${winnerName}获胜！`;
            }
        }
    }

    async onBackToLobbyClicked() {
        GameManager.instance.clearRoom();
        director.loadScene('MainScene');
    }

    handleChatMessages(messages: ChatMessage[]) {
        messages.forEach(msg => {
            const exists = this.chatMessages.some(m => m.id === msg.id);
            if (!exists) {
                this.chatMessages.push(msg);
                this.addChatMessage(msg);
            }
        });
    }

    addChatMessage(message: ChatMessage) {
        if (!this.chatScroll || !this.chatItemPrefab) return;
        
        const content = this.chatScroll.content;
        if (!content) return;
        
        const item = instantiate(this.chatItemPrefab);
        
        const nameLabel = item.getChildByName('NameLabel')?.getComponent(Label);
        const timeLabel = item.getChildByName('TimeLabel')?.getComponent(Label);
        const contentLabel = item.getChildByName('ContentLabel')?.getComponent(Label);
        
        const gm = GameManager.instance;
        const isMyMessage = message.player_id === gm.playerId;
        
        if (nameLabel) {
            if (message.type === CHAT_MESSAGE_TYPE_SYSTEM) {
                nameLabel.string = '[系统]';
                nameLabel.color = new Color(136, 136, 136);
            } else if (isMyMessage) {
                nameLabel.string = '我';
                nameLabel.color = new Color(74, 144, 217);
            } else {
                nameLabel.string = message.player_name || '玩家';
                nameLabel.color = new Color(85, 85, 85);
            }
        }
        
        if (timeLabel) {
            const date = new Date(message.timestamp * 1000);
            timeLabel.string = `${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;
        }
        
        if (contentLabel) {
            contentLabel.string = message.content;
        }
        
        content.addChild(item);
        
        setTimeout(() => {
            if (this.chatScroll) {
                this.chatScroll.scrollToBottom(0.1);
            }
        }, 100);
    }

    async onSendChatClicked() {
        const text = this.chatInput?.text?.trim();
        if (!text) return;
        
        this.showMessage(`发送消息: ${text}`);
        
        const result = await GameManager.instance.sendChatMessage(text);
        
        if (result.success) {
            this.showMessage('✓ 消息发送成功');
            if (this.chatInput) {
                this.chatInput.text = '';
            }
        } else {
            this.showMessage(`✗ 发送失败: ${result.message}`);
        }
    }

    async onLeaveSpectateClicked() {
        this.showMessage('正在离开观战...');
        
        const result = await GameManager.instance.leaveSpectate();
        
        if (result.success) {
            this.showMessage('✓ 已离开观战');
        } else {
            this.showMessage(`✗ 离开观战失败: ${result.message}`);
        }
    }

    onExitedSpectateMode() {
        director.loadScene('MainScene');
    }

    showMessage(text: string) {
        if (this.messageLabel) {
            this.messageLabel.string = text;
        }
        console.log(text);
    }

    onDestroy() {
        GameManager.instance.off('roomUpdated', this.onRoomUpdated.bind(this));
        GameManager.instance.off('myColorChanged', this.onMyColorChanged.bind(this));
        GameManager.instance.off('exitedSpectateMode', this.onExitedSpectateMode.bind(this));
        
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
        }
    }
}
