import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';

// --- CONFIGURATION ---
// STANDARD SETUP: Reads the key from your local .env file
// Make sure you have a file named .env in your project root with:
// VITE_HF_API_KEY=hf_your_token_here
const HF_API_KEY = import.meta.env.VITE_HF_API_KEY;

// We use the local proxy path '/api/hf' defined in vite.config.js
const HF_API_URL = "/api/hf/models/stabilityai/stable-diffusion-xl-base-1.0";
// ---------------------

/**
 * Calls the Hugging Face API to generate an image.
 */
const generateAiImage = async (prompt) => {
  // Check if key exists
  if (!HF_API_KEY) {
    throw new Error("Missing API Key. Please check your .env file for VITE_HF_API_KEY.");
  }
  
  // Basic validation to ensure it looks like a HF token
  if (!HF_API_KEY.startsWith("hf_")) {
    throw new Error("Invalid API Key format in .env. It should start with 'hf_'");
  }

  const payload = { 
    inputs: prompt,
    parameters: {
      wait_for_model: true 
    }
  };

  try {
    const response = await fetch(HF_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${HF_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      
      if (errorText.includes("currently loading")) {
         throw new Error("Model is waking up. Please try again in 20 seconds.");
      }
      
      if (response.status === 404) {
         throw new Error("API Error: 404. Please RESTART your terminal to apply the vite.config.js fix.");
      }

      throw new Error(`API Error: ${response.status} - ${errorText}`);
    }

    const imageBlob = await response.blob();
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(imageBlob);
    });

  } catch (error) {
    console.error("AI Generation failed:", error);
    if (error.message.includes("Unexpected token") || error.message.includes("JSON")) {
       throw new Error("Proxy error. Please RESTART your terminal (Ctrl+C, then npm run dev).");
    }
    throw error;
  }
};

/**
 * Main Whiteboard Component
 */
const Whiteboard = ({ elements, setElements, tool }) => {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [currentPath, setCurrentPath] = useState([]); // Array of {x, y}

  const getCanvas = () => canvasRef.current;
  const getContext = () => canvasRef.current?.getContext("2d");

  // Redraw canvas whenever elements change
  useLayoutEffect(() => {
    const canvas = getCanvas();
    const ctx = getContext();
    if (!canvas || !ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw all saved elements
    elements.forEach(element => {
      // Setup style
      ctx.lineWidth = element.size || 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (element.type === 'stroke' && element.path.length > 0) {
        ctx.strokeStyle = element.color;
        ctx.beginPath();
        ctx.moveTo(element.path[0].x, element.path[0].y);
        element.path.forEach(point => ctx.lineTo(point.x, point.y));
        ctx.stroke();
      } 
      else if (element.type === 'image' && element.src) {
        const img = new Image();
        img.src = element.src;
        // Draw immediately if loaded, otherwise wait for load
        if (img.complete) {
           ctx.drawImage(img, element.x, element.y, element.width, element.height);
        } else {
           img.onload = () => {
             ctx.drawImage(img, element.x, element.y, element.width, element.height);
           };
        }
      }
    });

    // Draw the current path being drawn by the user (preview)
    if (currentPath.length > 0) {
      ctx.strokeStyle = tool.color;
      ctx.lineWidth = tool.size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(currentPath[0].x, currentPath[0].y);
      currentPath.forEach(point => ctx.lineTo(point.x, point.y));
      ctx.stroke();
    }
  }, [elements, currentPath, tool.color, tool.size]);

  // Handle window resizing
  useEffect(() => {
    const canvas = getCanvas();
    if (!canvas) return;
    const resizeCanvas = () => {
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
      // Force redraw
      setElements(els => [...els]); 
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    return () => window.removeEventListener("resize", resizeCanvas);
  }, [setElements]);

  const getMousePos = (e) => {
    const canvas = getCanvas();
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const startDrawing = (e) => {
    if (tool.type !== 'pencil') return;
    const { x, y } = getMousePos(e);
    setDrawing(true);
    setCurrentPath([{ x, y }]);
  };

  const draw = (e) => {
    if (!drawing || tool.type !== 'pencil') return;
    const { x, y } = getMousePos(e);
    setCurrentPath(prev => [...prev, { x, y }]);
  };

  const stopDrawing = () => {
    if (!drawing || tool.type !== 'pencil') return;
    setDrawing(false);
    
    // Save the stroke to local state
    if (currentPath.length > 1) {
      const newStroke = {
        type: "stroke",
        color: tool.color,
        size: tool.size,
        path: currentPath,
        id: Date.now()
      };
      setElements(prev => [...prev, newStroke]);
    }
    setCurrentPath([]); 
  };

  return (
    <canvas
      ref={canvasRef}
      onMouseDown={startDrawing}
      onMouseMove={draw}
      onMouseUp={stopDrawing}
      onMouseOut={stopDrawing}
      className="w-full h-full bg-white cursor-crosshair"
    />
  );
};

/**
 * Toolbar Component
 */
const Toolbar = ({ tool, setTool, onClear, onGenerate, loading, aiPrompt, setAiPrompt }) => {
  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white rounded-lg shadow-xl p-3 flex items-center space-x-3 z-10 border border-gray-200">
      <h1 className="text-xl font-bold text-gray-700 mr-2">AI Whiteboard</h1>
      
      <button 
        onClick={() => setTool(t => ({ ...t, type: 'pencil' }))} 
        className={`p-2 rounded-md ${tool.type === 'pencil' ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-100'}`}
        title="Pencil"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
      </button>

      <input 
        type="color" 
        value={tool.color} 
        onChange={(e) => setTool(t => ({ ...t, color: e.target.value }))}
        className="w-8 h-8 rounded-md cursor-pointer border-none"
        title="Stroke Color"
      />

      <select 
        value={tool.size} 
        onChange={(e) => setTool(t => ({ ...t, size: Number(e.target.value) }))}
        className="p-1 rounded-md border border-gray-300 focus:outline-none"
        title="Stroke Size"
      >
        <option value={2}>Small</option>
        <option value={5}>Medium</option>
        <option value={10}>Large</option>
        <option value={20}>Extra Large</option>
      </select>

      <div className="h-6 w-px bg-gray-300 mx-2"></div>

      <input
        type="text"
        value={aiPrompt}
        onChange={(e) => setAiPrompt(e.target.value)}
        placeholder="e.g. 'Cyberpunk city'"
        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-400 w-64"
        onKeyDown={(e) => { if (e.key === 'Enter') onGenerate(); }}
      />

      <button 
        onClick={onGenerate} 
        disabled={loading || !aiPrompt.trim()} 
        className="p-2 rounded-md bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600 shadow-md disabled:opacity-50 flex items-center transition-all"
        title="Generate AI Image"
      >
        {loading ? (
          <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3c-1.4 0-2.5 1-3.4 2.4C7.8 7 7 8.7 7 10c0 1.3.8 3 2.6 4.6.4.4.8.8 1.4 1.4.6-.6 1-1 1.4-1.4C16.2 13 17 11.3 17 10c0-1.3-.8-3-1.6-4.6C14.5 4 13.4 3 12 3z"/><path d="M12 17.6c-2.2.3-4.2 1.6-5.2 3.4"/><path d="M12 17.6c2.2.3 4.2 1.6 5.2 3.4"/></svg>
        )}
        <span className="ml-2">Generate</span>
      </button>

      <button 
        onClick={onClear} 
        className="p-2 rounded-md bg-red-500 text-white hover:bg-red-600 shadow-md"
        title="Clear Board"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
      </button>
    </div>
  );
};

/**
 * Main App Component
 */
export default function App() {
  const [elements, setElements] = useState([]); // Local State Only
  const [tool, setTool] = useState({ type: 'pencil', color: '#000000', size: 5 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [aiPrompt, setAiPrompt] = useState("");

  const handleClearBoard = () => {
    setElements([]); // Just clear state
    setError(null);
  };

  const handleGenerateImage = async () => {
    const prompt = aiPrompt.trim(); 
    if (!prompt) return;

    setLoading(true);
    setError(null);
    try {
      // 1. Call Hugging Face API
      const imageSrc = await generateAiImage(prompt);
      
      // 2. Add to board state (Local only)
      const newImage = {
        type: "image",
        src: imageSrc,        
        x: 100, // Default position
        y: 100,
        width: 512, // Default size
        height: 512,  
        id: Date.now()
      };
      
      setElements(prev => [...prev, newImage]);
      setAiPrompt(""); 

    } catch (error) {
      console.error("Error generating image:", error);
      setError(error.message || "Failed to generate AI image.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative w-screen h-screen bg-gray-200">
      <Toolbar 
        tool={tool} 
        setTool={setTool} 
        onClear={handleClearBoard}
        onGenerate={handleGenerateImage}
        loading={loading}
        aiPrompt={aiPrompt}       
        setAiPrompt={setAiPrompt} 
      />
      
      <Whiteboard 
        elements={elements} 
        setElements={setElements} 
        tool={tool} 
      />

      {error && (
        <div className="absolute bottom-4 left-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg shadow-md z-20">
          <strong className="font-bold">Error: </strong>
          <span className="block sm:inline">{error}</span>
        </div>
      )}
    </div>
  );
}