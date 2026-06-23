import React, { useState } from 'react';
import { useHistory, Link } from 'react-router-dom';

const API = process.env.REACT_APP_BACKEND_URL;

const GarmentUpload = () => {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editedGarment, setEditedGarment] = useState(null);
  const [saving, setSaving] = useState(false);
  const history = useHistory();

  // Responsive styles
  const isMobile = window.innerWidth <= 768;
  const containerStyle = {
    maxWidth: isMobile ? '95%' : '600px',
    margin: isMobile ? '10px auto' : '40px auto',
    padding: isMobile ? '15px' : '30px',
    backgroundColor: '#f8f9fa',
    borderRadius: '12px',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
    fontFamily: 'Arial, sans-serif',
    minHeight: isMobile ? 'calc(100vh - 100px)' : 'auto'
  };

  const titleStyle = {
    textAlign: 'center',
    color: '#2c3e50',
    marginBottom: isMobile ? '20px' : '30px',
    fontSize: isMobile ? '24px' : '28px'
  };

  const inputStyle = {
    width: '100%',
    padding: isMobile ? '10px' : '12px',
    border: '2px dashed #3498db',
    borderRadius: '8px',
    backgroundColor: '#ecf0f1',
    fontSize: isMobile ? '14px' : '16px',
    boxSizing: 'border-box'
  };

  const buttonStyle = {
    width: '100%',
    padding: isMobile ? '12px' : '15px',
    backgroundColor: !file || loading ? '#bdc3c7' : '#3498db',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: isMobile ? '16px' : '18px',
    fontWeight: 'bold',
    cursor: !file || loading ? 'not-allowed' : 'pointer',
    transition: 'background-color 0.3s'
  };

  const previewStyle = {
    textAlign: 'center',
    marginBottom: isMobile ? '20px' : '30px',
    padding: isMobile ? '15px' : '20px',
    backgroundColor: 'white',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)'
  };

  const imageStyle = {
    maxWidth: '100%',
    maxHeight: isMobile ? '250px' : '400px',
    borderRadius: '8px',
    border: '2px solid #ecf0f1'
  };

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: isMobile ? '10px' : '15px'
  };

  const cardStyle = {
    backgroundColor: 'white',
    padding: isMobile ? '12px' : '15px',
    borderRadius: '6px'
  };

  const formInputStyle = {
    width: '100%',
    padding: isMobile ? '8px' : '10px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontSize: isMobile ? '14px' : '16px',
    boxSizing: 'border-box'
  };

  const tempInputContainerStyle = {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    flexDirection: isMobile ? 'column' : 'row'
  };

  const tempInputStyle = {
    flex: 1,
    width: isMobile ? '100%' : 'auto',
    padding: isMobile ? '8px' : '10px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontSize: isMobile ? '14px' : '16px',
    boxSizing: 'border-box'
  };

  const handleUpload = async (file) => {
    const formData = new FormData();
    formData.append('image', file);

    const token = localStorage.getItem('authToken'); // Use consistent token key
    
    // Debug: Log what we're sending
    console.log('Uploading file:', file);
    console.log('FormData entries:');
    for (let [key, value] of formData.entries()) {
      console.log(key, value);
    }
    
    try {
      const response = await fetch(`${API}/upload`, {
        method: 'POST',
        body: formData,
        headers: {
          'Authorization': `Bearer ${token}`,
          // Do NOT set Content-Type for FormData, browser will set it
        }
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Server error: ${errorData.error || response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Upload failed:', error);
      throw error;
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onloadend = () => setPreviewUrl(reader.result);
      reader.readAsDataURL(selectedFile);
    }
  };

  const handleSaveGarment = async () => {
    if (!editedGarment) return;

    setSaving(true);
    try {
      const token = localStorage.getItem('authToken');
      console.log('Saving garment:', editedGarment); // Debug log
      
      const response = await fetch(`${API}/garments`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(editedGarment)
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('Save garment error:', errorData);
        throw new Error(errorData.error || `Server error: ${response.status}`);
      }

      const data = await response.json();
      
      // Reset form
      setFile(null);
      setPreviewUrl(null);
      setResult(null);
      setEditedGarment(null);
      
      // Redirect to home page
      history.push('/home');
      
    } catch (error) {
      console.error('Save garment error:', error);
      alert('Save failed: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field, value) => {
    setEditedGarment(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    try {
      const data = await handleUpload(file);
      if (data.success) {
        setResult(data);
        // Set the editable garment state with AI suggestions
        setEditedGarment({
          category: data.garment.category,
          color: data.garment.color,
          material: data.garment.material,
          style: data.garment.style,
          temp_range: data.garment.temp_range,
          type: data.garment.type,
          gender: data.garment.gender,
          pattern: data.garment.pattern,
          fit: data.garment.fit,
          occasion: data.garment.occasion,
          short_description: data.garment.short_description,
          key_attributes: data.garment.key_attributes,
          style_tags: data.garment.style_tags,
          suitable_temp_range: data.garment.suitable_temp_range,
          fileName: data.garment.fileName
        });
      } else {
        setResult(data);
      }
    } catch (error) {
      alert('Upload failed: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={containerStyle}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '30px',
        gap: '10px',
        flexWrap: 'wrap'
      }}>
        <h2 style={titleStyle}>Add Clothing Item</h2>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            disabled
            style={{
              padding: '10px 20px',
              backgroundColor: '#3498db',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: 'bold',
              cursor: 'default',
              opacity: 1
            }}
          >
            Single Upload
          </button>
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
      
      <form onSubmit={handleSubmit} style={{marginBottom: isMobile ? '20px' : '30px'}}>
        <div style={{marginBottom: '20px'}}>
          <input 
            type="file" 
            accept="image/*" 
            onChange={handleFileChange}
            style={inputStyle}
          />
        </div>
        
        <button 
          type="submit" 
          disabled={!file || loading}
          style={buttonStyle}
        >
          {loading ? 'Processing...' : 'Upload & Analyze'}
        </button>
      </form>

      {previewUrl && (
        <div style={previewStyle}>
          <h3 style={{color: '#2c3e50', marginBottom: '15px', fontSize: isMobile ? '18px' : '20px'}}>Preview:</h3>
          <img 
            src={previewUrl} 
            alt="Uploaded garment" 
            style={imageStyle}
          />
        </div>
      )}

      {result && result.success && (
        <div style={{
          backgroundColor: '#d5f4e6',
          border: '2px solid #27ae60',
          borderRadius: '8px',
          padding: isMobile ? '15px' : '25px',
          marginBottom: '20px'
        }}>

          {/* Editable Form for Final Save */}
          {editedGarment && (
            <div style={{
              backgroundColor: '#f8f9fa',
              border: '2px solid #007bff',
              borderRadius: '8px',
              padding: isMobile ? '15px' : '25px',
              marginTop: '20px'
            }}>
              <h4 style={{
                color: '#007bff',
                marginBottom: '20px',
                fontSize: isMobile ? '16px' : '20px'
              }}>Edit Details Before Saving:</h4>
              
              <div style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '15px',
                marginBottom: '20px'
              }}>
                <div>
                  <label style={{display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: isMobile ? '14px' : '16px'}}>Category:</label>
                  <input
                    type="text"
                    value={editedGarment.category || ''}
                    onChange={(e) => handleInputChange('category', e.target.value)}
                    style={formInputStyle}
                  />
                </div>
                
                <div>
                  <label style={{display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: isMobile ? '14px' : '16px'}}>Color:</label>
                  <input
                    type="text"
                    value={editedGarment.color || ''}
                    onChange={(e) => handleInputChange('color', e.target.value)}
                    style={formInputStyle}
                  />
                </div>
                
                <div>
                  <label style={{display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: isMobile ? '14px' : '16px'}}>Material:</label>
                  <input
                    type="text"
                    value={editedGarment.material || ''}
                    onChange={(e) => handleInputChange('material', e.target.value)}
                    style={formInputStyle}
                  />
                </div>
                
                <div>
                  <label style={{display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: isMobile ? '14px' : '16px'}}>Style:</label>
                  <input
                    type="text"
                    value={editedGarment.style || ''}
                    onChange={(e) => handleInputChange('style', e.target.value)}
                    style={formInputStyle}
                  />
                </div>
                
                <div style={{gridColumn: isMobile ? '1' : 'span 2'}}>
                  <label style={{display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: isMobile ? '14px' : '16px'}}>Temperature Range:</label>
                  <div style={tempInputContainerStyle}>
                    <input
                      type="number"
                      placeholder="Min °C"
                      value={editedGarment.temp_range ? editedGarment.temp_range[0] : ''}
                      onChange={(e) => {
                        const newRange = [...(editedGarment.temp_range || [0, 25])];
                        newRange[0] = parseInt(e.target.value) || 0;
                        handleInputChange('temp_range', newRange);
                      }}
                      style={tempInputStyle}
                    />
                    <span style={{fontWeight: 'bold', fontSize: isMobile ? '14px' : '16px'}}>to</span>
                    <input
                      type="number"
                      placeholder="Max °C"
                      value={editedGarment.temp_range ? editedGarment.temp_range[1] : ''}
                      onChange={(e) => {
                        const newRange = [...(editedGarment.temp_range || [0, 25])];
                        newRange[1] = parseInt(e.target.value) || 25;
                        handleInputChange('temp_range', newRange);
                      }}
                      style={tempInputStyle}
                    />
                  </div>
                </div>
              </div>
              
              <div style={{
                display: 'flex',
                gap: '10px',
                flexDirection: isMobile ? 'column' : 'row'
              }}>
                <button
                  onClick={() => {
                    // Reset to initial state
                    setFile(null);
                    setPreviewUrl(null);
                    setResult(null);
                    setEditedGarment(null);
                  }}
                  style={{
                    flex: isMobile ? 'none' : '1',
                    width: isMobile ? '100%' : 'auto',
                    padding: isMobile ? '12px' : '15px',
                    backgroundColor: '#6c757d',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: isMobile ? '16px' : '18px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'background-color 0.3s',
                    marginBottom: isMobile ? '10px' : '0'
                  }}
                >
                  Cancel
                </button>
                
                <button
                  onClick={handleSaveGarment}
                  disabled={saving}
                  style={{
                    flex: isMobile ? 'none' : '1',
                    width: isMobile ? '100%' : 'auto',
                    padding: isMobile ? '12px' : '15px',
                    backgroundColor: saving ? '#bdc3c7' : '#28a745',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: isMobile ? '16px' : '18px',
                    fontWeight: 'bold',
                    cursor: saving ? 'not-allowed' : 'pointer',
                    transition: 'background-color 0.3s'
                  }}
                >
                  {saving ? 'Saving...' : 'Save to Wardrobe'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {result && result.error && (
        <div style={{
          backgroundColor: '#f8d7da',
          border: '2px solid #e74c3c',
          borderRadius: '8px',
          padding: isMobile ? '15px' : '25px',
          marginTop: '20px'
        }}>
          <h3 style={{color: '#e74c3c', marginBottom: '15px', fontSize: isMobile ? '16px' : '18px'}}>Error:</h3>
          <p style={{margin: 0, fontSize: isMobile ? '14px' : '16px'}}>{result.error}</p>
          {result.details && (
            <p style={{margin: '10px 0 0 0', fontSize: isMobile ? '12px' : '14px', opacity: 0.8}}>
              Details: {result.details}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default GarmentUpload;
