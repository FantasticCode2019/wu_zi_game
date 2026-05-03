/**
 * 主场景控制器
 * 包含：玩家列表、挑战系统、观战大厅、战绩面板、历史记录
 */

import { _decorator, Component, Node, Label, Button, Prefab, instantiate, ScrollView, director, Layout } from 'cc';
import { GameManager, PlayerData, Challenge, PublicRoom, PlayerStats, GameRecord } from '../GameManager';
import { PLAYER_STATUS_IDLE, PLAYER_BLACK, PLAYER_WHITE } from '../Constants';

const { ccclass, property } = _decorator;

@ccclass('MainScene')
export class MainScene extends Component {
    
    @property(Label)
    playerNameLabel: Label | null = null;
    
    @property(Label)
    playerIdLabel: Label | null = null;
    
    @property(Label)
    rankLabel: Label | null = null;
    
    @property(Label)
    scoreLabel: Label | null = null;
    
    @property(Label)
    totalGamesLabel: Label | null = null;
    
    @property(Label)
    winsLabel: Label | null = null;
    
    @property(Label)
    lossesLabel: Label | null = null;
    
    @property(Label)
    winRateLabel: Label | null = null;
    
    @property(Label)
    currentStreakLabel: Label | null = null;
    
    @property(Label)
    maxStreakLabel: Label | null = null;
    
    @property(Label)
    messageLabel: Label | null = null;
    
    @property(ScrollView)
    playerListScroll: ScrollView | null = null;
    
    @property(Prefab)
    playerItemPrefab: Prefab | null = null;
    
    @property(ScrollView)
    challengeListScroll: ScrollView | null = null;
    
    @property(Prefab)
    challengeItemPrefab: Prefab | null = null;
    
    @property(ScrollView)
    publicRoomsScroll: ScrollView | null = null;
    
    @property(Prefab)
    roomItemPrefab: Prefab | null = null;
    
    @property(ScrollView)
    historyListScroll: ScrollView | null = null;
    
    @property(Prefab)
    historyItemPrefab: Prefab | null = null;
    
    @property(Node)
    playersTab: Node | null = null;
    
    @property(Node)
    challengesTab: Node | null = null;
    
    @property(Node)
    spectateTab: Node | null = null;
    
    @property(Node)
    historyTab: Node | null = null;
    
    @property(Button)
    refreshPlayersBtn: Button | null = null;
    
    @property(Button)
    refreshChallengesBtn: Button | null = null;
    
    @property(Button)
    refreshRoomsBtn: Button | null = null;
    
    @property(Button)
    refreshHistoryBtn: Button | null = null;
    
    @property(Button)
    logoutBtn: Button | null = null;

    private currentTab: string = 'players';
    private onlinePlayers: PlayerData[] = [];
    private myChallenges: Challenge[] = [];
    private publicRooms: PublicRoom[] = [];
    private gameRecords: GameRecord[] = [];
    private pendingChallengeId: string | null = null;

    onLoad() {
        this.setupEventListeners();
        this.updatePlayerInfo();
        this.refreshAll();
    }

    start() {
        
    }

    setupEventListeners() {
        GameManager.instance.on('playerStatsUpdated', this.onPlayerStatsUpdated.bind(this));
        GameManager.instance.on('playersUpdated', this.onPlayersUpdated.bind(this));
        GameManager.instance.on('newChallenges', this.onNewChallenges.bind(this));
        GameManager.instance.on('challengeAccepted', this.onChallengeAccepted.bind(this));
        GameManager.instance.on('publicRoomsUpdated', this.onPublicRoomsUpdated.bind(this));
        GameManager.instance.on('enteredRoom', this.onEnteredRoom.bind(this));
        GameManager.instance.on('enteredSpectateMode', this.onEnteredSpectateMode.bind(this));
    }

    updatePlayerInfo() {
        const gm = GameManager.instance;
        
        if (this.playerNameLabel) {
            this.playerNameLabel.string = gm.playerName || '未登录';
        }
        if (this.playerIdLabel) {
            this.playerIdLabel.string = (gm.playerId || '').slice(0, 8) + '...';
        }
        
        if (gm.playerStats) {
            this.onPlayerStatsUpdated(gm.playerStats);
        }
    }

    onPlayerStatsUpdated(stats: PlayerStats) {
        if (this.rankLabel) this.rankLabel.string = stats.rank;
        if (this.scoreLabel) this.scoreLabel.string = stats.score.toString();
        if (this.totalGamesLabel) this.totalGamesLabel.string = stats.total_games.toString();
        if (this.winsLabel) this.winsLabel.string = stats.wins.toString();
        if (this.lossesLabel) this.lossesLabel.string = stats.losses.toString();
        if (this.winRateLabel) this.winRateLabel.string = `${stats.win_rate}%`;
        if (this.currentStreakLabel) this.currentStreakLabel.string = stats.current_streak.toString();
        if (this.maxStreakLabel) this.maxStreakLabel.string = stats.max_streak.toString();
    }

    async refreshAll() {
        await this.refreshPlayers();
        await this.refreshChallenges();
        await this.refreshPublicRooms();
        await this.refreshHistory();
    }

    async refreshPlayers() {
        const gm = GameManager.instance;
        this.onlinePlayers = gm.onlinePlayers;
        this.renderPlayerList();
    }

    async refreshChallenges() {
        const gm = GameManager.instance;
        this.myChallenges = gm.myChallenges;
        this.renderChallengeList();
    }

    async refreshPublicRooms() {
        const gm = GameManager.instance;
        await gm.refreshPublicRooms();
        this.publicRooms = gm.publicRooms;
        this.renderRoomList();
    }

    async refreshHistory() {
        const gm = GameManager.instance;
        this.gameRecords = await gm.getMyGameRecords();
        this.renderHistoryList();
    }

    onPlayersUpdated(players: PlayerData[]) {
        this.onlinePlayers = players;
        if (this.currentTab === 'players') {
            this.renderPlayerList();
        }
    }

    onPublicRoomsUpdated(rooms: PublicRoom[]) {
        this.publicRooms = rooms;
        if (this.currentTab === 'spectate') {
            this.renderRoomList();
        }
    }

    onNewChallenges(challenges: Challenge[]) {
        this.showMessage(`📢 您收到了 ${challenges.length} 个新挑战！`);
        this.refreshChallenges();
    }

    onChallengeAccepted(challenge: Challenge) {
        this.showMessage('✓ 您的挑战已被接受！');
    }

    onEnteredRoom(data: { roomId: string; phase: string }) {
        this.showMessage(`进入房间: ${data.roomId}`);
        director.loadScene('GameScene');
    }

    onEnteredSpectateMode(roomId: string) {
        this.showMessage(`进入观战模式: ${roomId}`);
        director.loadScene('GameScene');
    }

    renderPlayerList() {
        if (!this.playerListScroll || !this.playerItemPrefab) return;
        
        const content = this.playerListScroll.content;
        if (!content) return;
        
        content.removeAllChildren();
        
        const myId = GameManager.instance.playerId;
        const availablePlayers = this.onlinePlayers.filter(p => 
            p.id !== myId && p.status === PLAYER_STATUS_IDLE
        );
        
        availablePlayers.forEach(player => {
            const item = instantiate(this.playerItemPrefab!);
            
            const nameLabel = item.getChildByName('NameLabel')?.getComponent(Label);
            const statusLabel = item.getChildByName('StatusLabel')?.getComponent(Label);
            const challengeBtn = item.getChildByName('ChallengeBtn')?.getComponent(Button);
            
            if (nameLabel) nameLabel.string = player.name;
            if (statusLabel) statusLabel.string = this.getStatusText(player.status);
            if (challengeBtn) {
                challengeBtn.node.on(Button.EventType.CLICK, () => {
                    this.onChallengePlayer(player.id, player.name);
                });
            }
            
            content.addChild(item);
        });
        
        this.showMessage(`当前有 ${availablePlayers.length} 名可挑战的玩家`);
    }

    renderChallengeList() {
        if (!this.challengeListScroll || !this.challengeItemPrefab) return;
        
        const content = this.challengeListScroll.content;
        if (!content) return;
        
        content.removeAllChildren();
        
        this.myChallenges.forEach(challenge => {
            const item = instantiate(this.challengeItemPrefab!);
            
            const nameLabel = item.getChildByName('NameLabel')?.getComponent(Label);
            const statusLabel = item.getChildByName('StatusLabel')?.getComponent(Label);
            const acceptBtn = item.getChildByName('AcceptBtn')?.getComponent(Button);
            const declineBtn = item.getChildByName('DeclineBtn')?.getComponent(Button);
            
            const otherName = challenge.is_my_challenge 
                ? challenge.challenged_name 
                : challenge.challenger_name;
            
            if (nameLabel) {
                nameLabel.string = challenge.is_my_challenge 
                    ? `我挑战: ${otherName}` 
                    : `收到挑战: ${otherName}`;
            }
            if (statusLabel) {
                statusLabel.string = this.getChallengeStatusText(challenge.status);
            }
            
            if (acceptBtn && declineBtn) {
                const isPendingForMe = !challenge.is_my_challenge && challenge.status === 'pending';
                acceptBtn.node.active = isPendingForMe;
                declineBtn.node.active = isPendingForMe;
                
                if (isPendingForMe) {
                    acceptBtn.node.on(Button.EventType.CLICK, () => {
                        this.onAcceptChallenge(challenge.id);
                    });
                    declineBtn.node.on(Button.EventType.CLICK, () => {
                        this.onDeclineChallenge(challenge.id);
                    });
                }
            }
            
            content.addChild(item);
        });
    }

    renderRoomList() {
        if (!this.publicRoomsScroll || !this.roomItemPrefab) return;
        
        const content = this.publicRoomsScroll.content;
        if (!content) return;
        
        content.removeAllChildren();
        
        this.publicRooms.forEach(room => {
            const item = instantiate(this.roomItemPrefab!);
            
            const nameLabel = item.getChildByName('NameLabel')?.getComponent(Label);
            const statusLabel = item.getChildByName('StatusLabel')?.getComponent(Label);
            const spectatorLabel = item.getChildByName('SpectatorLabel')?.getComponent(Label);
            const spectateBtn = item.getChildByName('SpectateBtn')?.getComponent(Button);
            
            if (nameLabel) nameLabel.string = room.name;
            if (statusLabel) statusLabel.string = this.getRoomStatusText(room.status);
            if (spectatorLabel) {
                const hotText = room.is_hot_game ? '🔥' : '';
                spectatorLabel.string = `${room.spectator_count}人${hotText}`;
            }
            
            if (spectateBtn) {
                spectateBtn.node.on(Button.EventType.CLICK, () => {
                    this.onJoinSpectate(room.id);
                });
            }
            
            content.addChild(item);
        });
        
        this.showMessage(`当前有 ${this.publicRooms.length} 个公开对局`);
    }

    renderHistoryList() {
        if (!this.historyListScroll || !this.historyItemPrefab) return;
        
        const content = this.historyListScroll.content;
        if (!content) return;
        
        content.removeAllChildren();
        
        this.gameRecords.forEach(record => {
            const item = instantiate(this.historyItemPrefab!);
            
            const nameLabel = item.getChildByName('NameLabel')?.getComponent(Label);
            const resultLabel = item.getChildByName('ResultLabel')?.getComponent(Label);
            const timeLabel = item.getChildByName('TimeLabel')?.getComponent(Label);
            const replayBtn = item.getChildByName('ReplayBtn')?.getComponent(Button);
            
            const myId = GameManager.instance.playerId;
            const isWin = (record.winner === PLAYER_BLACK && record.player1_id === myId) ||
                         (record.winner === PLAYER_WHITE && record.player2_id === myId);
            
            if (nameLabel) {
                nameLabel.string = `${record.player1_name} vs ${record.player2_name}`;
            }
            if (resultLabel) {
                resultLabel.string = isWin ? '胜利' : '失败';
                resultLabel.color = isWin ? new _decorator.Color(0, 200, 0) : new _decorator.Color(200, 0, 0);
            }
            if (timeLabel) {
                const date = new Date(record.finished_at * 1000);
                timeLabel.string = date.toLocaleDateString();
            }
            
            if (replayBtn) {
                replayBtn.node.on(Button.EventType.CLICK, () => {
                    this.onReplayGame(record.id);
                });
            }
            
            content.addChild(item);
        });
        
        this.showMessage(`历史记录: ${this.gameRecords.length} 局`);
    }

    getStatusText(status: string): string {
        const map: { [key: string]: string } = {
            'idle': '空闲',
            'waiting': '等待中',
            'challenging': '挑战中',
            'in_game': '游戏中',
            'spectating': '观战中'
        };
        return map[status] || status;
    }

    getChallengeStatusText(status: string): string {
        const map: { [key: string]: string } = {
            'pending': '等待回应',
            'accepted': '已接受',
            'declined': '已拒绝',
            'expired': '已过期'
        };
        return map[status] || status;
    }

    getRoomStatusText(status: string): string {
        const map: { [key: string]: string } = {
            'waiting': '等待中',
            'coin_toss': '猜先中',
            'playing': '游戏中',
            'finished': '已结束'
        };
        return map[status] || status;
    }

    async onChallengePlayer(playerId: string, playerName: string) {
        this.showMessage(`正在向 ${playerName} 发起挑战...`);
        
        const result = await GameManager.instance.sendChallenge(playerId);
        
        if (result.success) {
            this.showMessage(`✓ 挑战已发送给 ${playerName}`);
            this.refreshChallenges();
        } else {
            this.showMessage(`✗ 挑战失败: ${result.message}`);
        }
    }

    async onAcceptChallenge(challengeId: string) {
        this.showMessage('正在接受挑战...');
        
        const result = await GameManager.instance.acceptChallenge(challengeId);
        
        if (result.success && result.room_id) {
            this.showMessage('✓ 挑战已接受，进入房间...');
        } else {
            this.showMessage(`✗ 接受挑战失败: ${result.message}`);
        }
    }

    async onDeclineChallenge(challengeId: string) {
        this.showMessage('正在拒绝挑战...');
        
        const result = await GameManager.instance.declineChallenge(challengeId);
        
        if (result.success) {
            this.showMessage('✓ 已拒绝挑战');
            this.refreshChallenges();
        } else {
            this.showMessage(`✗ 拒绝挑战失败: ${result.message}`);
        }
    }

    async onJoinSpectate(roomId: string) {
        this.showMessage('正在加入观战...');
        
        const result = await GameManager.instance.joinSpectate(roomId);
        
        if (result.success) {
            this.showMessage('✓ 成功加入观战');
        } else {
            this.showMessage(`✗ 加入观战失败: ${result.message}`);
        }
    }

    async onReplayGame(recordId: string) {
        this.showMessage('正在加载对局记录...');
        const record = await GameManager.instance.getGameRecord(recordId);
        
        if (record) {
            this.showMessage('✓ 开始复盘');
        } else {
            this.showMessage('✗ 无法加载对局记录');
        }
    }

    onPlayersTabClicked() {
        this.switchTab('players');
        this.renderPlayerList();
    }

    onChallengesTabClicked() {
        this.switchTab('challenges');
        this.refreshChallenges();
    }

    onSpectateTabClicked() {
        this.switchTab('spectate');
        this.refreshPublicRooms();
    }

    onHistoryTabClicked() {
        this.switchTab('history');
        this.refreshHistory();
    }

    switchTab(tab: string) {
        this.currentTab = tab;
        
        const tabs = ['players', 'challenges', 'spectate', 'history'];
        const nodes = [this.playersTab, this.challengesTab, this.spectateTab, this.historyTab];
        
        tabs.forEach((t, i) => {
            if (nodes[i]) {
                nodes[i]!.active = t === tab;
            }
        });
    }

    async onLogout() {
        this.showMessage('正在退出...');
        await GameManager.instance.logout();
        director.loadScene('LoginScene');
    }

    showMessage(text: string) {
        if (this.messageLabel) {
            this.messageLabel.string = text;
        }
        console.log(text);
    }

    onDestroy() {
        GameManager.instance.off('playerStatsUpdated', this.onPlayerStatsUpdated.bind(this));
        GameManager.instance.off('playersUpdated', this.onPlayersUpdated.bind(this));
        GameManager.instance.off('newChallenges', this.onNewChallenges.bind(this));
        GameManager.instance.off('challengeAccepted', this.onChallengeAccepted.bind(this));
        GameManager.instance.off('publicRoomsUpdated', this.onPublicRoomsUpdated.bind(this));
        GameManager.instance.off('enteredRoom', this.onEnteredRoom.bind(this));
        GameManager.instance.off('enteredSpectateMode', this.onEnteredSpectateMode.bind(this));
    }
}
