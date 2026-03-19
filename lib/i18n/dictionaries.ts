export type Language = 'en' | 'zh';

export const dictionaries = {
  en: {
    // Landing Page
    appTitle: "Avalon Online",
    appSubtitle: "Deception. Loyalty. Murder.",
    establishingLink: "Establishing secure link...",
    createNewGame: "Create New Game",
    or: "OR",
    roomCode: "Room Code",
    joinGame: "Join Game",
    roomCodePlaceholder: "e.g. AXY8B2",
    failedToCreate: "Failed to create room. Please try again.",
    
    // JoinForm
    enterNameTitle: "Enter your name",
    enterNameSubtitle: "What should the other knights call you?",
    displayNameLabel: "Display Name",
    displayNamePlaceholder: "Arthur",
    joinRoomBtn: "Join Room",
    
    // Lobby
    lobbyTitle: "Avalon Lobby",
    waitingForHost: "Waiting for host to start...",
    playersJoined: "Players Joined",
    youAreHost: "You are the Host",
    hostCanStart: "You can start the game when 5-10 players are ready.",
    ready: "Ready",
    notReady: "Not Ready",
    startGame: "Start Game",
    startingOptions: "Starting Options",
    
    // Night Phase
    nightPhaseTitle: "Night Phase",
    step: "Step",
    yourSecretIdentity: "Your Secret Identity",
    youSee: "You see:",
    youSeeNobody: "You see nobody.",
    
    // Quest UI
    quest: "Quest",
    rejectionTrack: "Rejection Track:",
    youAreLeader: "You are the Leader!",
    selectPlayers: "Select exactly {count} players for this quest.",
    waitingForLeader: "Waiting for {name} to propose a team of {count} players.",
    proposeTeam: "Propose Team",
    selected: "Selected",
    
    // Voting UI
    votingTitle: "Quest {quest} Voting",
    proposedBy: "Proposed by {name}",
    approve: "Approve",
    reject: "Reject",
    votingResults: "Voting Results",
    waitingForVotes: "Waiting for votes...",
    
    // Quest Action UI
    questInProgress: "Quest {quest} in Progress",
    notOnTeam: "You are not on the quest team. Waiting for the knights to complete their journey...",
    onTeamInstructions: "You are on the quest! As {role}, select your hidden card.",
    success: "Success",
    fail: "Fail",
    questResult: "Quest Result",
    questSucceeded: "Quest Succeeded",
    questFailed: "Quest Failed",
    failsEncountered: "Fails Encountered:",
    
    // Assassination
    assassinationPhase: "Assassination Phase",
    assassinationDesc: "Good has completed 3 quests. The Assassin has one final chance to steal the victory by killing Merlin.",
    assassinMakingMove: "The Assassin is making their move...",
    assassinPray: "If they find Merlin, Evil wins. Pray they miss.",
    chooseTarget: "Choose your target",
    assassinate: "Assassinate",
    
    // Endgame
    goodTriumphs: "Good Triumphs!",
    evilPrevails: "Evil Prevails!",
    identitiesRevealed: "The true identities are revealed.",
    returnToMenu: "Return to Main Menu",
    
    // Night Phase Prompts
    nightPrompt1: "Everyone, close your eyes.",
    nightPrompt2: "Minions of Mordred, open your eyes and look around.",
    nightPrompt3: "Minions of Mordred, close your eyes.",
    nightPrompt4: "Merlin, open your eyes. The Minions of Mordred will stick up their thumbs.",
    nightPrompt5: "Merlin, close your eyes.",
    nightPrompt6: "Percival, open your eyes. Merlin and Morgana will stick up their thumbs.",
    nightPrompt7: "Percival, close your eyes.",
    nightPrompt8: "Everyone, open your eyes! The game begins.",
    nightPromptNull: "Awaiting night phase...",
    
    roleMerlin: "Merlin",
    rolePercival: "Percival",
    roleMorgana: "Morgana",
    roleAssassin: "Assassin",
    roleMordred: "Mordred",
    roleLoyalServant: "Loyal Servant",
    roleMinion: "Minion of Mordred",
    
    playersCountLbl: "Players",
    optionalRoles: "Optional Roles"
  },
  zh: {
    // Landing Page
    appTitle: "阿瓦隆 Online",
    appSubtitle: "欺騙。忠誠。謀殺。",
    establishingLink: "正在建立安全連線...",
    createNewGame: "建立新遊戲",
    or: "或",
    roomCode: "房間代碼",
    joinGame: "加入遊戲",
    roomCodePlaceholder: "例如 AXY8B2",
    failedToCreate: "建立房間失敗。請再試一次。",
    
    // JoinForm
    enterNameTitle: "輸入你的名字",
    enterNameSubtitle: "其他騎士該怎麼稱呼你？",
    displayNameLabel: "顯示名稱",
    displayNamePlaceholder: "亞瑟",
    joinRoomBtn: "加入房間",
    
    // Lobby
    lobbyTitle: "阿瓦隆大廳",
    waitingForHost: "等待房主開始遊戲...",
    playersJoined: "已加入玩家",
    youAreHost: "你是房主",
    hostCanStart: "當 5-10 名玩家準備就緒時，你可以開始遊戲。",
    ready: "已準備",
    notReady: "未準備",
    startGame: "開始遊戲",
    startingOptions: "開局選項",
    
    // Night Phase
    nightPhaseTitle: "黑夜階段",
    step: "步驟",
    yourSecretIdentity: "你的祕密身分",
    youSee: "你看見：",
    youSeeNobody: "你沒看見任何人。",
    
    // Quest UI
    quest: "任務",
    rejectionTrack: "發車失敗次數：",
    youAreLeader: "你是隊長！",
    selectPlayers: "為此任務選擇 {count} 名玩家。",
    waitingForLeader: "等待 {name} 選擇 {count} 名玩家。",
    proposeTeam: "提議隊伍",
    selected: "已選擇",
    
    // Voting UI
    votingTitle: "任務 {quest} 投票",
    proposedBy: "由 {name} 提議",
    approve: "贊成",
    reject: "反對",
    votingResults: "投票結果",
    waitingForVotes: "等待投票...",
    
    // Quest Action UI
    questInProgress: "任務 {quest} 進行中",
    notOnTeam: "你不在出任務的隊伍中。請等待騎士們完成他們的旅程...",
    onTeamInstructions: "你正在出任務！作為 {role}，請選擇你的隱藏卡牌。",
    success: "成功",
    fail: "失敗",
    questResult: "任務結果",
    questSucceeded: "任務成功",
    questFailed: "任務失敗",
    failsEncountered: "出現的失敗卡數：",
    
    // Assassination
    assassinationPhase: "刺殺階段",
    assassinationDesc: "好人陣營已完成 3 個任務。刺客有最後一次機會找出梅林來竊取勝利。",
    assassinMakingMove: "刺客正在採取行動...",
    assassinPray: "如果他們找到梅林，邪惡陣營將獲勝。祈禱他們選錯吧。",
    chooseTarget: "選擇你的目標",
    assassinate: "刺殺",
    
    // Endgame
    goodTriumphs: "好人陣營獲勝！",
    evilPrevails: "邪惡陣營獲勝！",
    identitiesRevealed: "所有真實身分已揭曉。",
    returnToMenu: "返回主選單",
    
    // Night Phase Prompts
    nightPrompt1: "所有人請閉上眼睛。",
    nightPrompt2: "莫德雷德的爪牙們，請睜開眼睛並環顧四周。",
    nightPrompt3: "莫德雷德的爪牙們，請閉上眼睛。",
    nightPrompt4: "梅林請睜開眼睛。莫德雷德的爪牙們請豎起大拇指。",
    nightPrompt5: "梅林請閉上眼睛。",
    nightPrompt6: "派西維爾請睜開眼睛。梅林和莫甘娜請豎起大拇指。",
    nightPrompt7: "派西維爾請閉上眼睛。",
    nightPrompt8: "所有人請睜開眼睛！遊戲開始。",
    nightPromptNull: "等待黑夜階段...",
    
    roleMerlin: "梅林",
    rolePercival: "派西維爾",
    roleMorgana: "莫甘娜",
    roleAssassin: "刺客",
    roleMordred: "莫德雷德",
    roleLoyalServant: "亞瑟的忠臣",
    roleMinion: "莫德雷德的爪牙",
    
    playersCountLbl: "玩家",
    optionalRoles: "選用角色"
  }
};
