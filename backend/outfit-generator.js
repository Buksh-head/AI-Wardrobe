// Required module initialisation
require('dotenv').config();

// Global variables
let genai;
let pinecone;

// Load env vars
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const PINECONE_DB_API_KEY = process.env.PINECONE_DB_KEY;
const PINECONE_INDEX_NAME = process.env.PINECONE_INDEX_NAME;
const PINECONE_NAMESPACE = process.env.PINECONE_NAMESPACE;
const TEXT_EMBED_MODEL = process.env.TEXT_EMBED_MODEL || 'gemini-embedding-2';
const MAX_EMBED_OUTPUT_DIMENSIONALITY = parseInt(process.env.MAX_EMBED_OUTPUT_DIMENSIONALITY) || 768;

// Advanced outfit generation constants
const DEFAULT_QUERY_TOP_K = 50; // Default number of results to return
const OUTERWEAR_THRESHOLD = 6; // Only consider outerwear if within top 6 matches

// Load GenAI SDK dynamically
async function loadGenAI() {
  if (genai) { return genai; }
  const { GoogleGenAI } = await import('@google/genai');
  genai = new GoogleGenAI({ vertexai: false, apiKey: GEMINI_API_KEY });
  return genai;
}

// Load Pinecone SDK dynamically
async function loadPinecone() {
  if (pinecone) { return pinecone; }
  const { Pinecone } = await import('@pinecone-database/pinecone');
  pinecone = new Pinecone({ apiKey: PINECONE_DB_API_KEY });
  return pinecone;
}

// Embed query text
async function embedText(text) {
  await loadGenAI();
  
  console.log('[DEBUG EMBEDDINGS] Input text:', text);
  
  const response = await genai.models.embedContent({
    model: TEXT_EMBED_MODEL,
    contents: text,
    config: {
      taskType: "CLASSIFICATION",
      outputDimensionality: MAX_EMBED_OUTPUT_DIMENSIONALITY,
    }
  });

  const embedding = response.embeddings[0].values;
  console.log('[DEBUG EMBEDDINGS] Generated embedding dimensions:', embedding.length);
  console.log('[DEBUG EMBEDDINGS] First 10 values:', embedding.slice(0, 10));
  console.log('[DEBUG EMBEDDINGS] Last 10 values:', embedding.slice(-10));
  
  return embedding;
}

// Initialise Pinecone index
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

// Query Pinecone with prompt
async function queryOutfits(index, queryText, userId = null, topK = 10) {
  console.log('[DEBUG QUERY] Starting query with text:', queryText);
  console.log('[DEBUG QUERY] User ID:', userId);
  console.log('[DEBUG QUERY] Top K:', topK);
  
  const queryEmbedding = await embedText(queryText);
  
  console.log('[DEBUG QUERY] Query embedding generated successfully');

  const queryOptions = {
    topK,
    vector: queryEmbedding,
    includeMetadata: true,
  };

  // Filter by user if provided
  if (userId) {
    // Convert to string for consistent comparison (Pinecone metadata stores as strings)
    const userIdString = userId.toString();
    queryOptions.filter = { user_id: { $eq: userIdString } };
    console.log('[DEBUG QUERY] Filter applied for user:', userIdString);
    
    // Also check what format the user ID is actually stored as
    console.log('[DEBUG QUERY] Note: If no results, check user ID format in database');
    console.log('[DEBUG QUERY] - Your search ID:', userIdString);
    console.log('[DEBUG QUERY] - Database has IDs like: "user-01", "2", etc.');
  } else {
    console.log('[DEBUG QUERY] No user filter applied');
  }

  console.log('[DEBUG QUERY] Querying Pinecone namespace:', PINECONE_NAMESPACE);
  console.log('[DEBUG QUERY] **TEMPORARY: Querying without user filter to check total items**');
  
  // Temporary query without user filter to see total items in database
  const allItemsQuery = await index.namespace(PINECONE_NAMESPACE).query({
    topK: 10,
    vector: queryEmbedding,
    includeMetadata: true
  });
  console.log('[DEBUG QUERY] **Total items in database (all users):', allItemsQuery.matches?.length || 0);
  
  if (allItemsQuery.matches && allItemsQuery.matches.length > 0) {
    console.log('[DEBUG QUERY] **Sample items in database:');
    allItemsQuery.matches.forEach((match, index) => {
      console.log(`  Item ${index + 1}:`, {
        id: match.id,
        score: match.score,
        user_id: match.metadata?.user_id,
        category: match.metadata?.category,
        type: match.metadata?.type,
        colour: match.metadata?.colour
      });
    });
  }
  
  // Now run the original filtered query
  const results = await index.namespace(PINECONE_NAMESPACE).query(queryOptions);
  
  console.log('[DEBUG QUERY] Raw Pinecone results:');
  console.log('[DEBUG QUERY] - Total matches:', results.matches?.length || 0);
  
  if (results.matches && results.matches.length > 0) {
    console.log('[DEBUG QUERY] - First match:');
    console.log('  ID:', results.matches[0].id);
    console.log('  Score:', results.matches[0].score);
    console.log('  Metadata:', JSON.stringify(results.matches[0].metadata, null, 2));
    
    console.log('[DEBUG QUERY] - All match scores:', results.matches.map(m => ({ id: m.id, score: m.score })));
  } else {
    console.log('[DEBUG QUERY] - No matches found!');
  }

  return results;
}

// Advanced outfit curation logic from standalone version
async function getBestCompatibleItems(items) {
  console.log('[DEBUG CURATION] Starting smart item curation');
  console.log('[DEBUG CURATION] - Total input items:', items.length);
  console.log('[DEBUG CURATION] - Outerwear threshold:', OUTERWEAR_THRESHOLD);
  
  // Retrieve the best items from each category with smart selection logic
  
  // Only consider outerwear IF within the 'top 6' matches (indicates high relevance)
  const outerwearItems = items.slice(0, OUTERWEAR_THRESHOLD).filter(item => {
    const category = item.metadata?.category?.toLowerCase();
    return category === 'outerwear';
  });
  
  const topItemsList = items.filter(item => {
    const category = item.metadata?.category?.toLowerCase();
    return category === 'top';
  });
  
  const bottomItemsList = items.filter(item => {
    const category = item.metadata?.category?.toLowerCase();
    return category === 'bottom';
  });

  console.log('[DEBUG CURATION] Item counts by category:');
  console.log('- Outerwear (in top', OUTERWEAR_THRESHOLD + '):', outerwearItems.length);
  console.log('- Tops (total):', topItemsList.length);
  console.log('- Bottoms (total):', bottomItemsList.length);

  let selectedOuterwear = [];
  let selectedTops = [];
  let selectedBottoms = [];

  // Smart selection strategy:
  // - If outerwear found in top 6: 2 tops + 2 bottoms + up to 2 outerwear
  // - If no relevant outerwear: 3 tops + 3 bottoms (more variety)
  if (outerwearItems.length > 0) {
    console.log('[DEBUG CURATION] Outerwear detected - using conservative strategy');
    
    if (outerwearItems.length === 1) {
      selectedOuterwear = outerwearItems.slice(0, 1);
    } else if (outerwearItems.length >= 2) {
      selectedOuterwear = outerwearItems.slice(0, 2);
    }
    
    // With outerwear, get top 2 tops and top 2 bottoms
    selectedTops = topItemsList.slice(0, 2);
    selectedBottoms = bottomItemsList.slice(0, 2);
  } else {
    console.log('[DEBUG CURATION] No outerwear - using variety strategy');
    
    // No relevant outerwear, get top 3 tops and top 3 bottoms for more variety
    selectedTops = topItemsList.slice(0, 3);
    selectedBottoms = bottomItemsList.slice(0, 3);
  }

  console.log('[DEBUG CURATION] Selected items:');
  console.log('- Outerwear selected:', selectedOuterwear.length);
  console.log('- Tops selected:', selectedTops.length);
  console.log('- Bottoms selected:', selectedBottoms.length);

  const finalSelection = [...selectedOuterwear, ...selectedTops, ...selectedBottoms];
  console.log('[DEBUG CURATION] Total curated items:', finalSelection.length);

  // Log the item details for debugging
  finalSelection.forEach((item, index) => {
    console.log(`[DEBUG CURATION] Item ${index + 1}:`, {
      id: item.id,
      score: item.score,
      category: item.metadata?.category,
      type: item.metadata?.type,
      colour: item.metadata?.colour
    });
  });

  return finalSelection;
}

// Enhanced outfit generation with ranking and compatibility logic
async function getItemsRankedByRelevance(prompt, userId = null, num_items = DEFAULT_QUERY_TOP_K) {
  try {
    await loadGenAI();
    await loadPinecone();
    console.log("[LOG] Querying outfits with prompt:", prompt);

    const index = await initialisePineconeIndex(PINECONE_INDEX_NAME);
    return await queryOutfits(index, prompt, userId, num_items);
  } catch (err) {
    console.error("[ERROR] Getting ranked items:", err);
    throw err;
  }
}

// Enhanced outfit generation with multiple strategies
async function generateOutfitFromPrompt(prompt, userId = null, strategy = 'semantic') {
  try {
    console.log('[DEBUG GENERATE] Starting outfit generation');
    console.log('[DEBUG GENERATE] - Prompt:', prompt);
    console.log('[DEBUG GENERATE] - User ID:', userId);
    console.log('[DEBUG GENERATE] - Strategy:', strategy);
    
    await loadGenAI();
    await loadPinecone();
    
    console.log("[LOG] Generating outfit with prompt:", prompt);

    const index = await initialisePineconeIndex(PINECONE_INDEX_NAME);
    
    if (strategy === 'semantic') {
      console.log('[DEBUG GENERATE] Using semantic strategy with smart curation');
      
      // Use enhanced semantic search with smart curation
      const results = await getItemsRankedByRelevance(prompt, userId, 50);
      
      if (!results.matches || results.matches.length === 0) {
        console.log('[DEBUG GENERATE] No matching items found in wardrobe');
        return {
          success: false,
          message: "No matching items found in wardrobe"
        };
      }

      console.log('[DEBUG GENERATE] Found', results.matches.length, 'items from semantic search');

      // Use advanced outfit curation logic
      const bestCompatibleItems = await getBestCompatibleItems(results.matches);
      
      console.log('[DEBUG GENERATE] After curation:', bestCompatibleItems.length, 'compatible items');
      
      if (bestCompatibleItems.length === 0) {
        console.log('[DEBUG GENERATE] No compatible outfit combinations found');
        return {
          success: false,
          message: "No compatible outfit combinations found"
        };
      }

      // Categorize the curated results
      const categorizedItems = {
        tops: [],
        bottoms: [],
        dresses: [],
        outerwear: [],
        accessories: [],
        shoes: []
      };

      bestCompatibleItems.forEach(match => {
        const category = match.metadata?.category?.toLowerCase();
        const type = match.metadata?.type?.toLowerCase();
        
        if (category === 'top' || type?.includes('shirt') || type?.includes('blouse') || type?.includes('sweater')) {
          categorizedItems.tops.push(match);
        } else if (category === 'bottom' || type?.includes('pants') || type?.includes('jeans') || type?.includes('shorts') || type?.includes('skirt')) {
          categorizedItems.bottoms.push(match);
        } else if (category === 'dress' || type?.includes('dress')) {
          categorizedItems.dresses.push(match);
        } else if (category === 'outerwear' || type?.includes('jacket') || type?.includes('coat')) {
          categorizedItems.outerwear.push(match);
        } else if (category === 'accessory' || type?.includes('bag') || type?.includes('hat') || type?.includes('jewelry')) {
          categorizedItems.accessories.push(match);
        } else if (type?.includes('shoe') || type?.includes('boot') || type?.includes('sneaker')) {
          categorizedItems.shoes.push(match);
        }
      });

      console.log('[DEBUG GENERATE] Categorized items:');
      console.log('- Tops:', categorizedItems.tops.length);
      console.log('- Bottoms:', categorizedItems.bottoms.length);
      console.log('- Dresses:', categorizedItems.dresses.length);
      console.log('- Outerwear:', categorizedItems.outerwear.length);
      console.log('- Accessories:', categorizedItems.accessories.length);
      console.log('- Shoes:', categorizedItems.shoes.length);

      // Generate multiple outfit strategies with the curated items
      const outfits = [];
      
      // Strategy 1: Top + Bottom combination (enhanced with multiple options)
      if (categorizedItems.tops.length > 0 && categorizedItems.bottoms.length > 0) {
        console.log('[DEBUG GENERATE] Creating top+bottom combinations');
        
        // Create up to 2 different top+bottom combinations
        const maxCombinations = Math.min(2, categorizedItems.tops.length * categorizedItems.bottoms.length);
        
        for (let i = 0; i < maxCombinations; i++) {
          const topIndex = i % categorizedItems.tops.length;
          const bottomIndex = Math.floor(i / categorizedItems.tops.length) % categorizedItems.bottoms.length;
          
          const outfit = { 
            top: categorizedItems.tops[topIndex], 
            bottom: categorizedItems.bottoms[bottomIndex] 
          };
          
          // Add complementary items if available
          if (categorizedItems.shoes.length > 0) {
            outfit.shoes = categorizedItems.shoes[0];
          }
          if (categorizedItems.accessories.length > 0) {
            outfit.accessory = categorizedItems.accessories[0];
          }
          if (categorizedItems.outerwear.length > 0) {
            outfit.outerwear = categorizedItems.outerwear[0];
          }
          
          outfits.push(outfit);
          console.log('[DEBUG GENERATE] Created outfit', i + 1, '- pieces:', Object.keys(outfit).length);
        }
      } else if (categorizedItems.tops.length > 0 && categorizedItems.bottoms.length === 0) {
        console.log('[DEBUG GENERATE] Missing bottoms - creating partial outfit suggestion');
        
        // Create a partial outfit with available items and suggest missing pieces
        const outfit = { 
          top: categorizedItems.tops[0],
          missingItems: ['bottom'] // Indicate what's needed
        };
        
        // Add available complementary items
        if (categorizedItems.shoes.length > 0) {
          outfit.shoes = categorizedItems.shoes[0];
        }
        if (categorizedItems.accessories.length > 0) {
          outfit.accessory = categorizedItems.accessories[0];
        }
        if (categorizedItems.outerwear.length > 0) {
          outfit.outerwear = categorizedItems.outerwear[0];
        }
        
        outfits.push(outfit);
        console.log('[DEBUG GENERATE] Created partial outfit - missing bottoms');
      }

      // Strategy 2: Dress-based outfit
      if (categorizedItems.dresses.length > 0) {
        console.log('[DEBUG GENERATE] Creating dress-based outfit');
        
        const dress = categorizedItems.dresses[0];
        const outfit = { dress };
        
        if (categorizedItems.shoes.length > 0) {
          outfit.shoes = categorizedItems.shoes[0];
        }
        if (categorizedItems.accessories.length > 0) {
          outfit.accessory = categorizedItems.accessories[0];
        }
        if (categorizedItems.outerwear.length > 0) {
          outfit.outerwear = categorizedItems.outerwear[0];
        }
        
        outfits.push(outfit);
        console.log('[DEBUG GENERATE] Created dress outfit - pieces:', Object.keys(outfit).length);
      }

      console.log('[DEBUG GENERATE] Generated', outfits.length, 'total outfits');

      // If no complete outfits possible, provide helpful message
      if (outfits.length === 0) {
        const missingCategories = [];
        if (categorizedItems.tops.length === 0) missingCategories.push('tops');
        if (categorizedItems.bottoms.length === 0) missingCategories.push('bottoms');
        if (categorizedItems.dresses.length === 0 && categorizedItems.tops.length === 0) missingCategories.push('dresses');
        
        return {
          success: false,
          message: `Unable to create complete outfits. Missing: ${missingCategories.join(', ')}. Upload some ${missingCategories[0]} to complete your wardrobe!`,
          availableItems: {
            tops: categorizedItems.tops.length,
            bottoms: categorizedItems.bottoms.length,
            dresses: categorizedItems.dresses.length,
            outerwear: categorizedItems.outerwear.length,
            accessories: categorizedItems.accessories.length,
            shoes: categorizedItems.shoes.length
          }
        };
      }

      return {
        success: true,
        outfits,
        totalMatches: results.matches.length,
        searchPrompt: prompt,
        curatedItems: bestCompatibleItems.length,
        outerwearConsidered: bestCompatibleItems.filter(item => 
          item.metadata?.category?.toLowerCase() === 'outerwear'
        ).length > 0
      };
    } else {
      console.log('[DEBUG GENERATE] Unsupported strategy:', strategy);
      // Only semantic strategy is supported
      return {
        success: false,
        message: `Strategy '${strategy}' is not supported. Only 'semantic' strategy is available.`
      };
    }

  } catch (err) {
    console.error("[ERROR] Outfit generation failed:", err);
    console.error("[ERROR] Stack trace:", err.stack);
    return {
      success: false,
      error: err.message
    };
  }
}

// Main routine
async function queryItem(prompt, userId = null) {
  try {
    await loadGenAI();
    await loadPinecone();
    console.log("[LOG] Querying outfits with prompt:", prompt);

    const index = await initialisePineconeIndex(PINECONE_INDEX_NAME);
    return await queryOutfits(index, prompt, userId);

  } catch (err) {
    console.error("[ERROR]:", err);
    throw err;
  }
}

module.exports = {
  queryItem,
  generateOutfitFromPrompt,
  queryOutfits,
  embedText,
  getBestCompatibleItems,
  getItemsRankedByRelevance
};
