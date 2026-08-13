const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
        credentials: true
    },
    transports: ['websocket', 'polling'],
    allowEIO3: true
});

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'games.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initialize games.json if it doesn't exist
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '{}', 'utf8');
}

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Basic route for health check
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        message: 'Tic-Tac-Toe server is running',
        timestamp: new Date().toISOString()
    });
});

// Game rooms storage
const gameRooms = new Map();

// Save games to JSON file
function saveGames() {
    try {
        const gamesData = {};
        gameRooms.forEach((room, roomCode) => {
            if (room.players.length > 0) {
                gamesData[roomCode] = {
                    board: room.board,
                    currentPlayer: room.currentPlayer,
                    players: room.players,
                    playerNames: room.playerNames,
                    gameActive: room.gameActive,
                    winner: room.winner,
                    createdAt: room.createdAt
                };
            }
        });
        fs.writeFileSync(DATA_FILE, JSON.stringify(gamesData, null, 2), 'utf8');
    } catch (error) {
        console.error('Error saving games:', error);
    }
}

// Generate unique room code
function generateRoomCode() {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    do {
        code = '';
        for (let i = 0; i < 6; i++) {
            code += characters.charAt(Math.floor(Math.random() * characters.length));
        }
    } while (gameRooms.has(code));
    return code;
}

// Create new game room
function createGameRoom() {
    return {
        board: Array(9).fill(null),
        currentPlayer: 'X',
        players: [],
        playerNames: {},
        gameActive: false,
        winner: null,
        createdAt: new Date().toISOString()
    };
}

// Check for winner
function checkWinner(board) {
    const winPatterns = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
        [0, 4, 8], [2, 4, 6]             // Diagonals
    ];

    for (const pattern of winPatterns) {
        const [a, b, c] = pattern;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return { winner: board[a], pattern };
        }
    }

    if (board.every(cell => cell !== null)) {
        return { winner: 'draw', pattern: null };
    }

    return null;
}

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('New client connected:', socket.id);

    // Create a new game room
    socket.on('createRoom', (data) => {
        try {
            const playerName = data.playerName || 'Player 1';
            const roomCode = generateRoomCode();
            const gameRoom = createGameRoom();
            
            socket.playerSymbol = 'X';
            socket.playerName = playerName;
            gameRoom.players.push({ id: socket.id, symbol: 'X', name: playerName });
            gameRoom.playerNames.X = playerName;
            gameRooms.set(roomCode, gameRoom);
            
            socket.join(roomCode);
            socket.emit('roomCreated', { roomCode, symbol: 'X' });
            
            console.log(`Room ${roomCode} created by ${playerName} (${socket.id})`);
            saveGames();
        } catch (error) {
            console.error('Error creating room:', error);
            socket.emit('error', 'Failed to create room');
        }
    });

    // Join an existing game room
    socket.on('joinRoom', (data) => {
        try {
            const { roomCode, playerName } = data;
            const normalizedCode = roomCode.toUpperCase().trim();
            const gameRoom = gameRooms.get(normalizedCode);
            
            if (!gameRoom) {
                socket.emit('error', 'Room not found. Please check the code.');
                return;
            }
            
            if (gameRoom.players.length >= 2) {
                socket.emit('error', 'Room is full. Please create a new game.');
                return;
            }
            
            socket.playerSymbol = 'O';
            socket.playerName = playerName || 'Player 2';
            gameRoom.players.push({ id: socket.id, symbol: 'O', name: socket.playerName });
            gameRoom.playerNames.O = socket.playerName;
            gameRoom.gameActive = true;
            
            socket.join(normalizedCode);
            socket.emit('roomJoined', { roomCode: normalizedCode, symbol: 'O' });
            
            // Notify both players that game can start
            io.to(normalizedCode).emit('gameStart', {
                board: gameRoom.board,
                currentPlayer: gameRoom.currentPlayer,
                players: gameRoom.players.map(p => ({ symbol: p.symbol, name: p.name })),
                playerNames: gameRoom.playerNames
            });
            
            console.log(`${socket.playerName} joined room ${normalizedCode}`);
            saveGames();
        } catch (error) {
            console.error('Error joining room:', error);
            socket.emit('error', 'Failed to join room');
        }
    });

    // Handle player move
    socket.on('makeMove', (data) => {
        try {
            const { roomCode, position } = data;
            const gameRoom = gameRooms.get(roomCode);
            
            if (!gameRoom) {
                socket.emit('error', 'Game room not found');
                return;
            }
            
            if (!gameRoom.gameActive) {
                socket.emit('error', 'Game is not active');
                return;
            }
            
            if (position === undefined || position < 0 || position > 8) {
                socket.emit('error', 'Invalid move position');
                return;
            }
            
            if (gameRoom.board[position] !== null) {
                socket.emit('error', 'This cell is already taken');
                return;
            }
            
            if (gameRoom.currentPlayer !== socket.playerSymbol) {
                socket.emit('error', 'It is not your turn');
                return;
            }
            
            if (gameRoom.winner) {
                socket.emit('error', 'Game is already over');
                return;
            }
            
            // Make the move
            gameRoom.board[position] = socket.playerSymbol;
            
            // Check for winner
            const result = checkWinner(gameRoom.board);
            if (result) {
                gameRoom.winner = result.winner;
                gameRoom.gameActive = false;
                
                // Get winner name
                let winnerName = 'Unknown';
                if (result.winner === 'draw') {
                    winnerName = 'Draw';
                } else {
                    winnerName = gameRoom.playerNames[result.winner] || result.winner;
                }
                
                io.to(roomCode).emit('gameOver', {
                    board: gameRoom.board,
                    winner: result.winner,
                    winnerName: winnerName,
                    pattern: result.pattern
                });
                
                console.log(`Game over in room ${roomCode}. Winner: ${winnerName}`);
            } else {
                // Switch player
                gameRoom.currentPlayer = gameRoom.currentPlayer === 'X' ? 'O' : 'X';
                
                io.to(roomCode).emit('moveMade', {
                    board: gameRoom.board,
                    currentPlayer: gameRoom.currentPlayer,
                    position: position,
                    player: socket.playerSymbol,
                    playerName: socket.playerName
                });
            }
            
            saveGames();
        } catch (error) {
            console.error('Error making move:', error);
            socket.emit('error', 'Failed to make move');
        }
    });

    // Restart game
    socket.on('restartGame', (roomCode) => {
        try {
            const gameRoom = gameRooms.get(roomCode);
            
            if (!gameRoom) {
                socket.emit('error', 'Game room not found');
                return;
            }
            
            gameRoom.board = Array(9).fill(null);
            gameRoom.currentPlayer = 'X';
            gameRoom.gameActive = true;
            gameRoom.winner = null;
            
            io.to(roomCode).emit('gameRestarted', {
                board: gameRoom.board,
                currentPlayer: gameRoom.currentPlayer,
                playerNames: gameRoom.playerNames
            });
            
            saveGames();
        } catch (error) {
            console.error('Error restarting game:', error);
            socket.emit('error', 'Failed to restart game');
        }
    });

    // Leave room
    socket.on('leaveRoom', (roomCode) => {
        try {
            const gameRoom = gameRooms.get(roomCode);
            
            if (!gameRoom) return;
            
            const playerIndex = gameRoom.players.findIndex(p => p.id === socket.id);
            
            if (playerIndex !== -1) {
                gameRoom.players.splice(playerIndex, 1);
                socket.leave(roomCode);
                
                if (gameRoom.players.length === 0) {
                    gameRooms.delete(roomCode);
                    console.log(`Room ${roomCode} deleted (empty)`);
                } else {
                    gameRoom.gameActive = false;
                    io.to(roomCode).emit('opponentLeft');
                    console.log(`${socket.playerName || 'Player'} left room ${roomCode}`);
                }
                
                saveGames();
            }
        } catch (error) {
            console.error('Error leaving room:', error);
        }
    });

    // Handle disconnect
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
        
        gameRooms.forEach((room, roomCode) => {
            const playerIndex = room.players.findIndex(p => p.id === socket.id);
            
            if (playerIndex !== -1) {
                room.players.splice(playerIndex, 1);
                
                if (room.players.length === 0) {
                    gameRooms.delete(roomCode);
                    console.log(`Room ${roomCode} deleted (empty)`);
                } else {
                    room.gameActive = false;
                    io.to(roomCode).emit('opponentLeft');
                    console.log(`${socket.playerName || 'Player'} left room ${roomCode}`);
                }
                
                saveGames();
            }
        });
    });
});

// Start server
server.listen(PORT, '0.0.0.0', () => {
    console.log(`🎮 Tic-Tac-Toe server running on port ${PORT}`);
    console.log(`📍 Local: http://localhost:${PORT}`);
    console.log('Press Ctrl+C to stop the server');
});