import React from 'react';

const Logo = ({ size = 'medium', className = '', showText = true }) => {
  const sizes = {
    small: { width: '32px', height: '32px' },
    medium: { width: '48px', height: '48px' },
    large: { width: '64px', height: '64px' },
    xlarge: { width: '96px', height: '96px' }
  };

  const textSizes = {
    small: '14px',
    medium: '18px',
    large: '20px',
    xlarge: '24px'
  };

  return (
    <div style={{ 
      display: 'flex', 
      alignItems: 'center', 
      gap: showText ? '8px' : '0',
      ...className 
    }}>
      <img 
        src="/logo.svg" 
        alt="Style 404 Logo" 
        style={sizes[size]}
      />
      {showText && (
        <span style={{ 
          fontWeight: 'bold', 
          color: '#2c3e50', 
          fontSize: textSizes[size],
          fontFamily: 'Poppins, sans-serif'  // Modern Google Font
        }}>
          Style 404
        </span>
      )}
    </div>
  );
};

export default Logo;
