import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';
import Home from './components/Home';
import ChatRoom from './components/ChatRoom';
import './App.css';
const socket = io("https://ghostroom-backend-n8rx.onrender.com", {
  transports: ["websocket", "polling"]
});

function App() {
  const [currentRoom, setCurrentRoom] = useState(null);
  const [userId, setUserId] = useState(null);
  const [roomData, setRoomData] = useState(null);
  const [showNicknameModal, setShowNicknameModal] = useState(false);
  const [nickname, setNickname] = useState('');
  const [pendingRoomData, setPendingRoomData] = useState(null);

  const handleCreateRoom = (duration) => {
    socket.emit('create-room', { duration });
  };

  const handleJoinRoom = (roomKey) => {
    socket.emit('join-room', { roomKey });
  };

  const handleLeaveRoom = () => {
    if (currentRoom) {
      socket.emit('leave-room', { roomKey: currentRoom });
    }
    setCurrentRoom(null);
    setUserId(null);
    setRoomData(null);
    setNickname('');
  };

  const handleSetNickname = () => {
    if (pendingRoomData) {
      const trimmedNickname = nickname.trim();
      
      if (trimmedNickname && !validateNickname(trimmedNickname)) {
        alert('The Ghost needs 2-20 characters with only letters, numbers, spaces, hyphens, underscores, or periods.');
        return;
      }
      
      const finalNickname = trimmedNickname || generateAutoNickname();
      socket.emit('set-nickname', { roomKey: pendingRoomData.roomKey, nickname: finalNickname });
      setCurrentRoom(pendingRoomData.roomKey);
      setUserId(pendingRoomData.userId);
      setRoomData({ duration: pendingRoomData.duration, expiresAt: pendingRoomData.expiresAt, messages: pendingRoomData.messages });
      setNickname(finalNickname);
      setShowNicknameModal(false);
      setPendingRoomData(null);
    }
  };

  const handleSkipNickname = () => {
    if (pendingRoomData) {
      const autoNickname = generateAutoNickname();
      socket.emit('set-nickname', { roomKey: pendingRoomData.roomKey, nickname: autoNickname });
      setCurrentRoom(pendingRoomData.roomKey);
      setUserId(pendingRoomData.userId);
      setRoomData({ duration: pendingRoomData.duration, expiresAt: pendingRoomData.expiresAt, messages: pendingRoomData.messages });
      setNickname(autoNickname);
      setShowNicknameModal(false);
      setPendingRoomData(null);
    }
  };

  const generateAutoNickname = () => {
    const adjectives = ['Ghost', 'Shadow', 'Phantom', 'Spirit', 'Mystic', 'Secret', 'Hidden', 'Silent', 'Dark', 'Night'];
    const nouns = ['Walker', 'Seeker', 'Messenger', 'Traveler', 'Whisper', 'Echo', 'Shadow', 'Spirit', 'Ghost', 'Phantom'];
    const numbers = Math.floor(Math.random() * 999);
    const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    return `${adjective}${noun}${numbers}`;
  };

  const validateNickname = (name) => {
    if (!name) return true; // Empty is allowed (will use auto)
    if (name.length > 20) return false;
    if (name.length < 2) return false;
    // Allow letters, numbers, spaces, and basic punctuation
    const validPattern = /^[a-zA-Z0-9\s\-_.]+$/;
    return validPattern.test(name);
  };

  useEffect(() => {
    socket.on('room-created', ({ roomKey, userId, duration, expiresAt }) => {
      setPendingRoomData({ roomKey, userId, duration, expiresAt, messages: [] });
      setShowNicknameModal(true);
      
      // Show random success message
      const successMessages = [
        "A new haunt has been created.",
        "The Ghost found a quiet place.",
        "Room secured by the Ghost.",
      ];
      const randomMessage = successMessages[Math.floor(Math.random() * successMessages.length)];
      // Could display this as a toast notification
    });

    socket.on('room-joined', ({ roomKey, userId, duration, expiresAt, messages }) => {
      setPendingRoomData({ roomKey, userId, duration, expiresAt, messages });
      setShowNicknameModal(true);
    });

    // Check for invite link in URL
    const path = window.location.pathname;
    if (path.startsWith('/room/')) {
      const roomKeyFromUrl = path.replace('/room/', '');
      if (roomKeyFromUrl) {
        handleJoinRoom(roomKeyFromUrl);
      }
    }

    socket.on('room-destroyed', ({ reason }) => {
      alert(`The Ghost closed this room: ${reason}`);
      handleLeaveRoom();
    });

    socket.on('error', ({ message }) => {
      alert(`The Ghost says: ${message}`);
    });

    return () => {
      socket.off('room-created');
      socket.off('room-joined');
      socket.off('room-destroyed');
      socket.off('error');
    };
  }, []);

  return (
    <div className="App">
      {currentRoom ? (
        <ChatRoom
          socket={socket}
          roomKey={currentRoom}
          userId={userId}
          roomData={roomData}
          onLeave={handleLeaveRoom}
          nickname={nickname}
        />
      ) : (
        <Home onCreateRoom={handleCreateRoom} onJoinRoom={handleJoinRoom} />
      )}

      {showNicknameModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-icon">👻</div>
            <h2>The Ghost Asks</h2>
            <p>Choose a name for this room, or let the Ghost create one for you</p>
            <div className="input-wrapper">
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSetNickname();
                  }
                }}
                placeholder="Enter nickname (optional)"
                maxLength={20}
                autoFocus
                className={nickname.length > 0 && !validateNickname(nickname) ? 'invalid' : ''}
              />
              <span className="char-counter">{nickname.length}/20</span>
            </div>
            {nickname.length > 0 && !validateNickname(nickname) && (
              <div className="error-message">
                {nickname.length < 2 ? 'The Ghost needs at least 2 characters' : 'The Ghost only accepts letters, numbers, and basic symbols'}
              </div>
            )}
            <div className="modal-buttons">
              <button onClick={handleSkipNickname} className="btn-secondary">
                Auto-Generate
              </button>
              <button onClick={handleSetNickname} className="btn-primary">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
