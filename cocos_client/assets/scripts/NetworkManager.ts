/**
 * 网络管理器
 * 负责与服务端的所有 HTTP 通信
 */

import { _decorator } from 'cc';
import { SERVER_URL } from './Constants';

const { ccclass } = _decorator;

export interface ApiResponse {
    success: boolean;
    message?: string;
    [key: string]: any;
}

@ccclass('NetworkManager')
export class NetworkManager {
    private static _instance: NetworkManager | null = null;
    private serverUrl: string = SERVER_URL;
    private timeout: number = 10000;

    public static get instance(): NetworkManager {
        if (!this._instance) {
            this._instance = new NetworkManager();
        }
        return this._instance;
    }

    public setServerUrl(url: string): void {
        this.serverUrl = url;
    }

    /**
     * 发送 GET 请求
     */
    public async get(endpoint: string, params?: { [key: string]: any }): Promise<ApiResponse> {
        let url = `${this.serverUrl}${endpoint}`;
        
        if (params) {
            const queryString = Object.keys(params)
                .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
                .join('&');
            if (queryString) {
                url += `?${queryString}`;
            }
        }

        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                },
                signal: AbortSignal.timeout(this.timeout)
            });

            if (response.ok) {
                const data = await response.json();
                return { success: true, ...data };
            } else {
                return { success: false, message: `请求失败，状态码: ${response.status}` };
            }
        } catch (error: any) {
            return { success: false, message: `连接错误: ${error.message}` };
        }
    }

    /**
     * 发送 POST 请求
     */
    public async post(endpoint: string, data?: { [key: string]: any }): Promise<ApiResponse> {
        const url = `${this.serverUrl}${endpoint}`;

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: data ? JSON.stringify(data) : undefined,
                signal: AbortSignal.timeout(this.timeout)
            });

            if (response.ok) {
                const result = await response.json();
                return { success: true, ...result };
            } else {
                return { success: false, message: `请求失败，状态码: ${response.status}` };
            }
        } catch (error: any) {
            return { success: false, message: `连接错误: ${error.message}` };
        }
    }

    // ==================== 健康检查 ====================
    
    public async checkHealth(): Promise<ApiResponse> {
        return this.get('/api/health');
    }

    // ==================== 玩家相关 ====================
    
    public async registerPlayer(name?: string): Promise<ApiResponse> {
        const data: { [key: string]: any } = {};
        if (name) {
            data['name'] = name;
        }
        return this.post('/api/player/register', data);
    }

    public async sendHeartbeat(playerId: string): Promise<ApiResponse> {
        return this.post('/api/player/heartbeat', { player_id: playerId });
    }

    public async playerOffline(playerId: string): Promise<ApiResponse> {
        return this.post('/api/player/offline', { player_id: playerId });
    }

    public async getPlayerStats(playerId: string): Promise<ApiResponse> {
        return this.get('/api/player/stats', { player_id: playerId });
    }

    public async listPlayers(): Promise<ApiResponse> {
        return this.get('/api/player/list');
    }

    public async getPlayerInfo(playerId: string): Promise<ApiResponse> {
        return this.get('/api/player/info', { player_id: playerId });
    }

    // ==================== 挑战相关 ====================
    
    public async sendChallenge(challengerId: string, challengedId: string): Promise<ApiResponse> {
        return this.post('/api/challenge/send', {
            challenger_id: challengerId,
            challenged_id: challengedId
        });
    }

    public async listChallenges(playerId: string): Promise<ApiResponse> {
        return this.get('/api/challenge/list', { player_id: playerId });
    }

    public async acceptChallenge(challengeId: string, playerId: string): Promise<ApiResponse> {
        return this.post('/api/challenge/accept', {
            challenge_id: challengeId,
            player_id: playerId
        });
    }

    public async declineChallenge(challengeId: string, playerId: string): Promise<ApiResponse> {
        return this.post('/api/challenge/decline', {
            challenge_id: challengeId,
            player_id: playerId
        });
    }

    // ==================== 房间相关 ====================
    
    public async getRoomInfo(roomId: string, playerId?: string): Promise<ApiResponse> {
        const params: { [key: string]: any } = { room_id: roomId };
        if (playerId) {
            params['player_id'] = playerId;
        }
        return this.get('/api/room/info', params);
    }

    public async listRooms(): Promise<ApiResponse> {
        return this.get('/api/room/list');
    }

    public async getPublicRooms(status?: string): Promise<ApiResponse> {
        const params: { [key: string]: any } = {};
        if (status) {
            params['status'] = status;
        }
        return this.get('/api/room/public_list', params);
    }

    // ==================== 游戏相关 ====================
    
    public async makeCoinChoice(playerId: string, roomId: string, choice: number): Promise<ApiResponse> {
        return this.post('/api/game/coin_choice', {
            player_id: playerId,
            room_id: roomId,
            choice: choice
        });
    }

    public async resolveCoinToss(roomId: string): Promise<ApiResponse> {
        return this.post('/api/game/resolve_coin', { room_id: roomId });
    }

    public async chooseColor(playerId: string, roomId: string, colorChoice: number): Promise<ApiResponse> {
        return this.post('/api/game/choose_color', {
            player_id: playerId,
            room_id: roomId,
            color_choice: colorChoice
        });
    }

    public async finalizeColors(roomId: string, player2Id: string): Promise<ApiResponse> {
        return this.post('/api/game/finalize_colors', {
            room_id: roomId,
            player2_id: player2Id
        });
    }

    public async placePiece(playerId: string, roomId: string, row: number, col: number): Promise<ApiResponse> {
        return this.post('/api/game/place_piece', {
            player_id: playerId,
            room_id: roomId,
            row: row,
            col: col
        });
    }

    public async undoMove(playerId: string, roomId: string): Promise<ApiResponse> {
        return this.post('/api/game/undo', {
            player_id: playerId,
            room_id: roomId
        });
    }

    public async requestUndo(playerId: string, roomId: string): Promise<ApiResponse> {
        return this.post('/api/game/undo/request', {
            player_id: playerId,
            room_id: roomId
        });
    }

    public async respondUndo(playerId: string, roomId: string, accept: boolean): Promise<ApiResponse> {
        return this.post('/api/game/undo/respond', {
            player_id: playerId,
            room_id: roomId,
            accept: accept
        });
    }

    public async getUndoStatus(roomId: string, playerId?: string): Promise<ApiResponse> {
        const params: { [key: string]: any } = { room_id: roomId };
        if (playerId) {
            params['player_id'] = playerId;
        }
        return this.get('/api/game/undo/status', params);
    }

    public async resetGame(playerId: string, roomId: string): Promise<ApiResponse> {
        return this.post('/api/game/reset', {
            player_id: playerId,
            room_id: roomId
        });
    }

    public async quickStart(player1Id: string, player2Id: string): Promise<ApiResponse> {
        return this.post('/api/game/quick_start', {
            player1_id: player1Id,
            player2_id: player2Id
        });
    }

    public async resign(playerId: string, roomId: string): Promise<ApiResponse> {
        return this.post('/api/game/resign', {
            player_id: playerId,
            room_id: roomId
        });
    }

    // ==================== 聊天相关 ====================
    
    public async sendChatMessage(playerId: string, roomId: string, content: string, 
                                   messageType?: string, extraData?: { [key: string]: any }): Promise<ApiResponse> {
        const data: { [key: string]: any } = {
            player_id: playerId,
            room_id: roomId,
            content: content
        };
        if (messageType) {
            data['message_type'] = messageType;
        }
        if (extraData) {
            data['extra_data'] = extraData;
        }
        return this.post('/api/chat/send', data);
    }

    public async getChatHistory(roomId: string, playerId?: string, 
                                  sinceId?: string, limit?: number): Promise<ApiResponse> {
        const params: { [key: string]: any } = { room_id: roomId };
        if (playerId) {
            params['player_id'] = playerId;
        }
        if (sinceId) {
            params['since_id'] = sinceId;
        }
        if (limit) {
            params['limit'] = limit;
        }
        return this.get('/api/chat/history', params);
    }

    // ==================== 观战相关 ====================
    
    public async joinSpectate(playerId: string, roomId: string): Promise<ApiResponse> {
        return this.post('/api/room/spectate', {
            player_id: playerId,
            room_id: roomId
        });
    }

    public async leaveSpectate(playerId: string, roomId: string): Promise<ApiResponse> {
        return this.post('/api/room/leave_spectate', {
            player_id: playerId,
            room_id: roomId
        });
    }

    // ==================== 历史记录相关 ====================
    
    public async getPlayerGameRecords(playerId: string): Promise<ApiResponse> {
        return this.get('/api/player/game_records', { player_id: playerId });
    }

    public async getGameRecord(recordId: string, playerId?: string): Promise<ApiResponse> {
        const params: { [key: string]: any } = { record_id: recordId };
        if (playerId) {
            params['player_id'] = playerId;
        }
        return this.get('/api/game/record', params);
    }
}
