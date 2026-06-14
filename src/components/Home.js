import React, { useState, useEffect, useRef } from 'react';
import './Home.css';

function Home({ onCreateRoom, onJoinRoom }) {
  const [roomKey, setRoomKey] = useState('');
  const [duration, setDuration] = useState(30);
  const [activeTab, setActiveTab] = useState('create');
  const [eyePosition, setEyePosition] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const [ghostReaction, setGhostReaction] = useState(null);
  const [easterEggMessage, setEasterEggMessage] = useState('');
  const containerRef = useRef(null);

  const easterEggMessages = [
    "The Ghost swept away the footprints.",
    "Nothing to haunt here.",
    "The Ghost approves.",
    "This room feels quiet.",
    "Message vanished into the fog.",
    "The Ghost is watching over your privacy.",
    "Only humans can read this.",
    "The Ghost forgot this message.",
  ];

  const showRandomEasterEgg = () => {
    if (Math.random() < 0.15) { // 15% chance
      const randomMessage = easterEggMessages[Math.floor(Math.random() * easterEggMessages.length)];
      setEasterEggMessage(randomMessage);
      setTimeout(() => setEasterEggMessage(''), 3000);
    }
  };

  // Blinking animation
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 150);
    }, 4000 + Math.random() * 3000); // Random interval between 4-7 seconds

    return () => clearInterval(blinkInterval);
  }, []);

  // Idle glancing behavior
  useEffect(() => {
    const glanceInterval = setInterval(() => {
      if (Math.random() < 0.2) { // 20% chance to glance
        const glanceX = (Math.random() - 0.5) * 6; // Random glance left/right
        const glanceY = (Math.random() - 0.5) * 4; // Random glance up/down
        setEyePosition({ x: glanceX, y: glanceY });
        
        // Return to center after glance
        setTimeout(() => {
          setEyePosition({ x: 0, y: 0 });
        }, 500 + Math.random() * 500);
      }
    }, 8000 + Math.random() * 4000); // Every 8-12 seconds

    return () => clearInterval(glanceInterval);
  }, []);

  // Eye tracking effect with performance optimization - only pupils move
  useEffect(() => {
    let animationFrameId = null;
    let lastUpdateTime = 0;
    const throttleDelay = 16; // ~60fps

    const handleMouseMove = (e) => {
      const now = Date.now();
      if (now - lastUpdateTime < throttleDelay) {
        if (!animationFrameId) {
          animationFrameId = requestAnimationFrame(() => {
            updateEyePosition(e);
            animationFrameId = null;
          });
        }
        return;
      }

      updateEyePosition(e);
    };

    const updateEyePosition = (e) => {
      if (!containerRef.current) return;

      const container = containerRef.current;
      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      // Calculate distance from center
      const deltaX = e.clientX - centerX;
      const deltaY = e.clientY - centerY;

      // Limit pupil movement to a small radius within eye socket
      const maxMovement = 4; // Smaller movement for pupils only
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      const scale = Math.min(distance / 400, 1);

      const pupilX = (deltaX / distance) * maxMovement * scale || 0;
      const pupilY = (deltaY / distance) * maxMovement * scale || 0;

      setEyePosition({ x: pupilX, y: pupilY });
      lastUpdateTime = Date.now();
    };

    const handleMouseLeave = () => {
      setEyePosition({ x: 0, y: 0 });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, []);

  const handleCreate = (e) => {
    e.preventDefault();
    try {
      // Trigger Ghost reaction
      setGhostReaction('bounce');
      setTimeout(() => setGhostReaction(null), 500);
      
      // Show random Easter egg
      showRandomEasterEgg();
      
      onCreateRoom(duration);
    } catch (error) {
      alert('The Ghost failed to create your room. Please try again.');
      console.error('Room creation error:', error);
    }
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (roomKey.trim()) {
      try {
        onJoinRoom(roomKey.trim());
      } catch (error) {
        alert('The Ghost could not find that room. Please check the key.');
        console.error('Room join error:', error);
      }
    } else {
      alert('The Ghost needs a room key to enter.');
    }
  };

  return (
    <div className="home" ref={containerRef}>
      <div className="ambient-particles">
        {[...Array(8)].map((_, i) => (
          <div 
            key={i} 
            className="particle"
            style={{
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 10}s`,
              animationDuration: `${15 + Math.random() * 10}s`,
            }}
          />
        ))}
      </div>
      <div className="home-container">
        <div className="logo-container">
          <svg 
            className={`ghost-logo ${isBlinking ? 'blinking' : ''} ${ghostReaction || ''}`} 
            viewBox="0 0 100 100" 
            fill="none" 
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M50 10C30 10 15 25 15 45V85C15 88 18 90 20 88C22 86 24 84 26 86C28 88 30 90 32 88C34 86 36 84 38 86C40 88 42 90 44 88C46 86 48 84 50 86C52 84 54 86 56 88C58 90 60 88 62 86C64 84 66 86 68 88C70 90 72 88 74 86C76 84 78 86 80 88C82 90 85 88 85 85V45C85 25 70 10 50 10Z" fill="#00d4ff"/>
            {/* Eye whites (stationary) */}
            <circle cx="35" cy="40" r="8" fill="#ffffff"/>
            <circle cx="65" cy="40" r="8" fill="#ffffff"/>
            {/* Pupils (move with eye tracking) */}
            <g transform={`translate(${eyePosition.x}, ${eyePosition.y})`}>
              <circle className={`pupil ${isBlinking ? 'blink' : ''}`} cx="35" cy="40" r="4" fill="#0a0a0a"/>
              <circle className={`pupil ${isBlinking ? 'blink' : ''}`} cx="65" cy="40" r="4" fill="#0a0a0a"/>
            </g>
            <path d="M40 55C40 55 45 60 50 60C55 60 60 55 60 55" stroke="#0a0a0a" strokeWidth="3" strokeLinecap="round"/>
          </svg>
          {easterEggMessage && (
            <div className="easter-egg-message">
              {easterEggMessage}
            </div>
          )}
        </div>
        <div className="home-title-wrapper">
          <h1 className="home-title">GhostRoom</h1>
        </div>
        <p className="home-subtitle">Private. Temporary. Anonymous.</p>
        
        <div className="tabs">
          <button
            className={`tab ${activeTab === 'create' ? 'active' : ''}`}
            onClick={() => setActiveTab('create')}
          >
            Create Room
          </button>
          <button
            className={`tab ${activeTab === 'join' ? 'active' : ''}`}
            onClick={() => setActiveTab('join')}
          >
            Join Room
          </button>
        </div>

        {activeTab === 'create' ? (
          <form className="room-form" onSubmit={handleCreate}>
            <div className="form-group">
              <label>Room Duration</label>
              <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                <option value={10}>10 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={0}>Unlimited</option>
              </select>
            </div>
            <button type="submit" className="btn-primary">
              Create Room
            </button>
          </form>
        ) : (
          <form className="room-form" onSubmit={handleJoin}>
            <div className="form-group">
              <label>Room Key</label>
              <input
                type="text"
                value={roomKey}
                onChange={(e) => setRoomKey(e.target.value)}
                placeholder="Enter room key (e.g., swift-room-123)"
                required
              />
            </div>
            <button type="submit" className="btn-primary">
              Join Room
            </button>
          </form>
        )}

        <div className="features">
          <div className="feature">
            <span className="feature-icon">🔒</span>
            <span>No accounts required</span>
          </div>
          <div className="feature">
            <span className="feature-icon">💬</span>
            <span>Real-time chat</span>
          </div>
          <div className="feature">
            <span className="feature-icon">⏱️</span>
            <span>Auto-destruct timer</span>
          </div>
          <div className="feature">
            <span className="feature-icon">🗑️</span>
            <span>No message storage</span>
          </div>
          <div className="feature">
            <span className="feature-icon">👁️</span>
            <span>View once messages</span>
          </div>
          <div className="feature">
            <span className="feature-icon">🔐</span>
            <span>End-to-end encryption</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Home;
