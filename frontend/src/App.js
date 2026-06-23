import React from 'react';
import {
  BrowserRouter as Router,
  Switch,
  Route,
  Redirect,
  Link,
  useLocation
} from 'react-router-dom';

import Login          from './Login';
import Register       from './Register';
import Home           from './Home';
import Profile        from './Profile';
import GarmentUpload  from './GarmentUpload';
import BulkUpload     from './BulkUpload';
import GenerateOutfit from './GenerateOutfit';
import Logo           from './Logo';

function Header() {
  const location = useLocation();
  
  // Hide header on login and register pages
  if (location.pathname === '/login' || location.pathname === '/register') {
    return null;
  }
  
  return (
    <header style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      backgroundColor: '#fff',
      borderBottom: '1px solid #e0e0e0',
      padding: '10px 20px',
      zIndex: 1000,
      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <Link to="/home" style={{ textDecoration: 'none' }}>
          <Logo size="medium" />
        </Link>
      </div>
    </header>
  );
}

function Navigation() {
  const location = useLocation();
  
  // Hide navigation on login and register pages
  if (location.pathname === '/login' || location.pathname === '/register') {
    return null;
  }
  
  return (
    <nav style={{
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      background: '#fff',
      padding: '10px 0',
      boxShadow: '0 -2px 10px rgba(0,0,0,0.1)',
      fontFamily: 'Arial, sans-serif',
      display: 'flex',
      justifyContent: 'space-around',
      alignItems: 'center',
      zIndex: 1000
    }}>
      <Link 
        to="/home" 
        style={{ 
          textDecoration: 'none',
          color: location.pathname === '/home' ? '#007bff' : '#6c757d',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '5px 15px',
          transition: 'color 0.3s'
        }}
      >
        <div style={{
          width: '24px',
          height: '24px',
          marginBottom: '4px',
          background: location.pathname === '/home' ? '#007bff' : '#6c757d',
          maskImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'currentColor\' viewBox=\'0 0 24 24\'%3E%3Cpath d=\'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z\'/%3E%3C/svg%3E")',
          maskRepeat: 'no-repeat',
          maskPosition: 'center',
          maskSize: 'contain'
        }}></div>
        <span style={{ fontSize: '12px', fontWeight: '500' }}>Home</span>
      </Link>
      
      <Link 
        to="/upload" 
        style={{ 
          textDecoration: 'none',
          color: location.pathname === '/upload' ? '#007bff' : '#6c757d',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '5px 15px',
          transition: 'color 0.3s'
        }}
      >
        <div style={{
          width: '24px',
          height: '24px',
          marginBottom: '4px',
          background: location.pathname === '/upload' ? '#007bff' : '#6c757d',
          maskImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'currentColor\' viewBox=\'0 0 24 24\'%3E%3Cpath d=\'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z\'/%3E%3C/svg%3E")',
          maskRepeat: 'no-repeat',
          maskPosition: 'center',
          maskSize: 'contain'
        }}></div>
        <span style={{ fontSize: '12px', fontWeight: '500' }}>Add Item</span>
      </Link>
      
      <Link 
        to="/generate-outfit" 
        style={{ 
          textDecoration: 'none',
          color: location.pathname === '/generate-outfit' ? '#007bff' : '#6c757d',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '5px 15px',
          transition: 'color 0.3s'
        }}
      >
        <div style={{
          width: '24px',
          height: '24px',
          marginBottom: '4px',
          background: location.pathname === '/generate-outfit' ? '#007bff' : '#6c757d',
          maskImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'currentColor\' viewBox=\'0 0 24 24\'%3E%3Cpath d=\'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.94-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z\'/%3E%3C/svg%3E")',
          maskRepeat: 'no-repeat',
          maskPosition: 'center',
          maskSize: 'contain'
        }}></div>
        <span style={{ fontSize: '12px', fontWeight: '500' }}>Generate</span>
      </Link>
      
      <Link 
        to="/profile" 
        style={{ 
          textDecoration: 'none',
          color: location.pathname === '/profile' ? '#007bff' : '#6c757d',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '5px 15px',
          transition: 'color 0.3s'
        }}
      >
        <div style={{
          width: '24px',
          height: '24px',
          marginBottom: '4px',
          background: location.pathname === '/profile' ? '#007bff' : '#6c757d',
          maskImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'currentColor\' viewBox=\'0 0 24 24\'%3E%3Cpath d=\'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z\'/%3E%3C/svg%3E")',
          maskRepeat: 'no-repeat',
          maskPosition: 'center',
          maskSize: 'contain'
        }}></div>
        <span style={{ fontSize: '12px', fontWeight: '500' }}>Profile</span>
      </Link>
    </nav>
  );
}

export default function App() {
  return (
    <Router>
      <div style={{ paddingBottom: '80px', paddingTop: '70px', minHeight: '100vh' }}>
        <Header />
        <Navigation />

        <Switch>
          <Route path="/login"    component={Login} />
          <Route path="/register" component={Register} />
          <Route path="/home"     component={Home} />
          <Route path="/upload"   component={GarmentUpload} />
          <Route path="/bulk-upload" component={BulkUpload} />
          <Route path="/generate-outfit" component={GenerateOutfit} />
          <Route path="/profile"  component={Profile} />

          {/* Redirect root to /login */}
          <Redirect exact from="/" to="/login" />

          {/* 404 catch-all */}
          <Route render={() => (
            <div style={{ 
              padding: '20px', 
              fontFamily: 'Arial, sans-serif',
              textAlign: 'center'
            }}>
              <Logo size="large" />
              <h2 style={{ marginTop: '20px', color: '#666' }}>
                404 – Page Not Found
              </h2>
              <p style={{ color: '#888' }}>
                The page you're looking for doesn't exist.
              </p>
            </div>
          )}/>
        </Switch>
      </div>
    </Router>
  );
}
