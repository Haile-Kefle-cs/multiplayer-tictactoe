const socket = io();

// DOM Elements
const screens = {
    menu: document.getElementById('menu'),
    waiting: document.getElementById('waiting'),
    game: document.getElementById('game')
};

const elements = {
    // Menu
    playerNameInput: document.getElementById('playerNameInput'),
    nameError: document.getElementById('nameError'),
    createRoomBtn: document.getElementById('createRoomBtn'),
    joinRoomBtn: document.getElementById('joinRoomBtn'),
    roomCodeInput: document.getElementById('roomCodeInput'),
    
    // Waiting
    roomCodeDisplay: document.getElementById('roomCodeDisplay'),
    copyCodeBtn: document.getElementById('copyCodeBtn'),
    cancelWaitBtn: document.getElementById('cancelWaitBtn'),
    
    // Game
    board: document.getElementById('board'),
    cells: document.querySelectorAll('.cell'),
    playerName: document.getElementById('playerName'),
    playerSymbol: document.getElementById('playerSymbol'),
    opponentName: document.getElementById('opponentName'),
    opponentSymbol: document.getElementById('opponentSymbol'),
    currentRoomCode: document.getElementById('currentRoomCode'),
    turnText: document.getElementById('turnText'),
    turnBanner: document.getElementById('turnBanner'),
    gameMessage: document.getElementById('gameMessage'),
    restartBtn: document.getElementById('restartBtn'),
    leaveBtn: document.getElementById('leaveBtn'),
    
    // Game Over Modal
    gameOverModal: document.getElementById('gameOverModal'),
    gameOverEmoji: document.getElementById('gameOverEmoji'),
    gameOverTitle: document.getElementById('gameOverTitle'),
    gameOverMessage: document.getElementById('gameOverMessage'),
    winnerDisplay: document.getElementById('winnerDisplay'),
    winnerName: document.getElementById('winnerName'),
    playAgainBtn: document.getElementById('playAgainBtn'),
    backToMenuBtn: document.getElementById('backToMenuBtn'),
    
    // Toast
    toast: document.getElementById('toast'),
    
    // Connection Status
    connectionStatus: document.getElementById('connectionStatus')
};

// Game State
let currentRoom = null;
let mySymbol = null;
let myName = '';
let opponentNameStr = '';
let gameState = {
    board: Array(9).fill(null),
    currentPlayer: 'X',
    gameActive: false,
    winner: null,
    playerNames: {}
};

// Validate Player Name
function validatePlayerName() {
    const name = elements.playerNameInput.value.trim();
    const nameError = elements.nameError;
    
    // Clear previous error
    nameError.textContent = '';
    elements.playerNameInput.classList.remove('error');
    
    // Check if empty
    if (!name) {
        nameError.textContent = '❌ Name is required!';
        elements.playerNameInput.classList.add('error');
        elements.playerNameInput.focus();
        showToast('Please enter your name!', 'error');
        return false;
    }
    
    // Check minimum length
    if (name.length < 2) {
        nameError.textContent = '❌ Name must be at least 2 characters!';
        elements.playerNameInput.classList.add('error');
        elements.playerNameInput.focus();
        showToast('Name must be at least 2 characters!', 'error');
        return false;
    }
    
    // Check maximum length
    if (name.length > 20) {
        nameError.textContent = '❌ Name must be less than 20 characters!';
        elements.playerNameInput.classList.add('error');
        elements.playerNameInput.focus();
        showToast('Name must be less than 20 characters!', 'error');
        return false;
    }
    
    // Check for only spaces
    if (name.replace(/\s/g, '').length === 0) {
        nameError.textContent = '❌ Name cannot be only spaces!';
        elements.playerNameInput.classList.add('error');
        elements.playerNameInput.focus();
        showToast('Name cannot be only spaces!', 'error');
        return false;
    }
    
    // Check for valid characters (letters, numbers, spaces, and common symbols)
    const validNameRegex = /^[a-zA-Z0-9\s\-_.]+$/;
    if (!validNameRegex.test(name)) {
        nameError.textContent = '❌ Name can only contain letters, numbers, spaces, and -_.';
        elements.playerNameInput.classList.add('error');
        elements.playerNameInput.focus();
        showToast('Invalid characters in name!', 'error');
        return false;
    }
    
    // Valid name
    nameError.textContent = '✅ Valid name!';
    nameError.style.color = '#4CAF50';
    return true;
}

// Screen Management
function showScreen(screenName) {
    Object.keys(screens).forEach(key => {
        screens[key].classList.remove('active');
    });
    screens[screenName].classList.add('active');
}

// Toast Notification
function showToast(message, type = '') {
    elements.toast.textContent = message;
    elements.toast.className = 'toast';
    if (type) {
        elements.toast.classList.add(type);
    }
    
    setTimeout(() => {
        elements.toast.classList.add('show');
    }, 100);
    
    setTimeout(() => {
        elements.toast.classList.remove('show');
    }, 3000);
}

// Connection Status Handling
socket.on('connect', () => {
    console.log('Connected to server');
    elements.connectionStatus.textContent = 'Connected';
    elements.connectionStatus.className = 'connection-status connected';
    setTimeout(() => {
        elements.connectionStatus.style.display = 'none';
    }, 3000);
});

socket.on('disconnect', () => {
    elements.connectionStatus.textContent = 'Disconnected';
    elements.connectionStatus.className = 'connection-status disconnected';
    elements.connectionStatus.style.display = 'block';
});

socket.on('reconnecting', (attemptNumber) => {
    elements.connectionStatus.textContent = `Reconnecting... (${attemptNumber})`;
    elements.connectionStatus.className = 'connection-status connecting';
    elements.connectionStatus.style.display = 'block';
});

socket.on('reconnect', () => {
    elements.connectionStatus.textContent = 'Reconnected!';
    elements.connectionStatus.className = 'connection-status connected';
    setTimeout(() => {
        elements.connectionStatus.style.display = 'none';
    }, 3000);
});

// Event Listeners
elements.createRoomBtn.addEventListener('click', () => {
    if (validatePlayerName()) {
        myName = elements.playerNameInput.value.trim();
        socket.emit('createRoom', { playerName: myName });
        showToast(`Creating game for ${myName}...`, 'success');
    }
});

elements.joinRoomBtn.addEventListener('click', () => {
    if (!validatePlayerName()) {
        return;
    }
    
    const roomCode = elements.roomCodeInput.value.trim().toUpperCase();
    
    if (roomCode.length !== 6) {
        showToast('Please enter a valid 6-character code', 'error');
        elements.roomCodeInput.focus();
        return;
    }
    
    myName = elements.playerNameInput.value.trim();
    socket.emit('joinRoom', { roomCode, playerName: myName });
});

// Real-time name validation
elements.playerNameInput.addEventListener('input', () => {
    validatePlayerName();
});

elements.playerNameInput.addEventListener('blur', () => {
    if (elements.playerNameInput.value.trim()) {
        validatePlayerName();
    }
});

// Enter key on name input
elements.playerNameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        elements.createRoomBtn.click();
    }
});

elements.roomCodeInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        elements.joinRoomBtn.click();
    }
});

// Auto-uppercase and filter room code input
elements.roomCodeInput.addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
});

// Copy room code
elements.copyCodeBtn.addEventListener('click', () => {
    const code = elements.roomCodeDisplay.textContent;
    navigator.clipboard.writeText(code).then(() => {
        showToast('Room code copied to clipboard!', 'success');
    }).catch(() => {
        const textArea = document.createElement('textarea');
        textArea.value = code;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
        showToast('Room code copied!', 'success');
    });
});

// Cancel waiting
elements.cancelWaitBtn.addEventListener('click', () => {
    socket.emit('leaveRoom', currentRoom);
    resetGame();
    showScreen('menu');
});

// Board Cell Clicks
elements.cells.forEach(cell => {
    cell.addEventListener('click', () => {
        const index = parseInt(cell.dataset.index);
        
        if (!gameState.gameActive) {
            showToast('Game is not active', 'error');
            return;
        }
        
        if (gameState.board[index] !== null) {
            showToast('This cell is already taken!', 'error');
            return;
        }
        
        if (gameState.currentPlayer !== mySymbol) {
            showToast(`It's ${opponentNameStr}'s turn!`, 'error');
            return;
        }
        
        if (gameState.winner) {
            showToast('Game is over!', 'error');
            return;
        }
        
        socket.emit('makeMove', {
            roomCode: currentRoom,
            position: index
        });
    });
});

// Restart Game
elements.restartBtn.addEventListener('click', () => {
    socket.emit('restartGame', currentRoom);
    elements.restartBtn.disabled = true;
});

// Leave Game
elements.leaveBtn.addEventListener('click', () => {
    if (confirm('Are you sure you want to leave the game?')) {
        socket.emit('leaveRoom', currentRoom);
        resetGame();
        showScreen('menu');
    }
});

// Play Again from modal
elements.playAgainBtn.addEventListener('click', () => {
    elements.gameOverModal.classList.remove('active');
    socket.emit('restartGame', currentRoom);
});

// Back to menu from modal
elements.backToMenuBtn.addEventListener('click', () => {
    elements.gameOverModal.classList.remove('active');
    socket.emit('leaveRoom', currentRoom);
    resetGame();
    showScreen('menu');
});

// Reset Game State
function resetGame() {
    currentRoom = null;
    mySymbol = null;
    opponentNameStr = '';
    gameState = {
        board: Array(9).fill(null),
        currentPlayer: 'X',
        gameActive: false,
        winner: null,
        playerNames: {}
    };
    updateBoard();
    updateTurnIndicator();
    elements.gameMessage.textContent = '';
    elements.restartBtn.disabled = true;
}

// Update Board Display
function updateBoard() {
    elements.cells.forEach((cell, index) => {
        const value = gameState.board[index];
        cell.textContent = value || '';
        cell.className = 'cell';
        if (value) {
            cell.classList.add('filled');
            if (value === 'X') cell.classList.add('x');
            if (value === 'O') cell.classList.add('o');
        }
    });
}

// Update Turn Indicator
function updateTurnIndicator() {
    if (!gameState.gameActive || gameState.winner) {
        elements.turnText.textContent = 'Game Over';
        elements.turnBanner.style.background = '#95a5a6';
        return;
    }
    
    if (gameState.currentPlayer === mySymbol) {
        elements.turnText.textContent = `✅ ${myName}'s Turn!`;
        elements.turnBanner.style.background = 'linear-gradient(135deg, #4CAF50 0%, #45a049 100%)';
    } else {
        elements.turnText.textContent = `⏳ ${opponentNameStr}'s Turn...`;
        elements.turnBanner.style.background = 'linear-gradient(135deg, #FFA726 0%, #FF9800 100%)';
    }
}

// Update Player Info
function updatePlayerInfo() {
    if (mySymbol) {
        elements.playerName.textContent = myName;
        elements.playerSymbol.textContent = mySymbol;
        elements.playerSymbol.style.color = mySymbol === 'X' ? '#6C63FF' : '#FF6B6B';
        
        elements.opponentName.textContent = opponentNameStr || 'Waiting...';
        elements.opponentSymbol.textContent = mySymbol === 'X' ? 'O' : 'X';
        elements.opponentSymbol.style.color = mySymbol === 'X' ? '#FF6B6B' : '#6C63FF';
    }
}

// Show Game Over Modal with Winner Announcement
function showGameOverModal(winner, winnerName) {
    if (winner === 'draw') {
        elements.gameOverEmoji.textContent = '🤝';
        elements.gameOverTitle.textContent = "It's a Draw!";
        elements.winnerDisplay.style.display = 'none';
        elements.gameOverMessage.textContent = 'Great minds think alike!';
    } else {
        elements.gameOverEmoji.textContent = '🏆';
        elements.gameOverTitle.textContent = '🏆 WINNER ANNOUNCEMENT 🏆';
        elements.winnerDisplay.style.display = 'block';
        elements.winnerName.textContent = winnerName;
        elements.winnerName.style.color = winner === 'X' ? '#6C63FF' : '#FF6B6B';
        
        if (winner === mySymbol) {
            elements.gameOverMessage.textContent = `Congratulations ${myName}! You are the champion! 🎉`;
        } else {
            elements.gameOverMessage.textContent = `${winnerName} wins this round! Better luck next time!`;
        }
    }
    
    setTimeout(() => {
        elements.gameOverModal.classList.add('active');
    }, 1000);
}

// Socket Event Handlers
socket.on('roomCreated', (data) => {
    currentRoom = data.roomCode;
    mySymbol = data.symbol;
    elements.roomCodeDisplay.textContent = data.roomCode;
    showScreen('waiting');
    updatePlayerInfo();
    showToast('Room created! Share the code with your friend', 'success');
});

socket.on('roomJoined', (data) => {
    currentRoom = data.roomCode;
    mySymbol = data.symbol;
    elements.currentRoomCode.textContent = data.roomCode;
    showScreen('game');
    updatePlayerInfo();
    showToast('Successfully joined the game!', 'success');
});

socket.on('gameStart', (data) => {
    gameState.board = data.board;
    gameState.currentPlayer = data.currentPlayer;
    gameState.gameActive = true;
    gameState.winner = null;
    gameState.playerNames = data.playerNames;
    
    // Set opponent name
    opponentNameStr = data.playerNames[mySymbol === 'X' ? 'O' : 'X'] || 'Opponent';
    
    showScreen('game');
    updateBoard();
    updateTurnIndicator();
    updatePlayerInfo();
    
    elements.gameMessage.textContent = `🎮 Game Started! ${data.playerNames.X} (X) vs ${data.playerNames.O} (O)`;
    elements.restartBtn.disabled = true;
    showToast('Game started! Good luck!', 'success');
});

socket.on('moveMade', (data) => {
    gameState.board = data.board;
    gameState.currentPlayer = data.currentPlayer;
    
    updateBoard();
    updateTurnIndicator();
    
    if (data.player === mySymbol) {
        elements.gameMessage.textContent = `✅ ${myName} made a move!`;
        showToast('Move placed!', 'success');
    } else {
        elements.gameMessage.textContent = `👀 ${opponentNameStr} made a move!`;
        showToast('Opponent moved!', '');
    }
});

socket.on('gameOver', (data) => {
    gameState.board = data.board;
    gameState.winner = data.winner;
    gameState.gameActive = false;
    
    updateBoard();
    updateTurnIndicator();
    elements.restartBtn.disabled = false;
    
    // Highlight winning cells
    if (data.pattern) {
        data.pattern.forEach(index => {
            elements.cells[index].classList.add('winner');
        });
    }
    
    // Get winner name
    let winnerName = '';
    if (data.winner === 'draw') {
        winnerName = 'Draw';
        elements.gameMessage.textContent = '🤝 It\'s a draw!';
    } else if (data.winner === mySymbol) {
        winnerName = myName;
        elements.gameMessage.textContent = `🏆 ${myName} WINS!`;
        elements.gameMessage.style.color = '#4CAF50';
    } else {
        winnerName = opponentNameStr;
        elements.gameMessage.textContent = `🏆 ${opponentNameStr} WINS!`;
        elements.gameMessage.style.color = '#FF5252';
    }
    
    // Show modal with winner announcement
    showGameOverModal(data.winner, winnerName);
});

socket.on('gameRestarted', (data) => {
    gameState.board = data.board;
    gameState.currentPlayer = data.currentPlayer;
    gameState.gameActive = true;
    gameState.winner = null;
    
    updateBoard();
    updateTurnIndicator();
    elements.gameMessage.textContent = '🔄 Game restarted!';
    elements.gameMessage.style.color = '#333';
    elements.restartBtn.disabled = true;
    elements.gameOverModal.classList.remove('active');
    showToast('Game restarted!', 'success');
});

socket.on('opponentLeft', () => {
    gameState.gameActive = false;
    elements.gameMessage.textContent = `⚠️ ${opponentNameStr} left the game!`;
    elements.gameMessage.style.color = '#FF5252';
    updateTurnIndicator();
    showToast('Opponent left the game', 'error');
});

socket.on('error', (message) => {
    showToast(message, 'error');
});

// Initialize
showScreen('menu');
elements.playerNameInput.focus();