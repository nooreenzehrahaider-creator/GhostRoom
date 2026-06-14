import React, { useState, useEffect, useRef } from 'react';
import './ChatRoom.css';

function ChatRoom({ socket, roomKey, userId, roomData, onLeave, nickname }) {
  const [messages, setMessages] = useState(roomData?.messages || []);
  const [newMessage, setNewMessage] = useState('');
  const [timeLeft, setTimeLeft] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connected');
  const [viewOnce, setViewOnce] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [viewedMessages, setViewedMessages] = useState(new Set());
  const [permanentlyBlurredMessages, setPermanentlyBlurredMessages] = useState(new Set());
  const [messageTimers, setMessageTimers] = useState({});
  const [userNicknames, setUserNicknames] = useState({ [userId]: nickname });
  const [hiddenUsers, setHiddenUsers] = useState(new Set());
  const [roomUsers, setRoomUsers] = useState([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [recentEmojis, setRecentEmojis] = useState([]);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const emojiPickerRef = useRef(null);

  // Scroll to bottom of messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, hiddenUsers]);

  // Timer countdown
  useEffect(() => {
    if (roomData?.expiresAt) {
      const updateTimeLeft = () => {
        const now = Date.now();
        const expiresAt = roomData.expiresAt;
        const diff = expiresAt - now;

        if (diff <= 0) {
          setTimeLeft('Expired');
        } else {
          const minutes = Math.floor(diff / 60000);
          const seconds = Math.floor((diff % 60000) / 1000);
          setTimeLeft(`${minutes}:${seconds.toString().padStart(2, '0')}`);
        }
      };

      updateTimeLeft();
      const interval = setInterval(updateTimeLeft, 1000);
      return () => clearInterval(interval);
    } else {
      setTimeLeft('Unlimited');
    }
  }, [roomData]);

  // Initialize room users with current user
  useEffect(() => {
    setRoomUsers([userId]);
  }, [userId]);

  // Socket event listeners
  useEffect(() => {
    socket.on('message', (message) => {
      setMessages((prev) => [...prev, message]);
    });

    socket.on('message-deleted', ({ messageId, viewedBy }) => {
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      // If this was a view-once message, update the viewed state
      if (viewedBy) {
        setViewedMessages(prev => new Set([...prev, messageId]));
      }
    });

    socket.on('message-viewed-by-recipient', ({ messageId, viewedBy }) => {
      setViewedMessages(prev => new Set([...prev, messageId]));
      // Optionally show a notification that message was viewed
    });

    socket.on('user-joined', ({ userId }) => {
      setRoomUsers(prev => [...prev, userId]);
      setMessages((prev) => [
        ...prev,
        {
          id: `system-${Date.now()}`,
          type: 'system',
          content: `User joined`,
          timestamp: Date.now(),
        },
      ]);
    });

    socket.on('user-left', ({ userId }) => {
      setRoomUsers(prev => prev.filter(id => id !== userId));
      setMessages((prev) => [
        ...prev,
        {
          id: `system-${Date.now()}`,
          type: 'system',
          content: `User left`,
          timestamp: Date.now(),
        },
      ]);
    });

    socket.on('room-destroyed', ({ reason }) => {
      alert(`Room closed: ${reason}`);
      onLeave();
    });

    socket.on('connect', () => setConnectionStatus('connected'));
    socket.on('disconnect', () => setConnectionStatus('disconnected'));

    socket.on('timer-extended', ({ newDuration, newExpiresAt }) => {
      setRoomData((prev) => ({
        ...prev,
        duration: newDuration,
        expiresAt: newExpiresAt,
      }));
    });

    socket.on('message-viewed-confirmed', ({ messageId }) => {
      setViewedMessages((prev) => new Set([...prev, messageId]));
    });

    socket.on('user-nickname-updated', ({ userId: updatedUserId, nickname: updatedNickname }) => {
      setUserNicknames((prev) => ({
        ...prev,
        [updatedUserId]: updatedNickname
      }));
    });

    return () => {
      socket.off('message');
      socket.off('message-deleted');
      socket.off('user-joined');
      socket.off('user-left');
      socket.off('room-destroyed');
      socket.off('connect');
      socket.off('disconnect');
      socket.off('timer-extended');
      socket.off('message-viewed-confirmed');
      socket.off('user-nickname-updated');
    };
  }, [socket]);

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const convertFileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = (error) => reject(error);
    });
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    
    if (selectedFile) {
      try {
        const base64 = await convertFileToBase64(selectedFile);
        const fileType = selectedFile.type.startsWith('image/') ? 'image' : 'file';
        
        socket.emit('send-message', {
          roomKey,
          message: base64,
          type: fileType,
          viewOnce,
          fileName: selectedFile.name,
          fileType: selectedFile.type
        });
        
        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        setViewOnce(false);
      } catch (error) {
        alert('Error uploading file');
      }
    } else if (newMessage.trim()) {
      socket.emit('send-message', {
        roomKey,
        message: newMessage,
        type: 'text',
        viewOnce,
      });
      setNewMessage('');
      setViewOnce(false);
    }
  };

  const handleLeave = () => {
    setSelectedFile(null);
    setNewMessage('');
    setViewOnce(false);
    onLeave();
  };

  const handleExtendTimer = () => {
    socket.emit('extend-timer', { roomKey });
  };

  const handleViewOnceMessage = (messageId) => {
    if (!viewedMessages.has(messageId)) {
      setViewedMessages(prev => new Set([...prev, messageId]));
      socket.emit('message-viewed', { roomKey, messageId });
      
      // Start 7-second timer to permanently blur the message
      const timerId = setTimeout(() => {
        setPermanentlyBlurredMessages(prev => new Set([...prev, messageId]));
        setMessageTimers(prev => {
          const newTimers = { ...prev };
          delete newTimers[messageId];
          return newTimers;
        });
        
        // Show Easter egg message
        if (Math.random() < 0.3) {
          const easterEggs = [
            "The Ghost erased the evidence.",
            "Message vanished into the fog.",
            "The Ghost forgot this message.",
          ];
          const randomEgg = easterEggs[Math.floor(Math.random() * easterEggs.length)];
          // Could add a temporary message display here
        }
      }, 7000);
      
      setMessageTimers(prev => ({ ...prev, [messageId]: timerId }));
    }
  };

  const handleRightClick = (e, message) => {
    if (message.viewOnce && viewedMessages.has(message.id)) {
      e.preventDefault();
      alert('The Ghost protects your privacy. Screenshots are disabled.');
    }
  };

  const handleCopyInviteLink = () => {
    const inviteLink = `${window.location.origin}/room/${roomKey}`;
    navigator.clipboard.writeText(inviteLink).then(() => {
      alert('The Ghost copied your invite link.');
    }).catch(() => {
      alert('The Ghost failed to copy the link.');
    });
  };

  const handleHideUser = (userIdToHide) => {
    setHiddenUsers(prev => new Set([...prev, userIdToHide]));
  };

  const handleUnhideUser = (userIdToUnhide) => {
    setHiddenUsers(prev => {
      const newSet = new Set(prev);
      newSet.delete(userIdToUnhide);
      return newSet;
    });
  };

  // Close emoji picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };

    if (showEmojiPicker) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showEmojiPicker]);

  const commonEmojis = ['😀', '😂', '😍', '🥰', '😎', '🤔', '😢', '😡', '👍', '👎', '❤️', '💔', '🔥', '✨', '🎉', '👻', '💀', '🤖', '👋', '🙏'];

  const handleEmojiClick = (emoji) => {
    setNewMessage(prev => prev + emoji);
    setRecentEmojis(prev => {
      const updated = [emoji, ...prev.filter(e => e !== emoji)].slice(0, 8);
      return updated;
    });
    setShowEmojiPicker(false);
  };

  // Cleanup on component unmount
  useEffect(() => {
    return () => {
      setSelectedFile(null);
      setNewMessage('');
      setViewOnce(false);
      // Clear all message timers
      Object.values(messageTimers).forEach(timerId => clearTimeout(timerId));
    };
  }, [messageTimers]);

  const [showGhostTooltip, setShowGhostTooltip] = useState(false);

  return (
    <div className="chat-room">
      <header className="chat-header">
        <div className="header-info">
          <div 
            className="ghost-logo-wrapper"
            onMouseEnter={() => setShowGhostTooltip(true)}
            onMouseLeave={() => setShowGhostTooltip(false)}
          >
            <svg className="ghost-logo blindfolded" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M50 10C30 10 15 25 15 45V85C15 88 18 90 20 88C22 86 24 84 26 86C28 88 30 90 32 88C34 86 36 84 38 86C40 88 42 90 44 88C46 86 48 84 50 86C52 84 54 86 56 88C58 90 60 88 62 86C64 84 66 86 68 88C70 90 72 88 74 86C76 84 78 86 80 88C82 90 85 88 85 85V45C85 25 70 10 50 10Z" fill="#00d4ff"/>
              {/* Eye whites (stationary) */}
              <circle cx="35" cy="40" r="8" fill="#ffffff"/>
              <circle cx="65" cy="40" r="8" fill="#ffffff"/>
              {/* Pupils (stationary) */}
              <circle cx="35" cy="40" r="4" fill="#0a0a0a"/>
              <circle cx="65" cy="40" r="4" fill="#0a0a0a"/>
              {/* Blindfold - wider with folds and shading */}
              <path d="M15 34L85 34L85 46L15 46Z" fill="#1a1a2e" stroke="#333" strokeWidth="2"/>
              {/* Blindfold folds */}
              <path d="M30 34L28 46" stroke="#2a2a4e" strokeWidth="1.5" opacity="0.5"/>
              <path d="M50 34L48 46" stroke="#2a2a4e" strokeWidth="1.5" opacity="0.5"/>
              <path d="M70 34L68 46" stroke="#2a2a4e" strokeWidth="1.5" opacity="0.5"/>
              {/* Blindfold tie strings */}
              <path d="M15 38L8 32" stroke="#333" strokeWidth="3" strokeLinecap="round"/>
              <path d="M15 42L8 48" stroke="#333" strokeWidth="3" strokeLinecap="round"/>
              <path d="M85 38L92 32" stroke="#333" strokeWidth="3" strokeLinecap="round"/>
              <path d="M85 42L92 48" stroke="#333" strokeWidth="3" strokeLinecap="round"/>
              {/* Blindfold shadow for depth */}
              <path d="M15 46L85 46L85 48L15 48Z" fill="#0a0a0a" opacity="0.3"/>
              {/* Ghost smile */}
              <path d="M40 55C40 55 45 60 50 60C55 60 60 55 60 55" stroke="#0a0a0a" strokeWidth="3" strokeLinecap="round"/>
            </svg>
            {showGhostTooltip && (
              <div className="ghost-tooltip">
                <p>The Ghost can't see your chats.</p>
                <p className="tooltip-sub">Privacy means privacy.</p>
              </div>
            )}
          </div>
          <h2>{roomKey}</h2>
          <div className="room-meta">
            <span className={`status ${connectionStatus}`}>
              {connectionStatus}
            </span>
            <span className="timer">⏱️ {timeLeft}</span>
            {timeLeft && timeLeft !== 'Unlimited' && timeLeft !== 'Expired' && (() => {
              const [minutes, seconds] = timeLeft.split(':').map(Number);
              const totalSeconds = minutes * 60 + seconds;
              return totalSeconds <= 300 && totalSeconds > 0;
            })() && (
              <button className="btn-extend" onClick={handleExtendTimer}>
                +5 min
              </button>
            )}
            <button className="btn-copy-link" onClick={handleCopyInviteLink}>
              🔗 Share
            </button>
          </div>
        </div>
        <button className="btn-leave" onClick={handleLeave}>
          Leave
        </button>
      </header>

      {hiddenUsers.size > 0 && (
        <div className="hidden-users-bar">
          <span className="hidden-users-label">
            Hidden users: {hiddenUsers.size}
          </span>
          <div className="hidden-users-list">
            {Array.from(hiddenUsers).map((hiddenUserId) => (
              <span key={hiddenUserId} className="hidden-user-tag">
                {userNicknames[hiddenUserId] || 'Unknown'}
                <button
                  onClick={() => handleUnhideUser(hiddenUserId)}
                  className="btn-unhide"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="messages-container">
     
        {messages.filter(message => !hiddenUsers.has(message.userId)).map((message) => (
          <div
            key={message.id}
            className={`message ${
              message.userId === userId ? 'own' : 'other'
            } ${message.type === 'system' ? 'system' : ''} ${
              message.viewOnce ? 'view-once' : ''
            } ${message.viewOnce && !viewedMessages.has(message.id) ? 'blurred' : ''} ${
              permanentlyBlurredMessages.has(message.id) ? 'permanently-blurred' : ''
            }`}
            onClick={() => message.viewOnce && !viewedMessages.has(message.id) && !permanentlyBlurredMessages.has(message.id) && handleViewOnceMessage(message.id)}
            onContextMenu={(e) => handleRightClick(e, message)}
          >
            {message.type === 'system' ? (
              <span className="system-message">{message.content}</span>
            ) : (
              <>
                <span className="message-sender">
                  {userNicknames[message.userId] || 'Anonymous'}
                  {message.userId !== userId && (
                    <button
                      className="btn-hide-user"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleHideUser(message.userId);
                      }}
                      title="Hide messages from this user"
                    >
                      🚫
                    </button>
                  )}
                </span>
                {message.type === 'image' ? (
                  <img
                    src={message.content}
                    alt={message.fileName || 'Image'}
                    className="message-image"
                  />
                ) : message.type === 'file' ? (
                  <div className="message-file">
                    <span className="file-icon">📎</span>
                    <span className="file-name">{message.fileName || 'File'}</span>
                    <span className="privacy-indicator">
                      {Math.random() < 0.3 ? 'The Ghost shredded the file.' : 'The Ghost destroyed this file'}
                    </span>
                  </div>
                ) : (
                  <span className="message-content">{message.content}</span>
                )}
                {message.viewOnce && (
                  <span className="view-once-badge">
                    {permanentlyBlurredMessages.has(message.id) ? '🔒 The Ghost forgot this' : '👁️ View Once'}
                  </span>
                )}
                <span className="message-time">
                  {new Date(message.timestamp).toLocaleTimeString()}
                </span>
              </>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form className="message-form" onSubmit={handleSendMessage}>
        <div className="form-actions">
          <button
            type="button"
            className="btn-attach"
            onClick={() => fileInputRef.current?.click()}
            title="Attach file"
          >
            📎
          </button>
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelect}
            style={{ display: 'none' }}
            accept="image/*,*/*"
          />
          <button
            type="button"
            className="btn-emoji"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            title="Add emoji"
          >
            😊
          </button>
          <button
            type="button"
            className={`btn-view-once ${viewOnce ? 'active' : ''}`}
            onClick={() => setViewOnce(!viewOnce)}
            title={viewOnce ? 'Disable view once' : 'Enable view once'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="12" cy="12" r="3" fill="currentColor"/>
              {viewOnce && (
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              )}
            </svg>
            <span className="btn-text">View Once</span>
          </button>
        </div>
        {showEmojiPicker && (
          <div className="emoji-picker" ref={emojiPickerRef}>
            {recentEmojis.length > 0 && (
              <div className="emoji-section">
                <div className="emoji-section-title">Recent</div>
                <div className="emoji-grid">
                  {recentEmojis.map((emoji, index) => (
                    <button
                      key={`recent-${index}`}
                      type="button"
                      className="emoji-button"
                      onClick={() => handleEmojiClick(emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="emoji-section">
              <div className="emoji-section-title">Common</div>
              <div className="emoji-grid">
                {commonEmojis.map((emoji, index) => (
                  <button
                    key={`common-${index}`}
                    type="button"
                    className="emoji-button"
                    onClick={() => handleEmojiClick(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {selectedFile && (
          <div className="selected-file">
            <span>📎 {selectedFile.name}</span>
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                if (fileInputRef.current) {
                  fileInputRef.current.value = '';
                }
              }}
            >
              ✕
            </button>
          </div>
        )}
        <div className="input-row">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newMessage.trim()) {
                e.preventDefault();
                document.querySelector('.input-row button').click();
              }
            }}
            placeholder="Type a message..."
            maxLength={1000}
          />
          <button type="submit" disabled={!newMessage.trim() && !selectedFile}>
            Send
          </button>
        </div>
      </form>
    </div>
  );
}

export default ChatRoom;
