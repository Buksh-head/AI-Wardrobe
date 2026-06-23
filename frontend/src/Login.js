import React, { useState } from 'react';
import { Link, useHistory } from 'react-router-dom';
import axios from 'axios';
import Logo from './Logo';

const api = axios.create({ baseURL: process.env.REACT_APP_BACKEND_URL });

const Login = () => {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const history = useHistory();

  const handleSubmit = async e => {
    e.preventDefault();
    try {
      const { data } = await api.post('/api/auth/login', { email, password });
      localStorage.setItem('authToken', data.token); // Use consistent token key
      api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
      history.push('/home');
    } catch (err) {
      alert(err.response?.data?.error || 'Login failed');
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: '60px auto', padding: 30, background: '#f8f9fa',
                  borderRadius: 12, boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
      <div style={{ textAlign: 'center', marginBottom: 40, display: 'flex', justifyContent: 'center' }}>
        <Logo size="xlarge" showText={false} />
      </div>
      <h2 style={{ textAlign: 'center', marginBottom: 20 }}>Log in</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="email" placeholder="Email" required value={email}
          onChange={e => setEmail(e.target.value)}
          style={{ width: '100%', padding: 12, marginBottom: 15, borderRadius: 6 }}
        />
        <input
          type="password" placeholder="Password" required value={password}
          onChange={e => setPassword(e.target.value)}
          style={{ width: '100%', padding: 12, marginBottom: 25, borderRadius: 6 }}
        />
        <button type="submit" style={{ width: '100%', padding: 14, background: '#3498db',
                                       color: '#fff', border: 'none', borderRadius: 8 }}>
          Log in
        </button>
      </form>
      <p style={{ textAlign: 'center', marginTop: 15 }}>
        Don’t have an account? <Link to="/register">Sign up</Link>
      </p>
    </div>
  );
};

export default Login;
