import React, { useState } from 'react';
import { useHistory } from 'react-router-dom';

const API = process.env.REACT_APP_BACKEND_URL;

const BulkUpload = () => {
  const [files, setFiles] = useState([]);
  const [filePreviews, setFilePreviews] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editedGarments, setEditedGarments] = useState([]);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('upload');
  const history = useHistory();

  const isMobile = window.innerWidth <= 768;

  const containerStyle = {
    maxWidth: isMobile ? '95%' : '900px',
    margin: isMobile ? '10px auto' : '40px auto',
    padding: isMobile ? '15px' : '30px',
    backgroundColor: '#f8f9fa',
    borderRadius: '12px',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
    fontFamily: 'Arial, sans-serif'
  };

  const titleStyle = {
    textAlign: 'center',
    color: '#2c3e50',
    marginBottom: '30px',
    fontSize: isMobile ? '24px' : '28px'
  };

  const tabsStyle = {
    display: 'flex',
    borderBottom: '2px solid #ecf0f1',
    marginBottom: '20px',
    gap: '10px'
  };

  const tabStyle = (isActive) => ({
    padding: '12px 20px',
    backgroundColor: isActive ? '#3498db' : '#ecf0f1',
    color: isActive ? 'white' : '#2c3e50',
    border: 'none',
    borderRadius: '8px 8px 0 0',
    cursor: 'pointer',
    fontSize: '16px',
    fontWeight: isActive ? 'bold' : 'normal'
  });

  const inputStyle = {
    width: '100%',
    padding: '12px',
    border: '2px dashed #3498db',
    borderRadius: '8px',
    backgroundColor: '#ecf0f1',
    fontSize: '16px',
    boxSizing: 'border-box'
  };

  const buttonStyle = (disabled = false) => ({
    width: '100%',
    padding: '12px',
    backgroundColor: disabled ? '#bdc3c7' : '#3498db',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: disabled ? 'not-allowed' : 'pointer',
    marginTop: '10px'
  });

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(250px, 1fr))',
    gap: '15px',
    marginBottom: '20px'
  };

  const cardStyle = {
    backgroundColor: 'white',
    borderRadius: '8px',
    padding: '15px',
    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
    border: '1px solid #ecf0f1'
  };

  const imageStyle = {
    width: '100%',
    maxHeight: '200px',
    objectFit: 'cover',
    borderRadius: '8px',
    marginBottom: '10px'
  };

  const labelStyle = {
    display: 'block',
    marginTop: '10px',
    marginBottom: '5px',
    fontWeight: 'bold',
    color: '#2c3e50',
    fontSize: '14px'
  };

  const inputFieldStyle = {
    width: '100%',
    padding: '8px',
    border: '1px solid #bdc3c7',
    borderRadius: '4px',
    fontSize: '14px',
    boxSizing: 'border-box'
  };

  const handleFileSelect = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(selectedFiles);

    // Generate previews
    const previews = selectedFiles.map(file => {
      return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = (event) => {
          resolve({
            fileName: file.name,
            preview: event.target.result
          });
        };
        reader.readAsDataURL(file);
      });
    });

    Promise.all(previews).then(setFilePreviews);
  };

  const handleUpload = async () => {
    if (files.length === 0) return;

    setLoading(true);
    try {
      const formData = new FormData();
      files.forEach(file => formData.append('files', file));

      const token = localStorage.getItem('authToken');
      const response = await fetch(`${API}/bulk-upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        alert(`Upload failed: ${data.error}`);
        return;
      }

      setResult(data);
      setEditedGarments(data.garments.map((item, idx) => ({ ...item.garment, _id: idx })));
      setActiveTab('review');
    } catch (err) {
      console.error('Upload error:', err);
      alert('Upload failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEditGarment = (idx, field, value) => {
    const updated = [...editedGarments];
    updated[idx][field] = value;
    setEditedGarments(updated);
  };

  const handleSaveBulk = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch(`${API}/bulk-garments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ garments: editedGarments })
      });

      const data = await response.json();

      if (!response.ok) {
        alert(`Save failed: ${data.error}`);
        return;
      }

      alert(`Successfully saved ${data.saved} garments!`);
      history.push('/home');
    } catch (err) {
      console.error('Save error:', err);
      alert('Save failed: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={containerStyle}>
      <h1 style={titleStyle}>Bulk Add Clothing Items</h1>

      <div style={tabsStyle}>
        <button
          style={tabStyle(activeTab === 'upload')}
          onClick={() => setActiveTab('upload')}
        >
          Upload ({files.length})
        </button>
        <button
          style={tabStyle(activeTab === 'review')}
          onClick={() => setActiveTab('review')}
          disabled={editedGarments.length === 0}
        >
          Review ({editedGarments.length})
        </button>
      </div>

      {activeTab === 'upload' && (
        <div>
          <label style={labelStyle}>Select Multiple Clothing Items (up to 20)</label>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileSelect}
            style={inputStyle}
            disabled={loading}
          />

          {filePreviews.length > 0 && (
            <div>
              <h3 style={{ marginTop: '20px', color: '#2c3e50' }}>
                Selected ({filePreviews.length})
              </h3>
              <div style={gridStyle}>
                {filePreviews.map((preview, idx) => (
                  <div key={idx} style={cardStyle}>
                    <img src={preview.preview} alt={preview.fileName} style={imageStyle} />
                    <p style={{ fontSize: '12px', color: '#7f8c8d', margin: '5px 0' }}>
                      {preview.fileName}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            style={buttonStyle(files.length === 0 || loading)}
            onClick={handleUpload}
            disabled={files.length === 0 || loading}
          >
            {loading ? 'Analyzing with AI...' : `Analyze ${files.length} Items`}
          </button>
        </div>
      )}

      {activeTab === 'review' && editedGarments.length > 0 && (
        <div>
          <h3 style={{ color: '#2c3e50', marginBottom: '15px' }}>
            Review and Edit Items ({editedGarments.length})
          </h3>

          <div style={gridStyle}>
            {editedGarments.map((garment, idx) => (
              <div key={idx} style={cardStyle}>
                <img src={garment.imageUrl} alt={garment.fileName} style={imageStyle} />

                <label style={labelStyle}>Category</label>
                <input
                  type="text"
                  value={garment.category || ''}
                  onChange={(e) => handleEditGarment(idx, 'category', e.target.value)}
                  style={inputFieldStyle}
                />

                <label style={labelStyle}>Color</label>
                <input
                  type="text"
                  value={garment.color || ''}
                  onChange={(e) => handleEditGarment(idx, 'color', e.target.value)}
                  style={inputFieldStyle}
                />

                <label style={labelStyle}>Material</label>
                <input
                  type="text"
                  value={garment.material || ''}
                  onChange={(e) => handleEditGarment(idx, 'material', e.target.value)}
                  style={inputFieldStyle}
                />

                <label style={labelStyle}>Style</label>
                <input
                  type="text"
                  value={garment.style || ''}
                  onChange={(e) => handleEditGarment(idx, 'style', e.target.value)}
                  style={inputFieldStyle}
                />

                <label style={labelStyle}>Description</label>
                <textarea
                  value={garment.short_description || ''}
                  onChange={(e) => handleEditGarment(idx, 'short_description', e.target.value)}
                  style={{ ...inputFieldStyle, minHeight: '80px', resize: 'vertical' }}
                />
              </div>
            ))}
          </div>

          <button
            style={buttonStyle(editedGarments.length === 0 || saving)}
            onClick={handleSaveBulk}
            disabled={editedGarments.length === 0 || saving}
          >
            {saving ? 'Saving...' : `Save All ${editedGarments.length} Items`}
          </button>
        </div>
      )}
    </div>
  );
};

export default BulkUpload;
