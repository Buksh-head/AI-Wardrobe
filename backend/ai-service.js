// Required modules and env
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Global variables, dynamic imports as ESM module
let genai;
let pinecone;

// Load from environment variables
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const PINECONE_DB_API_KEY = process.env.PINECONE_DB_KEY;
const PINECONE_INDEX_NAME = process.env.PINECONE_INDEX_NAME;
const PINECONE_NAMESPACE = process.env.PINECONE_NAMESPACE;
const TEXT_EMBED_MODEL = process.env.TEXT_EMBED_MODEL || 'text-embedding-004';
const MAX_EMBED_OUTPUT_DIMENSIONALITY = parseInt(process.env.MAX_EMBED_OUTPUT_DIMENSIONALITY) || 768;
const GEMINI_LABELLING_MODEL = process.env.GEMINI_LABELLING_MODEL || 'gemini-1.5-flash';

// Constants
const GEMINI_IMG_ATTRIBUTE_EXTRACTION_PROMPT = `
    Analyse this clothing item and return a JSON with the following fields:
    - short_description (e.g. "A stylish black leather jacket")
    - type (e.g. jacket, t-shirt, short dress)
    - colour (main visible colour)
    - material (e.g [but not limited to] leather, cotton, polyester)
    - category (one from: top, bottom, dress, outerwear, accessory)
    - gender (e.g. female, male, unisex)
    - pattern 
    - fit 
    - collar (NA is Not Applicable)
    - buttons (None if no buttons)
    - sleeve_style (NA is Not Applicable)
    - occasion 
    - style_tags (keywords like 'fashionable', 'modern', etc. Give in list format.)
    - key_attributes (Give in list format of words or phrases.)
    - suitable_temp_range (Realistic temperature range in Celsius like "18-28" for light shirts, "8-20" for sweaters, "20-35" for summer clothes, etc. Think about when someone would actually wear this item comfortably.)

    Should be descriptive, and concise. Used for embedding and similarity search.
    Return only in a parsable JSON format. Encapsulate JSON with nothing.`;

async function loadGenAI() {
  if (genai) { return genai; }
  const { GoogleGenAI } = await import('@google/genai');
  genai = new GoogleGenAI({ vertexai: false, apiKey: GEMINI_API_KEY });
  return genai;
}

async function loadPinecone() {
  if (pinecone) { return pinecone; }
  const { Pinecone } = await import('@pinecone-database/pinecone');
  pinecone = new Pinecone({apiKey: PINECONE_DB_API_KEY});
  return pinecone;
}

async function extractImageAttributes(base64image) {
  console.log('[DEBUG AI-VISION] Starting image analysis');
  console.log('[DEBUG AI-VISION] - Image data length:', base64image?.length || 0);
  console.log('[DEBUG AI-VISION] - Using model:', GEMINI_LABELLING_MODEL);
  
  await loadGenAI();
  
  const contents = [
    {
      inlineData: {
        mimeType: "image/jpeg",
        data: base64image,
      },
    },
    { text: GEMINI_IMG_ATTRIBUTE_EXTRACTION_PROMPT},
  ];

  console.log('[DEBUG AI-VISION] Sending request to Gemini...');
  
  // Retry logic for API overload issues
  const maxRetries = 3;
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[DEBUG AI-VISION] Attempt ${attempt}/${maxRetries}`);
      
      const response = await genai.models.generateContent({
        model: GEMINI_LABELLING_MODEL,
        contents: contents,
      });

      console.log('[DEBUG AI-VISION] Raw Gemini response:', response.text);

      const jsonStart = response.text.indexOf('{');
      const jsonEnd = response.text.lastIndexOf('}') + 1;
      const extractedJson = response.text.slice(jsonStart, jsonEnd);
      console.log('[DEBUG AI-VISION] Extracted JSON string:', extractedJson);
      
      const parsed = JSON.parse(extractedJson);
      console.log('[DEBUG AI-VISION] Parsed metadata:', JSON.stringify(parsed, null, 2));
      
      // Ensure temperature range is always provided
      if (!parsed.suitable_temp_range || parsed.suitable_temp_range === 'unspecified') {
        console.log('[DEBUG AI-VISION] Missing temperature range, applying fallback logic');
        parsed.suitable_temp_range = inferTemperatureRange(parsed.type, parsed.category, parsed.material);
        console.log('[DEBUG AI-VISION] Applied fallback temperature range:', parsed.suitable_temp_range);
      }
      
      return parsed;
      
    } catch (err) {
      lastError = err;
      console.log(`[DEBUG AI-VISION] Attempt ${attempt} failed:`, err.message);
      
      // Check if it's an overload error
      if (err.message && err.message.includes('overloaded')) {
        console.log('[DEBUG AI-VISION] API overloaded, waiting before retry...');
        if (attempt < maxRetries) {
          // Wait with exponential backoff: 2s, 4s, 8s
          const waitTime = Math.pow(2, attempt) * 1000;
          console.log(`[DEBUG AI-VISION] Waiting ${waitTime}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue;
        }
      }
      
      // For non-overload errors, don't retry
      if (!err.message || !err.message.includes('overloaded')) {
        break;
      }
    }
  }
  
  // If all retries failed, try to extract basic attributes from filename/context
  console.log('[DEBUG AI-VISION] All API attempts failed, using smart fallback...');
  return createFallbackMetadata(lastError);
}

function createTextPrompt(item) {
  return `
    ${item.gender || 'unisex'} ${item.fit || ''} ${item.type || ''} in ${item.colour || ''} colour made of ${item.material || ''},
    featuring a ${item.pattern || ''} pattern, ${item.sleeve_style || ''} sleeves, a ${item.collar || ''},
    and ${item.buttons || ''} closure. Suitable for ${item.occasion || ''} occasions.
    Key attributes include: ${Array.isArray(item.key_attributes) ? item.key_attributes.join(', ') : item.key_attributes}.
    Style tags: ${Array.isArray(item.style_tags) ? item.style_tags.join(', ') : item.style_tags}.
    Recommended temperature range: ${item.suitable_temp_range || 'unspecified'}.
  `.replace(/\s+/g, ' ').trim(); // replace all whitespace with a single space
}

// Fallback function to determine temperature range based on clothing type
function inferTemperatureRange(type, category, material) {
  const typeStr = (type || '').toLowerCase();
  const categoryStr = (category || '').toLowerCase();
  const materialStr = (material || '').toLowerCase();
  
  console.log('[DEBUG TEMP] Inferring temperature for:', { type: typeStr, category: categoryStr, material: materialStr });
  
  // Heavy winter outerwear - very cold weather
  if (typeStr.includes('coat') || typeStr.includes('parka') || typeStr.includes('puffer') || typeStr.includes('winter')) {
    return '-5-10';
  }
  
  // Medium outerwear - cool to mild weather
  if (typeStr.includes('jacket') || typeStr.includes('blazer') || categoryStr === 'outerwear') {
    if (materialStr.includes('leather') || materialStr.includes('denim')) {
      return '10-20'; // Slightly warmer for leather/denim
    }
    if (typeStr.includes('bomber') || typeStr.includes('windbreaker')) {
      return '15-25'; // Light jackets for milder weather
    }
    return '5-18'; // General jacket range
  }
  
  // Very warm weather items
  if (typeStr.includes('tank') || typeStr.includes('bikini') || typeStr.includes('swimwear')) {
    return '25-40';
  }
  
  // Warm weather items
  if (typeStr.includes('t-shirt') || typeStr.includes('shorts') || typeStr.includes('sandal')) {
    return '18-35';
  }
  
  // Light tops - versatile for many temps
  if (typeStr.includes('shirt') || typeStr.includes('blouse') || categoryStr === 'top') {
    if (materialStr.includes('cotton') || materialStr.includes('linen')) {
      return '16-28'; // Breathable materials
    }
    if (typeStr.includes('dress shirt') || typeStr.includes('formal')) {
      return '15-25'; // Business/formal shirts
    }
    return '12-26'; // General shirts
  }
  
  // Warm layers
  if (typeStr.includes('sweater') || typeStr.includes('hoodie') || typeStr.includes('cardigan')) {
    if (materialStr.includes('wool') || materialStr.includes('cashmere')) {
      return '0-15'; // Warm materials for cold weather
    }
    return '8-20'; // Cotton/synthetic sweaters
  }
  
  // Bottoms
  if (typeStr.includes('jeans') || typeStr.includes('pants') || typeStr.includes('trouser') || categoryStr === 'bottom') {
    if (typeStr.includes('shorts')) {
      return '20-40'; // Shorts for hot weather
    }
    if (materialStr.includes('wool') || typeStr.includes('thermal')) {
      return '0-15'; // Warm pants for cold weather
    }
    return '5-30'; // General pants - very versatile
  }
  
  // Dresses - depends on thickness and sleeve length
  if (typeStr.includes('dress') || categoryStr === 'dress') {
    if (materialStr.includes('wool') || materialStr.includes('thick') || typeStr.includes('sweater dress')) {
      return '8-18'; // Warm dresses for cooler weather
    }
    if (typeStr.includes('summer') || materialStr.includes('cotton') || materialStr.includes('linen')) {
      return '18-32'; // Light summer dresses
    }
    return '12-28'; // General dress range
  }
  
  // Shoes affect comfort in different temperatures
  if (typeStr.includes('boot') || typeStr.includes('shoe')) {
    if (typeStr.includes('winter') || typeStr.includes('snow')) {
      return '-10-15';
    }
    if (typeStr.includes('sandal') || typeStr.includes('flip-flop')) {
      return '20-40';
    }
    return '5-35'; // General footwear
  }
  
  // Default moderate range - comfortable for most activities
  return '10-25';
}

async function embedText(text) {
  console.log('[DEBUG AI-SERVICE] Embedding text:', text.substring(0, 100) + '...');
  
  await loadGenAI();
  
  const response = await genai.models.embedContent({
    model: TEXT_EMBED_MODEL,
    contents: text,
    config: {
      taskType: "CLASSIFICATION",
      outputDimensionality: MAX_EMBED_OUTPUT_DIMENSIONALITY,
    }
  });

  const embedding = response.embeddings[0].values;
  console.log('[DEBUG AI-SERVICE] Generated embedding:');
  console.log('- Dimensions:', embedding.length);
  console.log('- First 10 values:', embedding.slice(0, 10));
  console.log('- Last 10 values:', embedding.slice(-10));

  return embedding;
}

async function initialisePineconeIndex(name) {
  await loadPinecone();
  
  const indexes = await pinecone.listIndexes();
  const exists = indexes.indexes.some(index => index.name === name);

  if (!exists) {
    await pinecone.createIndex({
      name,
      dimension: MAX_EMBED_OUTPUT_DIMENSIONALITY,
      metric: 'cosine',
      spec: { serverless: { cloud: 'aws', region: 'us-east-1' } }
    });
  }
  return pinecone.index(name);
}

async function storeInPinecone(index, id, embedding, metadata) {
  console.log('[DEBUG PINECONE] Storing item in Pinecone');
  console.log('[DEBUG PINECONE] - ID:', id);
  console.log('[DEBUG PINECONE] - Namespace:', PINECONE_NAMESPACE);
  console.log('[DEBUG PINECONE] - Embedding dimensions:', embedding.length);
  console.log('[DEBUG PINECONE] - Metadata keys:', Object.keys(metadata));
  console.log('[DEBUG PINECONE] - Metadata values:', JSON.stringify(metadata, null, 2));
  
  const result = await index.namespace(PINECONE_NAMESPACE).upsert([
    {
      id,
      values: embedding,
      metadata
    }
  ]);
  
  console.log('[DEBUG PINECONE] Upsert result:', result);
  return result;
}

// Main routine to add item with AI analysis
async function addItemWithAI(base64ImageFile, user_id, img_id_internal) {
  try {
    console.log("[DEBUG AI] Starting AI processing for item");
    console.log("[DEBUG AI] - User ID:", user_id);
    console.log("[DEBUG AI] - Image ID:", img_id_internal);
    console.log("[DEBUG AI] - Image data length:", base64ImageFile?.length || 0);
    
    console.log("[LOG] Extracting image attributes with AI...");
    const metadata = await extractImageAttributes(base64ImageFile);
    
    console.log("[DEBUG AI] Extracted metadata:", JSON.stringify(metadata, null, 2));
    
    if (!metadata) {
      throw new Error("No metadata extracted from image.");
    }
    
    // Add the image and user IDs to the metadata for querying later
    metadata.img_int_id = img_id_internal; 
    metadata.user_id = user_id;

    const unique_img_id = `${user_id}-${img_id_internal}`;
    console.log("[DEBUG AI] Unique image ID:", unique_img_id);

    console.log("[LOG] Generating embedding...");
    const textPrompt = createTextPrompt(metadata);
    console.log("[DEBUG AI] Text prompt for embedding:", textPrompt);
    
    const embedding = await embedText(textPrompt);
    console.log("[DEBUG AI] Embedding generated with", embedding.length, "dimensions");
    
    return {
      success: true,
      metadata,
      embedding,
      embedding_stored: false
    };

  } catch (err) {
    console.error("[ERROR] AI processing failed:", err);
    console.error("[ERROR] Stack trace:", err.stack);
    return {
      success: false,
      error: err.message,
      metadata: null
    };
  }
}

module.exports = {
  addItemWithAI,
  extractImageAttributes,
  embedText,
  createTextPrompt,
  initialisePineconeIndex,
  storeInPinecone
};
