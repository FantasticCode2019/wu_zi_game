/**
 * 游戏状态管理器
 * 管理全局游戏状态和数据
 */

import { _decorator } from 'cc';
import { NetworkManager, ApiResponse } from './NetworkManager';
import {
    PLAYER_BLACK,
    PLAYER_WHITE,
    GAME_PHASE_WAITING,
    GAME_PHASE_PLAYING,
    PLAYER_STATUS_IDLE,
    POLLING_INTERVAL,
    HEARTBEAT_INTERVAL
} from './Constants';

const { ccclass } = _decorator;

export interface PlayerData {
    id: string;
    name: string;
    online: boolean;
    status: string;
    current_room: string | null;
    stats: PlayerStats;
}

export interface PlayerStats {
    total_games: number;
    wins: number;
    losses: number;
    draws: number;
    win_rate: number;
    current_streak: number;
    max_streak: number;
    score: number;
    rank: string;
}

export interface GameState {
    board: number[][];
    board_size: number;
    current_player: number;
    game_over: boolean;
    winner: number | null;
    game_phase: string;
    game_time: number;
    move_count: number;
    time_since_last_move: number;
    player_color?: number;
    is_my_turn?: boolean;
}

export interface RoomInfo {
    id: string;
    name: string;
    status: string;
    player1: string | null;
    player2: string | null;
    challenger_id: string;
    challenged_id: string;
    game_state: GameState;
    spectator_count: number;
    is_hot_game: boolean;
    undo_request?: UndoRequest;
    chat_messages: ChatMessage[];
}

export interface Challenge {
    id: string;
    challenger: string;
    challenger_name: string;
    challenged: string;
    challenged_name: string;
    status: string;
    room_id?: string;
    created_at: number;
    expires_at: number;
    is_my_challenge: boolean;
}

export interface UndoRequest {
    id: string;
    room_id: string;
    requester: string;
    requester_name: string;
    requested: string;
    status: string;
    created_at: number;
    expires_at: number;
    is_my_request?: boolean;
    is_requested_to_me?: boolean;
}

export interface ChatMessage {
    id: string;
    room_id: string;
    player_id: string | null;
    player_name: string;
    type: string;
    content: string;
    extra_data?: { [key: string]: any };
    timestamp: number;
    is_my_message?: boolean;
}

export interface PublicRoom {
    id: string;
    name: string;
    status: string;
    player1_name: string;
    player2_name: string;
    spectator_count: number;
    is_hot_game: boolean;
}

export interface GameRecord {
    id: string;
    player1_id: string;
    player1_name: string;
    player2_id: string;
    player2_name: string;
    winner: number;
    winner_name: string;
    status: string;
    created_at: number;
    started_at: number;
    finished_at: number;
    move_count: number;
    resign_reason?: string;
}

@ccclass('GameManager')
export class GameManager {
    private static _instance: GameManager | null = null;
    
    public static get instance(): GameManager {
        if (!this._instance) {
            this._instance = new GameManager();
        }
        return this._instance;
    }

    private _playerId: string | null = null;
    private _playerName: string | null = null;
    private _playerStats: PlayerStats | null = null;
    private _currentRoomId: string | null = null;
    private _myColor: number | null = null;
    private _isSpectating: boolean = false;
    
    private _pollingTimer: number | null = null;
    private _heartbeatTimer: number | null = null;
    private _isRunning: boolean = false;
    
    private _eventListeners: Map<string, Set<Function>> = new Map();
    private _onlinePlayers: PlayerData[] = [];
    private _myChallenges: Challenge[] = [];
    private _publicRooms: PublicRoom[] = [];
    
    private constructor() {}

    // ==================== 事件系统 ====================
    
    public on(eventName: string, callback: Function): void {
        if (!this._eventListeners.has(eventName)) {
            this._eventListeners.set(eventName, new Set());
        }
        this._eventListeners.get(eventName)!.add(callback);
    }

    public off(eventName: string, callback: Function): void {
        const listeners = this._eventListeners.get(eventName);
        if (listeners) {
            listeners.delete(callback);
        }
    }

    public emit(eventName: string, ...args: any[]): void {
        const listeners = this._eventListeners.get(eventName);
        if (listeners) {
            listeners.forEach(callback => {
                try {
                    callback(...args);
                } catch (e) {
                    console.error(`Event callback error for ${eventName}:`, e);
                }
            });
        }
    }

    // ==================== 玩家信息 ====================
    
    public get playerId(): string | null {
        return this._playerId;
    }

    public get playerName(): string | null {
        return this._playerName;
    }

    public get playerStats(): PlayerStats | null {
        return this._playerStats;
    }

    public get currentRoomId(): string | null {
        return this._currentRoomId;
    }

    public get myColor(): number | null {
        return this._myColor;
    }

    public get isSpectating(): boolean {
        return this._isSpectating;
    }

    public get onlinePlayers(): PlayerData[] {
        return this._onlinePlayers;
    }

    public get myChallenges(): Challenge[] {
        return this._myChallenges;
    }

    public get publicRooms(): PublicRoom[] {
        return this._publicRooms;
    }

    // ==================== 登录/注册 ====================
    
    public async connectToServer(): Promise<boolean> {
        const result = await NetworkManager.instance.checkHealth();
        if (result.success) {
            this.emit('serverConnected', result);
            return true;
        }
        this.emit('serverError', result.message);
        return false;
    }

    public async registerPlayer(name?: string): Promise<boolean> {
        const result = await NetworkManager.instance.registerPlayer(name);
        
        if (result.success && result.player_id) {
            this._playerId = result.player_id;
            this._playerName = result.name;
            
            this.emit('playerRegistered', {
                playerId: this._playerId,
                playerName: this._playerName
            });
            
            await this.updatePlayerStats();
            this.startPolling();
            return true;
        }
        
        this.emit('registerError', result.message);
        return false;
    }

    public async updatePlayerStats(): Promise<void> {
        if (!this._playerId) return;
        
        const result = await NetworkManager.instance.getPlayerStats(this._playerId);
        
        if (result.success && result.stats) {
            this._playerStats = result.stats;
            this.emit('playerStatsUpdated', this._playerStats);
        }
    }

    public async logout(): Promise<void> {
        this.stopPolling();
        
        if (this._playerId) {
            await NetworkManager.instance.playerOffline(this._playerId);
        }
        
        this._playerId = null;
        this._playerName = null;
        this._playerStats = null;
        this._currentRoomId = null;
        this._myColor = null;
        this._isSpectating = false;
        
        this.emit('playerLoggedOut');
    }

    // ==================== 轮询系统 ====================
    
    public startPolling(): void {
        if (this._isRunning) return;
        
        this._isRunning = true;
        this.startHeartbeat();
        this.pollingLoop();
    }

    public stopPolling(): void {
        this._isRunning = false;
        
        if (this._pollingTimer) {
            clearTimeout(this._pollingTimer);
            this._pollingTimer = null;
        }
        
        if (this._heartbeatTimer) {
            clearInterval(this._heartbeatTimer);
            this._heartbeatTimer = null;
        }
    }

    private startHeartbeat(): void {
        this._heartbeatTimer = window.setInterval(() => {
            if (this._playerId) {
                NetworkManager.instance.sendHeartbeat(this._playerId);
            }
        }, HEARTBEAT_INTERVAL * 1000);
    }

    private async pollingLoop(): Promise<void> {
        while (this._isRunning) {
            try {
                await this.doPolling();
            } catch (e) {
                console.error('Polling error:', e);
            }
            
            await this.delay(POLLING_INTERVAL * 1000);
        }
    }

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => {
            this._pollingTimer = window.setTimeout(resolve, ms);
        });
    }

    private async doPolling(): Promise<void> {
        if (!this._playerId) return;
        
        if (this._currentRoomId) {
            await this.pollRoom();
        }
        
        await this.pollChallenges();
        await this.pollPlayers();
    }

    private async pollRoom(): Promise<void> {
        if (!this._currentRoomId || !this._playerId) return;
        
        const result = await NetworkManager.instance.getRoomInfo(
            this._currentRoomId, 
            this._playerId
        );
        
        if (result.success && result.room) {
            const room: RoomInfo = result.room;
            
            const gameState = room.game_state;
            if (gameState) {
                if (gameState.player_color && gameState.player_color !== this._myColor) {
                    this._myColor = gameState.player_color;
                    this.emit('myColorChanged', this._myColor);
                }
            }
            
            this.emit('roomUpdated', room);
        }
    }

    private async pollChallenges(): Promise<void> {
        if (!this._playerId) return;
        
        const result = await NetworkManager.instance.listChallenges(this._playerId);
        
        if (result.success && result.challenges) {
            const challenges: Challenge[] = result.challenges;
            
            const newPendingChallenges = challenges.filter(c => 
                c.status === 'pending' && !c.is_my_challenge
            );
            
            if (newPendingChallenges.length > 0) {
                this.emit('newChallenges', newPendingChallenges);
            }
            
            if (this._myChallenges.length === 0) {
                const accepted = challenges.find(c => 
                    c.status === 'accepted' && c.is_my_challenge && c.room_id
                );
                
                if (accepted && !this._currentRoomId) {
                    this._currentRoomId = accepted.room_id!;
                    this.emit('challengeAccepted', accepted);
                }
            }
            
            this._myChallenges = challenges;
        }
    }

    private async pollPlayers(): Promise<void> {
        const result = await NetworkManager.instance.listPlayers();
        
        if (result.success && result.players) {
            this._onlinePlayers = result.players;
            this.emit('playersUpdated', this._onlinePlayers);
        }
    }

    // ==================== 挑战系统 ====================
    
    public async sendChallenge(challengedId: string): Promise<ApiResponse> {
        if (!this._playerId) {
            return { success: false, message: '玩家未登录' };
        }
        
        const result = await NetworkManager.instance.sendChallenge(
            this._playerId,
            challengedId
        );
        
        if (result.success) {
            this.emit('challengeSent', result);
        }
        
        return result;
    }

    public async acceptChallenge(challengeId: string): Promise<ApiResponse> {
        if (!this._playerId) {
            return { success: false, message: '玩家未登录' };
        }
        
        const result = await NetworkManager.instance.acceptChallenge(
            challengeId,
            this._playerId
        );
        
        if (result.success && result.room_id) {
            this._currentRoomId = result.room_id;
            this._myColor = null;
            this.emit('enteredRoom', {
                roomId: this._currentRoomId,
                phase: 'coin_toss'
            });
        }
        
        return result;
    }

    public async declineChallenge(challengeId: string): Promise<ApiResponse> {
        if (!this._playerId) {
            return { success: false, message: '玩家未登录' };
        }
        
        return await NetworkManager.instance.declineChallenge(
            challengeId,
            this._playerId
        );
    }

    // ==================== 游戏操作 ====================
    
    public async makeCoinChoice(choice: number): Promise<ApiResponse> {
        if (!this._playerId || !this._currentRoomId) {
            return { success: false, message: '玩家不在房间中' };
        }
        
        return await NetworkManager.instance.makeCoinChoice(
            this._playerId,
            this._currentRoomId,
            choice
        );
    }

    public async resolveCoinToss(): Promise<ApiResponse> {
        if (!this._currentRoomId) {
            return { success: false, message: '没有当前房间' };
        }
        
        return await NetworkManager.instance.resolveCoinToss(this._currentRoomId);
    }

    public async placePiece(row: number, col: number): Promise<ApiResponse> {
        if (!this._playerId || !this._currentRoomId) {
            return { success: false, message: '玩家不在房间中' };
        }
        
        return await NetworkManager.instance.placePiece(
            this._playerId,
            this._currentRoomId,
            row,
            col
        );
    }

    public async requestUndo(): Promise<ApiResponse> {
        if (!this._playerId || !this._currentRoomId) {
            return { success: false, message: '玩家不在房间中' };
        }
        
        return await NetworkManager.instance.requestUndo(
            this._playerId,
            this._currentRoomId
        );
    }

    public async respondUndo(accept: boolean): Promise<ApiResponse> {
        if (!this._playerId || !this._currentRoomId) {
            return { success: false, message: '玩家不在房间中' };
        }
        
        return await NetworkManager.instance.respondUndo(
            this._playerId,
            this._currentRoomId,
            accept
        );
    }

    public async resetGame(): Promise<ApiResponse> {
        if (!this._playerId || !this._currentRoomId) {
            return { success: false, message: '玩家不在房间中' };
        }
        
        return await NetworkManager.instance.resetGame(
            this._playerId,
            this._currentRoomId
        );
    }

    public async resign(): Promise<ApiResponse> {
        if (!this._playerId || !this._currentRoomId) {
            return { success: false, message: '玩家不在房间中' };
        }
        
        return await NetworkManager.instance.resign(
            this._playerId,
            this._currentRoomId
        );
    }

    // ==================== 聊天系统 ====================
    
    public async sendChatMessage(content: string): Promise<ApiResponse> {
        if (!this._playerId || !this._currentRoomId) {
            return { success: false, message: '玩家不在房间中' };
        }
        
        return await NetworkManager.instance.sendChatMessage(
            this._playerId,
            this._currentRoomId,
            content
        );
    }

    // ==================== 观战系统 ====================
    
    public async joinSpectate(roomId: string): Promise<ApiResponse> {
        if (!this._playerId) {
            return { success: false, message: '玩家未登录' };
        }
        
        const result = await NetworkManager.instance.joinSpectate(
            this._playerId,
            roomId
        );
        
        if (result.success) {
            this._currentRoomId = roomId;
            this._isSpectating = true;
            this._myColor = null;
            this.emit('enteredSpectateMode', roomId);
        }
        
        return result;
    }

    public async leaveSpectate(): Promise<ApiResponse> {
        if (!this._playerId || !this._currentRoomId) {
            return { success: false, message: '不在观战中' };
        }
        
        const result = await NetworkManager.instance.leaveSpectate(
            this._playerId,
            this._currentRoomId
        );
        
        if (result.success) {
            this._currentRoomId = null;
            this._isSpectating = false;
            this._myColor = null;
            this.emit('exitedSpectateMode');
        }
        
        return result;
    }

    public async refreshPublicRooms(): Promise<void> {
        const result = await NetworkManager.instance.getPublicRooms();
        
        if (result.success && result.rooms) {
            this._publicRooms = result.rooms;
            this.emit('publicRoomsUpdated', this._publicRooms);
        }
    }

    // ==================== 历史记录 ====================
    
    public async getMyGameRecords(): Promise<GameRecord[]> {
        if (!this._playerId) return [];
        
        const result = await NetworkManager.instance.getPlayerGameRecords(this._playerId);
        
        if (result.success && result.records) {
            return result.records;
        }
        
        return [];
    }

    public async getGameRecord(recordId: string): Promise<GameRecord | null> {
        if (!this._playerId) return null;
        
        const result = await NetworkManager.instance.getGameRecord(
            recordId,
            this._playerId
        );
        
        if (result.success && result.record) {
            return result.record;
        }
        
        return null;
    }

    // ==================== 房间管理 ====================
    
    public clearRoom(): void {
        this._currentRoomId = null;
        this._myColor = null;
        this._isSpectating = false;
    }
}
