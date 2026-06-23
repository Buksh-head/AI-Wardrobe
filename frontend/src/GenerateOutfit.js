import React, { useState, useEffect } from 'react';
import { useHistory } from 'react-router-dom';

const API = process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000';

const GenerateOutfit = () => {
  const [garments, setGarments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generatedOutfit, setGeneratedOutfit] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [weather, setWeather] = useState('');
  const [occasion, setOccasion] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [aiEnabled, setAiEnabled] = useState(false);

  const history = useHistory();

  // Responsive styles
  const isMobile = window.innerWidth <= 768;
  
  // Loading screen styles
  const loadingOverlayStyle = {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    backdropFilter: 'blur(5px)'
  };

  const loadingContentStyle = {
    backgroundColor: 'white',
    padding: '40px',
    borderRadius: '15px',
    textAlign: 'center',
    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)',
    maxWidth: '90%',
    animation: 'fadeIn 0.3s ease-in'
  };

  const spinnerStyle = {
    width: '50px',
    height: '50px',
    border: '5px solid #f3f3f3',
    borderTop: '5px solid #3498db',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
    margin: '0 auto 20px'
  };

  const loadingTextStyle = {
    fontSize: '18px',
    color: '#2c3e50',
    marginBottom: '10px',
    fontWeight: 'bold'
  };

  const loadingSubtextStyle = {
    fontSize: '14px',
    color: '#7f8c8d',
    fontStyle: 'italic'
  };

  // Loading Screen Component
  const LoadingScreen = () => (
    <div style={loadingOverlayStyle}>
      <style>
        {`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(-20px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}
      </style>
      <div style={loadingContentStyle}>
        <div style={spinnerStyle}></div>
        <div style={loadingTextStyle}>
          {aiEnabled ? '🤖 AI is crafting your perfect outfit...' : '🎲 Generating outfit...'}
        </div>
        <div style={loadingSubtextStyle}>
          {aiEnabled 
            ? 'Analyzing your wardrobe with smart AI matching' 
            : 'Selecting items from your wardrobe'
          }
        </div>
      </div>
    </div>
  );

  const containerStyle = {
    maxWidth: isMobile ? '95%' : '800px',
    margin: isMobile ? '10px auto' : '20px auto',
    padding: isMobile ? '15px' : '20px',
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

  useEffect(() => {
    fetchGarments();
    checkAIStatus();
  }, []);

  const checkAIStatus = async () => {
    try {
      const response = await fetch(`${API}/api/ai-status`);
      if (response.ok) {
        const data = await response.json();
        console.log('[DEBUG] AI Status:', data);
        setAiEnabled(data.aiEnabled);
      }
    } catch (error) {
      console.error('Error checking AI status:', error);
      setAiEnabled(false);
    }
  };

  const fetchGarments = async () => {
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch(`${API}/garments`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log('[DEBUG] Fetched garments:', data);
        setGarments(data.garments || []);
      } else if (response.status === 401) {
        console.log('[DEBUG] Authentication failed, redirecting to login');
        history.push('/login');
      } else {
        console.error('Failed to load garments:', response.status, response.statusText);
      }
    } catch (error) {
      console.error('Fetch garments error:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateOutfit = async () => {
    if (garments.length === 0) {
      alert('You need to add some garments first!');
      return;
    }

    setGenerating(true);
    try {
      // Use AI-powered generation if available
      if (aiEnabled) {
        await generateOutfitWithAI();
      } else {
        // Use traditional random generation
        await generateOutfitTraditional();
      }
    } catch (error) {
      alert('Failed to generate outfit: ' + error.message);
    } finally {
      setGenerating(false);
    }
  };

  const generateOutfitWithAI = async () => {
    try {
      const token = localStorage.getItem('authToken');
      
      // Build prompt from user inputs
      let prompt = customPrompt.trim();
      
      // If no custom prompt, create one from weather and occasion
      if (!prompt) {
        const promptParts = [];
        if (weather) promptParts.push(`${weather} weather clothing`);
        if (occasion) promptParts.push(`${occasion} outfit`);
        
        // Default prompt if nothing specified
        prompt = promptParts.length > 0 ? promptParts.join(' ') : 'stylish outfit from wardrobe';
      } else {
        // Enhance existing prompt with weather and occasion if selected
        if (weather || occasion) {
          const contextParts = [];
          if (weather) contextParts.push(`weather: ${weather}`);
          if (occasion) contextParts.push(`occasion: ${occasion}`);
          prompt = `${prompt} (${contextParts.join(', ')})`;
        }
      }

      console.log('[DEBUG] Using AI generation with prompt:', prompt);

      const response = await fetch(`${API}/api/generate-outfit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ prompt, strategy: 'semantic' }),
      });

      if (response.ok) {
        const data = await response.json();
        console.log('[DEBUG] AI response:', data);
        if (data.success && data.outfits && data.outfits.length > 0) {
          // Transform AI result to match traditional format
          const aiOutfit = data.outfits[0];
          const outfit = {
            top: aiOutfit.top || null,
            bottom: aiOutfit.bottom || null,
            dress: aiOutfit.dress || null,
            shoes: aiOutfit.shoes || null,
            accessories: aiOutfit.accessory ? [aiOutfit.accessory] : (aiOutfit.accessories || []),
            outerwear: aiOutfit.outerwear || null,
            aiPowered: true,
            searchPrompt: data.searchPrompt,
            totalMatches: data.totalMatches,
            curatedItems: data.curatedItems,
            outerwearConsidered: data.outerwearConsidered
          };
          setGeneratedOutfit(outfit);
        } else {
          console.log('[DEBUG] No outfits found, falling back to traditional generation');
          alert(data.message || 'No matching outfits found for your prompt');
          await generateOutfitTraditional();
        }
      } else {
        const errorData = await response.json();
        console.error('[DEBUG] AI generation failed:', errorData);
        throw new Error(errorData.message || 'AI outfit generation failed');
      }
    } catch (error) {
      console.error('[DEBUG] AI outfit generation error:', error);
      // Fallback to traditional generation
      console.log('[DEBUG] Falling back to traditional generation');
      await generateOutfitTraditional();
    }
  };

  const generateOutfitTraditional = async () => {
    console.log('[DEBUG] Using traditional random generation');
    // Simple outfit generation logic
    const tops = garments.filter(g => 
      g.category && (g.category.toLowerCase().includes('shirt') || 
                    g.category.toLowerCase().includes('top') ||
                    g.category.toLowerCase().includes('blouse') ||
                    g.category.toLowerCase().includes('sweater'))
    );
    const bottoms = garments.filter(g => 
      g.category && (g.category.toLowerCase().includes('pants') || 
                    g.category.toLowerCase().includes('jeans') ||
                    g.category.toLowerCase().includes('skirt') ||
                    g.category.toLowerCase().includes('shorts'))
    );
    const shoes = garments.filter(g => 
      g.category && g.category.toLowerCase().includes('shoe')
    );

    console.log('[DEBUG] Available items:', { tops: tops.length, bottoms: bottoms.length, shoes: shoes.length, total: garments.length });

    const outfit = {
      top: tops.length > 0 ? tops[Math.floor(Math.random() * tops.length)] : null,
      bottom: bottoms.length > 0 ? bottoms[Math.floor(Math.random() * bottoms.length)] : null,
      shoes: shoes.length > 0 ? shoes[Math.floor(Math.random() * shoes.length)] : null,
      accessories: [],
      aiPowered: false
    };

    // Add random accessories if available
    const accessories = garments.filter(g => 
      g.category && (g.category.toLowerCase().includes('accessory') ||
                    g.category.toLowerCase().includes('hat') ||
                    g.category.toLowerCase().includes('bag'))
    );
    if (accessories.length > 0) {
      outfit.accessories.push(accessories[Math.floor(Math.random() * accessories.length)]);
    }

    console.log('[DEBUG] Generated traditional outfit:', outfit);
    setGeneratedOutfit(outfit);
  };

  const renderGarmentCard = (garment, title, isAIResult = false) => {
    if (!garment) {
      return (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '8px',
          padding: '20px',
          textAlign: 'center',
          border: '2px dashed #ddd'
        }}>
          <p style={{ color: '#6c757d', margin: 0 }}>No {title.toLowerCase()} available</p>
        </div>
      );
    }

    // Handle AI results vs traditional garment objects
    const imageUrl = isAIResult ? 
      (garment.metadata ? `${API}/uploads/${garment.metadata.img_int_id}` : `${API}/uploads/${garment.img_int_id}`) :
      `${API}${garment.imageUrl}`;
    
    const category = isAIResult ? 
      (garment.metadata ? garment.metadata.category : garment.category) : 
      garment.category;
    
    const color = isAIResult ? 
      (garment.metadata ? garment.metadata.colour || garment.metadata.color : garment.colour || garment.color) : 
      garment.color;
    
    const material = isAIResult ? 
      (garment.metadata ? garment.metadata.material : garment.material) : 
      garment.material;

    return (
      <div style={{
        backgroundColor: 'white',
        borderRadius: '8px',
        overflow: 'hidden',
        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
        border: isAIResult ? '2px solid #007bff' : 'none'
      }}>
        <img 
          src={imageUrl}
          alt={category}
          style={{
            width: '100%',
            height: isMobile ? '150px' : '200px',
            objectFit: 'cover'
          }}
          onError={(e) => {
            e.target.style.display = 'none';
          }}
        />
        <div style={{ padding: '15px' }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#2c3e50' }}>
            {title}
            {isAIResult && garment.score && (
              <span style={{ fontSize: '12px', color: '#007bff', marginLeft: '8px' }}>
                ({(garment.score * 100).toFixed(0)}% match)
              </span>
            )}
          </h4>
          <p style={{ margin: '5px 0', color: '#495057' }}>
            <strong>Category:</strong> {category}
          </p>
          <p style={{ margin: '5px 0', color: '#495057' }}>
            <strong>Color:</strong> {color}
          </p>
          <p style={{ margin: '5px 0', color: '#495057' }}>
            <strong>Material:</strong> {material}
          </p>
          {isAIResult && (
            <p style={{ margin: '5px 0', fontSize: '12px', color: '#007bff' }}>
              AI-powered match
            </p>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <h2 style={titleStyle}>Generate Outfit</h2>
        <p style={{ textAlign: 'center' }}>Loading your wardrobe...</p>
      </div>
    );
  }

  return (
    <>
      {generating && <LoadingScreen />}
      <div style={containerStyle}>
        <h2 style={titleStyle}>Generate Outfit</h2>
      
      {garments.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '40px',
          backgroundColor: 'white',
          borderRadius: '8px'
        }}>
          <h3 style={{ color: '#6c757d' }}>No Garments Found</h3>
          <p style={{ color: '#6c757d', marginBottom: '20px' }}>
            You need to add some clothing items before generating outfits.
          </p>
          <button
            onClick={() => history.push('/upload')}
            style={{
              padding: '12px 24px',
              backgroundColor: '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '16px',
              cursor: 'pointer'
            }}
          >
            Add Clothing Items
          </button>
        </div>
      ) : (
        <>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: isMobile ? '15px' : '20px',
            marginBottom: '20px'
          }}>
            <h3 style={{ marginBottom: '15px', color: '#2c3e50' }}>
              Outfit Generation
              {aiEnabled && <span style={{ fontSize: '14px', color: '#28a745', marginLeft: '10px' }}>✨ AI-Powered</span>}
              {!aiEnabled && <span style={{ fontSize: '14px', color: '#6c757d', marginLeft: '10px' }}>🎲 Random Mode</span>}
            </h3>
            
            {aiEnabled && (
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                  Describe what you want to wear:
                </label>
                <input
                  type="text"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="e.g., casual summer outfit, formal business attire, gym workout clothes..."
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '16px',
                    marginBottom: '10px'
                  }}
                />
                <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                  <button
                    onClick={generateOutfit}
                    disabled={generating || !customPrompt.trim()}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: '#28a745',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      fontSize: '14px',
                      cursor: generating ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {generating ? '✨ AI is working...' : '✨ Generate AI Outfit'}
                  </button>
                </div>
              </div>
            )}
            
            <div style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
              gap: '15px',
              marginBottom: '20px'
            }}>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                  Weather/Temperature:
                </label>
                <select
                  value={weather}
                  onChange={(e) => setWeather(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '16px'
                  }}
                >
                  <option value="">Any weather</option>
                  <option value="hot">Hot (25°C+)</option>
                  <option value="warm">Warm (15-25°C)</option>
                  <option value="cool">Cool (5-15°C)</option>
                  <option value="cold">Cold (below 5°C)</option>
                </select>
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                  Occasion:
                </label>
                <select
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '16px'
                  }}
                >
                  <option value="">Any occasion</option>
                  <option value="casual">Casual</option>
                  <option value="work">Work/Professional</option>
                  <option value="formal">Formal</option>
                  <option value="sport">Sport/Exercise</option>
                </select>
              </div>
            </div>
            
            {!aiEnabled && (
              <button
                onClick={generateOutfit}
                disabled={generating}
                style={{
                  width: '100%',
                  padding: '15px',
                  backgroundColor: generating ? '#bdc3c7' : '#28a745',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '18px',
                  fontWeight: 'bold',
                  cursor: generating ? 'not-allowed' : 'pointer',
                  transition: 'background-color 0.3s'
                }}
              >
                {generating ? '🎲 Creating outfit...' : '🎲 Generate Random Outfit'}
              </button>
            )}
          </div>

          {generatedOutfit && (
            <div style={{
              backgroundColor: 'white',
              borderRadius: '8px',
              padding: isMobile ? '15px' : '20px'
            }}>
              <h3 style={{ marginBottom: '20px', color: '#2c3e50', textAlign: 'center' }}>
                🎉 Your Generated Outfit
                {generatedOutfit.aiPowered && <span style={{ fontSize: '14px', color: '#28a745', marginLeft: '10px' }}>✨ AI-Generated</span>}
              </h3>
              
              {generatedOutfit.searchPrompt && (
                <div style={{ textAlign: 'center', color: '#6c757d', marginBottom: '20px' }}>
                  <p style={{ fontStyle: 'italic', marginBottom: '5px' }}>
                    Based on: "{generatedOutfit.searchPrompt}"
                  </p>
                  <div style={{ fontSize: '12px', display: 'flex', justifyContent: 'center', gap: '15px', flexWrap: 'wrap' }}>
                    <span>📊 {generatedOutfit.totalMatches || 0} items analyzed</span>
                    {generatedOutfit.curatedItems && (
                      <span>✨ {generatedOutfit.curatedItems} curated items</span>
                    )}
                    {generatedOutfit.outerwearConsidered && (
                      <span>🧥 Smart outerwear selection</span>
                    )}
                  </div>
                </div>
              )}
              
              <div style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: '20px'
              }}>
                {generatedOutfit.dress && renderGarmentCard(generatedOutfit.dress, 'Dress', generatedOutfit.aiPowered)}
                {generatedOutfit.top && renderGarmentCard(generatedOutfit.top, 'Top', generatedOutfit.aiPowered)}
                {generatedOutfit.bottom && renderGarmentCard(generatedOutfit.bottom, 'Bottom', generatedOutfit.aiPowered)}
                {generatedOutfit.outerwear && renderGarmentCard(generatedOutfit.outerwear, 'Outerwear', generatedOutfit.aiPowered)}
                {generatedOutfit.shoes && renderGarmentCard(generatedOutfit.shoes, 'Shoes', generatedOutfit.aiPowered)}
                {generatedOutfit.accessories && generatedOutfit.accessories.length > 0 && 
                  generatedOutfit.accessories.map((accessory, index) => 
                    renderGarmentCard(accessory, `Accessory ${index + 1}`, generatedOutfit.aiPowered)
                  )
                }
              </div>
              
              <div style={{ textAlign: 'center', marginTop: '20px' }}>
                <button
                  onClick={generateOutfit}
                  style={{
                    padding: '12px 24px',
                    backgroundColor: '#007bff',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '16px',
                    cursor: 'pointer',
                    marginRight: '10px'
                  }}
                >
                  🔄 Generate Another
                </button>
              </div>
            </div>
          )}
        </>
      )}
      </div>
    </>
  );
};

export default GenerateOutfit;
