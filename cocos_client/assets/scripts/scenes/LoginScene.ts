/**
 * 登录场景控制器
 */

import { _decorator, Component, Node, Label, EditBox, Button, director } from 'cc';
import { GameManager } from '../GameManager';

const { ccclass, property } = _decorator;

@ccclass('LoginScene')
export class LoginScene extends Component {
    
    @property(EditBox)
    nameInput: EditBox | null = null;
    
    @property(Button)
    connectBtn: Button | null = null;
    
    @property(Button)
    loginBtn: Button | null = null;
    
    @property(Label)
    statusLabel: Label | null = null;
    
    @property(Label)
    messageLabel: Label | null = null;

    private isConnected: boolean = false;

    onLoad() {
        this.updateUI();
        this.setupEventListeners();
    }

    start() {
        
    }

    setupEventListeners() {
        GameManager.instance.on('serverConnected', this.onServerConnected.bind(this));
        GameManager.instance.on('serverError', this.onServerError.bind(this));
        GameManager.instance.on('playerRegistered', this.onPlayerRegistered.bind(this));
        GameManager.instance.on('registerError', this.onRegisterError.bind(this));
    }

    updateUI() {
        if (this.connectBtn) {
            this.connectBtn.node.active = !this.isConnected;
        }
        if (this.loginBtn) {
            this.loginBtn.node.active = this.isConnected;
            this.loginBtn.interactable = this.isConnected;
        }
    }

    onConnectClicked() {
        this.showMessage('正在连接服务器...');
        GameManager.instance.connectToServer();
    }

    onLoginClicked() {
        const name = this.nameInput?.text || '';
        this.showMessage('正在注册玩家...');
        GameManager.instance.registerPlayer(name || undefined);
    }

    onServerConnected(result: any) {
        this.isConnected = true;
        this.updateUI();
        this.showStatus('服务器已连接');
        this.showMessage('✓ 服务器连接成功！');
    }

    onServerError(message: string) {
        this.showMessage(`✗ 连接失败: ${message}`);
    }

    onPlayerRegistered(data: { playerId: string; playerName: string }) {
        this.showMessage(`✓ 注册成功！玩家: ${data.playerName}`);
        
        setTimeout(() => {
            director.loadScene('MainScene');
        }, 1000);
    }

    onRegisterError(message: string) {
        this.showMessage(`✗ 注册失败: ${message}`);
    }

    showStatus(text: string) {
        if (this.statusLabel) {
            this.statusLabel.string = text;
        }
    }

    showMessage(text: string) {
        if (this.messageLabel) {
            this.messageLabel.string = text;
        }
        console.log(text);
    }

    onDestroy() {
        GameManager.instance.off('serverConnected', this.onServerConnected.bind(this));
        GameManager.instance.off('serverError', this.onServerError.bind(this));
        GameManager.instance.off('playerRegistered', this.onPlayerRegistered.bind(this));
        GameManager.instance.off('registerError', this.onRegisterError.bind(this));
    }
}
