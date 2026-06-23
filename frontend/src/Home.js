import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import Logo from './Logo';

const api = axios.create({ baseURL: process.env.REACT_APP_BACKEND_URL });
const API = process.env.REACT_APP_BACKEND_URL;

const Home = () => {
  const [garments, setGarments] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const token = localStorage.getItem('authToken'); // Use consistent token key
        const res  = await fetch(`${API}/garments`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });
        if (!res.ok) throw new Error(`Server responded ${res.status}`);
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Unknown error');
        setGarments(data.garments);
      } catch (err) {
        console.error('Failed to load garments:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <p style={{ padding: 20 }}>Loading…</p>;
  if (error)   return <p style={{ padding: 20, color: 'red' }}>Error: {error}</p>;
  if (!garments.length) return (
    <div style={{ padding: 20, textAlign: 'center' }}>
      <div style={{ marginBottom: 20 }}>
        <Logo size="large" />
      </div>
      <p style={{ color: '#666', marginBottom: 20 }}>No uploads yet.</p>
      <p style={{ color: '#888', fontSize: '14px', marginBottom: 30 }}>
        Start building your AI-powered wardrobe by uploading your first garment!
      </p>
      <div style={{ display: 'flex', gap: 15, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link 
          to="/upload"
          style={{
            padding: '12px 30px',
            backgroundColor: '#3498db',
            color: 'white',
            textDecoration: 'none',
            borderRadius: '8px',
            fontSize: '16px',
            fontWeight: 'bold'
          }}
        >
          Single Upload
        </Link>
        <Link 
          to="/bulk-upload"
          style={{
            padding: '12px 30px',
            backgroundColor: '#27ae60',
            color: 'white',
            textDecoration: 'none',
            borderRadius: '8px',
            fontSize: '16px',
            fontWeight: 'bold'
          }}
        >
          Bulk Upload (Multiple Items)
        </Link>
      </div>
    </div>
  );

  return (
    <div style={{ padding: 20, fontFamily: 'Arial, sans-serif' }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
        gap: 10,
        flexWrap: 'wrap'
      }}>
        <h2 style={{ margin: 0 }}>Your Uploaded Garments</h2>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link 
            to="/upload"
            style={{
              padding: '10px 20px',
              backgroundColor: '#3498db',
              color: 'white',
              textDecoration: 'none',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
          >
            Single Upload
          </Link>
          <Link 
            to="/bulk-upload"
            style={{
              padding: '10px 20px',
              backgroundColor: '#27ae60',
              color: 'white',
              textDecoration: 'none',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
          >
            Bulk Upload
          </Link>
        </div>
      </div>
      <div style={{
        display:             'grid',
        gridTemplateColumns: 'repeat(auto-fill, 150px)',
        justifyContent:      'center',
        gap:                 10,
        marginTop:           20
      }}>
        {garments.map(g => (
          <div key={g.id} style={{
            width:         150,
            background:    '#fff',
            borderRadius:  8,
            boxShadow:     '0 2px 4px rgba(0,0,0,0.1)',
            overflow:      'hidden',
            display:       'flex',
            flexDirection: 'column'
          }}>
            <img
              src={`${API}${g.imageUrl}`}
              alt={g.category}
              style={{
                width:      150,
                height:     150,
                objectFit: 'cover'
              }}
            />
            <div style={{
              padding:   '6px',
              fontSize:  12,
              lineHeight:'1.4',
              flexGrow:  1
            }}>
              <div><strong style={{ textTransform: 'capitalize' }}>Category:</strong> {g.category}</div>
              <div><strong>Colour:</strong> {g.color}</div>
              <div><strong>Material:</strong> {g.material}</div>
              <div><strong>Style:</strong> {g.style}</div>
              <div><strong>Temp range:</strong> {g.temp_min}°C – {g.temp_max}°C</div>
              <div style={{ marginTop: '6px', fontSize: 10, color: '#666' }}>
                Uploaded: {new Date(g.created_at).toLocaleString()}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Home;