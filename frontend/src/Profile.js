import React, { useState, useEffect } from 'react';
import { useHistory } from 'react-router-dom';

const Profile = () => {
  const history = useHistory();
  const [userEmail, setUserEmail] = useState('');

  useEffect(() => {
    // Get user email from JWT token
    const token = localStorage.getItem('authToken');
    if (token) {
      try {
        // Decode JWT token to get user info
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserEmail(payload.email || 'User');
      } catch (error) {
        console.error('Error decoding token:', error);
        setUserEmail('User');
      }
    }
  }, []);

  const handleLogout = () => {
    // Clear authentication data
    localStorage.removeItem('authToken');
    
    // Redirect to login page
    history.push('/login');
  };

  return (
  <div style={{
    maxWidth: '500px',
    margin: '40px auto',
    fontFamily: 'Arial, sans-serif'
  }}>
    <div style={{ textAlign: 'center' }}>
      <img
        src="https://i.pravatar.cc/100"
        alt="Avatar"
        style={{
          width: '100px', height: '100px',
          borderRadius: '50%', marginBottom: '10px'
        }}
      />
      <h3>{userEmail}</h3>
      <button style={{
        padding: '6px 12px', fontSize: '14px',
        border: '1px solid #3498db', background: '#fff',
        borderRadius: '4px', cursor: 'pointer'
      }}>Edit Profile</button>
    </div>

    <div style={{
      display: 'flex',
      justifyContent: 'space-around',
      marginTop: '20px'
    }}>
      {['Followers','Posts','Following'].map(label => (
        <div key={label} style={{ textAlign: 'center' }}>
          <strong>0</strong><br/>
          <small>{label}</small>
        </div>
      ))}
    </div>

    <ul style={{ listStyle: 'none', padding: 0, marginTop: '30px' }}>
      {['My Favourites','My Collections','My Privacy','Settings'].map(item => (
        <li key={item} style={{
          padding: '12px 0',
          borderBottom: '1px solid #eee',
          display: 'flex',
          justifyContent: 'space-between',
          cursor: 'pointer'
        }}>
          <span>{item}</span>
          <span>›</span>
        </li>
      ))}
      
      {/* Logout Button */}
      <li 
        onClick={handleLogout}
        style={{
          padding: '12px 0',
          borderBottom: '1px solid #eee',
          display: 'flex',
          justifyContent: 'space-between',
          cursor: 'pointer',
          color: '#e74c3c',
          fontWeight: 'bold'
        }}
      >
        <span>Logout</span>
        <span>›</span>
      </li>
    </ul>
  </div>
);
};

export default Profile;
