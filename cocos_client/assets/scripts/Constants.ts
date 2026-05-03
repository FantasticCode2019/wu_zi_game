/**
 * 游戏常量定义
 * 与服务端 constants.py 保持一致
 */

export const SERVER_URL = "http://localhost:5001";
export const SERVER_PORT = 5001;

export const CHALLENGE_EXPIRE_SECONDS = 60;
export const UNDO_REQUEST_EXPIRE_SECONDS = 30;
export const MOVE_TIMEOUT_SECONDS = 120;
export const PLAYER_OFFLINE_TIMEOUT = 60;

export const BOARD_SIZE = 15;

export const PLAYER_BLACK = 1;
export const PLAYER_WHITE = 2;

export const GAME_PHASE_WAITING = "waiting";
export const GAME_PHASE_COIN_TOSS = "coin_toss";
export const GAME_PHASE_PLAYING = "playing";
export const GAME_PHASE_FINISHED = "finished";

export const PLAYER_STATUS_IDLE = 'idle';
export const PLAYER_STATUS_WAITING = 'waiting';
export const PLAYER_STATUS_CHALLENGING = 'challenging';
export const PLAYER_STATUS_IN_GAME = 'in_game';
export const PLAYER_STATUS_SPECTATING = 'spectating';

export const ROOM_STATUS_WAITING = 'waiting';
export const ROOM_STATUS_COIN_TOSS = 'coin_toss';
export const ROOM_STATUS_PLAYING = 'playing';
export const ROOM_STATUS_FINISHED = 'finished';

export const CHALLENGE_STATUS_PENDING = 'pending';
export const CHALLENGE_STATUS_ACCEPTED = 'accepted';
export const CHALLENGE_STATUS_DECLINED = 'declined';
export const CHALLENGE_STATUS_EXPIRED = 'expired';

export const UNDO_REQUEST_STATUS_PENDING = 'pending';
export const UNDO_REQUEST_STATUS_ACCEPTED = 'accepted';
export const UNDO_REQUEST_STATUS_DECLINED = 'declined';
export const UNDO_REQUEST_STATUS_EXPIRED = 'expired';

export const RESIGN_REASON_USER = 'user';
export const RESIGN_REASON_TIMEOUT = 'timeout';
export const RESIGN_REASON_OFFLINE = 'offline';

export const COIN_HEAD = 0;
export const COIN_TAIL = 1;

export const HEARTBEAT_INTERVAL = 30;
export const POLLING_INTERVAL = 2;

export const CHAT_MESSAGE_TYPE_TEXT = 'text';
export const CHAT_MESSAGE_TYPE_SYSTEM = 'system';
export const CHAT_MESSAGE_TYPE_MOVE = 'move';
export const CHAT_MESSAGE_TYPE_UNDO = 'undo';
export const CHAT_MESSAGE_TYPE_RESIGN = 'resign';
export const CHAT_MESSAGE_TYPE_DRAW = 'draw';
export const CHAT_MESSAGE_TYPE_SPECTATOR_JOIN = 'spectator_join';
export const CHAT_MESSAGE_TYPE_SPECTATOR_LEAVE = 'spectator_leave';

export const CHAT_MAX_HISTORY = 100;

export const VERSION = "1.0.0";

export const ROOM_VISIBILITY_PUBLIC = 'public';
export const ROOM_VISIBILITY_PRIVATE = 'private';

export const HOT_GAME_SPECTATOR_THRESHOLD = 1;

export const RANK_NEWBIE = '新手';
export const RANK_IRON = '黑铁';
export const RANK_BRONZE = '青铜';
export const RANK_SILVER = '白银';
export const RANK_GOLD = '黄金';
export const RANK_PLATINUM = '铂金';
export const RANK_DIAMOND = '钻石';
export const RANK_MASTER = '星耀';
export const RANK_KING = '王者';

export const RANK_LIST = [
    RANK_NEWBIE,
    RANK_IRON,
    RANK_BRONZE,
    RANK_SILVER,
    RANK_GOLD,
    RANK_PLATINUM,
    RANK_DIAMOND,
    RANK_MASTER,
    RANK_KING
];

export const RANK_THRESHOLDS: { [key: string]: number } = {
    [RANK_NEWBIE]: 0,
    [RANK_IRON]: 1,
    [RANK_BRONZE]: 5,
    [RANK_SILVER]: 10,
    [RANK_GOLD]: 20,
    [RANK_PLATINUM]: 35,
    [RANK_DIAMOND]: 55,
    [RANK_MASTER]: 80,
    [RANK_KING]: 110
};

export const SCORE_WIN = 1;
export const SCORE_LOSE = -1;
export const SCORE_DRAW = 0;
